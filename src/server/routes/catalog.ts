import { and, asc, desc, eq, gte, inArray, ne, sql } from "drizzle-orm";
import { Hono } from "hono";
import { generateId, slugify } from "../../shared/lib/ulid";
import { getTodayWib, nowIsoUtc } from "../../shared/lib/wib";
import {
  bulkImportTemplatesSchema,
  detectCanvaLinkType,
  templateInputSchema,
} from "../../shared/schemas";
import {
  categories,
  events,
  eventTasks,
  formats,
  templateFavorites,
  templatePackItems,
  templatePacks,
  templatePreviews,
  templates,
  templateVersions,
  themes,
} from "../db/schema";
import { fail, ok, recordAuditLog, validateJson } from "../lib/response";
import { requireAuth, requireRole } from "../middleware/auth";
import { nextOfficialCode } from "../services/counters";
import { deleteMediaAssetWithR2 } from "../services/r2";
import { querySearchFts, removeSearchIndex, upsertSearchIndex } from "../services/search";
import type { AppEnv } from "../types";

export interface EnrichedTemplate {
  id: string;
  code: string;
  title: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  subcategoryId: string | null;
  subcategoryName: string | null;
  formatId: string;
  formatName: string;
  formatSlug: string;
  themeId: string;
  themeName: string;
  themeSlug: string;
  themePrimaryHex: string;
  themeSecondaryHex: string;
  themeBgSoftHex: string;
  width: number;
  height: number;
  unit: string;
  orientation: string;
  ratio: string;
  mediaLabel: string;
  canvaUrl: string;
  canvaLinkType: string;
  coverUrl: string;
  thumbUrl: string;
  coverAssetId: string | null;
  description: string;
  tags: string[];
  printSpecs: string;
  captionTemplate: string;
  status: string;
  isFeatured: boolean;
  isRecommended: boolean;
  currentVersion: number;
  useCount: number;
  isFavorited: boolean;
  createdAt: string;
  updatedAt: string;
}

function parseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

async function hydrateTemplates(
  db: ReturnType<typeof import("../db/client").createDb>,
  userId: string,
  rows: Array<{
    id: string;
    code: string;
    title: string;
    slug: string;
    categoryId: string;
    subcategoryId: string | null;
    formatId: string;
    themeId: string;
    width: number;
    height: number;
    unit: string;
    orientation: string;
    ratio: string;
    mediaLabel: string;
    canvaUrl: string;
    canvaLinkType: string;
    coverAssetId: string | null;
    coverFallbackSvgKey: string | null;
    description: string;
    tagsJson: string;
    printSpecs: string;
    captionTemplate: string;
    status: string;
    isFeatured: boolean;
    isRecommended: boolean;
    currentVersion: number;
    useCount: number;
    createdAt: string;
    updatedAt: string;
  }>,
): Promise<EnrichedTemplate[]> {
  if (rows.length === 0) return [];

  const [allCats, allFormats, allThemes, userFavs] = await Promise.all([
    db.select().from(categories),
    db.select().from(formats),
    db.select().from(themes),
    db
      .select({ templateId: templateFavorites.templateId })
      .from(templateFavorites)
      .where(eq(templateFavorites.userId, userId)),
  ]);

  const catMap = new Map(allCats.map((c) => [c.id, c]));
  const fmtMap = new Map(allFormats.map((f) => [f.id, f]));
  const themeMap = new Map(allThemes.map((t) => [t.id, t]));
  const favSet = new Set(userFavs.map((f) => f.templateId));

  return rows.map((t) => {
    const cat = catMap.get(t.categoryId);
    const sub = t.subcategoryId ? catMap.get(t.subcategoryId) : undefined;
    const fmt = fmtMap.get(t.formatId);
    const th = themeMap.get(t.themeId);

    const fallbackSvg = `/api/assets/seed-svg/${encodeURIComponent(t.coverFallbackSvgKey || t.code)}`;
    const coverUrl = t.coverAssetId ? `/api/assets/${t.coverAssetId}` : fallbackSvg;
    const thumbUrl = t.coverAssetId ? `/api/assets/${t.coverAssetId}?variant=thumb` : fallbackSvg;

    return {
      id: t.id,
      code: t.code,
      title: t.title,
      slug: t.slug,
      categoryId: t.categoryId,
      categoryName: cat?.name ?? "Umum",
      categorySlug: cat?.slug ?? "umum",
      subcategoryId: t.subcategoryId,
      subcategoryName: sub?.name ?? null,
      formatId: t.formatId,
      formatName: fmt?.name ?? "Desain",
      formatSlug: fmt?.slug ?? "desain",
      themeId: t.themeId,
      themeName: th?.name ?? "Dawe Blue",
      themeSlug: th?.slug ?? "dawe-blue",
      themePrimaryHex: th?.primaryHex ?? "#0F2942",
      themeSecondaryHex: th?.secondaryHex ?? "#1D4ED8",
      themeBgSoftHex: th?.bgSoftHex ?? "#EFF6FF",
      width: t.width,
      height: t.height,
      unit: t.unit,
      orientation: t.orientation,
      ratio: t.ratio,
      mediaLabel: t.mediaLabel,
      canvaUrl: t.canvaUrl,
      canvaLinkType: t.canvaLinkType,
      coverUrl,
      thumbUrl,
      coverAssetId: t.coverAssetId,
      description: t.description,
      tags: parseTags(t.tagsJson),
      printSpecs: t.printSpecs,
      captionTemplate: t.captionTemplate,
      status: t.status,
      isFeatured: t.isFeatured,
      isRecommended: t.isRecommended,
      currentVersion: t.currentVersion,
      useCount: t.useCount,
      isFavorited: favSet.has(t.id),
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    };
  });
}

