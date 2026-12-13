import { asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { generateId, slugify } from "../../shared/lib/ulid";
import { nowIsoUtc } from "../../shared/lib/wib";
import {
  academicYearSchema,
  categorySchema,
  duplicateCalendarSchema,
  formatSchema,
  themeSchema,
} from "../../shared/schemas";
import { academicYears, categories, events, eventTasks, formats, themes } from "../db/schema";
import { fail, ok, recordAuditLog, validateJson } from "../lib/response";
import { requireAuth, requireRole } from "../middleware/auth";
import { nextOfficialCode } from "../services/counters";
import { rebuildSearchFts } from "../services/search";
import type { AppEnv } from "../types";

function shiftYearDate(isoDate: string, yearShift: number): string {
  const [yStr, mStr, dStr] = isoDate.split("-");
  const newYear = Number(yStr) + yearShift;
  // Handle Feb 29 safely
  const m = Number(mStr);
  const d = Number(dStr);
  const dt = new Date(Date.UTC(newYear, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) {
    return `${newYear}-02-28`;
  }
  return `${String(newYear).padStart(4, "0")}-${mStr}-${dStr}`;
}

export const taxonomiesRoutes = new Hono<AppEnv>()
  .get("/", requireAuth, async (c) => {
    const db = c.get("db");
    const [years, cats, themeList, formatList] = await Promise.all([
      db.select().from(academicYears).orderBy(asc(academicYears.startDate)),
      db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name)),
      db.select().from(themes).orderBy(asc(themes.sortOrder), asc(themes.name)),
      db.select().from(formats).orderBy(asc(formats.sortOrder), asc(formats.name)),
    ]);

    return ok(c, {
      academicYears: years,
      categories: cats,
      themes: themeList,
      formats: formatList,
    });
  })
  // Academic Years
  .post(
    "/academic-years",
    requireRole("coordinator", "super_admin"),
    validateJson(academicYearSchema),
    async (c) => {
      const db = c.get("db");
      const body = c.req.valid("json");
      const id = generateId();

      if (body.isActive) {
        await db.update(academicYears).set({ isActive: false });
      }

      await db.insert(academicYears).values({
        id,
        name: body.name,
        startDate: body.startDate,
        endDate: body.endDate,
        isActive: body.isActive,
        createdAt: nowIsoUtc(),
      });

      return ok(c, { id, ...body }, undefined, 201);
    },
  )
  .patch("/academic-years/:id/activate", requireRole("coordinator", "super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const exists = await db.query.academicYears.findFirst({
      where: (t, { eq: eqCol }) => eqCol(t.id, id),
    });
    if (!exists) return fail(c, 404, "NOT_FOUND", "Tahun ajaran tidak ditemukan.");

    await db.update(academicYears).set({ isActive: false });
    await db.update(academicYears).set({ isActive: true }).where(eq(academicYears.id, id));
    return ok(c, { id, isActive: true });
  })
  .post(
    "/academic-years/:id/duplicate-calendar",
    requireRole("coordinator", "super_admin"),
    validateJson(duplicateCalendarSchema),
    async (c) => {
      const sourceYearId = c.req.param("id");
      const body = c.req.valid("json");
      const db = c.get("db");
      const user = c.get("user")!;

      const sourceYear = await db.query.academicYears.findFirst({
        where: (t, { eq: eqCol }) => eqCol(t.id, sourceYearId),
      });
      if (!sourceYear) {
        return fail(c, 404, "NOT_FOUND", "Tahun ajaran sumber tidak ditemukan.");
      }

      if (body.activateTarget) {
        await db.update(academicYears).set({ isActive: false });
      }

      const now = nowIsoUtc();
      const targetYearId = generateId();
      await db.insert(academicYears).values({
        id: targetYearId,
        name: body.targetName,
        startDate: body.targetStartDate,
        endDate: body.targetEndDate,
        isActive: body.activateTarget,
        createdAt: now,
      });

      const sourceEvents = await db
        .select()
        .from(events)
        .where(eq(events.academicYearId, sourceYearId));

      const yearCodeDigits = body.targetName.replace(/[^0-9]/g, "").slice(2, 6) || "NEXT";
      const eventPrefix = `EVT-${yearCodeDigits.slice(0, 2)}${body.targetEndDate.slice(2, 4)}`;
      let copiedEvents = 0;
      let copiedTasks = 0;

      for (const ev of sourceEvents) {
        if (ev.isArchived) continue;
        const newEventId = generateId();
        const code = await nextOfficialCode(db, eventPrefix);
        await db.insert(events).values({
          id: newEventId,
          code,
          academicYearId: targetYearId,
          categoryId: ev.categoryId,
          packId: ev.packId,
          title: ev.title,
          slug: slugify(`${code}-${ev.title}`),
          description: ev.description,
          location: ev.location,
          startDate: shiftYearDate(ev.startDate, body.yearShift),
          endDate: shiftYearDate(ev.endDate, body.yearShift),
          priority: ev.priority,
          picUserId: ev.picUserId,
          isArchived: false,
          createdBy: user.id,
          createdAt: now,
          updatedAt: now,
        });
        copiedEvents++;

        if (body.includeTaskBlueprints) {
          const tasks = await db.select().from(eventTasks).where(eq(eventTasks.eventId, ev.id));

          for (const t of tasks) {
            await db.insert(eventTasks).values({
              id: generateId(),
              eventId: newEventId,
              title: t.title,
              formatId: t.formatId,
              templateId: t.templateId,
              picUserId: t.picUserId,
              deadlineDate: shiftYearDate(t.deadlineDate, body.yearShift),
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
            copiedTasks++;
          }
        }
      }

      await rebuildSearchFts(c.env.DB);
      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "academic_year.duplicate_calendar",
        entityType: "academic_year",
        entityId: targetYearId,
        summary: `Menduplikasi kerangka kalender ${sourceYear.name} ke ${body.targetName} (${copiedEvents} kegiatan, ${copiedTasks} tugas)`,
        ipAddress: c.get("clientIp"),
      });

      return ok(
        c,
        {
          academicYearId: targetYearId,
          name: body.targetName,
          copiedEvents,
          copiedTasks,
        },
        undefined,
        201,
      );
    },
  )
  // Categories
  .post(
    "/categories",
    requireRole("coordinator", "super_admin"),
    validateJson(categorySchema),
    async (c) => {
      const db = c.get("db");
      const body = c.req.valid("json");
      const id = generateId();
      const baseSlug = slugify(body.name);
      const slug = `${baseSlug}-${id.slice(-4).toLowerCase()}`;

      await db.insert(categories).values({
        id,
        parentId: body.parentId ?? null,
        codeNum: body.codeNum,
        name: body.name,
        slug,
        description: body.description,
        icon: body.icon,
        sortOrder: body.sortOrder,
        isActive: body.isActive,
      });

      return ok(c, { id, slug, ...body }, undefined, 201);
    },
  )
  .patch(
    "/categories/:id",
    requireRole("coordinator", "super_admin"),
    validateJson(categorySchema.partial()),
    async (c) => {
      const id = c.req.param("id");
      const body = c.req.valid("json");
      const db = c.get("db");
      await db.update(categories).set(body).where(eq(categories.id, id));
      return ok(c, { id, updated: true });
    },
  )
  .delete("/categories/:id", requireRole("super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    try {
      await db.delete(categories).where(eq(categories.id, id));
      return ok(c, { deleted: true });
    } catch {
      return fail(
        c,
        409,
        "CATEGORY_IN_USE",
        "Kategori masih dipakai oleh template atau kegiatan. Nonaktifkan saja jika tidak lagi digunakan.",
      );
    }
  })
  // Themes
  .post(
    "/themes",
    requireRole("coordinator", "super_admin"),
    validateJson(themeSchema),
    async (c) => {
      const db = c.get("db");
      const body = c.req.valid("json");
      const id = generateId();
      const slug = `${slugify(body.name)}-${id.slice(-4).toLowerCase()}`;
      await db.insert(themes).values({ id, slug, ...body });
      return ok(c, { id, slug, ...body }, undefined, 201);
    },
  )
  .patch(
    "/themes/:id",
    requireRole("coordinator", "super_admin"),
    validateJson(themeSchema.partial()),
    async (c) => {
      const id = c.req.param("id");
      const body = c.req.valid("json");
      const db = c.get("db");
      await db.update(themes).set(body).where(eq(themes.id, id));
      return ok(c, { id, updated: true });
    },
  )
  .delete("/themes/:id", requireRole("super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    try {
      await db.delete(themes).where(eq(themes.id, id));
      return ok(c, { deleted: true });
    } catch {
      return fail(c, 409, "THEME_IN_USE", "Tema warna masih digunakan oleh template.");
    }
  })
  // Formats
  .post(
    "/formats",
    requireRole("coordinator", "super_admin"),
    validateJson(formatSchema),
    async (c) => {
      const db = c.get("db");
      const body = c.req.valid("json");
      const id = generateId();
      const slug = `${slugify(body.name)}-${id.slice(-4).toLowerCase()}`;
      await db.insert(formats).values({ id, slug, ...body });
      return ok(c, { id, slug, ...body }, undefined, 201);
    },
  )
  .patch(
    "/formats/:id",
    requireRole("coordinator", "super_admin"),
    validateJson(formatSchema.partial()),
    async (c) => {
      const id = c.req.param("id");
      const body = c.req.valid("json");
      const db = c.get("db");
      await db.update(formats).set(body).where(eq(formats.id, id));
      return ok(c, { id, updated: true });
    },
  )
  .delete("/formats/:id", requireRole("super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    try {
      await db.delete(formats).where(eq(formats.id, id));
      return ok(c, { deleted: true });
    } catch {
      return fail(c, 409, "FORMAT_IN_USE", "Format ukuran masih digunakan oleh template.");
    }
  });
