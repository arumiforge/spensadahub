import { and, desc, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import { generateId } from "../../shared/lib/ulid";
import { nowIsoUtc } from "../../shared/lib/wib";
import { resolveTemplateRequestSchema, templateRequestInputSchema } from "../../shared/schemas";
import { categories, formats, templateRequests, templates, users } from "../db/schema";
import { fail, ok, pushNotification, recordAuditLog, validateJson } from "../lib/response";
import { requireAuth, requireRole } from "../middleware/auth";
import { nextOfficialCode } from "../services/counters";
import type { AppEnv } from "../types";

export const requestsRoutes = new Hono<AppEnv>()
  .get("/", requireAuth, async (c) => {
    const db = c.get("db");
    const user = c.get("user")!;
    const mineOnly = c.req.query("mine") === "1";

    const [rows, allUsers, allCats, allFormats, allTemplates] = await Promise.all([
      db.select().from(templateRequests).orderBy(desc(templateRequests.createdAt)),
      db.select({ id: users.id, name: users.name, whatsapp: users.whatsapp }).from(users),
      db.select().from(categories),
      db.select().from(formats),
      db
        .select({
          id: templates.id,
          code: templates.code,
          title: templates.title,
          slug: templates.slug,
        })
        .from(templates),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const catMap = new Map(allCats.map((x) => [x.id, x]));
    const fmtMap = new Map(allFormats.map((f) => [f.id, f]));
    const tplMap = new Map(allTemplates.map((t) => [t.id, t]));

    const isManager = user.role === "super_admin" || user.role === "coordinator";
    const filtered = rows.filter((r) =>
      mineOnly || !isManager ? r.requesterUserId === user.id : true,
    );

    return ok(
      c,
      filtered.map((r) => {
        const reqUser = userMap.get(r.requesterUserId);
        const tpl = r.fulfilledTemplateId ? tplMap.get(r.fulfilledTemplateId) : undefined;
        return {
          ...r,
          requesterName: reqUser?.name ?? "Guru",
          categoryName: r.categoryId ? (catMap.get(r.categoryId)?.name ?? null) : null,
          formatName: r.formatId ? (fmtMap.get(r.formatId)?.name ?? null) : null,
          fulfilledTemplateCode: tpl?.code ?? null,
          fulfilledTemplateTitle: tpl?.title ?? null,
          fulfilledTemplateSlug: tpl?.slug ?? null,
        };
      }),
    );
  })
  .post("/", requireAuth, validateJson(templateRequestInputSchema), async (c) => {
    const db = c.get("db");
    const user = c.get("user")!;
    const body = c.req.valid("json");
    const now = nowIsoUtc();

    const id = generateId();
    const code = await nextOfficialCode(db, "REQ-DAWE");

    await db.insert(templateRequests).values({
      id,
      code,
      requesterUserId: user.id,
      title: body.title,
      eventName: body.eventName,
      categoryId: body.categoryId ?? null,
      formatId: body.formatId ?? null,
      neededByDate: body.neededByDate ?? null,
      description: body.description,
      referenceNotes: body.referenceNotes,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    const managers = await db
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.role, ["super_admin", "coordinator"]), eq(users.isActive, true)));

    for (const m of managers) {
      if (m.id === user.id) continue;
      await pushNotification(db, {
        userId: m.id,
        type: "template_request",
        title: `Request Template Baru (${code})`,
        body: `${user.name} mengajukan permintaan template: "${body.title}".`,
        linkPath: "/admin/requests",
      });
    }

    await recordAuditLog(db, {
      actorUserId: user.id,
      action: "request.create",
      entityType: "template_request",
      entityId: id,
      summary: `Mengajukan request template ${code}: ${body.title}`,
      ipAddress: c.get("clientIp"),
    });

    return ok(c, { id, code }, undefined, 201);
  })
  .patch(
    "/:id",
    requireRole("coordinator", "super_admin"),
    validateJson(resolveTemplateRequestSchema),
    async (c) => {
      const id = c.req.param("id");
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");

      const existing = await db.query.templateRequests.findFirst({
        where: (r, { eq: eqCol }) => eqCol(r.id, id),
      });
      if (!existing) return fail(c, 404, "NOT_FOUND", "Permintaan template tidak ditemukan.");

      await db
        .update(templateRequests)
        .set({
          status: body.status,
          fulfilledTemplateId: body.fulfilledTemplateId ?? null,
          adminNotes: body.adminNotes,
          resolvedBy: user.id,
          updatedAt: nowIsoUtc(),
        })
        .where(eq(templateRequests.id, id));

      if (existing.requesterUserId !== user.id) {
        const statusLabel =
          body.status === "fulfilled"
            ? "Sudah Tersedia"
            : body.status === "in_progress"
              ? "Sedang Dibuat"
              : body.status === "declined"
                ? "Ditolak"
                : "Menunggu";

        await pushNotification(db, {
          userId: existing.requesterUserId,
          type: "template_request",
          title: `Update Request ${existing.code}: ${statusLabel}`,
          body:
            body.adminNotes ||
            `Status pengajuan "${existing.title}" diperbarui menjadi ${statusLabel}.`,
          linkPath: body.fulfilledTemplateId ? "/templates" : "/guide",
        });
      }

      return ok(c, { id, status: body.status });
    },
  );