async function indexTemplateFts(
  db: ReturnType<typeof import("../db/client").createDb>,
  d1: D1Database,
  templateId: string,
): Promise<void> {
  const row = await db.query.templates.findFirst({
    where: (t, { eq: eqCol }) => eqCol(t.id, templateId),
  });
  if (!row) return;
  const [cat, sub, fmt, th] = await Promise.all([
    db.query.categories.findFirst({ where: (c, { eq: eqCol }) => eqCol(c.id, row.categoryId) }),
    row.subcategoryId
      ? db.query.categories.findFirst({
          where: (c, { eq: eqCol }) => eqCol(c.id, row.subcategoryId!),
        })
      : Promise.resolve(null),
    db.query.formats.findFirst({ where: (f, { eq: eqCol }) => eqCol(f.id, row.formatId) }),
    db.query.themes.findFirst({ where: (x, { eq: eqCol }) => eqCol(x.id, row.themeId) }),
  ]);

  await upsertSearchIndex(d1, {
    entityType: "template",
    entityId: row.id,
    code: row.code,
    title: row.title,
    subtitle: `${fmt?.name ?? ""} • ${cat?.name ?? ""}${sub ? ` / ${sub.name}` : ""} • ${th?.name ?? ""}`,
    tags: parseTags(row.tagsJson).join(" "),
    body: `${row.description} ${row.mediaLabel} ${row.printSpecs}`,
  });
}

