import { asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { generateId } from "../../shared/lib/ulid";
import { computeTaskUrgency, getTodayWib, nowIsoUtc } from "../../shared/lib/wib";
import { bulkImportUsersSchema, createUserSchema, updateUserSchema } from "../../shared/schemas";
import { eventTasks, users } from "../db/schema";
import { buildWhatsappUrl, fail, ok, recordAuditLog, validateJson } from "../lib/response";
import { requireRole } from "../middleware/auth";
import { generateReadableTempPassword, hashPassword } from "../services/crypto";
import type { AppEnv } from "../types";

export const usersRoutes = new Hono<AppEnv>()
  // Lightweight directory for coordinators/admins assigning PICs
  .get("/directory", requireRole("coordinator", "super_admin"), async (c) => {
    const db = c.get("db");
    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        nipOrUnit: users.nipOrUnit,
        whatsapp: users.whatsapp,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.isActive, true))
      .orderBy(asc(users.name));

    return ok(c, rows);
  })
  .get("/", requireRole("super_admin"), async (c) => {
    const db = c.get("db");
    const todayWib = getTodayWib();
    const [allUsers, allTasks] = await Promise.all([
      db.select().from(users).orderBy(asc(users.name)),
      db.select().from(eventTasks),
    ]);

    const enriched = allUsers.map((u) => {
      const assigned = allTasks.filter((t) => t.picUserId === u.id && t.status !== "cancelled");
      const activeCount = assigned.filter((t) => t.status !== "done").length;
      const doneCount = assigned.filter((t) => t.status === "done").length;
      const overdueCount = assigned.filter(
        (t) => computeTaskUrgency(t.deadlineDate, t.status, todayWib).isOverdue,
      ).length;

      return {
        id: u.id,
        email: u.email,
        username: u.username,
        name: u.name,
        nipOrUnit: u.nipOrUnit,
        whatsapp: u.whatsapp,
        role: u.role,
        avatarUrl: u.avatarUrl,
        isActive: u.isActive,
        hasPassword: Boolean(u.passwordHash),
        hasGoogleLinked: Boolean(u.googleSub),
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        workload: {
          total: assigned.length,
          active: activeCount,
          done: doneCount,
          overdue: overdueCount,
        },
      };
    });

    return ok(c, enriched);
  })
  .post("/", requireRole("super_admin"), validateJson(createUserSchema), async (c) => {
    const db = c.get("db");
    const currentUser = c.get("user")!;
    const body = c.req.valid("json");
    const now = nowIsoUtc();

    const dup = await db.query.users.findFirst({
      where: (u, { eq: eqCol }) => eqCol(u.email, body.email),
    });
    if (dup) {
      return fail(c, 409, "EMAIL_EXISTS", "Email sudah terdaftar di portal.");
    }

    const id = generateId();
    const username =
      body.username ||
      `${
        body.email
          .split("@")[0]
          ?.replace(/[^a-z0-9._-]/g, "")
          .slice(0, 24) ?? "guru"
      }-${id.slice(-4).toLowerCase()}`;

    const initialPassword = body.password ?? null;
    const passwordHash = initialPassword ? await hashPassword(initialPassword) : null;

    await db.insert(users).values({
      id,
      email: body.email,
      username,
      name: body.name,
      nipOrUnit: body.nipOrUnit?.trim() || null,
      whatsapp: body.whatsapp?.trim() || null,
      role: body.role,
      passwordHash,
      isActive: body.isActive,
      createdAt: now,
      updatedAt: now,
    });

    await recordAuditLog(db, {
      actorUserId: currentUser.id,
      action: "user.create",
      entityType: "user",
      entityId: id,
      summary: `Mendaftarkan pengguna ${body.name} (${body.email}) sebagai ${body.role}`,
      ipAddress: c.get("clientIp"),
    });

    return ok(c, { id, email: body.email, username }, undefined, 201);
  })
  .patch("/:id", requireRole("super_admin"), validateJson(updateUserSchema), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const currentUser = c.get("user")!;
    const body = c.req.valid("json");

    const existing = await db.query.users.findFirst({
      where: (u, { eq: eqCol }) => eqCol(u.id, id),
    });
    if (!existing) return fail(c, 404, "USER_NOT_FOUND", "Pengguna tidak ditemukan.");

    if (id === currentUser.id && body.isActive === false) {
      return fail(
        c,
        400,
        "CANNOT_DEACTIVATE_SELF",
        "Anda tidak dapat menonaktifkan akun Anda sendiri.",
      );
    }
    if (id === currentUser.id && body.role && body.role !== "super_admin") {
      return fail(
        c,
        400,
        "CANNOT_DEMOTE_SELF",
        "Super Admin tidak dapat menurunkan role dirinya sendiri.",
      );
    }

    await db
      .update(users)
      .set({
        name: body.name ?? existing.name,
        email: body.email ?? existing.email,
        username: body.username !== undefined ? body.username : existing.username,
        nipOrUnit: body.nipOrUnit !== undefined ? body.nipOrUnit : existing.nipOrUnit,
        whatsapp: body.whatsapp !== undefined ? body.whatsapp : existing.whatsapp,
        role: body.role ?? existing.role,
        isActive: body.isActive !== undefined ? body.isActive : existing.isActive,
        updatedAt: nowIsoUtc(),
      })
      .where(eq(users.id, id));

    await recordAuditLog(db, {
      actorUserId: currentUser.id,
      action: "user.update",
      entityType: "user",
      entityId: id,
      summary: `Memperbarui data pengguna ${existing.name}`,
      ipAddress: c.get("clientIp"),
    });

    return ok(c, { id, updated: true });
  })
  .post("/:id/reset-password", requireRole("super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const currentUser = c.get("user")!;

    const existing = await db.query.users.findFirst({
      where: (u, { eq: eqCol }) => eqCol(u.id, id),
    });
    if (!existing) return fail(c, 404, "USER_NOT_FOUND", "Pengguna tidak ditemukan.");

    const tempPassword = generateReadableTempPassword(10);
    const passwordHash = await hashPassword(tempPassword);

    await db.update(users).set({ passwordHash, updatedAt: nowIsoUtc() }).where(eq(users.id, id));

    const reqUrl = new URL(c.req.url);
    const message = `Assalamu'alaikum Bapak/Ibu ${existing.name}, berikut akses sementara Portal SPENSADA HUB (${reqUrl.origin}):\nEmail: ${existing.email}\nPassword Sementara: ${tempPassword}\nMohon segera ganti password setelah masuk.`;

    await recordAuditLog(db, {
      actorUserId: currentUser.id,
      action: "user.reset_password",
      entityType: "user",
      entityId: id,
      summary: `Mereset password pengguna ${existing.name}`,
      ipAddress: c.get("clientIp"),
    });

    return ok(c, {
      userId: id,
      email: existing.email,
      tempPassword,
      whatsappSendUrl: buildWhatsappUrl(existing.whatsapp, message),
    });
  })
  .post(
    "/import-csv",
    requireRole("super_admin"),
    validateJson(bulkImportUsersSchema),
    async (c) => {
      const db = c.get("db");
      const currentUser = c.get("user")!;
      const { rows } = c.req.valid("json");
      const now = nowIsoUtc();

      const existingUsers = await db.select({ email: users.email }).from(users);
      const emailSet = new Set(existingUsers.map((u) => u.email.toLowerCase()));

      let createdCount = 0;
      let skippedCount = 0;
      const generatedPasswords: Array<{ email: string; name: string; tempPassword: string }> = [];

      for (const row of rows) {
        if (emailSet.has(row.email)) {
          skippedCount++;
          continue;
        }

        const id = generateId();
        const username = `${
          row.email
            .split("@")[0]
            ?.replace(/[^a-z0-9._-]/g, "")
            .slice(0, 24) ?? "guru"
        }-${id.slice(-4).toLowerCase()}`;
        const rawPw = row.password || generateReadableTempPassword(10);
        const pwHash = await hashPassword(rawPw);

        await db.insert(users).values({
          id,
          email: row.email,
          username,
          name: row.name,
          nipOrUnit: row.nipOrUnit || null,
          whatsapp: row.whatsapp || null,
          role: row.role,
          passwordHash: pwHash,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });

        emailSet.add(row.email);
        createdCount++;
        generatedPasswords.push({ email: row.email, name: row.name, tempPassword: rawPw });
      }

      await recordAuditLog(db, {
        actorUserId: currentUser.id,
        action: "user.import_csv",
        entityType: "user",
        entityId: "bulk",
        summary: `Mengimpor ${createdCount} akun guru/staf via CSV (${skippedCount} duplikat dilewati)`,
        ipAddress: c.get("clientIp"),
      });

      return ok(
        c,
        {
          createdCount,
          skippedCount,
          credentials: generatedPasswords,
        },
        undefined,
        201,
      );
    },
  );
