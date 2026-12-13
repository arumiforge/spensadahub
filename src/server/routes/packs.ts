import { asc, desc, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { generateId, slugify } from "../../shared/lib/ulid";
import { nowIsoUtc } from "../../shared/lib/wib";
import { templatePackInputSchema } from "../../shared/schemas";
import {
  categories,
  formats,
  templatePackItems,
  templatePacks,
  templates,
  themes,
} from "../db/schema";
import { fail, ok, recordAuditLog, validateJson } from "../lib/response";
import { requireAuth, requireRole } from "../middleware/auth";
import { nextOfficialCode } from "../services/counters";
import { removeSearchIndex, upsertSearchIndex } from "../services/search";
import type { AppEnv } from "../types";

export const packsRoutes = new Hono<AppEnv>()
  .get("/", requireAuth, async (c) => {
    const db = c.get("db");
    const [allPacks, allItems, allCats, allThemes, allTemplates, allFormats] = await Promise.all([
      db
        .select()
        .from(templatePacks)
        .orderBy(desc(templatePacks.isFeatured), asc(templatePacks.code)),
      db.select().from(templatePackItems).orderBy(asc(templatePackItems.sortOrder)),
      db.select().from(categories),
      db.select().from(themes),
      db.select().from(templates),
      db.select().from(formats),
    ]);

    const catMap = new Map(allCats.map((x) => [x.id, x]));
    const themeMap = new Map(allThemes.map((x) => [x.id, x]));
    const tplMap = new Map(allTemplates.map((x) => [x.id, x]));
    const fmtMap = new Map(allFormats.map((x) => [x.id, x]));

    const enriched = allPacks.map((pack) => {
      const cat = catMap.get(pack.categoryId);
      const th = themeMap.get(pack.themeId);
      const items = allItems
        .filter((i) => i.packId === pack.id)
        .map((i) => {
          const tpl = tplMap.get(i.templateId);
          const fmt = tpl ? fmtMap.get(tpl.formatId) : undefined;
          const fallbackSvg = tpl
            ? `/api/assets/seed-svg/${encodeURIComponent(tpl.coverFallbackSvgKey || tpl.code)}`
            : "";
          return {
            id: i.id,
            templateId: i.templateId,
            itemLabel: i.itemLabel,
            templateCode: tpl?.code ?? "",
            templateTitle: tpl?.title ?? "",
            templateSlug: tpl?.slug ?? "",
            formatId: tpl?.formatId ?? null,
            formatName: fmt?.name ?? "",
            canvaUrl: tpl?.canvaUrl ?? "",
            thumbUrl: tpl?.coverAssetId
              ? `/api/assets/${tpl.coverAssetId}?variant=thumb`
              : fallbackSvg,
          };
        });

      return {
        ...pack,
        categoryName: cat?.name ?? "Umum",
        themeName: th?.name ?? "Dawe Blue",
        themePrimaryHex: th?.primaryHex ?? "#0F2942",
        themeBgSoftHex: th?.bgSoftHex ?? "#EFF6FF",
        itemCount: items.length,
        items,
      };
    });

    return ok(c, enriched);
  })
  .get("/:idOrSlug", requireAuth, async (c) => {
    const idOrSlug = c.req.param("idOrSlug");
    const db = c.get("db");

    const rows = await db
      .select()
      .from(templatePacks)
      .where(
        sql`${templatePacks.id} = ${idOrSlug} OR ${templatePacks.slug} = ${idOrSlug} OR ${templatePacks.code} = ${idOrSlug.toUpperCase()}`,
      )
      .limit(1);

    const pack = rows[0];
    if (!pack) return fail(c, 404, "PACK_NOT_FOUND", "Template Pack tidak ditemukan.");

    const [items, cat, th, allTemplates, allFormats] = await Promise.all([
      db
        .select()
        .from(templatePackItems)
        .where(eq(templatePackItems.packId, pack.id))
        .orderBy(asc(templatePackItems.sortOrder)),
      db.query.categories.findFirst({ where: (x, { eq: eqCol }) => eqCol(x.id, pack.categoryId) }),
      db.query.themes.findFirst({ where: (x, { eq: eqCol }) => eqCol(x.id, pack.themeId) }),
      db.select().from(templates),
      db.select().from(formats),
    ]);

    const tplMap = new Map(allTemplates.map((x) => [x.id, x]));
    const fmtMap = new Map(allFormats.map((x) => [x.id, x]));

    return ok(c, {
      ...pack,
      categoryName: cat?.name ?? "Umum",
      themeName: th?.name ?? "Dawe Blue",
      themePrimaryHex: th?.primaryHex ?? "#0F2942",
      themeBgSoftHex: th?.bgSoftHex ?? "#EFF6FF",
      items: items.map((i) => {
        const tpl = tplMap.get(i.templateId);
        const fmt = tpl ? fmtMap.get(tpl.formatId) : undefined;
        const fallbackSvg = tpl
          ? `/api/assets/seed-svg/${encodeURIComponent(tpl.coverFallbackSvgKey || tpl.code)}`
          : "";
        return {
          ...i,
          templateCode: tpl?.code ?? "",
          templateTitle: tpl?.title ?? "",
          templateSlug: tpl?.slug ?? "",
          formatId: tpl?.formatId ?? null,
          formatName: fmt?.name ?? "",
          dimensions: tpl ? `${tpl.width} × ${tpl.height} ${tpl.unit}` : "",
          canvaUrl: tpl?.canvaUrl ?? "",
          coverUrl: tpl?.coverAssetId ? `/api/assets/${tpl.coverAssetId}` : fallbackSvg,
          thumbUrl: tpl?.coverAssetId
            ? `/api/assets/${tpl.coverAssetId}?variant=thumb`
            : fallbackSvg,
        };
      }),
    });
  })
  .post(
    "/",
    requireRole("coordinator", "super_admin"),
    validateJson(templatePackInputSchema),
    async (c) => {
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");
      const now = nowIsoUtc();

      const id = generateId();
      const code = await nextOfficialCode(db, "PCK-DAWE");
      const slug = slugify(`${code}-${body.title}`);

      await db.insert(templatePacks).values({
        id,
        code,
        title: body.title,
        slug,
        description: body.description,
        categoryId: body.categoryId,
        themeId: body.themeId,
        academicYearId: body.academicYearId ?? null,
        isFeatured: body.isFeatured,
        isActive: body.isActive,
        createdAt: now,
        updatedAt: now,
      });

      for (let i = 0; i < body.items.length; i++) {
        const item = body.items[i]!;
        await db.insert(templatePackItems).values({
          id: generateId(),
          packId: id,
          templateId: item.templateId,
          itemLabel: item.itemLabel,
          sortOrder: i + 1,
        });
      }

      await upsertSearchIndex(c.env.DB, {
        entityType: "pack",
        entityId: id,
        code,
        title: body.title,
        subtitle: `Template Pack (${body.items.length} desain)`,
        tags: body.items.map((i) => i.itemLabel).join(" "),
        body: body.description,
      });

      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "pack.create",
        entityType: "template_pack",
        entityId: id,
        summary: `Membuat Template Pack ${code}: ${body.title}`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { id, code, slug }, undefined, 201);
    },
  )
  .patch(
    "/:id",
    requireRole("coordinator", "super_admin"),
    validateJson(templatePackInputSchema),
    async (c) => {
      const id = c.req.param("id");
      const db = c.get("db");
      const user = c.get("user")!;
      const body = c.req.valid("json");

      const existing = await db.query.templatePacks.findFirst({
        where: (p, { eq: eqCol }) => eqCol(p.id, id),
      });
      if (!existing) return fail(c, 404, "PACK_NOT_FOUND", "Template Pack tidak ditemukan.");

      const now = nowIsoUtc();
      await db
        .update(templatePacks)
        .set({
          title: body.title,
          description: body.description,
          categoryId: body.categoryId,
          themeId: body.themeId,
          academicYearId: body.academicYearId ?? null,
          isFeatured: body.isFeatured,
          isActive: body.isActive,
          updatedAt: now,
        })
        .where(eq(templatePacks.id, id));

      await db.delete(templatePackItems).where(eq(templatePackItems.packId, id));
      for (let i = 0; i < body.items.length; i++) {
        const item = body.items[i]!;
        await db.insert(templatePackItems).values({
          id: generateId(),
          packId: id,
          templateId: item.templateId,
          itemLabel: item.itemLabel,
          sortOrder: i + 1,
        });
      }

      await upsertSearchIndex(c.env.DB, {
        entityType: "pack",
        entityId: id,
        code: existing.code,
        title: body.title,
        subtitle: `Template Pack (${body.items.length} desain)`,
        tags: body.items.map((i) => i.itemLabel).join(" "),
        body: body.description,
      });

      await recordAuditLog(db, {
        actorUserId: user.id,
        action: "pack.update",
        entityType: "template_pack",
        entityId: id,
        summary: `Memperbarui Template Pack ${existing.code}: ${body.title}`,
        ipAddress: c.get("clientIp"),
      });

      return ok(c, { id, code: existing.code });
    },
  )
  .delete("/:id", requireRole("coordinator", "super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const existing = await db.query.templatePacks.findFirst({
      where: (p, { eq: eqCol }) => eqCol(p.id, id),
    });
    if (!existing) return fail(c, 404, "PACK_NOT_FOUND", "Template Pack tidak ditemukan.");

    await db.delete(templatePacks).where(eq(templatePacks.id, id));
    await removeSearchIndex(c.env.DB, "pack", id);
    return ok(c, { deleted: true });
  });
