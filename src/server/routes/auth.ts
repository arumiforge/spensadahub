import { count, eq, or } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { DEFAULT_SCHOOL_BRAND, OFFICIAL_CATEGORIES } from "../../shared/constants/school";
import { generateId } from "../../shared/lib/ulid";
import { nowIsoUtc } from "../../shared/lib/wib";
import { changePasswordSchema, loginSchema, setupBootstrapSchema } from "../../shared/schemas";
import type { SchoolPublicBrand } from "../../shared/types/api";
import { settings, users } from "../db/schema";
import { seedInitialSchoolData } from "../db/seed";
import { fail, ok, recordAuditLog, validateJson } from "../lib/response";
import {
  checkLoginRateLimit,
  createUserSession,
  destroyCurrentSession,
  recordLoginAttempt,
  requireAuth,
} from "../middleware/auth";
import { generateRandomToken, hashPassword, verifyPassword } from "../services/crypto";
import type { AppEnv } from "../types";

async function loadPublicBrand(c: {
  get: (k: "db") => ReturnType<typeof import("../db/client").createDb>;
}): Promise<SchoolPublicBrand> {
  const db = c.get("db");
  try {
    const row = await db.select().from(settings).where(eq(settings.key, "school_brand")).limit(1);
    if (row[0]) {
      const parsed = JSON.parse(row[0].valueJson) as Partial<SchoolPublicBrand>;
      return {
        ...DEFAULT_SCHOOL_BRAND,
        ...parsed,
        instagramUrl: parsed.instagramUrl ?? DEFAULT_SCHOOL_BRAND.instagramUrl,
        instagramHandle: parsed.instagramHandle ?? DEFAULT_SCHOOL_BRAND.instagramHandle,
      };
    }
  } catch {
    // Table may not be seeded yet
  }
  return DEFAULT_SCHOOL_BRAND;
}

