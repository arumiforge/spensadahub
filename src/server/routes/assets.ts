import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { generateId } from "../../shared/lib/ulid";
import { nowIsoUtc } from "../../shared/lib/wib";
import { confirmUploadSchema, presignUploadSchema } from "../../shared/schemas";
import { brandAssets, formats, mediaAssets, templates, themes } from "../db/schema";
import { fail, ok, validateJson } from "../lib/response";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  ALLOWED_BRAND_MIMES,
  ALLOWED_PREVIEW_MIMES,
  createR2PresignedPutUrl,
  hasS3PresignCredentials,
  sanitizeSvgContent,
} from "../services/r2";
import { renderDefaultBrandSvg, renderSeedTemplateSvg } from "../services/svg-artwork";
import type { AppEnv } from "../types";

function extFromMime(mime: string, filename: string): string {
  if (mime === "image/webp") return "webp";
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/svg+xml") return "svg";
  if (mime === "application/pdf") return "pdf";
  if (mime.includes("zip")) return "zip";
  const parts = filename.split(".");
  return parts.length > 1 ? (parts.pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "") : "bin";
}

export const assetsRoutes = new Hono<AppEnv>()
  .post(
    "/presign",
    requireRole("coordinator", "super_admin"),
    validateJson(presignUploadSchema),
    async (c) => {
      const body = c.req.valid("json");
      const user = c.get("user")!;
      const db = c.get("db");

      if (body.purpose === "template_preview") {
        if (!ALLOWED_PREVIEW_MIMES.has(body.mimeType)) {
          return fail(
            c,
            400,
            "UNSUPPORTED_MIME",
            "Template previews only accept JPG, PNG, or WebP images.",
          );
        }
        if (body.sizeBytes > 15_728_640) {
          return fail(c, 400, "FILE_TOO_LARGE", "Preview file size must not exceed 15 MB.");
        }
      } else {
        if (body.purpose === "school_logo" && user.role !== "super_admin") {
          return fail(c, 403, "FORBIDDEN", "Only Super Admin can update the school logo.");
        }
        if (!ALLOWED_BRAND_MIMES.has(body.mimeType)) {
          return fail(
            c,
            400,
            "UNSUPPORTED_MIME",
            "Brand Kit assets only accept SVG, PNG, JPG, WebP, PDF, or ZIP files.",
          );
        }
        if (body.sizeBytes > 26_214_400) {
          return fail(c, 400, "FILE_TOO_LARGE", "Brand Kit file size must not exceed 25 MB.");
        }
      }

      const assetId = generateId();
      const ext = extFromMime(body.mimeType, body.filename);
      const folder = body.purpose === "template_preview" ? "previews" : "brand";
      const r2Key = `${folder}/${assetId}/full.${ext}`;
      const thumbR2Key =
        body.hasThumb && body.purpose === "template_preview"
          ? `${folder}/${assetId}/thumb.webp`
          : null;

      await db.insert(mediaAssets).values({
        id: assetId,
        r2Key,
        thumbR2Key,
        originalFilename: body.filename,
        mimeType: body.mimeType,
        sizeBytes: body.sizeBytes,
        width: body.width ?? null,
        height: body.height ?? null,
        purpose: body.purpose,
        status: "pending",
        uploadedBy: user.id,
        createdAt: nowIsoUtc(),
      });

      // S3-compatible Presigned PUT when R2 API keys exist; fallback to Worker R2 binding locally
      // Note: SVGs go through worker_direct so the server ALWAYS sanitizes SVG content against XSS.
      const useS3Presigned = hasS3PresignCredentials(c.env) && body.mimeType !== "image/svg+xml";

      if (useS3Presigned) {
        const fullUploadUrl = await createR2PresignedPutUrl(c.env, r2Key, body.mimeType);
        const thumbUploadUrl = thumbR2Key
          ? await createR2PresignedPutUrl(c.env, thumbR2Key, body.thumbMimeType || "image/webp")
          : null;

        return ok(c, {
          assetId,
          mode: "s3_presigned" as const,
          fullUploadUrl,
          thumbUploadUrl,
          r2Key,
          thumbR2Key,
        });
      }

      return ok(c, {
        assetId,
        mode: "worker_direct" as const,
        fullUploadUrl: `/api/assets/upload/${assetId}?variant=full`,
        thumbUploadUrl: thumbR2Key ? `/api/assets/upload/${assetId}?variant=thumb` : null,
        r2Key,
        thumbR2Key,
      });
    },
  )
  .put("/upload/:assetId", requireRole("coordinator", "super_admin"), async (c) => {
    const assetId = c.req.param("assetId");
    const variant = c.req.query("variant") === "thumb" ? "thumb" : "full";
    const db = c.get("db");

    const rows = await db.select().from(mediaAssets).where(eq(mediaAssets.id, assetId)).limit(1);
    const asset = rows[0];
    if (!asset) {
      return fail(c, 404, "ASSET_NOT_FOUND", "Asset metadata not found.");
    }

    const targetKey = variant === "thumb" ? asset.thumbR2Key : asset.r2Key;
    if (!targetKey) {
      return fail(
        c,
        400,
        "VARIANT_NOT_CONFIGURED",
        "Thumbnail variant is not configured for this asset.",
      );
    }

    const rawBytes = await c.req.arrayBuffer();
    if (rawBytes.byteLength === 0) {
      return fail(c, 400, "EMPTY_FILE", "Uploaded file cannot be empty.");
    }
    const maxBytes = asset.purpose === "template_preview" ? 15_728_640 : 26_214_400;
    if (rawBytes.byteLength > maxBytes) {
      return fail(c, 400, "FILE_TOO_LARGE", "File size exceeds the allowed limit.");
    }

    let bodyToWrite: ArrayBuffer | string = rawBytes;
    const contentType = variant === "thumb" ? "image/webp" : asset.mimeType;

    // Anti-XSS sanitization for SVG uploads
    if (contentType === "image/svg+xml") {
      const svgText = new TextDecoder().decode(rawBytes);
      bodyToWrite = sanitizeSvgContent(svgText);
    }

    await c.env.BUCKET.put(targetKey, bodyToWrite, {
      httpMetadata: {
        contentType,
        cacheControl: "private, max-age=31536000, immutable",
      },
      customMetadata: {
        assetId: asset.id,
        purpose: asset.purpose,
        originalFilename: asset.originalFilename,
      },
    });

    return ok(c, { uploaded: true, variant, key: targetKey });
  })
  .post(
    "/confirm",
    requireRole("coordinator", "super_admin"),
    validateJson(confirmUploadSchema),
    async (c) => {
      const body = c.req.valid("json");
      const db = c.get("db");

      const rows = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, body.assetId))
        .limit(1);
      const asset = rows[0];
      if (!asset) {
        return fail(c, 404, "ASSET_NOT_FOUND", "Asset not found.");
      }

      const headObj = await c.env.BUCKET.head(asset.r2Key);
      if (!headObj) {
        return fail(c, 400, "R2_OBJECT_MISSING", "File upload to R2 has not completed yet.");
      }

      await db
        .update(mediaAssets)
        .set({
          status: "ready",
          sizeBytes: headObj.size,
          width: body.width ?? asset.width,
          height: body.height ?? asset.height,
        })
        .where(eq(mediaAssets.id, asset.id));

      return ok(c, {
        assetId: asset.id,
        status: "ready",
        url: `/api/assets/${asset.id}`,
        thumbUrl: asset.thumbR2Key
          ? `/api/assets/${asset.id}?variant=thumb`
          : `/api/assets/${asset.id}`,
      });
    },
  )
  .get("/brand-default/:kind", async (c) => {
    const kindParam = c.req.param("kind");
    const kind = kindParam === "crest" || kindParam === "pattern" ? kindParam : "logo";
    const download = c.req.query("download") === "1";

    const svg = renderDefaultBrandSvg(kind);
    const headers: Record<string, string> = {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    };
    if (download) {
      headers["Content-Disposition"] = `attachment; filename="spensada-${kind}.svg"`;
    }
    return new Response(svg, { status: 200, headers });
  })
  .get("/seed-svg/:templateCode", requireAuth, async (c) => {
    const code = c.req.param("templateCode").toUpperCase();
    const db = c.get("db");

    const rows = await db
      .select({
        code: templates.code,
        title: templates.title,
        width: templates.width,
        height: templates.height,
        unit: templates.unit,
        mediaLabel: templates.mediaLabel,
        status: templates.status,
        formatName: formats.name,
        primaryHex: themes.primaryHex,
        secondaryHex: themes.secondaryHex,
        accentHex: themes.accentHex,
        bgSoftHex: themes.bgSoftHex,
      })
      .from(templates)
      .innerJoin(formats, eq(templates.formatId, formats.id))
      .innerJoin(themes, eq(templates.themeId, themes.id))
      .where(eq(templates.code, code))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return fail(c, 404, "TEMPLATE_NOT_FOUND", "Template artwork not found.");
    }

    const scaleBase = 900;
    const aspect = row.width / row.height;
    let viewWidth = scaleBase;
    let viewHeight = Math.round(scaleBase / aspect);
    if (viewHeight > 1400) {
      viewHeight = 1400;
      viewWidth = Math.round(viewHeight * aspect);
    }
    if (viewHeight < 280) {
      viewHeight = 320;
      viewWidth = Math.round(viewHeight * aspect);
    }

    const svg = renderSeedTemplateSvg({
      code: row.code,
      title: row.title,
      subtitle: row.mediaLabel,
      badge: row.status === "recommended" ? "RECOMMENDED" : "OFFICIAL SPENSADA",
      formatLabel: row.formatName,
      dimensionsLabel: `${row.width} × ${row.height} ${row.unit}`,
      primaryHex: row.primaryHex,
      secondaryHex: row.secondaryHex,
      accentHex: row.accentHex,
      bgSoftHex: row.bgSoftHex,
      viewWidth,
      viewHeight,
    });

    return new Response(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  })
  .get("/:assetId", async (c) => {
    const assetId = c.req.param("assetId");
    const variant = c.req.query("variant") === "thumb" ? "thumb" : "full";
    const wantDownload = c.req.query("download") === "1";
    const db = c.get("db");

    const rows = await db.select().from(mediaAssets).where(eq(mediaAssets.id, assetId)).limit(1);
    const asset = rows[0];
    if (!asset) {
      return fail(c, 404, "ASSET_NOT_FOUND", "Asset not found.");
    }

    // Only school_logo is public (for login page); everything else strictly requires authenticated session
    if (asset.purpose !== "school_logo" && !c.get("user")) {
      return fail(
        c,
        401,
        "UNAUTHORIZED",
        "Asset access requires an active SMP Negeri 1 Dawe internal session.",
      );
    }

    // Strict business rule: Template previews may NEVER be downloaded as files
    if (wantDownload) {
      if (asset.purpose === "template_preview") {
        return fail(
          c,
          403,
          "DOWNLOAD_FORBIDDEN",
          "Templates cannot be downloaded as files. Use the Edit in Canva button instead.",
        );
      }
      if (asset.purpose === "brand_asset") {
        const linkedBrand = await db
          .select({ downloadable: brandAssets.downloadable })
          .from(brandAssets)
          .where(eq(brandAssets.assetId, asset.id))
          .limit(1);
        if (linkedBrand[0] && !linkedBrand[0].downloadable) {
          return fail(c, 403, "DOWNLOAD_FORBIDDEN", "This Brand Kit asset is preview-only.");
        }
      }
    }

    const r2Key = variant === "thumb" && asset.thumbR2Key ? asset.thumbR2Key : asset.r2Key;
    const ifNoneMatch = c.req.header("if-none-match");

    const obj = await c.env.BUCKET.get(r2Key);
    if (!obj) {
      return fail(c, 404, "R2_OBJECT_NOT_FOUND", "File object not found in R2 storage.");
    }

    if (ifNoneMatch && obj.httpEtag && ifNoneMatch === obj.httpEtag) {
      return new Response(null, {
        status: 304,
        headers: {
          ETag: obj.httpEtag,
          "Cache-Control":
            asset.purpose === "school_logo"
              ? "public, max-age=86400"
              : "private, max-age=31536000, immutable",
        },
      });
    }

    const headers = new Headers();
    headers.set(
      "Content-Type",
      variant === "thumb" && asset.thumbR2Key
        ? "image/webp"
        : obj.httpMetadata?.contentType || asset.mimeType,
    );
    headers.set(
      "Cache-Control",
      asset.purpose === "school_logo"
        ? "public, max-age=86400"
        : "private, max-age=31536000, immutable",
    );
    if (obj.httpEtag) headers.set("ETag", obj.httpEtag);
    headers.set("X-Content-Type-Options", "nosniff");

    if (wantDownload) {
      const safeFilename = asset.originalFilename.replace(/[^a-zA-Z0-9._-]/g, "_");
      headers.set("Content-Disposition", `attachment; filename="${safeFilename}"`);
    }

    return new Response(obj.body, { status: 200, headers });
  });
