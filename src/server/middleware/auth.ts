import { and, count, eq, gt, sql } from "drizzle-orm";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import type { UserRole } from "../../shared/constants/school";
import { generateId } from "../../shared/lib/ulid";
import { nowIsoUtc } from "../../shared/lib/wib";
import type { AuthUser } from "../../shared/types/api";
import type { Database } from "../db/client";
import { loginAttempts, sessions, users } from "../db/schema";
import { fail, safeExecutionWaitUntil } from "../lib/response";
import { generateRandomToken, sha256Hex } from "../services/crypto";
import type { AppEnv } from "../types";

export const SESSION_COOKIE_NAME = "spensada_session";
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const SLIDING_REFRESH_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

function isSecureRequest(c: Context<AppEnv>): boolean {
  const proto = c.req.header("x-forwarded-proto") ?? new URL(c.req.url).protocol.replace(":", "");
  return proto === "https";
}

export async function createUserSession(
  c: Context<AppEnv>,
  db: Database,
  userId: string,
): Promise<{ sessionId: string }> {
  const rawToken = generateRandomToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const sessionId = generateId();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    tokenHash,
    ipAddress: c.get("clientIp"),
    userAgent: c.req.header("user-agent")?.slice(0, 250) ?? null,
    expiresAt,
    createdAt: now.toISOString(),
  });

  setCookie(c, SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isSecureRequest(c),
    sameSite: "Lax",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });

  return { sessionId };
}

export async function destroyCurrentSession(c: Context<AppEnv>): Promise<void> {
  const sessionId = c.get("sessionId");
  const db = c.get("db");
  if (sessionId) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
  }
  deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
}

export const resolveSession = createMiddleware<AppEnv>(async (c, next) => {
  const rawToken = getCookie(c, SESSION_COOKIE_NAME);
  if (!rawToken) {
    return next();
  }

  const db = c.get("db");
  const tokenHash = await sha256Hex(rawToken);
  const nowIso = nowIsoUtc();

  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      userId: users.id,
      email: users.email,
      username: users.username,
      name: users.name,
      nipOrUnit: users.nipOrUnit,
      whatsapp: users.whatsapp,
      role: users.role,
      avatarUrl: users.avatarUrl,
      isActive: users.isActive,
      passwordHash: users.passwordHash,
      googleSub: users.googleSub,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, nowIso)))
    .limit(1);

  const row = rows[0];
  if (!row?.isActive) {
    deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
    return next();
  }

  const authUser: AuthUser = {
    id: row.userId,
    email: row.email,
    username: row.username,
    name: row.name,
    nipOrUnit: row.nipOrUnit,
    whatsapp: row.whatsapp,
    role: row.role,
    avatarUrl: row.avatarUrl,
    isActive: row.isActive,
    hasPassword: Boolean(row.passwordHash),
    hasGoogleLinked: Boolean(row.googleSub),
  };

  c.set("user", authUser);
  c.set("sessionId", row.sessionId);

  const remainingMs = new Date(row.expiresAt).getTime() - Date.now();
  if (remainingMs < SLIDING_REFRESH_THRESHOLD_MS) {
    const newExpiry = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    safeExecutionWaitUntil(
      c,
      db.update(sessions).set({ expiresAt: newExpiry }).where(eq(sessions.id, row.sessionId)),
    );
  }

  return next();
});

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get("user");
  if (!user) {
    return fail(
      c,
      401,
      "UNAUTHORIZED",
      "Silakan masuk terlebih dahulu untuk mengakses SPENSADA HUB.",
    );
  }
  return next();
});

export function requireRole(...allowedRoles: UserRole[]) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const user = c.get("user");
    if (!user) {
      return fail(c, 401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");
    }
    if (!allowedRoles.includes(user.role)) {
      return fail(c, 403, "FORBIDDEN", "Anda tidak memiliki izin untuk aksi ini.");
    }
    return next();
  });
}

export async function checkLoginRateLimit(
  db: Database,
  ipAddress: string,
): Promise<{ allowed: boolean; retryAfterMinutes: number }> {
  const windowStart = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const rows = await db
    .select({ total: count() })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.ipAddress, ipAddress),
        eq(loginAttempts.succeeded, false),
        gt(loginAttempts.attemptedAt, windowStart),
      ),
    );

  const failedCount = rows[0]?.total ?? 0;
  if (failedCount >= 8) {
    return { allowed: false, retryAfterMinutes: 15 };
  }
  return { allowed: true, retryAfterMinutes: 0 };
}

export async function recordLoginAttempt(
  db: Database,
  ipAddress: string,
  identifier: string,
  succeeded: boolean,
): Promise<void> {
  await db.insert(loginAttempts).values({
    id: generateId(),
    ipAddress,
    identifier: identifier.slice(0, 120),
    attemptedAt: nowIsoUtc(),
    succeeded,
  });

  // Occasional lightweight pruning of old login attempt logs (> 24h)
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  await db.delete(loginAttempts).where(sql`${loginAttempts.attemptedAt} < ${cutoff}`);
}