async function verifyTurnstile(
  secretKey: string,
  token: string | undefined,
  remoteIp: string,
): Promise<boolean> {
  if (!token) return false;
  try {
    const form = new URLSearchParams();
    form.set("secret", secretKey);
    form.set("response", token);
    form.set("remoteip", remoteIp);
    const resp = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    const data = (await resp.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export const authRoutes = new Hono<AppEnv>()
  .get("/auth/status", async (c) => {
    const db = c.get("db");
    const totalRes = await db.select({ total: count() }).from(users);
    let userCount = totalRes[0]?.total ?? 0;

    // Optional headless bootstrap if both INITIAL_ADMIN_EMAIL & INITIAL_ADMIN_PASSWORD secrets exist
    if (
      userCount === 0 &&
      c.env.INITIAL_ADMIN_EMAIL?.trim() &&
      c.env.INITIAL_ADMIN_PASSWORD?.trim()
    ) {
      const adminId = generateId();
      const now = nowIsoUtc();
      const email = c.env.INITIAL_ADMIN_EMAIL.trim().toLowerCase();
      const pwHash = await hashPassword(c.env.INITIAL_ADMIN_PASSWORD.trim());
      await db.insert(users).values({
        id: adminId,
        email,
        username: email.split("@")[0]?.replace(/[^a-z0-9._-]/g, "") ?? "admin",
        name: "Admin Utama SPENSADA",
        role: "super_admin",
        passwordHash: pwHash,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
      await seedInitialSchoolData(db, c.env.DB, adminId);
      userCount = 1;
    }

    const brand = await loadPublicBrand(c);
    return ok(c, {
      initialized: userCount > 0,
      user: c.get("user"),
      googleEnabled: Boolean(c.env.GOOGLE_CLIENT_ID?.trim() && c.env.GOOGLE_CLIENT_SECRET?.trim()),
      turnstileSiteKey: c.env.TURNSTILE_SITE_KEY?.trim() || null,
      initialAdminEmailHint:
        userCount === 0 ? c.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase() || null : null,
      brand,
      categoryCount: OFFICIAL_CATEGORIES.length,
    });
  })
  .post("/setup", validateJson(setupBootstrapSchema), async (c) => {
    const db = c.get("db");
    const totalRes = await db.select({ total: count() }).from(users);
    if ((totalRes[0]?.total ?? 0) > 0) {
      return fail(
        c,
        403,
        "SETUP_LOCKED",
        "Portal sudah memiliki Super Admin aktif. Halaman setup awal telah dikunci permanen.",
      );
    }

    const body = c.req.valid("json");
    const now = nowIsoUtc();
    const adminId = generateId();
    const username =
      body.username ||
      body.email
        .split("@")[0]
        ?.toLowerCase()
        .replace(/[^a-z0-9._-]/g, "")
        .slice(0, 32) ||
      "admin";
    const passwordHash = await hashPassword(body.password);

    await db.insert(users).values({
      id: adminId,
      email: body.email,
      username,
      name: body.name,
      nipOrUnit: "Tim Publikasi & IT SMP 1 Dawe",
      whatsapp: body.whatsapp?.trim() || null,
      role: "super_admin",
      passwordHash,
      isActive: true,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    });

    if (body.seedInitialData) {
      await seedInitialSchoolData(db, c.env.DB, adminId);
    } else {
      await seedInitialSchoolData(db, c.env.DB, adminId);
    }

    await createUserSession(c, db, adminId);
    await recordAuditLog(db, {
      actorUserId: adminId,
      action: "setup.bootstrap",
      entityType: "user",
      entityId: adminId,
      summary: `Super Admin pertama (${body.email}) menginisialisasi SPENSADA HUB`,
      ipAddress: c.get("clientIp"),
    });

    return ok(
      c,
      {
        user: {
          id: adminId,
          email: body.email,
          username,
          name: body.name,
          nipOrUnit: "Tim Publikasi & IT SMP 1 Dawe",
          whatsapp: body.whatsapp?.trim() || null,
          role: "super_admin" as const,
          avatarUrl: null,
          isActive: true,
          hasPassword: true,
          hasGoogleLinked: false,
        },
      },
      undefined,
      201,
    );
  })
  .post("/auth/login", validateJson(loginSchema), async (c) => {
    const db = c.get("db");
    const clientIp = c.get("clientIp");
    const body = c.req.valid("json");

    const limit = await checkLoginRateLimit(db, clientIp);
    if (!limit.allowed) {
      return fail(
        c,
        429,
        "TOO_MANY_ATTEMPTS",
        `Terlalu banyak percobaan login gagal. Coba kembali dalam ${limit.retryAfterMinutes} menit.`,
      );
    }

    if (c.env.TURNSTILE_SECRET_KEY?.trim()) {
      const validTurnstile = await verifyTurnstile(
        c.env.TURNSTILE_SECRET_KEY.trim(),
        body.turnstileToken,
        clientIp,
      );
      if (!validTurnstile) {
        await recordLoginAttempt(db, clientIp, body.identifier, false);
        return fail(
          c,
          400,
          "TURNSTILE_FAILED",
          "Verifikasi keamanan Turnstile gagal. Silakan coba lagi.",
        );
      }
    }

    const identifier = body.identifier.trim().toLowerCase();
    const matched = await db
      .select()
      .from(users)
      .where(or(eq(users.email, identifier), eq(users.username, identifier)))
      .limit(1);

    const userRow = matched[0];
    if (!userRow?.isActive) {
      await recordLoginAttempt(db, clientIp, identifier, false);
      return fail(
        c,
        401,
        "INVALID_CREDENTIALS",
        "Email/username atau password salah, atau akun belum aktif.",
      );
    }

    if (!userRow.passwordHash) {
      await recordLoginAttempt(db, clientIp, identifier, false);
      return fail(
        c,
        401,
        "GOOGLE_ONLY_ACCOUNT",
        "Akun ini menggunakan Login Google. Klik tombol Masuk dengan Google atau minta Super Admin membuatkan password.",
      );
    }

    const passwordOk = await verifyPassword(body.password, userRow.passwordHash);
    if (!passwordOk) {
      await recordLoginAttempt(db, clientIp, identifier, false);
      return fail(c, 401, "INVALID_CREDENTIALS", "Email/username atau password salah.");
    }

    await recordLoginAttempt(db, clientIp, identifier, true);
    const now = nowIsoUtc();
    await db
      .update(users)
      .set({ lastLoginAt: now, updatedAt: now })
      .where(eq(users.id, userRow.id));
    await createUserSession(c, db, userRow.id);

    await recordAuditLog(db, {
      actorUserId: userRow.id,
      action: "auth.login",
      entityType: "user",
      entityId: userRow.id,
      summary: `${userRow.name} masuk ke portal`,
      ipAddress: clientIp,
    });

    return ok(c, {
      user: {
        id: userRow.id,
        email: userRow.email,
        username: userRow.username,
        name: userRow.name,
        nipOrUnit: userRow.nipOrUnit,
        whatsapp: userRow.whatsapp,
        role: userRow.role,
        avatarUrl: userRow.avatarUrl,
        isActive: userRow.isActive,
        hasPassword: true,
        hasGoogleLinked: Boolean(userRow.googleSub),
      },
    });
  })
  .post("/auth/logout", async (c) => {
    await destroyCurrentSession(c);
    return ok(c, { loggedOut: true });
  })
  .post("/auth/change-password", requireAuth, validateJson(changePasswordSchema), async (c) => {
    const db = c.get("db");
    const currentUser = c.get("user")!;
    const body = c.req.valid("json");

    const rows = await db.select().from(users).where(eq(users.id, currentUser.id)).limit(1);
    const userRow = rows[0];
    if (!userRow) return fail(c, 404, "NOT_FOUND", "Pengguna tidak ditemukan.");

    if (userRow.passwordHash) {
      if (!body.currentPassword) {
        return fail(c, 400, "CURRENT_PASSWORD_REQUIRED", "Masukkan password lama terlebih dahulu.");
      }
      const validOld = await verifyPassword(body.currentPassword, userRow.passwordHash);
      if (!validOld) {
        return fail(c, 400, "INVALID_OLD_PASSWORD", "Password lama tidak sesuai.");
      }
    }

    const newHash = await hashPassword(body.newPassword);
    await db
      .update(users)
      .set({ passwordHash: newHash, updatedAt: nowIsoUtc() })
      .where(eq(users.id, currentUser.id));

    await recordAuditLog(db, {
      actorUserId: currentUser.id,
      action: "auth.change_password",
      entityType: "user",
      entityId: currentUser.id,
      summary: `${currentUser.name} memperbarui password akun`,
      ipAddress: c.get("clientIp"),
    });

    return ok(c, { updated: true });
  })
  .get("/auth/google/start", async (c) => {
    const clientId = c.env.GOOGLE_CLIENT_ID?.trim();
    if (!clientId || !c.env.GOOGLE_CLIENT_SECRET?.trim()) {
      return c.redirect("/login?error=google_not_configured");
    }

    const state = generateRandomToken(16);
    const reqUrl = new URL(c.req.url);
    const redirectUri = `${reqUrl.origin}/api/auth/google/callback`;

    setCookie(c, "spensada_oauth_state", state, {
      httpOnly: true,
      secure: reqUrl.protocol === "https:",
      sameSite: "Lax",
      path: "/",
      maxAge: 600,
    });

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("prompt", "select_account");

    return c.redirect(authUrl.toString());
  })
  .get("/auth/google/callback", async (c) => {
    const clientId = c.env.GOOGLE_CLIENT_ID?.trim();
    const clientSecret = c.env.GOOGLE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      return c.redirect("/login?error=google_not_configured");
    }

    const reqUrl = new URL(c.req.url);
    const code = reqUrl.searchParams.get("code");
    const state = reqUrl.searchParams.get("state");
    const savedState = getCookie(c, "spensada_oauth_state");
    deleteCookie(c, "spensada_oauth_state", { path: "/" });

    if (!code || !state || !savedState || state !== savedState) {
      return c.redirect("/login?error=oauth_state_invalid");
    }

    const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${reqUrl.origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResp.ok) {
      return c.redirect("/login?error=google_token_failed");
    }

    const tokens = (await tokenResp.json()) as { access_token?: string };
    if (!tokens.access_token) {
      return c.redirect("/login?error=google_token_missing");
    }

    const userinfoResp = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!userinfoResp.ok) {
      return c.redirect("/login?error=google_userinfo_failed");
    }

    const profile = (await userinfoResp.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    const email = profile.email?.trim().toLowerCase();
    if (!email || !profile.email_verified) {
      return c.redirect("/login?error=google_email_unverified");
    }

    const db = c.get("db");
    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    let targetUser = existing[0];

    // If database is completely empty and email matches INITIAL_ADMIN_EMAIL, bootstrap Super Admin automatically
    if (!targetUser) {
      const totalRes = await db.select({ total: count() }).from(users);
      const userCount = totalRes[0]?.total ?? 0;
      const initialAdminEmail = c.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
      if (userCount === 0 && initialAdminEmail && initialAdminEmail === email) {
        const adminId = generateId();
        const now = nowIsoUtc();
        await db.insert(users).values({
          id: adminId,
          email,
          username: email.split("@")[0]?.replace(/[^a-z0-9._-]/g, "") ?? "admin",
          name: profile.name?.trim() || "Super Admin SPENSADA",
          role: "super_admin",
          googleSub: profile.sub ?? null,
          avatarUrl: profile.picture ?? null,
          isActive: true,
          lastLoginAt: now,
          createdAt: now,
          updatedAt: now,
        });
        await seedInitialSchoolData(db, c.env.DB, adminId);
        const inserted = await db.select().from(users).where(eq(users.id, adminId)).limit(1);
        targetUser = inserted[0];
      }
    }

    // Strict Whitelist enforcement
    if (!targetUser?.isActive) {
      return c.redirect("/login?error=not_whitelisted");
    }

    const now = nowIsoUtc();
    await db
      .update(users)
      .set({
        googleSub: profile.sub ?? targetUser.googleSub,
        avatarUrl: profile.picture ?? targetUser.avatarUrl,
        lastLoginAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, targetUser.id));

    await createUserSession(c, db, targetUser.id);
    await recordAuditLog(db, {
      actorUserId: targetUser.id,
      action: "auth.google_login",
      entityType: "user",
      entityId: targetUser.id,
      summary: `${targetUser.name} masuk melalui Google OAuth`,
      ipAddress: c.get("clientIp"),
    });

    return c.redirect("/");
  });
