import { and, asc, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import { generateId } from "../../shared/lib/ulid";
import { computeTaskUrgency, formatWibDate, getTodayWib, nowIsoUtc } from "../../shared/lib/wib";
import {
  eventTaskInputSchema,
  taskCommentSchema,
  taskProgressSchema,
  taskPublicationSchema,
  taskReviewSchema,
} from "../../shared/schemas";
import {
  academicYears,
  events,
  eventTasks,
  formats,
  taskComments,
  templates,
  users,
} from "../db/schema";
import {
  buildWhatsappUrl,
  fail,
  ok,
  pushNotification,
  recordAuditLog,
  validateJson,
} from "../lib/response";
import { requireAuth, requireRole } from "../middleware/auth";
import { removeSearchIndex, upsertSearchIndex } from "../services/search";
import type { AppEnv } from "../types";

export const tasksRoutes = new Hono<AppEnv>()
  .get("/", requireAuth, async (c) => {
    const db = c.get("db");
    const user = c.get("user")!;
    const mineOnly = c.req.query("mine") === "1";
    const eventId = c.req.query("eventId")?.trim() ?? "";
    const picUserId = c.req.query("picUserId")?.trim() ?? "";
    const statusFilter = c.req.query("status")?.trim() ?? "";
    const academicYearId = c.req.query("academicYearId")?.trim() ?? "";
    const todayWib = getTodayWib();

    const [allYears, allEvents, allTasks, allFormats, allTemplates, allUsers] = await Promise.all([
      db.select().from(academicYears),
      db.select().from(events),
      db.select().from(eventTasks).orderBy(asc(eventTasks.deadlineDate), asc(eventTasks.sortOrder)),
      db.select().from(formats),
      db.select().from(templates),
      db.select({ id: users.id, name: users.name, whatsapp: users.whatsapp }).from(users),
    ]);

    const activeYear = allYears.find((y) => y.isActive) ?? allYears[0];
    const targetYearId = academicYearId || activeYear?.id || "";

    const eventMap = new Map(allEvents.map((e) => [e.id, e]));
    const fmtMap = new Map(allFormats.map((f) => [f.id, f]));
    const tplMap = new Map(allTemplates.map((t) => [t.id, t]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const enriched = allTasks
      .map((t) => {
        const ev = eventMap.get(t.eventId);
        if (!ev || ev.isArchived) return null;
        if (targetYearId && !eventId && ev.academicYearId !== targetYearId) return null;
        if (eventId && t.eventId !== eventId) return null;
        if (mineOnly && t.picUserId !== user.id) return null;
        if (picUserId && t.picUserId !== picUserId) return null;

        const urgency = computeTaskUrgency(t.deadlineDate, t.status, todayWib);
        if (statusFilter) {
          if (statusFilter === "overdue" && !urgency.isOverdue) return null;
          if (statusFilter !== "overdue" && t.status !== statusFilter) return null;
        }

        const fmt = t.formatId ? fmtMap.get(t.formatId) : undefined;
        const tpl = t.templateId ? tplMap.get(t.templateId) : undefined;
        const pic = t.picUserId ? userMap.get(t.picUserId) : undefined;
        const fallbackSvg = tpl
          ? `/api/assets/seed-svg/${encodeURIComponent(tpl.coverFallbackSvgKey || tpl.code)}`
          : null;

        const waMsg = `Assalamu'alaikum Bapak/Ibu ${pic?.name ?? ""}, pengingat tugas desain *${t.title}* untuk kegiatan *${ev.title}* (Deadline: ${formatWibDate(t.deadlineDate, "long")}).`;

        return {
          ...t,
          eventCode: ev.code,
          eventTitle: ev.title,
          eventSlug: ev.slug,
          eventStartDate: ev.startDate,
          formatName: fmt?.name ?? null,
          templateCode: tpl?.code ?? null,
          templateTitle: tpl?.title ?? null,
          templateSlug: tpl?.slug ?? null,
          templateCanvaUrl: tpl?.canvaUrl ?? null,
          templateThumbUrl: tpl?.coverAssetId
            ? `/api/assets/${tpl.coverAssetId}?variant=thumb`
            : fallbackSvg,
          picName: pic?.name ?? null,
          picWhatsapp: pic?.whatsapp ?? null,
          whatsappReminderUrl: buildWhatsappUrl(pic?.whatsapp, waMsg),
          ...urgency,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return ok(c, enriched);
  })
  .get("/:id", requireAuth, async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const todayWib = getTodayWib();

    const task = await db.query.eventTasks.findFirst({
      where: (t, { eq: eqCol }) => eqCol(t.id, id),
    });
    if (!task) return fail(c, 404, "TASK_NOT_FOUND", "Tugas desain tidak ditemukan.");

    const [ev, fmt, tpl, pic, commentsRaw, allUsers] = await Promise.all([
      db.query.events.findFirst({ where: (e, { eq: eqCol }) => eqCol(e.id, task.eventId) }),
      task.formatId
        ? db.query.formats.findFirst({ where: (f, { eq: eqCol }) => eqCol(f.id, task.formatId!) })
        : Promise.resolve(null),
      task.templateId
        ? db.query.templates.findFirst({
            where: (x, { eq: eqCol }) => eqCol(x.id, task.templateId!),
          })
        : Promise.resolve(null),
      task.picUserId
        ? db.query.users.findFirst({
            where: (u, { eq: eqCol }) => eqCol(u.id, task.picUserId!),
            columns: { id: true, name: true, whatsapp: true, role: true },
          })
        : Promise.resolve(null),
      db
        .select()
        .from(taskComments)
        .where(eq(taskComments.taskId, id))
        .orderBy(asc(taskComments.createdAt)),
      db.select({ id: users.id, name: users.name, role: users.role }).from(users),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const urgency = computeTaskUrgency(task.deadlineDate, task.status, todayWib);
    const fallbackSvg = tpl
      ? `/api/assets/seed-svg/${encodeURIComponent(tpl.coverFallbackSvgKey || tpl.code)}`
      : null;

    const waMsg = `Assalamu'alaikum Bapak/Ibu ${pic?.name ?? ""}, pengingat tugas desain *${task.title}* untuk kegiatan *${ev?.title ?? ""}* (Deadline: ${formatWibDate(task.deadlineDate, "long")}).`;

    return ok(c, {
      task: {
        ...task,
        eventCode: ev?.code ?? "",
        eventTitle: ev?.title ?? "",
        eventSlug: ev?.slug ?? "",
        formatName: fmt?.name ?? null,
        templateCode: tpl?.code ?? null,
        templateTitle: tpl?.title ?? null,
        templateSlug: tpl?.slug ?? null,
        templateCanvaUrl: tpl?.canvaUrl ?? null,
        templateThumbUrl: tpl?.coverAssetId
          ? `/api/assets/${tpl.coverAssetId}?variant=thumb`
          : fallbackSvg,
        picName: pic?.name ?? null,
        picWhatsapp: pic?.whatsapp ?? null,
        whatsappReminderUrl: buildWhatsappUrl(pic?.whatsapp, waMsg),
        ...urgency,
      },
      comments: commentsRaw.map((cm) => ({
        ...cm,
        authorName: cm.userId ? (userMap.get(cm.userId)?.name ?? "Pengguna") : "Sistem",
        authorRole: cm.userId ? (userMap.get(cm.userId)?.role ?? "teacher") : "super_admin",
      })),
    });
  })
  .post(
    "/",
    requireRole("coordinator", "super_admin"),
    validateJson(eventTaskInputSchema),
    async (c) => {
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");
      const now = nowIsoUtc();

      const ev = await db.query.events.findFirst({
        where: (e, { eq: eqCol }) => eqCol(e.id, body.eventId),
      });
      if (!ev) return fail(c, 404, "EVENT_NOT_FOUND", "Kegiatan tidak ditemukan.");

      const existing = await db
        .select({ id: eventTasks.id })
        .from(eventTasks)
        .where(eq(eventTasks.eventId, body.eventId));

      const id = generateId();
      await db.insert(eventTasks).values({
        id,
        eventId: body.eventId,
        title: body.title,
        formatId: body.formatId ?? null,
        templateId: body.templateId ?? null,
        picUserId: body.picUserId ?? null,
        deadlineDate: body.deadlineDate,
        status: body.status,
        notes: body.notes,
        submissionCanvaUrl: body.submissionCanvaUrl || null,
        publishedUrl: body.publishedUrl || null,
        printStatusNotes: body.printStatusNotes || null,
        completedAt: body.status === "done" ? now : null,
        sortOrder: existing.length + 1,
        createdAt: now,
        updatedAt: now,
      });

      await upsertSearchIndex(c.env.DB, {
        entityType: "task",
        entityId: id,
        code: ev.code,
        title: body.title,
        subtitle: `Tugas Desain • ${ev.title}`,
        tags: body.deadlineDate,
        body: body.notes,
      });

      if (body.picUserId && body.picUserId !== user.id) {
        await pushNotification(db, {
          userId: body.picUserId,
          type: "task_assigned",
          title: `Tugas Desain Baru: ${body.title}`,
          body: `Kegiatan "${ev.title}" — batas waktu ${formatWibDate(body.deadlineDate, "long")}.`,
          linkPath: `/my-tasks?task=${id}`,
        });
      }

      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "task.create",
        entityType: "event_task",
        entityId: id,
        summary: `Menambahkan tugas "${body.title}" pada ${ev.code}`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { id }, undefined, 201);
    },
  )
  .patch(
    "/:id",
    requireRole("coordinator", "super_admin"),
    validateJson(eventTaskInputSchema.partial()),
    async (c) => {
      const id = c.req.param("id");
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");

      const existing = await db.query.eventTasks.findFirst({
        where: (t, { eq: eqCol }) => eqCol(t.id, id),
      });
      if (!existing) return fail(c, 404, "TASK_NOT_FOUND", "Tugas desain tidak ditemukan.");

      const now = nowIsoUtc();
      const nextStatus = body.status ?? existing.status;

      await db
        .update(eventTasks)
        .set({
          title: body.title ?? existing.title,
          formatId: body.formatId !== undefined ? body.formatId : existing.formatId,
          templateId: body.templateId !== undefined ? body.templateId : existing.templateId,
          picUserId: body.picUserId !== undefined ? body.picUserId : existing.picUserId,
          deadlineDate: body.deadlineDate ?? existing.deadlineDate,
          status: nextStatus,
          notes: body.notes ?? existing.notes,
          submissionCanvaUrl:
            body.submissionCanvaUrl !== undefined
              ? body.submissionCanvaUrl || null
              : existing.submissionCanvaUrl,
          publishedUrl:
            body.publishedUrl !== undefined ? body.publishedUrl || null : existing.publishedUrl,
          printStatusNotes:
            body.printStatusNotes !== undefined ? body.printStatusNotes : existing.printStatusNotes,
          completedAt:
            nextStatus === "done" && !existing.completedAt
              ? now
              : nextStatus !== "done"
                ? null
                : existing.completedAt,
          updatedAt: now,
        })
        .where(eq(eventTasks.id, id));

      const ev = await db.query.events.findFirst({
        where: (e, { eq: eqCol }) => eqCol(e.id, existing.eventId),
      });
      if (ev) {
        await upsertSearchIndex(c.env.DB, {
          entityType: "task",
          entityId: id,
          code: ev.code,
          title: body.title ?? existing.title,
          subtitle: `Tugas Desain • ${ev.title}`,
          tags: body.deadlineDate ?? existing.deadlineDate,
          body: body.notes ?? existing.notes,
        });
      }

      if (body.picUserId && body.picUserId !== existing.picUserId && body.picUserId !== user.id) {
        await pushNotification(db, {
          userId: body.picUserId,
          type: "task_assigned",
          title: `Penugasan Desain: ${body.title ?? existing.title}`,
          body: `Anda ditetapkan sebagai PIC untuk kegiatan "${ev?.title ?? ""}".`,
          linkPath: `/my-tasks?task=${id}`,
        });
      }

      return ok(c, { id, updated: true });
    },
  )
  .post("/:id/progress", requireAuth, validateJson(taskProgressSchema), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const user = c.get("user")!;
    const body = c.req.valid("json");

    const task = await db.query.eventTasks.findFirst({
      where: (t, { eq: eqCol }) => eqCol(t.id, id),
    });
    if (!task) return fail(c, 404, "TASK_NOT_FOUND", "Tugas desain tidak ditemukan.");

    const isManager = user.role === "super_admin" || user.role === "coordinator";
    if (!isManager && task.picUserId !== user.id) {
      return fail(
        c,
        403,
        "FORBIDDEN",
        "Hanya PIC tugas atau Koordinator yang dapat memperbarui progres ini.",
      );
    }

    if (body.status === "in_review" && !(body.submissionCanvaUrl || task.submissionCanvaUrl)) {
      return fail(
        c,
        400,
        "CANVA_LINK_REQUIRED",
        "Tempelkan tautan hasil desain Canva terlebih dahulu sebelum mengajukan review.",
      );
    }

    const now = nowIsoUtc();
    const nextSubmissionUrl =
      body.submissionCanvaUrl !== undefined
        ? body.submissionCanvaUrl || null
        : task.submissionCanvaUrl;

    await db
      .update(eventTasks)
      .set({
        status: body.status,
        submissionCanvaUrl: nextSubmissionUrl,
        notes: body.notes !== undefined ? body.notes : task.notes,
        updatedAt: now,
      })
      .where(eq(eventTasks.id, id));

    if (body.comment || body.status === "in_review") {
      await db.insert(taskComments).values({
        id: generateId(),
        taskId: id,
        userId: user.id,
        actionType: body.status === "in_review" ? "submit_review" : "comment",
        message:
          body.comment?.trim() ||
          (body.status === "in_review"
            ? "Mengajukan hasil desain Canva untuk direview Koordinator/Admin."
            : `Mengubah status menjadi ${body.status}.`),
        canvaUrlSnapshot: nextSubmissionUrl,
        createdAt: now,
      });
    }

    if (body.status === "in_review") {
      const managers = await db
        .select({ id: users.id })
        .from(users)
        .where(and(inArray(users.role, ["super_admin", "coordinator"]), eq(users.isActive, true)));

      for (const m of managers) {
        if (m.id === user.id) continue;
        await pushNotification(db, {
          userId: m.id,
          type: "review_submitted",
          title: `Menunggu Review: ${task.title}`,
          body: `${user.name} mengirimkan hasil desain Canva untuk direview.`,
          linkPath: `/admin/tasks?task=${id}`,
        });
      }
    }

    return ok(c, { id, status: body.status, submissionCanvaUrl: nextSubmissionUrl });
  })
  .post(
    "/:id/review",
    requireRole("coordinator", "super_admin"),
    validateJson(taskReviewSchema),
    async (c) => {
      const id = c.req.param("id");
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");

      const task = await db.query.eventTasks.findFirst({
        where: (t, { eq: eqCol }) => eqCol(t.id, id),
      });
      if (!task) return fail(c, 404, "TASK_NOT_FOUND", "Tugas desain tidak ditemukan.");

      if (body.decision === "request_revision" && !body.reviewNotes.trim()) {
        return fail(
          c,
          400,
          "REVIEW_NOTES_REQUIRED",
          "Tuliskan catatan revisi agar PIC tahu apa yang perlu diperbaiki.",
        );
      }

      const now = nowIsoUtc();
      const isApprove = body.decision === "approve";
      const nextStatus = isApprove ? "done" : "in_progress";

      await db
        .update(eventTasks)
        .set({
          status: nextStatus,
          reviewNotes: body.reviewNotes.trim() || (isApprove ? "Disetujui" : ""),
          reviewedBy: user.id,
          completedAt: isApprove ? now : null,
          updatedAt: now,
        })
        .where(eq(eventTasks.id, id));

      await db.insert(taskComments).values({
        id: generateId(),
        taskId: id,
        userId: user.id,
        actionType: isApprove ? "approve" : "request_revision",
        message:
          body.reviewNotes.trim() ||
          (isApprove ? "Desain disetujui dan dinyatakan Selesai." : "Meminta revisi desain."),
        canvaUrlSnapshot: task.submissionCanvaUrl,
        createdAt: now,
      });

      if (task.picUserId && task.picUserId !== user.id) {
        await pushNotification(db, {
          userId: task.picUserId,
          type: isApprove ? "task_approved" : "revision_requested",
          title: isApprove ? `Disetujui: ${task.title}` : `Revisi Diminta: ${task.title}`,
          body:
            body.reviewNotes.trim() ||
            (isApprove
              ? "Desain Anda telah disetujui oleh Koordinator/Admin."
              : "Mohon periksa catatan revisi dari Koordinator."),
          linkPath: `/my-tasks?task=${id}`,
        });
      }

      await recordAuditLog(db, {
        actorUserId: user.id,
        action: isApprove ? "task.approve" : "task.request_revision",
        entityType: "event_task",
        entityId: id,
        summary: `${isApprove ? "Menyetujui" : "Meminta revisi"} tugas "${task.title}"`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { id, status: nextStatus });
    },
  )
  .post("/:id/publication", requireAuth, validateJson(taskPublicationSchema), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const user = c.get("user")!;
    const body = c.req.valid("json");

    const task = await db.query.eventTasks.findFirst({
      where: (t, { eq: eqCol }) => eqCol(t.id, id),
    });
    if (!task) return fail(c, 404, "TASK_NOT_FOUND", "Tugas desain tidak ditemukan.");

    const isManager = user.role === "super_admin" || user.role === "coordinator";
    if (!isManager && task.picUserId !== user.id) {
      return fail(c, 403, "FORBIDDEN", "Tidak memiliki akses mencatat publikasi tugas ini.");
    }

    const now = nowIsoUtc();
    await db
      .update(eventTasks)
      .set({
        publishedUrl: body.publishedUrl || null,
        printStatusNotes: body.printStatusNotes,
        updatedAt: now,
      })
      .where(eq(eventTasks.id, id));

    await db.insert(taskComments).values({
      id: generateId(),
      taskId: id,
      userId: user.id,
      actionType: "publish_record",
      message:
        `Mencatat hasil tayang/cetak: ${body.printStatusNotes || "-"} ${body.publishedUrl ? `(${body.publishedUrl})` : ""}`.trim(),
      canvaUrlSnapshot: body.publishedUrl || null,
      createdAt: now,
    });

    return ok(c, {
      id,
      publishedUrl: body.publishedUrl || null,
      printStatusNotes: body.printStatusNotes,
    });
  })
  .post("/:id/comments", requireAuth, validateJson(taskCommentSchema), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const user = c.get("user")!;
    const body = c.req.valid("json");

    const task = await db.query.eventTasks.findFirst({
      where: (t, { eq: eqCol }) => eqCol(t.id, id),
    });
    if (!task) return fail(c, 404, "TASK_NOT_FOUND", "Tugas desain tidak ditemukan.");

    const commentId = generateId();
    const now = nowIsoUtc();
    await db.insert(taskComments).values({
      id: commentId,
      taskId: id,
      userId: user.id,
      actionType: "comment",
      message: body.message,
      createdAt: now,
    });

    return ok(
      c,
      {
        id: commentId,
        taskId: id,
        userId: user.id,
        authorName: user.name,
        authorRole: user.role,
        actionType: "comment",
        message: body.message,
        createdAt: now,
      },
      undefined,
      201,
    );
  })
  .delete("/:id", requireRole("coordinator", "super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    await db.delete(eventTasks).where(eq(eventTasks.id, id));
    await removeSearchIndex(c.env.DB, "task", id);
    return ok(c, { deleted: true });
  });
