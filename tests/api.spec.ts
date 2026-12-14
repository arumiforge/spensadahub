import { env, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { runDailyMaintenance } from "../src/server/services/cron";

function extractSessionCookie(resp: Response): string {
  const raw = resp.headers.get("set-cookie") ?? "";
  const match = raw.match(/spensada_session=([^;]+)/);
  return match ? `spensada_session=${match[1]}` : "";
}

async function apiJson<T = unknown>(
  path: string,
  options: RequestInit & { cookie?: string; ip?: string } = {},
): Promise<{
  status: number;
  headers: Headers;
  body: { ok: boolean; data?: T; error?: { code: string; message: string } };
}> {
  const headers = new Headers(options.headers);
  if (options.cookie) headers.set("Cookie", options.cookie);
  if (options.ip) headers.set("cf-connecting-ip", options.ip);
  if (options.body && typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const resp = await SELF.fetch(`https://spensadahub.example${path}`, {
    ...options,
    headers,
  });
  const body = (await resp.json()) as {
    ok: boolean;
    data?: T;
    error?: { code: string; message: string };
  };
  return { status: resp.status, headers: resp.headers, body };
}

describe("SPENSADA HUB Full-Stack Workers Integration Suite", () => {
  let adminCookie = "";
  let coordinatorCookie = "";
  let teacherCookie = "";
  let createdTemplateId = "";
  let uploadedTemplateAssetId = "";
  let uploadedBrandAssetId = "";

  it("1. Health check runs cleanly in workerd with WIB timezone", async () => {
    const res = await apiJson<{ status: string; timezone: string; runtime: string }>("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data?.status).toBe("healthy");
    expect(res.body.data?.timezone).toBe("Asia/Jakarta");
    expect(res.body.data?.runtime).toBe("cloudflare-workers");
  });

  it("2. Private Portal blocks unauthenticated requests before login", async () => {
    const statusRes = await apiJson<{ initialized: boolean }>("/api/auth/status");
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data?.initialized).toBe(false);

    const tpls = await apiJson("/api/templates");
    expect(tpls.status).toBe(401);

    const events = await apiJson("/api/events");
    expect(events.status).toBe(401);

    const tasks = await apiJson("/api/tasks");
    expect(tasks.status).toBe(401);
  });

  it("3. One-time /api/setup bootstraps Super Admin, seeds SMP 1 Dawe 2026/2027, and permanently locks afterwards", async () => {
    const resp = await SELF.fetch("https://spensadahub.example/api/setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "SPENSADA Main Admin",
        email: "admin@smp1dawekudus.sch.id",
        whatsapp: "081234567890",
        password: "PasswordAdmin2026!",
        seedInitialData: true,
      }),
    });
    expect(resp.status).toBe(201);
    adminCookie = extractSessionCookie(resp);
    expect(adminCookie).toContain("spensada_session=");

    const statusAfterSetup = await apiJson<{
      initialized: boolean;
      brand: { motto: string; address: string; brandRules: string[] };
    }>("/api/auth/status");
    expect(statusAfterSetup.status).toBe(200);
    expect(statusAfterSetup.body.data?.initialized).toBe(true);
    expect(statusAfterSetup.body.data?.brand.motto).toContain("PRIMA");
    expect(statusAfterSetup.body.data?.brand.motto).not.toContain("Pintar,");
    expect(statusAfterSetup.body.data?.brand.brandRules[0]).toContain(
      "official SMP Negeri 1 Dawe Kudus emblem",
    );
    expect(statusAfterSetup.body.data?.brand.brandRules.join(" ")).toContain("Make a copy");

    const secondSetup = await apiJson("/api/setup", {
      method: "POST",
      body: JSON.stringify({
        name: "Attacker",
        email: "evil@example.com",
        password: "PasswordEvil123!",
        seedInitialData: false,
      }),
    });
    expect(secondSetup.status).toBe(403);
    expect(secondSetup.body.error?.code).toBe("SETUP_LOCKED");

    const homeRes = await apiJson<{
      categories: Array<{ name: string; slug: string }>;
      themes: unknown[];
      quickFormats: unknown[];
      featuredTemplates: unknown[];
      upcomingEvents: unknown[];
    }>("/api/templates/home", { cookie: adminCookie });
    expect(homeRes.status).toBe(200);
    expect(homeRes.body.data?.categories.length).toBe(15);
    expect(homeRes.body.data?.categories.some((c) => c.name === "Academic & Learning")).toBe(true);
    expect(homeRes.body.data?.themes.length).toBe(10);
    expect(homeRes.body.data?.quickFormats.length).toBe(10);
    expect(homeRes.body.data?.featuredTemplates.length).toBeGreaterThan(0);
  });

  it("4. Login, CSV teacher import, 3-role RBAC enforcement, and IP rate-limiting work", async () => {
    // Bulk import Coordinator & Teacher via CSV
    const csvImport = await apiJson<{
      createdCount: number;
      credentials: Array<{ email: string; tempPassword: string }>;
    }>("/api/users/import-csv", {
      method: "POST",
      cookie: adminCookie,
      body: JSON.stringify({
        rows: [
          {
            name: "PR Coordinator",
            email: "humas@smp1dawekudus.sch.id",
            whatsapp: "081222333444",
            nipOrUnit: "Public Relations",
            role: "coordinator",
            password: "CoordPassword2026!",
          },
          {
            name: "OSIS Advisor Teacher",
            email: "osis@guru.smp.belajar.id",
            whatsapp: "085666777888",
            nipOrUnit: "Student Affairs",
            role: "teacher",
            password: "GuruPassword2026!",
          },
        ],
      }),
    });
    expect(csvImport.status).toBe(201);
    expect(csvImport.body.data?.createdCount).toBe(2);

    // Login as Coordinator & Teacher
    const coordLoginResp = await SELF.fetch("https://spensadahub.example/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "cf-connecting-ip": "10.0.0.2" },
      body: JSON.stringify({
        identifier: "humas@smp1dawekudus.sch.id",
        password: "CoordPassword2026!",
      }),
    });
    expect(coordLoginResp.status).toBe(200);
    coordinatorCookie = extractSessionCookie(coordLoginResp);

    const teacherLoginResp = await SELF.fetch("https://spensadahub.example/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "cf-connecting-ip": "10.0.0.3" },
      body: JSON.stringify({
        identifier: "osis@guru.smp.belajar.id",
        password: "GuruPassword2026!",
      }),
    });
    expect(teacherLoginResp.status).toBe(200);
    teacherCookie = extractSessionCookie(teacherLoginResp);

    // RBAC checks
    const teacherUsersAttempt = await apiJson("/api/users", { cookie: teacherCookie });
    expect(teacherUsersAttempt.status).toBe(403);

    const coordUsersAttempt = await apiJson("/api/users", { cookie: coordinatorCookie });
    expect(coordUsersAttempt.status).toBe(403); // Only super_admin

    const coordDirectory = await apiJson<unknown[]>("/api/users/directory", {
      cookie: coordinatorCookie,
    });
    expect(coordDirectory.status).toBe(200);
    expect(coordDirectory.body.data?.length).toBe(3);

    // IP brute-force rate limit after 8 failures
    for (let i = 0; i < 8; i++) {
      await apiJson("/api/auth/login", {
        method: "POST",
        ip: "198.51.100.77",
        body: JSON.stringify({ identifier: "admin@smp1dawekudus.sch.id", password: "wrong" }),
      });
    }
    const blocked = await apiJson("/api/auth/login", {
      method: "POST",
      ip: "198.51.100.77",
      body: JSON.stringify({
        identifier: "admin@smp1dawekudus.sch.id",
        password: "PasswordAdmin2026!",
      }),
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error?.code).toBe("TOO_MANY_ATTEMPTS");
  });

  it("5. Private R2 upload, ETag streaming, template download ban, SVG XSS sanitization, and hard delete work", async () => {
    // 1. Upload template preview (direct fallback in workerd)
    const presignTpl = await apiJson<{
      assetId: string;
      mode: string;
      fullUploadUrl: string;
      thumbUploadUrl: string;
    }>("/api/assets/presign", {
      method: "POST",
      cookie: coordinatorCookie,
      body: JSON.stringify({
        filename: "test-poster.webp",
        mimeType: "image/webp",
        sizeBytes: 120,
        purpose: "template_preview",
        width: 800,
        height: 1000,
        hasThumb: true,
        thumbMimeType: "image/webp",
        thumbSizeBytes: 60,
      }),
    });
    expect(presignTpl.status).toBe(200);
    expect(presignTpl.body.data?.mode).toBe("worker_direct");
    uploadedTemplateAssetId = presignTpl.body.data!.assetId;

    const fakeBytes = new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4]);
    const putFull = await SELF.fetch(
      `https://spensadahub.example${presignTpl.body.data!.fullUploadUrl}`,
      {
        method: "PUT",
        headers: { Cookie: coordinatorCookie, "Content-Type": "image/webp" },
        body: fakeBytes,
      },
    );
    expect(putFull.status).toBe(200);

    const putThumb = await SELF.fetch(
      `https://spensadahub.example${presignTpl.body.data!.thumbUploadUrl}`,
      {
        method: "PUT",
        headers: { Cookie: coordinatorCookie, "Content-Type": "image/webp" },
        body: fakeBytes,
      },
    );
    expect(putThumb.status).toBe(200);

    const confirmTpl = await apiJson(`/api/assets/confirm`, {
      method: "POST",
      cookie: coordinatorCookie,
      body: JSON.stringify({ assetId: uploadedTemplateAssetId }),
    });
    expect(confirmTpl.status).toBe(200);

    // Unauthenticated asset read is blocked
    const unauthAsset = await SELF.fetch(
      `https://spensadahub.example/api/assets/${uploadedTemplateAssetId}`,
    );
    expect(unauthAsset.status).toBe(401);

    // Authenticated read succeeds with ETag, and ?download=1 is STRICTLY FORBIDDEN for templates
    const authAsset = await SELF.fetch(
      `https://spensadahub.example/api/assets/${uploadedTemplateAssetId}`,
      { headers: { Cookie: teacherCookie } },
    );
    expect(authAsset.status).toBe(200);
    const etag = authAsset.headers.get("etag");
    expect(etag).toBeTruthy();

    const notModified = await SELF.fetch(
      `https://spensadahub.example/api/assets/${uploadedTemplateAssetId}`,
      { headers: { Cookie: teacherCookie, "If-None-Match": etag! } },
    );
    expect(notModified.status).toBe(304);

    const forbiddenDownload = await apiJson(`/api/assets/${uploadedTemplateAssetId}?download=1`, {
      cookie: teacherCookie,
    });
    expect(forbiddenDownload.status).toBe(403);
    expect(forbiddenDownload.body.error?.code).toBe("DOWNLOAD_FORBIDDEN");

    // 2. Upload SVG Brand Kit asset containing <script> XSS and verify sanitization + download allowed
    const presignBrand = await apiJson<{ assetId: string; fullUploadUrl: string }>(
      "/api/assets/presign",
      {
        method: "POST",
        cookie: adminCookie,
        body: JSON.stringify({
          filename: "logo-uji.svg",
          mimeType: "image/svg+xml",
          sizeBytes: 256,
          purpose: "brand_asset",
        }),
      },
    );
    uploadedBrandAssetId = presignBrand.body.data!.assetId;

    const maliciousSvg = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert('xss')</script><circle cx="10" cy="10" r="8"/></svg>`;
    await SELF.fetch(`https://spensadahub.example${presignBrand.body.data!.fullUploadUrl}`, {
      method: "PUT",
      headers: { Cookie: adminCookie, "Content-Type": "image/svg+xml" },
      body: maliciousSvg,
    });
    await apiJson("/api/assets/confirm", {
      method: "POST",
      cookie: adminCookie,
      body: JSON.stringify({ assetId: uploadedBrandAssetId }),
    });
    await apiJson("/api/brand/assets", {
      method: "POST",
      cookie: adminCookie,
      body: JSON.stringify({
        category: "logo",
        title: "Sanitized Test Logo",
        assetId: uploadedBrandAssetId,
        downloadable: true,
      }),
    });

    const brandDownload = await SELF.fetch(
      `https://spensadahub.example/api/assets/${uploadedBrandAssetId}?download=1`,
      { headers: { Cookie: teacherCookie } },
    );
    expect(brandDownload.status).toBe(200);
    expect(brandDownload.headers.get("content-disposition")).toContain("attachment");
    const sanitizedText = await brandDownload.text();
    expect(sanitizedText).not.toContain("<script>");
    expect(sanitizedText).not.toContain("onload=");
    expect(sanitizedText).toContain("<circle");
  });

  it("6. FTS5 search, Template CRUD with versioning, CSV import, favorite, and R2 cleanup on delete", async () => {
    const searchRes = await apiJson<{ templates: Array<{ code: string }> }>(
      "/api/search?q=TPL-DAWE-001",
      { cookie: teacherCookie },
    );
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data?.templates.some((t) => t.code === "TPL-DAWE-001")).toBe(true);

    const taxRes = await apiJson<{
      categories: Array<{ id: string; parentId: string | null }>;
      formats: Array<{ id: string }>;
      themes: Array<{ id: string }>;
    }>("/api/taxonomies", { cookie: coordinatorCookie });

    const catId = taxRes.body.data!.categories.find((c) => !c.parentId)!.id;
    const fmtId = taxRes.body.data!.formats[0]!.id;
    const themeId = taxRes.body.data!.themes[0]!.id;

    // Create template with uploaded R2 preview
    const createTpl = await apiJson<{ id: string; code: string; slug: string }>("/api/templates", {
      method: "POST",
      cookie: coordinatorCookie,
      body: JSON.stringify({
        title: "Automated Test Banner",
        categoryId: catId,
        formatId: fmtId,
        themeId,
        width: 300,
        height: 100,
        unit: "cm",
        orientation: "landscape",
        ratio: "3:1",
        mediaLabel: "Banner",
        canvaUrl: "https://www.canva.com/design/DAGtestBanner/view?mode=preview",
        coverAssetId: uploadedTemplateAssetId,
        description: "Cloudflare Workers integration test template",
        tags: ["Test", "Banner"],
        status: "official",
      }),
    });
    expect(createTpl.status).toBe(201);
    createdTemplateId = createTpl.body.data!.id;
    expect(createTpl.body.data?.code).toBe("TPL-DAWE-017");

    // Update with new version
    const updateTpl = await apiJson<{ currentVersion: number }>(
      `/api/templates/${createdTemplateId}`,
      {
        method: "PATCH",
        cookie: coordinatorCookie,
        body: JSON.stringify({
          title: "Automated Test Banner v2",
          categoryId: catId,
          formatId: fmtId,
          themeId,
          width: 300,
          height: 100,
          unit: "cm",
          orientation: "landscape",
          ratio: "3:1",
          mediaLabel: "Banner",
          canvaUrl: "https://www.canva.com/design/DAGtestBannerV2/view?mode=preview",
          coverAssetId: uploadedTemplateAssetId,
          description: "Version 2 updated",
          tags: ["Test", "Banner"],
          status: "official",
          createNewVersion: true,
          versionLabel: "v2.0",
        }),
      },
    );
    expect(updateTpl.status).toBe(200);
    expect(updateTpl.body.data?.currentVersion).toBe(2);

    // Open Canva usage counter + favorite toggle
    const openCanva = await apiJson<{ canvaUrl: string }>(
      `/api/templates/${createdTemplateId}/open-canva`,
      { method: "POST", cookie: teacherCookie },
    );
    expect(openCanva.status).toBe(200);

    const fav = await apiJson<{ isFavorited: boolean }>(
      `/api/templates/${createdTemplateId}/favorite`,
      { method: "POST", cookie: teacherCookie },
    );
    expect(fav.body.data?.isFavorited).toBe(true);

    // Delete permanently and confirm R2 objects are removed
    const delTpl = await apiJson(`/api/templates/${createdTemplateId}`, {
      method: "DELETE",
      cookie: coordinatorCookie,
    });
    expect(delTpl.status).toBe(200);
    const r2Gone = await env.BUCKET.head(`previews/${uploadedTemplateAssetId}/full.webp`);
    expect(r2Gone).toBeNull();
  });

  it("7. Event + Apply Pack + PIC submission + Coordinator revision/approve + Cron WIB idempotency + Backup/Calendar clone", async () => {
    const taxRes = await apiJson<{
      academicYears: Array<{ id: string }>;
      categories: Array<{ id: string; parentId: string | null }>;
    }>("/api/taxonomies", { cookie: adminCookie });
    const yearId = taxRes.body.data!.academicYears[0]!.id;
    const catId = taxRes.body.data!.categories.find((c) => !c.parentId)!.id;

    const packsRes = await apiJson<Array<{ id: string }>>("/api/packs", {
      cookie: coordinatorCookie,
    });
    const packId = packsRes.body.data![0]!.id;

    const dirRes = await apiJson<Array<{ id: string; role: string }>>("/api/users/directory", {
      cookie: coordinatorCookie,
    });
    const teacherId = dirRes.body.data!.find((u) => u.role === "teacher")!.id;

    // Create event & apply pack
    const evRes = await apiJson<{ id: string; code: string }>("/api/events", {
      method: "POST",
      cookie: coordinatorCookie,
      body: JSON.stringify({
        academicYearId: yearId,
        categoryId: catId,
        title: "SPENSADA Literacy Festival",
        startDate: "2026-12-20",
        endDate: "2026-12-21",
        priority: "important",
        picUserId: teacherId,
      }),
    });
    expect(evRes.status).toBe(201);
    const eventId = evRes.body.data!.id;

    const applyPack = await apiJson<{ createdCount: number; tasks: Array<{ id: string }> }>(
      `/api/events/${eventId}/apply-pack`,
      {
        method: "POST",
        cookie: coordinatorCookie,
        body: JSON.stringify({ packId, defaultPicUserId: teacherId, daysBeforeEvent: 3 }),
      },
    );
    expect(applyPack.status).toBe(201);
    expect(applyPack.body.data!.createdCount).toBeGreaterThanOrEqual(2);
    const taskId = applyPack.body.data!.tasks[0]!.id;

    // Teacher submits Canva link for review
    const submitProgress = await apiJson<{ status: string }>(`/api/tasks/${taskId}/progress`, {
      method: "POST",
      cookie: teacherCookie,
      body: JSON.stringify({
        status: "in_review",
        submissionCanvaUrl: "https://www.canva.com/design/DAGhasilGuru/edit",
        comment: "Please review, Coordinator",
      }),
    });
    expect(submitProgress.status).toBe(200);
    expect(submitProgress.body.data?.status).toBe("in_review");

    // Coordinator requests revision, then approves
    const revReq = await apiJson<{ status: string }>(`/api/tasks/${taskId}/review`, {
      method: "POST",
      cookie: coordinatorCookie,
      body: JSON.stringify({
        decision: "request_revision",
        reviewNotes: "Please enlarge the event date font size.",
      }),
    });
    expect(revReq.body.data?.status).toBe("in_progress");

    const approveRes = await apiJson<{ status: string }>(`/api/tasks/${taskId}/review`, {
      method: "POST",
      cookie: coordinatorCookie,
      body: JSON.stringify({
        decision: "approve",
        reviewNotes: "Looks great and ready to publish.",
      }),
    });
    expect(approveRes.body.data?.status).toBe("done");

    // Teacher records publication URL
    const pubRes = await apiJson(`/api/tasks/${taskId}/publication`, {
      method: "POST",
      cookie: teacherCookie,
      body: JSON.stringify({
        publishedUrl: "https://smp1dawekudus.sch.id/literasi",
        printStatusNotes: "Printed 2 flexi sheets",
      }),
    });
    expect(pubRes.status).toBe(200);

    // Run daily Cron maintenance twice on same date -> second run creates 0 duplicate notifications
    const cronDate = new Date("2026-12-16T00:05:00Z"); // 07:05 WIB on Dec 16 (H-1 for Dec 17 deadline!)
    const cron1 = await runDailyMaintenance(env, cronDate);
    expect(cron1.notificationsCreated).toBeGreaterThan(0);
    const cron2 = await runDailyMaintenance(env, cronDate);
    expect(cron2.notificationsCreated).toBe(0);

    // Duplicate calendar to 2027/2028
    const dupYear = await apiJson<{ copiedEvents: number; copiedTasks: number }>(
      `/api/taxonomies/academic-years/${yearId}/duplicate-calendar`,
      {
        method: "POST",
        cookie: coordinatorCookie,
        body: JSON.stringify({
          targetName: "2027/2028",
          targetStartDate: "2027-07-01",
          targetEndDate: "2028-06-30",
          yearShift: 1,
          includeTaskBlueprints: true,
          activateTarget: false,
        }),
      },
    );
    expect(dupYear.status).toBe(201);
    expect(dupYear.body.data!.copiedEvents).toBeGreaterThanOrEqual(12);

    // Super Admin JSON Backup & 1-click user password reset
    const backupResp = await SELF.fetch("https://spensadahub.example/api/system/backup.json", {
      headers: { Cookie: adminCookie },
    });
    expect(backupResp.status).toBe(200);
    const backupJson = (await backupResp.json()) as {
      schemaVersion: number;
      data: { templates: unknown[] };
    };
    expect(backupJson.schemaVersion).toBe(1);
    expect(backupJson.data.templates.length).toBeGreaterThanOrEqual(16);

    const resetPw = await apiJson<{ tempPassword: string; whatsappSendUrl: string | null }>(
      `/api/users/${teacherId}/reset-password`,
      { method: "POST", cookie: adminCookie },
    );
    expect(resetPw.status).toBe(200);
    expect(resetPw.body.data?.tempPassword.length).toBeGreaterThanOrEqual(8);
    expect(resetPw.body.data?.whatsappSendUrl).toContain("https://wa.me/6285666777888");
  });
});
