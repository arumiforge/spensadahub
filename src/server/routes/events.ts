import { asc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { generateId, slugify } from "../../shared/lib/ulid";
import {
  addDaysWib,
  computeTaskUrgency,
  formatWibDate,
  getTodayWib,
  nowIsoUtc,
} from "../../shared/lib/wib";
import { applyPackToEventSchema, eventInputSchema } from "../../shared/schemas";
import {
  academicYears,
  categories,
  events,
  eventTasks,
  formats,
  templatePackItems,
  templatePacks,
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
import { nextOfficialCode } from "../services/counters";
import { removeSearchIndex, upsertSearchIndex } from "../services/search";
import type { AppEnv } from "../types";

export const eventsRoutes = new Hono<AppEnv>()
  .get("/", requireAuth, async (c) => {
    const db = c.get("db");
    const academicYearId = c.req.query("academicYearId")?.trim() ?? "";
    const categoryParam = c.req.query("category")?.trim() ?? "";
    const includeArchived = c.req.query("includeArchived") === "1";
    const todayWib = getTodayWib();

    const [allYears, allEvents, allTasks, allCats, allUsers, allPacks] = await Promise.all([
      db.select().from(academicYears),
      db.select().from(events).orderBy(asc(events.startDate)),
      db.select().from(eventTasks),
      db.select().from(categories),
      db.select({ id: users.id, name: users.name, whatsapp: users.whatsapp }).from(users),
      db
        .select({ id: templatePacks.id, title: templatePacks.title, slug: templatePacks.slug })
        .from(templatePacks),
    ]);

    const activeYear = allYears.find((y) => y.isActive) ?? allYears[0];
    const targetYearId = academicYearId || activeYear?.id || "";

    const catMap = new Map(allCats.map((x) => [x.id, x]));
    const userMap = new Map(allUsers.map((x) => [x.id, x]));
    const packMap = new Map(allPacks.map((x) => [x.id, x]));

    const filtered = allEvents.filter((ev) => {
      if (!includeArchived && ev.isArchived) return false;
      if (targetYearId && ev.academicYearId !== targetYearId) return false;
      if (categoryParam) {
        const cat = catMap.get(ev.categoryId);
        if (ev.categoryId !== categoryParam && cat?.slug !== categoryParam) return false;
      }
      return true;
    });

    const enriched = filtered.map((ev) => {
      const tasks = allTasks.filter((t) => t.eventId === ev.id && t.status !== "cancelled");
      const doneCount = tasks.filter((t) => t.status === "done").length;
      const overdueCount = tasks.filter(
        (t) => computeTaskUrgency(t.deadlineDate, t.status, todayWib).isOverdue,
      ).length;
      const cat = catMap.get(ev.categoryId);
      const pic = ev.picUserId ? userMap.get(ev.picUserId) : undefined;
      const pack = ev.packId ? packMap.get(ev.packId) : undefined;

      return {
        ...ev,
        categoryName: cat?.name ?? "Kegiatan",
        categorySlug: cat?.slug ?? "kegiatan",
        picName: pic?.name ?? null,
        packTitle: pack?.title ?? null,
        packSlug: pack?.slug ?? null,
        totalTasks: tasks.length,
        doneTasks: doneCount,
        overdueTasks: overdueCount,
        progressPct: tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0,
      };
    });

    return ok(c, enriched);
  })
  .get("/calendar", requireAuth, async (c) => {
    const db = c.get("db");
    const academicYearId = c.req.query("academicYearId")?.trim() ?? "";
    const todayWib = getTodayWib();

    const [allYears, allEvents, allTasks, allCats, allUsers] = await Promise.all([
      db.select().from(academicYears).orderBy(asc(academicYears.startDate)),
      db.select().from(events).where(eq(events.isArchived, false)).orderBy(asc(events.startDate)),
      db.select().from(eventTasks).orderBy(asc(eventTasks.deadlineDate)),
      db.select().from(categories),
      db.select({ id: users.id, name: users.name }).from(users),
    ]);

    const selectedYear =
      allYears.find((y) => y.id === academicYearId) ??
      allYears.find((y) => y.isActive) ??
      allYears[0];

    const yearEvents = selectedYear
      ? allEvents.filter((e) => e.academicYearId === selectedYear.id)
      : allEvents;

    const eventMap = new Map(yearEvents.map((e) => [e.id, e]));
    const catMap = new Map(allCats.map((x) => [x.id, x]));
    const userMap = new Map(allUsers.map((x) => [x.id, x]));

    const calendarEvents = yearEvents.map((ev) => {
      const tasks = allTasks.filter((t) => t.eventId === ev.id && t.status !== "cancelled");
      const done = tasks.filter((t) => t.status === "done").length;
      const overdue = tasks.filter(
        (t) => computeTaskUrgency(t.deadlineDate, t.status, todayWib).isOverdue,
      ).length;
      return {
        ...ev,
        categoryName: catMap.get(ev.categoryId)?.name ?? "Kegiatan",
        picName: ev.picUserId ? (userMap.get(ev.picUserId)?.name ?? null) : null,
        totalTasks: tasks.length,
        doneTasks: done,
        overdueTasks: overdue,
        progressPct: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
      };
    });

    const taskDeadlines = allTasks
      .filter((t) => eventMap.has(t.eventId) && t.status !== "cancelled")
      .map((t) => {
        const ev = eventMap.get(t.eventId)!;
        const urgency = computeTaskUrgency(t.deadlineDate, t.status, todayWib);
        return {
          id: t.id,
          eventId: ev.id,
          eventSlug: ev.slug,
          eventTitle: ev.title,
          title: t.title,
          deadlineDate: t.deadlineDate,
          status: t.status,
          effectiveStatus: urgency.effectiveStatus,
          urgencyLabel: urgency.urgencyLabel,
          picName: t.picUserId
            ? (userMap.get(t.picUserId)?.name ?? "Belum ditugaskan")
            : "Belum ditugaskan",
        };
      });

    return ok(c, {
      todayWib,
      academicYear: selectedYear ?? null,
      events: calendarEvents,
      deadlines: taskDeadlines,
    });
  })
  .get("/:idOrSlug", requireAuth, async (c) => {
    const idOrSlug = c.req.param("idOrSlug");
    const db = c.get("db");
    const todayWib = getTodayWib();

    const rows = await db
      .select()
      .from(events)
      .where(
        sql`${events.id} = ${idOrSlug} OR ${events.slug} = ${idOrSlug} OR ${events.code} = ${idOrSlug.toUpperCase()}`,
      )
      .limit(1);

    const ev = rows[0];
    if (!ev) return fail(c, 404, "EVENT_NOT_FOUND", "Kegiatan tidak ditemukan.");

    const [tasksRaw, cat, year, pic, pack, allFormats, allTemplates, allUsers] = await Promise.all([
      db
        .select()
        .from(eventTasks)
        .where(eq(eventTasks.eventId, ev.id))
        .orderBy(asc(eventTasks.sortOrder), asc(eventTasks.deadlineDate)),
      db.query.categories.findFirst({ where: (x, { eq: eqCol }) => eqCol(x.id, ev.categoryId) }),
      db.query.academicYears.findFirst({
        where: (x, { eq: eqCol }) => eqCol(x.id, ev.academicYearId),
      }),
      ev.picUserId
        ? db.query.users.findFirst({
            where: (x, { eq: eqCol }) => eqCol(x.id, ev.picUserId!),
            columns: { id: true, name: true, whatsapp: true, role: true },
          })
        : Promise.resolve(null),
      ev.packId
        ? db.query.templatePacks.findFirst({
            where: (x, { eq: eqCol }) => eqCol(x.id, ev.packId!),
          })
        : Promise.resolve(null),
      db.select().from(formats),
      db.select().from(templates),
      db.select({ id: users.id, name: users.name, whatsapp: users.whatsapp }).from(users),
    ]);

    const fmtMap = new Map(allFormats.map((x) => [x.id, x]));
    const tplMap = new Map(allTemplates.map((x) => [x.id, x]));
    const userMap = new Map(allUsers.map((x) => [x.id, x]));

    const tasks = tasksRaw.map((t) => {
      const fmt = t.formatId ? fmtMap.get(t.formatId) : undefined;
      const tpl = t.templateId ? tplMap.get(t.templateId) : undefined;
      const taskPic = t.picUserId ? userMap.get(t.picUserId) : undefined;
      const urgency = computeTaskUrgency(t.deadlineDate, t.status, todayWib);
      const fallbackSvg = tpl
        ? `/api/assets/seed-svg/${encodeURIComponent(tpl.coverFallbackSvgKey || tpl.code)}`
        : null;

      const waMessage = `Assalamu'alaikum Bapak/Ibu ${taskPic?.name ?? ""}, mohon pengingat tugas desain *${t.title}* untuk kegiatan *${ev.title}* (Deadline: ${formatWibDate(t.deadlineDate, "long")}). Silakan akses melalui SPENSADA HUB.`;

      return {
        ...t,
        formatName: fmt?.name ?? null,
        templateCode: tpl?.code ?? null,
        templateTitle: tpl?.title ?? null,
        templateSlug: tpl?.slug ?? null,
        templateCanvaUrl: tpl?.canvaUrl ?? null,
        templateThumbUrl: tpl?.coverAssetId
          ? `/api/assets/${tpl.coverAssetId}?variant=thumb`
          : fallbackSvg,
        picName: taskPic?.name ?? null,
        picWhatsapp: taskPic?.whatsapp ?? null,
        whatsappReminderUrl: buildWhatsappUrl(taskPic?.whatsapp, waMessage),
        ...urgency,
      };
    });

    const activeChecklist = tasks.filter((t) => t.status !== "cancelled");
    const doneTasks = activeChecklist.filter((t) => t.status === "done").length;

    return ok(c, {
      event: {
        ...ev,
        categoryName: cat?.name ?? "Kegiatan",
        academicYearName: year?.name ?? "2026/2027",
        picName: pic?.name ?? null,
        packTitle: pack?.title ?? null,
        packSlug: pack?.slug ?? null,
        totalTasks: activeChecklist.length,
        doneTasks,
        overdueTasks: activeChecklist.filter((t) => t.isOverdue).length,
        progressPct:
          activeChecklist.length > 0 ? Math.round((doneTasks / activeChecklist.length) * 100) : 0,
      },
      tasks,
    });
  })
  .post(
    "/",
    requireRole("coordinator", "super_admin"),
    validateJson(eventInputSchema),
    async (c) => {
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");
      const now = nowIsoUtc();

      const yearRow = await db.query.academicYears.findFirst({
        where: (y, { eq: eqCol }) => eqCol(y.id, body.academicYearId),
      });
      const yearShort = yearRow
        ? `${yearRow.startDate.slice(2, 4)}${yearRow.endDate.slice(2, 4)}`
        : "2627";

      const id = generateId();
      const code = await nextOfficialCode(db, `EVT-${yearShort}`);
      const slug = slugify(`${code}-${body.title}`);

      await db.insert(events).values({
        id,
        code,
        academicYearId: body.academicYearId,
        categoryId: body.categoryId,
        packId: body.packId ?? null,
        title: body.title,
        slug,
        description: body.description,
        location: body.location,
        startDate: body.startDate,
        endDate: body.endDate,
        priority: body.priority,
        picUserId: body.picUserId ?? null,
        isArchived: body.isArchived,
        createdBy: user.id,
        createdAt: now,
        updatedAt: now,
      });

      await upsertSearchIndex(c.env.DB, {
        entityType: "event",
        entityId: id,
        code,
        title: body.title,
        subtitle: `Kegiatan • ${body.startDate}`,
        tags: body.location,
        body: body.description,
      });

      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "event.create",
        entityType: "event",
        entityId: id,
        summary: `Menambahkan kegiatan ${code}: ${body.title}`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { id, code, slug }, undefined, 201);
    },
  )
  .patch(
    "/:id",
    requireRole("coordinator", "super_admin"),
    validateJson(eventInputSchema),
    async (c) => {
      const id = c.req.param("id");
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");

      const existing = await db.query.events.findFirst({
        where: (e, { eq: eqCol }) => eqCol(e.id, id),
      });
      if (!existing) return fail(c, 404, "EVENT_NOT_FOUND", "Kegiatan tidak ditemukan.");

      await db
        .update(events)
        .set({
          academicYearId: body.academicYearId,
          categoryId: body.categoryId,
          packId: body.packId ?? null,
          title: body.title,
          description: body.description,
          location: body.location,
          startDate: body.startDate,
          endDate: body.endDate,
          priority: body.priority,
          picUserId: body.picUserId ?? null,
          isArchived: body.isArchived,
          updatedAt: nowIsoUtc(),
        })
        .where(eq(events.id, id));

      await upsertSearchIndex(c.env.DB, {
        entityType: "event",
        entityId: id,
        code: existing.code,
        title: body.title,
        subtitle: `Kegiatan • ${body.startDate}`,
        tags: body.location,
        body: body.description,
      });

      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "event.update",
        entityType: "event",
        entityId: id,
        summary: `Memperbarui kegiatan ${existing.code}: ${body.title}`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { id, code: existing.code });
    },
  )
  .post("/:id/duplicate", requireRole("coordinator", "super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const user = c.get("user")!;
    const existing = await db.query.events.findFirst({
      where: (e, { eq: eqCol }) => eqCol(e.id, id),
    });
    if (!existing) return fail(c, 404, "EVENT_NOT_FOUND", "Kegiatan tidak ditemukan.");

    const now = nowIsoUtc();
    const newId = generateId();
    const code = await nextOfficialCode(db, "EVT-2627");
    const title = `${existing.title} (Salinan)`;
    const slug = slugify(`${code}-${title}`);

    await db.insert(events).values({
      ...existing,
      id: newId,
      code,
      title,
      slug,
      isArchived: false,
      createdBy: user.id,
      createdAt: now,
      updatedAt: now,
    });

    const existingTasks = await db.select().from(eventTasks).where(eq(eventTasks.eventId, id));
    for (const t of existingTasks) {
      await db.insert(eventTasks).values({
        id: generateId(),
        eventId: newId,
        title: t.title,
        formatId: t.formatId,
        templateId: t.templateId,
        picUserId: t.picUserId,
        deadlineDate: t.deadlineDate,
        status: "todo",
        notes: t.notes,
        submissionCanvaUrl: null,
        reviewNotes: null,
        reviewedBy: null,
        completedAt: null,
        publishedUrl: null,
        printStatusNotes: null,
        sortOrder: t.sortOrder,
        createdAt: now,
        updatedAt: now,
      });
    }

    await upsertSearchIndex(c.env.DB, {
      entityType: "event",
      entityId: newId,
      code,
      title,
      subtitle: `Kegiatan • ${existing.startDate}`,
      tags: existing.location,
      body: existing.description,
    });

    return ok(c, { id: newId, code, slug }, undefined, 201);
  })
  .post(
    "/:id/apply-pack",
    requireRole("coordinator", "super_admin"),
    validateJson(applyPackToEventSchema),
    async (c) => {
      const eventId = c.req.param("id");
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");

      const [ev, pack] = await Promise.all([
        db.query.events.findFirst({ where: (e, { eq: eqCol }) => eqCol(e.id, eventId) }),
        db.query.templatePacks.findFirst({ where: (p, { eq: eqCol }) => eqCol(p.id, body.packId) }),
      ]);

      if (!ev) return fail(c, 404, "EVENT_NOT_FOUND", "Kegiatan tidak ditemukan.");
      if (!pack) return fail(c, 404, "PACK_NOT_FOUND", "Template Pack tidak ditemukan.");

      const packItems = await db
        .select()
        .from(templatePackItems)
        .where(eq(templatePackItems.packId, pack.id))
        .orderBy(asc(templatePackItems.sortOrder));

      if (packItems.length === 0) {
        return fail(c, 400, "PACK_EMPTY", "Template Pack belum memiliki item template.");
      }

      const allTemplates = await db.select().from(templates);
      const tplMap = new Map(allTemplates.map((t) => [t.id, t]));
      const existingTasks = await db
        .select()
        .from(eventTasks)
        .where(eq(eventTasks.eventId, eventId));

      const deadlineDate = addDaysWib(ev.startDate, -body.daysBeforeEvent);
      const now = nowIsoUtc();
      const picId = body.defaultPicUserId ?? ev.picUserId ?? null;
      let sortBase = existingTasks.length;

      const createdTasks: Array<{ id: string; title: string }> = [];
      for (const item of packItems) {
        const tpl = tplMap.get(item.templateId);
        if (!tpl) continue;
        sortBase += 1;
        const taskId = generateId();
        const taskTitle = `${item.itemLabel} — ${ev.title}`;
        await db.insert(eventTasks).values({
          id: taskId,
          eventId: ev.id,
          title: taskTitle,
          formatId: tpl.formatId,
          templateId: tpl.id,
          picUserId: picId,
          deadlineDate,
          status: "todo",
          notes: `Dibuat otomatis dari ${pack.code} (${pack.title}).`,
          sortOrder: sortBase,
          createdAt: now,
          updatedAt: now,
        });

        await upsertSearchIndex(c.env.DB, {
          entityType: "task",
          entityId: taskId,
          code: ev.code,
          title: taskTitle,
          subtitle: `Tugas Desain • ${ev.title}`,
          tags: pack.title,
          body: tpl.title,
        });
        createdTasks.push({ id: taskId, title: taskTitle });
      }

      if (!ev.packId) {
        await db
          .update(events)
          .set({ packId: pack.id, updatedAt: now })
          .where(eq(events.id, ev.id));
      }

      if (picId && picId !== user.id) {
        await pushNotification(db, {
          userId: picId,
          type: "task_assigned",
          title: `${createdTasks.length} tugas desain baru (${ev.title})`,
          body: `Checklist desain dari "${pack.title}" telah ditetapkan kepada Anda.`,
          linkPath: `/events/${ev.slug}`,
        });
      }

      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "event.apply_pack",
        entityType: "event",
        entityId: ev.id,
        summary: `Menerapkan ${pack.code} ke ${ev.code} (+${createdTasks.length} checklist desain)`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { createdCount: createdTasks.length, tasks: createdTasks }, undefined, 201);
    },
  )
  .delete("/:id", requireRole("coordinator", "super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const existing = await db.query.events.findFirst({
      where: (e, { eq: eqCol }) => eqCol(e.id, id),
    });
    if (!existing) return fail(c, 404, "EVENT_NOT_FOUND", "Kegiatan tidak ditemukan.");

    const tasks = await db
      .select({ id: eventTasks.id })
      .from(eventTasks)
      .where(eq(eventTasks.eventId, id));
    await db.delete(events).where(eq(events.id, id));
    await removeSearchIndex(c.env.DB, "event", id);
    for (const t of tasks) {
      await removeSearchIndex(c.env.DB, "task", t.id);
    }

    return ok(c, { deleted: true });
  });