export const catalogRoutes = new Hono<AppEnv>()
  .get("/home", requireAuth, async (c) => {
    const db = c.get("db");
    const user = c.get("user")!;
    const todayWib = getTodayWib();

    const [
      quickFormats,
      upcomingEventsRaw,
      featuredRaw,
      popularRaw,
      recentRaw,
      allCategories,
      allThemes,
      activeTasksRows,
      allTemplatesCounts,
    ] = await Promise.all([
      db
        .select()
        .from(formats)
        .where(eq(formats.isQuickAction, true))
        .orderBy(asc(formats.sortOrder))
        .limit(10),
      db
        .select()
        .from(events)
        .where(and(eq(events.isArchived, false), gte(events.endDate, todayWib)))
        .orderBy(asc(events.startDate))
        .limit(5),
      db
        .select()
        .from(templates)
        .where(and(ne(templates.status, "archived"), eq(templates.isFeatured, true)))
        .orderBy(desc(templates.useCount), desc(templates.updatedAt))
        .limit(8),
      db
        .select()
        .from(templates)
        .where(ne(templates.status, "archived"))
        .orderBy(desc(templates.useCount), desc(templates.createdAt))
        .limit(8),
      db
        .select()
        .from(templates)
        .where(ne(templates.status, "archived"))
        .orderBy(desc(templates.createdAt))
        .limit(8),
      db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(asc(categories.sortOrder)),
      db.select().from(themes).where(eq(themes.isActive, true)).orderBy(asc(themes.sortOrder)),
      db
        .select({ id: eventTasks.id })
        .from(eventTasks)
        .where(
          and(
            eq(eventTasks.picUserId, user.id),
            inArray(eventTasks.status, ["todo", "in_progress", "in_review"]),
          ),
        ),
      db
        .select({ categoryId: templates.categoryId })
        .from(templates)
        .where(ne(templates.status, "archived")),
    ]);

    const catCounts = new Map<string, number>();
    for (const t of allTemplatesCounts) {
      catCounts.set(t.categoryId, (catCounts.get(t.categoryId) ?? 0) + 1);
    }
    const parentCategories = allCategories
      .filter((cat) => !cat.parentId)
      .map((cat) => ({
        ...cat,
        templateCount: catCounts.get(cat.id) ?? 0,
      }));

    // Hydrate events progress
    const upcomingIds = upcomingEventsRaw.map((e) => e.id);
    const upcomingTasks =
      upcomingIds.length > 0
        ? await db
            .select({
              eventId: eventTasks.eventId,
              status: eventTasks.status,
            })
            .from(eventTasks)
            .where(inArray(eventTasks.eventId, upcomingIds))
        : [];

    const upcomingEvents = upcomingEventsRaw.map((ev) => {
      const evTasks = upcomingTasks.filter((t) => t.eventId === ev.id && t.status !== "cancelled");
      const done = evTasks.filter((t) => t.status === "done").length;
      const cat = allCategories.find((x) => x.id === ev.categoryId);
      return {
        ...ev,
        categoryName: cat?.name ?? "Kegiatan",
        totalTasks: evTasks.length,
        doneTasks: done,
        progressPct: evTasks.length > 0 ? Math.round((done / evTasks.length) * 100) : 0,
      };
    });

    const [featuredTemplates, popularTemplates, recentTemplates] = await Promise.all([
      hydrateTemplates(db, user.id, featuredRaw),
      hydrateTemplates(db, user.id, popularRaw),
      hydrateTemplates(db, user.id, recentRaw),
    ]);

    return ok(c, {
      quickFormats,
      upcomingEvents,
      featuredTemplates,
      popularTemplates,
      recentTemplates,
      categories: parentCategories,
      themes: allThemes,
      myActiveTaskCount: activeTasksRows.length,
    });
  })
  .get("/", requireAuth, async (c) => {
    const db = c.get("db");
    const user = c.get("user")!;
    const q = c.req.query("q")?.trim() ?? "";
    const categoryParam = c.req.query("category")?.trim() ?? "";
    const subcategoryParam = c.req.query("subcategory")?.trim() ?? "";
    const formatParam = c.req.query("format")?.trim() ?? "";
    const themeParam = c.req.query("theme")?.trim() ?? "";
    const orientationParam = c.req.query("orientation")?.trim() ?? "";
    const statusParam = c.req.query("status")?.trim() ?? "";
    const tagParam = c.req.query("tag")?.trim().toLowerCase() ?? "";
    const packParam = c.req.query("pack")?.trim() ?? "";
    const favoritesOnly = c.req.query("favorites") === "1";
    const includeArchived = c.req.query("includeArchived") === "1";
    const sort = c.req.query("sort") ?? "featured";
    const page = Math.max(1, Number.parseInt(c.req.query("page") ?? "1", 10) || 1);
    const pageSize = Math.min(
      60,
      Math.max(1, Number.parseInt(c.req.query("pageSize") ?? "24", 10) || 24),
    );

    let ftsIds: Set<string> | null = null;
    if (q) {
      const hits = await querySearchFts(c.env.DB, q, "template", 120);
      ftsIds = new Set(hits.map((h) => h.entityId));
    }

    const [allCats, allFormats, allThemes, allTemplates, favRows, packItems] = await Promise.all([
      db.select().from(categories),
      db.select().from(formats),
      db.select().from(themes),
      db.select().from(templates),
      favoritesOnly
        ? db
            .select({ templateId: templateFavorites.templateId })
            .from(templateFavorites)
            .where(eq(templateFavorites.userId, user.id))
        : Promise.resolve([]),
      packParam
        ? db
            .select({ templateId: templatePackItems.templateId })
            .from(templatePackItems)
            .innerJoin(templatePacks, eq(templatePackItems.packId, templatePacks.id))
            .where(sql`${templatePacks.id} = ${packParam} OR ${templatePacks.slug} = ${packParam}`)
        : Promise.resolve([]),
    ]);

    const catByIdOrSlug = new Map<string, string>();
    for (const item of allCats) {
      catByIdOrSlug.set(item.id, item.id);
      catByIdOrSlug.set(item.slug, item.id);
    }
    const fmtByIdOrSlug = new Map<string, string>();
    for (const item of allFormats) {
      fmtByIdOrSlug.set(item.id, item.id);
      fmtByIdOrSlug.set(item.slug, item.id);
    }
    const themeByIdOrSlug = new Map<string, string>();
    for (const item of allThemes) {
      themeByIdOrSlug.set(item.id, item.id);
      themeByIdOrSlug.set(item.slug, item.id);
    }

    const favIdSet = new Set(favRows.map((f) => f.templateId));
    const packIdSet = new Set(packItems.map((p) => p.templateId));

    const targetCategoryId = categoryParam
      ? (catByIdOrSlug.get(categoryParam) ?? "__none__")
      : null;
    const targetSubId = subcategoryParam
      ? (catByIdOrSlug.get(subcategoryParam) ?? "__none__")
      : null;
    const targetFormatId = formatParam ? (fmtByIdOrSlug.get(formatParam) ?? "__none__") : null;
    const targetThemeId = themeParam ? (themeByIdOrSlug.get(themeParam) ?? "__none__") : null;

    const filtered = allTemplates.filter((t) => {
      if (!includeArchived && !statusParam && t.status === "archived") return false;
      if (statusParam && t.status !== statusParam) return false;
      if (targetCategoryId && t.categoryId !== targetCategoryId) return false;
      if (targetSubId && t.subcategoryId !== targetSubId) return false;
      if (targetFormatId && t.formatId !== targetFormatId) return false;
      if (targetThemeId && t.themeId !== targetThemeId) return false;
      if (orientationParam && t.orientation !== orientationParam) return false;
      if (favoritesOnly && !favIdSet.has(t.id)) return false;
      if (packParam && !packIdSet.has(t.id)) return false;
      if (tagParam) {
        const tags = parseTags(t.tagsJson).map((x) => x.toLowerCase());
        if (!tags.some((tag) => tag.includes(tagParam))) return false;
      }
      if (ftsIds) {
        if (!ftsIds.has(t.id)) {
          const lowerQ = q.toLowerCase();
          const inBasic =
            t.code.toLowerCase().includes(lowerQ) ||
            t.title.toLowerCase().includes(lowerQ) ||
            t.description.toLowerCase().includes(lowerQ);
          if (!inBasic) return false;
        }
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sort === "popular")
        return b.useCount - a.useCount || b.updatedAt.localeCompare(a.updatedAt);
      if (sort === "recent") return b.createdAt.localeCompare(a.createdAt);
      if (sort === "title") return a.title.localeCompare(b.title, "id");
      // default: featured & recommended first, then useCount
      const scoreA = (a.isFeatured ? 4 : 0) + (a.isRecommended ? 2 : 0);
      const scoreB = (b.isFeatured ? 4 : 0) + (b.isRecommended ? 2 : 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.useCount - a.useCount || b.updatedAt.localeCompare(a.updatedAt);
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const offset = (page - 1) * pageSize;
    const slice = filtered.slice(offset, offset + pageSize);
    const hydrated = await hydrateTemplates(db, user.id, slice);

    return ok(c, hydrated, { page, pageSize, total, totalPages });
  })
  .get("/:idOrSlug", requireAuth, async (c) => {
    const idOrSlug = c.req.param("idOrSlug");
    const db = c.get("db");
    const user = c.get("user")!;

    const rows = await db
      .select()
      .from(templates)
      .where(
        sql`${templates.id} = ${idOrSlug} OR ${templates.slug} = ${idOrSlug} OR ${templates.code} = ${idOrSlug.toUpperCase()}`,
      )
      .limit(1);

    const tpl = rows[0];
    if (!tpl) {
      return fail(c, 404, "TEMPLATE_NOT_FOUND", "Template desain tidak ditemukan.");
    }

    const [hydratedList, slides, versions, relatedRaw, packLinks] = await Promise.all([
      hydrateTemplates(db, user.id, [tpl]),
      db
        .select()
        .from(templatePreviews)
        .where(eq(templatePreviews.templateId, tpl.id))
        .orderBy(asc(templatePreviews.sortOrder)),
      db
        .select()
        .from(templateVersions)
        .where(eq(templateVersions.templateId, tpl.id))
        .orderBy(desc(templateVersions.versionNumber)),
      db
        .select()
        .from(templates)
        .where(
          and(
            eq(templates.categoryId, tpl.categoryId),
            ne(templates.id, tpl.id),
            ne(templates.status, "archived"),
          ),
        )
        .orderBy(desc(templates.useCount))
        .limit(4),
      db
        .select({
          packId: templatePacks.id,
          packCode: templatePacks.code,
          packTitle: templatePacks.title,
          packSlug: templatePacks.slug,
        })
        .from(templatePackItems)
        .innerJoin(templatePacks, eq(templatePackItems.packId, templatePacks.id))
        .where(eq(templatePackItems.templateId, tpl.id)),
    ]);

    const item = hydratedList[0]!;
    const related = await hydrateTemplates(db, user.id, relatedRaw);

    const gallery = [
      {
        id: "cover",
        assetId: tpl.coverAssetId,
        url: item.coverUrl,
        thumbUrl: item.thumbUrl,
        caption: `${tpl.title} (Utama)`,
      },
      ...slides.map((s) => ({
        id: s.id,
        assetId: s.assetId,
        url: `/api/assets/${s.assetId}`,
        thumbUrl: `/api/assets/${s.assetId}?variant=thumb`,
        caption: s.caption || "Slide tambahan",
      })),
    ];

    return ok(c, {
      template: item,
      gallery,
      versions: versions.map((v) => ({
        ...v,
        previewUrl: v.coverAssetId ? `/api/assets/${v.coverAssetId}?variant=thumb` : null,
      })),
      packs: packLinks,
      related,
    });
  })
  .post("/:id/open-canva", requireAuth, async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const rows = await db
      .select({ id: templates.id, canvaUrl: templates.canvaUrl })
      .from(templates)
      .where(eq(templates.id, id))
      .limit(1);
    const tpl = rows[0];
    if (!tpl) return fail(c, 404, "TEMPLATE_NOT_FOUND", "Template tidak ditemukan.");

    await db
      .update(templates)
      .set({ useCount: sql`${templates.useCount} + 1` })
      .where(eq(templates.id, id));

    return ok(c, { canvaUrl: tpl.canvaUrl });
  })
  .post("/:id/favorite", requireAuth, async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const user = c.get("user")!;

    const existing = await db
      .select()
      .from(templateFavorites)
      .where(and(eq(templateFavorites.userId, user.id), eq(templateFavorites.templateId, id)))
      .limit(1);

    if (existing[0]) {
      await db
        .delete(templateFavorites)
        .where(and(eq(templateFavorites.userId, user.id), eq(templateFavorites.templateId, id)));
      return ok(c, { isFavorited: false });
    }

    await db.insert(templateFavorites).values({
      userId: user.id,
      templateId: id,
      createdAt: nowIsoUtc(),
    });
    return ok(c, { isFavorited: true });
  })
  .post(
    "/",
    requireRole("coordinator", "super_admin"),
    validateJson(templateInputSchema),
    async (c) => {
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");
      const now = nowIsoUtc();

      const id = generateId();
      const code = await nextOfficialCode(db, "TPL-DAWE");
      const slug = slugify(`${code}-${body.title}`);

      await db.insert(templates).values({
        id,
        code,
        title: body.title,
        slug,
        categoryId: body.categoryId,
        subcategoryId: body.subcategoryId ?? null,
        formatId: body.formatId,
        themeId: body.themeId,
        width: body.width,
        height: body.height,
        unit: body.unit,
        orientation: body.orientation,
        ratio: body.ratio,
        mediaLabel: body.mediaLabel,
        canvaUrl: body.canvaUrl,
        canvaLinkType: detectCanvaLinkType(body.canvaUrl),
        coverAssetId: body.coverAssetId ?? null,
        coverFallbackSvgKey: code,
        description: body.description,
        tagsJson: JSON.stringify(body.tags),
        printSpecs: body.printSpecs,
        captionTemplate: body.captionTemplate,
        status: body.status,
        isFeatured: body.isFeatured,
        isRecommended: body.isRecommended,
        currentVersion: 1,
        useCount: 0,
        createdBy: user.id,
        createdAt: now,
        updatedAt: now,
      });

      for (let i = 0; i < body.slides.length; i++) {
        const slide = body.slides[i]!;
        await db.insert(templatePreviews).values({
          id: generateId(),
          templateId: id,
          assetId: slide.assetId,
          caption: slide.caption,
          sortOrder: i + 1,
        });
      }

      await db.insert(templateVersions).values({
        id: generateId(),
        templateId: id,
        versionNumber: 1,
        versionLabel: body.versionLabel || "v1.0",
        canvaUrl: body.canvaUrl,
        coverAssetId: body.coverAssetId ?? null,
        changelog: body.versionChangelog || "Template dibuat.",
        createdBy: user.id,
        createdAt: now,
      });

      await indexTemplateFts(db, c.env.DB, id);
      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "template.create",
        entityType: "template",
        entityId: id,
        summary: `Menambahkan template ${code}: ${body.title}`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { id, code, slug }, undefined, 201);
    },
  )
  .patch(
    "/:id",
    requireRole("coordinator", "super_admin"),
    validateJson(templateInputSchema),
    async (c) => {
      const id = c.req.param("id");
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");

      const existing = await db.query.templates.findFirst({
        where: (t, { eq: eqCol }) => eqCol(t.id, id),
      });
      if (!existing) return fail(c, 404, "TEMPLATE_NOT_FOUND", "Template tidak ditemukan.");

      const now = nowIsoUtc();
      const oldCoverAssetId = existing.coverAssetId;
      const oldSlides = await db
        .select()
        .from(templatePreviews)
        .where(eq(templatePreviews.templateId, id));

      let nextVersion = existing.currentVersion;
      if (body.createNewVersion) {
        nextVersion += 1;
        await db.insert(templateVersions).values({
          id: generateId(),
          templateId: id,
          versionNumber: nextVersion,
          versionLabel: body.versionLabel || `v${nextVersion}.0`,
          canvaUrl: body.canvaUrl,
          coverAssetId: body.coverAssetId ?? null,
          changelog: body.versionChangelog || "Pembaruan desain tahunan.",
          createdBy: user.id,
          createdAt: now,
        });
      }

      await db
        .update(templates)
        .set({
          title: body.title,
          categoryId: body.categoryId,
          subcategoryId: body.subcategoryId ?? null,
          formatId: body.formatId,
          themeId: body.themeId,
          width: body.width,
          height: body.height,
          unit: body.unit,
          orientation: body.orientation,
          ratio: body.ratio,
          mediaLabel: body.mediaLabel,
          canvaUrl: body.canvaUrl,
          canvaLinkType: detectCanvaLinkType(body.canvaUrl),
          coverAssetId: body.coverAssetId ?? null,
          description: body.description,
          tagsJson: JSON.stringify(body.tags),
          printSpecs: body.printSpecs,
          captionTemplate: body.captionTemplate,
          status: body.status,
          isFeatured: body.isFeatured,
          isRecommended: body.isRecommended,
          currentVersion: nextVersion,
          updatedAt: now,
        })
        .where(eq(templates.id, id));

      // Replace additional slide previews and clean up orphaned R2 objects if no version references them
      await db.delete(templatePreviews).where(eq(templatePreviews.templateId, id));
      for (let i = 0; i < body.slides.length; i++) {
        const slide = body.slides[i]!;
        await db.insert(templatePreviews).values({
          id: generateId(),
          templateId: id,
          assetId: slide.assetId,
          caption: slide.caption,
          sortOrder: i + 1,
        });
      }

      const newSlideIds = new Set(body.slides.map((s) => s.assetId));
      for (const oldSlide of oldSlides) {
        if (!newSlideIds.has(oldSlide.assetId) && oldSlide.assetId !== body.coverAssetId) {
          await deleteMediaAssetWithR2(db, c.env.BUCKET, oldSlide.assetId);
        }
      }

      if (oldCoverAssetId && oldCoverAssetId !== body.coverAssetId && !body.createNewVersion) {
        // Check if old cover is still referenced by templateVersions
        const refVersions = await db
          .select({ id: templateVersions.id })
          .from(templateVersions)
          .where(eq(templateVersions.coverAssetId, oldCoverAssetId))
          .limit(1);
        if (refVersions.length === 0) {
          await deleteMediaAssetWithR2(db, c.env.BUCKET, oldCoverAssetId);
        }
      }

      await indexTemplateFts(db, c.env.DB, id);
      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "template.update",
        entityType: "template",
        entityId: id,
        summary: `Memperbarui template ${existing.code}: ${body.title}`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { id, code: existing.code, currentVersion: nextVersion });
    },
  )
  .post("/:id/duplicate", requireRole("coordinator", "super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const user = c.get("user")!;
    const existing = await db.query.templates.findFirst({
      where: (t, { eq: eqCol }) => eqCol(t.id, id),
    });
    if (!existing) return fail(c, 404, "TEMPLATE_NOT_FOUND", "Template tidak ditemukan.");

    const now = nowIsoUtc();
    const newId = generateId();
    const code = await nextOfficialCode(db, "TPL-DAWE");
    const title = `${existing.title} (Salinan)`;
    const slug = slugify(`${code}-${title}`);

    await db.insert(templates).values({
      ...existing,
      id: newId,
      code,
      title,
      slug,
      coverAssetId: null,
      coverFallbackSvgKey: code,
      currentVersion: 1,
      useCount: 0,
      isFeatured: false,
      createdBy: user.id,
      createdAt: now,
      updatedAt: now,
    });

    await indexTemplateFts(db, c.env.DB, newId);
    return ok(c, { id: newId, code, slug }, undefined, 201);
  })
  .post("/:id/archive", requireRole("coordinator", "super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const existing = await db.query.templates.findFirst({
      where: (t, { eq: eqCol }) => eqCol(t.id, id),
    });
    if (!existing) return fail(c, 404, "TEMPLATE_NOT_FOUND", "Template tidak ditemukan.");

    const nextStatus = existing.status === "archived" ? "official" : "archived";
    await db
      .update(templates)
      .set({ status: nextStatus, updatedAt: nowIsoUtc() })
      .where(eq(templates.id, id));
    return ok(c, { id, status: nextStatus });
  })
  .delete("/:id", requireRole("coordinator", "super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const user = c.get("user")!;

    const existing = await db.query.templates.findFirst({
      where: (t, { eq: eqCol }) => eqCol(t.id, id),
    });
    if (!existing) return fail(c, 404, "TEMPLATE_NOT_FOUND", "Template tidak ditemukan.");

    const [slides, versions] = await Promise.all([
      db.select().from(templatePreviews).where(eq(templatePreviews.templateId, id)),
      db.select().from(templateVersions).where(eq(templateVersions.templateId, id)),
    ]);

    const assetIds = new Set<string>();
    if (existing.coverAssetId) assetIds.add(existing.coverAssetId);
    for (const s of slides) assetIds.add(s.assetId);
    for (const v of versions) if (v.coverAssetId) assetIds.add(v.coverAssetId);

    await db.delete(templates).where(eq(templates.id, id));
    for (const assetId of assetIds) {
      await deleteMediaAssetWithR2(db, c.env.BUCKET, assetId);
    }

    await removeSearchIndex(c.env.DB, "template", id);
    await recordAuditLog(db, {
      actorUserId: user.id,
      action: "template.delete",
      entityType: "template",
      entityId: id,
      summary: `Menghapus permanen template ${existing.code}: ${existing.title}`,
      ipAddress: c.get("clientIp"),
    });

    return ok(c, { deleted: true });
  })
  .post(
    "/import-csv",
    requireRole("coordinator", "super_admin"),
    validateJson(bulkImportTemplatesSchema),
    async (c) => {
      const db = c.get("db");
      const user = c.get("user")!;
      const { rows } = c.req.valid("json");

      const [allCats, allFormats, allThemes] = await Promise.all([
        db.select().from(categories),
        db.select().from(formats),
        db.select().from(themes),
      ]);

      const parentCats = allCats.filter((cat) => !cat.parentId);
      const fallbackCat = parentCats[0];
      const fallbackFmt = allFormats[0];
      const fallbackTheme = allThemes[0];
      if (!fallbackCat || !fallbackFmt || !fallbackTheme) {
        return fail(
          c,
          400,
          "MASTER_DATA_EMPTY",
          "Master data kategori/format/tema belum tersedia.",
        );
      }

      const created: Array<{ id: string; code: string; title: string }> = [];
      const now = nowIsoUtc();

      for (const row of rows) {
        const catLower = row.category.trim().toLowerCase();
        const cat =
          parentCats.find(
            (x) =>
              x.name.toLowerCase() === catLower ||
              x.slug.toLowerCase() === catLower ||
              x.name.toLowerCase().includes(catLower),
          ) ?? fallbackCat;

        const subLower = row.subcategory.trim().toLowerCase();
        const sub = subLower
          ? allCats.find(
              (x) =>
                x.parentId === cat.id &&
                (x.name.toLowerCase() === subLower || x.name.toLowerCase().includes(subLower)),
            )
          : undefined;

        const fmtLower = row.format.trim().toLowerCase();
        const fmt =
          allFormats.find(
            (x) =>
              x.name.toLowerCase() === fmtLower ||
              x.slug.toLowerCase() === fmtLower ||
              x.name.toLowerCase().includes(fmtLower),
          ) ?? fallbackFmt;

        const thLower = row.theme.trim().toLowerCase();
        const th =
          allThemes.find(
            (x) =>
              x.name.toLowerCase() === thLower ||
              x.slug.toLowerCase() === thLower ||
              x.name.toLowerCase().includes(thLower),
          ) ?? fallbackTheme;

        const id = generateId();
        const code = await nextOfficialCode(db, "TPL-DAWE");
        const slug = slugify(`${code}-${row.title}`);
        const tags = row.tags
          .split(/[;,]/)
          .map((t) => t.trim())
          .filter(Boolean);

        await db.insert(templates).values({
          id,
          code,
          title: row.title,
          slug,
          categoryId: cat.id,
          subcategoryId: sub?.id ?? null,
          formatId: fmt.id,
          themeId: th.id,
          width: row.width ?? fmt.defaultWidth,
          height: row.height ?? fmt.defaultHeight,
          unit: row.unit ?? fmt.defaultUnit,
          orientation: row.orientation ?? fmt.defaultOrientation,
          ratio: row.ratio ?? fmt.defaultRatio,
          mediaLabel: fmt.mediaType,
          canvaUrl: row.canvaUrl,
          canvaLinkType: detectCanvaLinkType(row.canvaUrl),
          coverAssetId: null,
          coverFallbackSvgKey: code,
          description: row.description,
          tagsJson: JSON.stringify(tags),
          printSpecs: row.printSpecs || fmt.printGuideline,
          captionTemplate: row.captionTemplate,
          status: row.status,
          isFeatured: false,
          isRecommended: false,
          currentVersion: 1,
          useCount: 0,
          createdBy: user.id,
          createdAt: now,
          updatedAt: now,
        });

        await db.insert(templateVersions).values({
          id: generateId(),
          templateId: id,
          versionNumber: 1,
          versionLabel: "v1.0 (Import CSV)",
          canvaUrl: row.canvaUrl,
          coverAssetId: null,
          changelog: "Diimpor massal melalui CSV Admin.",
          createdBy: user.id,
          createdAt: now,
        });

        await indexTemplateFts(db, c.env.DB, id);
        created.push({ id, code, title: row.title });
      }

      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "template.import_csv",
        entityType: "template",
        entityId: "bulk",
        summary: `Mengimpor ${created.length} template Canva via CSV`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { importedCount: created.length, items: created }, undefined, 201);
    },
  );
