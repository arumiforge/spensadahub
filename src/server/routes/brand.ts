import { asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { DEFAULT_SCHOOL_BRAND } from "../../shared/constants/school";
import { generateId } from "../../shared/lib/ulid";
import { nowIsoUtc } from "../../shared/lib/wib";
import { brandAssetInputSchema, schoolSettingsSchema } from "../../shared/schemas";
import type { SchoolPublicBrand } from "../../shared/types/api";
import { brandAssets, settings, themes } from "../db/schema";
import { fail, ok, recordAuditLog, validateJson } from "../lib/response";
import { requireAuth, requireRole } from "../middleware/auth";
import { deleteMediaAssetWithR2 } from "../services/r2";
import type { AppEnv } from "../types";

export const brandRoutes = new Hono<AppEnv>()
  .get("/", requireAuth, async (c) => {
    const db = c.get("db");
    const [settingRow, assetsRows, themeRows] = await Promise.all([
      db.select().from(settings).where(eq(settings.key, "school_brand")).limit(1),
      db.select().from(brandAssets).orderBy(asc(brandAssets.sortOrder), asc(brandAssets.createdAt)),
      db.select().from(themes).where(eq(themes.isActive, true)).orderBy(asc(themes.sortOrder)),
    ]);

    const parsedBrand = settingRow[0]
      ? (JSON.parse(settingRow[0].valueJson) as Partial<SchoolPublicBrand>)
      : {};
    const brand: SchoolPublicBrand = {
      ...DEFAULT_SCHOOL_BRAND,
      ...parsedBrand,
      instagramUrl: parsedBrand.instagramUrl ?? DEFAULT_SCHOOL_BRAND.instagramUrl,
      instagramHandle: parsedBrand.instagramHandle ?? DEFAULT_SCHOOL_BRAND.instagramHandle,
    };

    const assets = assetsRows.map((a) => ({
      ...a,
      previewUrl: a.assetId ? `/api/assets/${a.assetId}` : a.externalFontUrl,
      downloadUrl: a.downloadable
        ? a.assetId
          ? `/api/assets/${a.assetId}?download=1`
          : a.externalFontUrl
            ? `${a.externalFontUrl}?download=1`
            : null
        : null,
    }));

    return ok(c, { brand, assets, themes: themeRows });
  })
  .put("/settings", requireRole("super_admin"), validateJson(schoolSettingsSchema), async (c) => {
    const db = c.get("db");
    const user = c.get("user")!;
    const body = c.req.valid("json");
    const now = nowIsoUtc();

    await db
      .insert(settings)
      .values({
        key: "school_brand",
        valueJson: JSON.stringify(body),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: settings.key,
        set: {
          valueJson: JSON.stringify(body),
          updatedAt: now,
        },
      });

    await recordAuditLog(db, {
      actorUserId: user.id,
      action: "brand.update_settings",
      entityType: "settings",
      entityId: "school_brand",
      summary: "Memperbarui identitas visual dan panduan brand sekolah",
      ipAddress: c.get("clientIp"),
    });

    return ok(c, { brand: body });
  })
  .post("/assets", requireRole("super_admin"), validateJson(brandAssetInputSchema), async (c) => {
    const db = c.get("db");
    const user = c.get("user")!;
    const body = c.req.valid("json");
    const id = generateId();

    await db.insert(brandAssets).values({
      id,
      category: body.category,
      title: body.title,
      description: body.description,
      assetId: body.assetId ?? null,
      externalFontUrl: body.externalFontUrl || null,
      downloadable: body.downloadable,
      sortOrder: body.sortOrder,
      createdAt: nowIsoUtc(),
    });

    await recordAuditLog(db, {
      actorUserId: user.id,
      action: "brand.add_asset",
      entityType: "brand_asset",
      entityId: id,
      summary: `Menambahkan aset Brand Kit: ${body.title}`,
      ipAddress: c.get("clientIp"),
    });

    return ok(c, { id }, undefined, 201);
  })
  .delete("/assets/:id", requireRole("super_admin"), async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const existing = await db.query.brandAssets.findFirst({
      where: (b, { eq: eqCol }) => eqCol(b.id, id),
    });
    if (!existing) return fail(c, 404, "NOT_FOUND", "Aset Brand Kit tidak ditemukan.");

    await db.delete(brandAssets).where(eq(brandAssets.id, id));
    if (existing.assetId) {
      await deleteMediaAssetWithR2(db, c.env.BUCKET, existing.assetId);
    }

    return ok(c, { deleted: true });
  });
