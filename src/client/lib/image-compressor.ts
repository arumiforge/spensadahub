import { apiRequest } from "./api";

export interface UploadedMediaResult {
  assetId: string;
  url: string;
  thumbUrl: string;
  width?: number;
  height?: number;
}

interface PresignResponse {
  assetId: string;
  mode: "s3_presigned" | "worker_direct";
  fullUploadUrl: string;
  thumbUploadUrl: string | null;
}

async function fileToCanvas(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(
        new Error(
          "Gagal membaca gambar. Pastikan file adalah gambar JPG, PNG, atau WebP yang valid.",
        ),
      );
    };
    img.src = objUrl;
  });
}

async function renderScaledWebp(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
  const width = Math.max(1, Math.round(srcW * scale));
  const height = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D tidak didukung browser.");
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Gagal mengonversi gambar ke WebP."))),
      "image/webp",
      quality,
    );
  });

  return { blob, width, height };
}

/**
 * Compresses template preview image client-side into WebP Full (<=2400px) & Thumb (<=640px),
 * then uploads via S3 Presigned URL or Worker R2 binding fallback.
 */
export async function uploadTemplatePreviewImage(file: File): Promise<UploadedMediaResult> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Ukuran file gambar maksimal 15 MB.");
  }

  const img = await fileToCanvas(file);
  const full = await renderScaledWebp(img, 2400, 0.9);
  const thumb = await renderScaledWebp(img, 640, 0.82);

  const presign = await apiRequest<PresignResponse>("/api/assets/presign", {
    method: "POST",
    body: JSON.stringify({
      filename: `${file.name.replace(/\.[^.]+$/, "")}.webp`,
      mimeType: "image/webp",
      sizeBytes: full.blob.size,
      purpose: "template_preview",
      width: full.width,
      height: full.height,
      hasThumb: true,
      thumbMimeType: "image/webp",
      thumbSizeBytes: thumb.blob.size,
    }),
  });

  const putHeaders = { "Content-Type": "image/webp" };
  const fullPut = await fetch(presign.fullUploadUrl, {
    method: "PUT",
    headers: putHeaders,
    body: full.blob,
    credentials: presign.mode === "worker_direct" ? "same-origin" : "omit",
  });
  if (!fullPut.ok) {
    throw new Error("Gagal mengunggah gambar utama ke Cloudflare R2.");
  }

  if (presign.thumbUploadUrl) {
    const thumbPut = await fetch(presign.thumbUploadUrl, {
      method: "PUT",
      headers: putHeaders,
      body: thumb.blob,
      credentials: presign.mode === "worker_direct" ? "same-origin" : "omit",
    });
    if (!thumbPut.ok) {
      throw new Error("Gagal mengunggah thumbnail ke Cloudflare R2.");
    }
  }

  const confirmed = await apiRequest<UploadedMediaResult>("/api/assets/confirm", {
    method: "POST",
    body: JSON.stringify({
      assetId: presign.assetId,
      width: full.width,
      height: full.height,
    }),
  });

  return {
    ...confirmed,
    width: full.width,
    height: full.height,
  };
}

/**
 * Uploads Brand Kit or School Logo files without lossy WebP compression.
 */
export async function uploadBrandKitFile(
  file: File,
  purpose: "brand_asset" | "school_logo" = "brand_asset",
): Promise<UploadedMediaResult> {
  if (file.size > 25 * 1024 * 1024) {
    throw new Error("Ukuran file Brand Kit maksimal 25 MB.");
  }

  const mimeType =
    file.type || (file.name.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream");

  const presign = await apiRequest<PresignResponse>("/api/assets/presign", {
    method: "POST",
    body: JSON.stringify({
      filename: file.name,
      mimeType,
      sizeBytes: file.size,
      purpose,
      hasThumb: false,
    }),
  });

  const putResp = await fetch(presign.fullUploadUrl, {
    method: "PUT",
    headers: { "Content-Type": mimeType },
    body: file,
    credentials: presign.mode === "worker_direct" ? "same-origin" : "omit",
  });
  if (!putResp.ok) {
    throw new Error("Gagal mengunggah file Brand Kit ke Cloudflare R2.");
  }

  return apiRequest<UploadedMediaResult>("/api/assets/confirm", {
    method: "POST",
    body: JSON.stringify({ assetId: presign.assetId }),
  });
}
