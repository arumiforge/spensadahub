import { AwsClient } from "aws4fetch";
import { eq } from "drizzle-orm";
import type { Database } from "../db/client";
import { mediaAssets } from "../db/schema";
import type { AppBindings } from "../types";

export const ALLOWED_PREVIEW_MIMES = new Set(["image/webp", "image/png", "image/jpeg"]);

export const ALLOWED_BRAND_MIMES = new Set([
  "image/svg+xml",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "application/zip",
  "application/x-zip-compressed",
]);

export function hasS3PresignCredentials(env: AppBindings): boolean {
  return Boolean(
    env.R2_ACCOUNT_ID?.trim() && env.R2_ACCESS_KEY_ID?.trim() && env.R2_SECRET_ACCESS_KEY?.trim(),
  );
}

/**
 * Generates an S3-compatible Presigned PUT URL for Cloudflare R2 using lightweight aws4fetch.
 */
export async function createR2PresignedPutUrl(
  env: AppBindings,
  objectKey: string,
  contentType: string,
  expiresSeconds = 600,
): Promise<string> {
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = env.R2_BUCKET_NAME?.trim() || "spensadahub-assets";

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("Kredensial S3 R2 belum dikonfigurasi.");
  }

  const client = new AwsClient({
    accessKeyId,
    secretAccessKey,
    service: "s3",
    region: "auto",
  });

  const url = new URL(`https://${accountId}.r2.cloudflarestorage.com/${bucketName}/${objectKey}`);
  url.searchParams.set("X-Amz-Expires", String(expiresSeconds));

  const signedRequest = await client.sign(
    new Request(url.toString(), {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
      },
    }),
    {
      aws: { signQuery: true, allHeaders: true },
    },
  );

  return signedRequest.url;
}

/**
 * Strips potentially dangerous XSS payloads from uploaded SVG Brand Kit files.
 */
export function sanitizeSvgContent(rawSvg: string): string {
  let clean = rawSvg.trim();
  // Strip XML processing instructions / DOCTYPE entities that can abuse XML parsers
  clean = clean.replace(/<!DOCTYPE[^>]*>/gi, "");
  clean = clean.replace(/<!ENTITY[^>]*>/gi, "");
  // Strip <script> and <foreignObject> blocks
  clean = clean.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  clean = clean.replace(/<script\b[^>]*\/?>/gi, "");
  clean = clean.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, "");
  // Strip inline event handlers like onload=..., onclick=...
  clean = clean.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // Neutralize javascript: / vbscript: / data:text/html URIs in href/xlink:href/src
  clean = clean.replace(
    /(href|xlink:href|src)\s*=\s*(["'])\s*(?:javascript|vbscript|data:text\/html)[^"']*\2/gi,
    '$1="#"',
  );
  return clean;
}

export async function deleteMediaAssetWithR2(
  db: Database,
  bucket: R2Bucket,
  assetId: string | null | undefined,
): Promise<void> {
  if (!assetId) return;
  const rows = await db.select().from(mediaAssets).where(eq(mediaAssets.id, assetId)).limit(1);
  const asset = rows[0];
  if (!asset) return;

  const keysToDelete = [asset.r2Key];
  if (asset.thumbR2Key) keysToDelete.push(asset.thumbR2Key);

  try {
    await bucket.delete(keysToDelete);
  } catch (err) {
    console.error("Failed to delete R2 objects:", keysToDelete, err);
  }

  await db.delete(mediaAssets).where(eq(mediaAssets.id, assetId));
}
