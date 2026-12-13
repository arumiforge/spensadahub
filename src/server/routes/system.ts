import { desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { nowIsoUtc } from "../../shared/lib/wib";
import { backupSnapshotSchema } from "../../shared/schemas";
import {
  academicYears,
  auditLogs,
  brandAssets,
  categories,
  events,
  eventTasks,
  formats,
  settings,
  templatePackItems,
  templatePacks,
  templateRequests,
  templates,
  themes,
  users,
} from "../db/schema";
import { ok, recordAuditLog, validateJson } from "../lib/response";
import { requireRole } from "../middleware/auth";
import { runDailyMaintenance } from "../services/cron";
import { rebuildSearchFts } from "../services/search";
import type { AppEnv } from "../types";

export const systemRoutes = new Hono<AppEnv>()
  .get("/audit-logs", requireRole("super_admin"), async (c) => {
    const db = c.get("db");
    const [logs, allUsers] = await Promise.all([
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100),
      db.select({ id: users.id, name: users.name, email: users.email }).from(users),
    ]);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    return ok(
      c,
      logs.map((l) => ({
        ...l,
        actorName: l.actorUserId ? (userMap.get(l.actorUserId)?.name ?? "Pengguna") : "Sistem",
      })),
    );
  })
  .post("/run-maintenance", requireRole("super_admin"), async (c) => {
    const summary = await runDailyMaintenance(c.env);
    await recordAuditLog(c.get("db"), {
      actorUserId: c.get("user")!.id,
      action: "system.run_maintenance",
      entityType: "system",
      entityId: "cron",
      summary: `Menjalankan pemeliharaan manual (${summary.notificationsCreated} pengingat, ${summary.orphanAssetsRemoved} aset R2 dibersihkan)`,
      ipAddress: c.get("clientIp"),
    });
    return ok(c, summary);
  })
  .get("/backup.json", requireRole("super_admin"), async (c) => {
    const db = c.get("db");
    const [
      settingsRows,
      yearsRows,
      catRows,
      themeRows,
      formatRows,
      userRows,
      tplRows,
      packRows,
      packItemRows,
      eventRows,
      taskRows,
      requestRows,
      brandRows,
    ] = await Promise.all([
      db.select().from(settings),
      db.select().from(academicYears),
      db.select().from(categories),
      db.select().from(themes),
      db.select().from(formats),
      // Export safe user profiles (exclude passwordHash & googleSub tokens)
      db
        .select({
          id: users.id,
          email: users.email,
          username: users.username,
          name: users.name,
          nipOrUnit: users.nipOrUnit,
          whatsapp: users.whatsapp,
          role: users.role,
          isActive: users.isActive,
          createdAt: users.createdAt,
          updatedAt: users.updatedAt,
        })
        .from(users),
      db.select().from(templates),
      db.select().from(templatePacks),
      db.select().from(templatePackItems),
      db.select().from(events),
      db.select().from(eventTasks),
      db.select().from(templateRequests),
      db.select().from(brandAssets),
    ]);

    const snapshot = {
      schemaVersion: 1,
      exportedAt: nowIsoUtc(),
      schoolName: "SMP Negeri 1 Dawe Kudus",
      data: {
        settings: settingsRows,
        academicYears: yearsRows,
        categories: catRows,
        themes: themeRows,
        formats: formatRows,
        users: userRows,
        templates: tplRows,
        templatePacks: packRows,
        templatePackItems: packItemRows,
        events: eventRows,
        eventTasks: taskRows,
        templateRequests: requestRows,
        brandAssets: brandRows,
      },
    };

    const dateTag = snapshot.exportedAt.slice(0, 10);
    return new Response(JSON.stringify(snapshot, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="spensada-hub-backup-${dateTag}.json"`,
      },
    });
  })
  .post("/restore", requireRole("super_admin"), validateJson(backupSnapshotSchema), async (c) => {
    const db = c.get("db");
    const actor = c.get("user")!;
    const snapshot = c.req.valid("json");
    const d = snapshot.data;
    const now = nowIsoUtc();

    let restoredCounts = 0;

    for (const row of d.settings) {
      if (typeof row.key === "string" && typeof row.valueJson === "string") {
        await db
          .insert(settings)
          .values({ key: row.key, valueJson: row.valueJson, updatedAt: now })
          .onConflictDoUpdate({
            target: settings.key,
            set: { valueJson: row.valueJson, updatedAt: now },
          });
        restoredCounts++;
      }
    }

    for (const row of d.academicYears) {
      if (typeof row.id === "string" && typeof row.name === "string") {
        await db
          .insert(academicYears)
          .values({
            id: row.id,
            name: row.name,
            startDate: String(row.startDate ?? "2026-07-01"),
            endDate: String(row.endDate ?? "2027-06-30"),
            isActive: Boolean(row.isActive),
            createdAt: String(row.createdAt ?? now),
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    for (const row of d.categories) {
      if (
        typeof row.id === "string" &&
        typeof row.name === "string" &&
        typeof row.slug === "string"
      ) {
        await db
          .insert(categories)
          .values({
            id: row.id,
            parentId: typeof row.parentId === "string" ? row.parentId : null,
            codeNum: String(row.codeNum ?? "99"),
            name: row.name,
            slug: row.slug,
            description: String(row.description ?? ""),
            icon: String(row.icon ?? "Folder"),
            sortOrder: Number(row.sortOrder ?? 50),
            isActive: row.isActive !== false,
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    for (const row of d.themes) {
      if (
        typeof row.id === "string" &&
        typeof row.name === "string" &&
        typeof row.slug === "string"
      ) {
        await db
          .insert(themes)
          .values({
            id: row.id,
            name: row.name,
            slug: row.slug,
            primaryHex: String(row.primaryHex ?? "#0F2942"),
            secondaryHex: String(row.secondaryHex ?? "#1D4ED8"),
            accentHex: String(row.accentHex ?? "#F59E0B"),
            bgSoftHex: String(row.bgSoftHex ?? "#EFF6FF"),
            usageHint: String(row.usageHint ?? ""),
            sortOrder: Number(row.sortOrder ?? 10),
            isActive: row.isActive !== false,
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    for (const row of d.formats) {
      if (
        typeof row.id === "string" &&
        typeof row.name === "string" &&
        typeof row.slug === "string"
      ) {
        await db
          .insert(formats)
          .values({
            id: row.id,
            name: row.name,
            slug: row.slug,
            mediaType: String(row.mediaType ?? "Desain"),
            defaultWidth: Number(row.defaultWidth ?? 1080),
            defaultHeight: Number(row.defaultHeight ?? 1080),
            defaultUnit: (row.defaultUnit as "cm" | "px" | "mm") ?? "px",
            defaultOrientation:
              (row.defaultOrientation as "landscape" | "portrait" | "square") ?? "square",
            defaultRatio: String(row.defaultRatio ?? "1:1"),
            icon: String(row.icon ?? "LayoutTemplate"),
            printGuideline: String(row.printGuideline ?? ""),
            isQuickAction: Boolean(row.isQuickAction),
            sortOrder: Number(row.sortOrder ?? 10),
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    for (const row of d.users) {
      if (
        typeof row.id === "string" &&
        typeof row.email === "string" &&
        typeof row.name === "string"
      ) {
        await db
          .insert(users)
          .values({
            id: row.id,
            email: row.email.toLowerCase(),
            username: typeof row.username === "string" ? row.username : null,
            name: row.name,
            nipOrUnit: typeof row.nipOrUnit === "string" ? row.nipOrUnit : null,
            whatsapp: typeof row.whatsapp === "string" ? row.whatsapp : null,
            role: (row.role as "super_admin" | "coordinator" | "teacher") ?? "teacher",
            isActive: row.isActive !== false,
            createdAt: String(row.createdAt ?? now),
            updatedAt: now,
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    for (const row of d.templates) {
      if (
        typeof row.id === "string" &&
        typeof row.code === "string" &&
        typeof row.title === "string"
      ) {
        await db
          .insert(templates)
          .values({
            id: row.id,
            code: row.code,
            title: row.title,
            slug: String(row.slug ?? row.id),
            categoryId: String(row.categoryId),
            subcategoryId: typeof row.subcategoryId === "string" ? row.subcategoryId : null,
            formatId: String(row.formatId),
            themeId: String(row.themeId),
            width: Number(row.width ?? 1080),
            height: Number(row.height ?? 1080),
            unit: (row.unit as "cm" | "px" | "mm") ?? "px",
            orientation: (row.orientation as "landscape" | "portrait" | "square") ?? "square",
            ratio: String(row.ratio ?? "1:1"),
            mediaLabel: String(row.mediaLabel ?? "Digital"),
            canvaUrl: String(row.canvaUrl ?? "https://www.canva.com"),
            canvaLinkType: (row.canvaLinkType as "template" | "design_view") ?? "template",
            coverAssetId: null,
            coverFallbackSvgKey:
              typeof row.coverFallbackSvgKey === "string" ? row.coverFallbackSvgKey : row.code,
            description: String(row.description ?? ""),
            tagsJson: String(row.tagsJson ?? "[]"),
            printSpecs: String(row.printSpecs ?? ""),
            captionTemplate: String(row.captionTemplate ?? ""),
            status:
              (row.status as "official" | "recommended" | "seasonal" | "archived") ?? "official",
            isFeatured: Boolean(row.isFeatured),
            isRecommended: Boolean(row.isRecommended),
            currentVersion: Number(row.currentVersion ?? 1),
            useCount: Number(row.useCount ?? 0),
            createdBy: actor.id,
            createdAt: String(row.createdAt ?? now),
            updatedAt: now,
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    for (const row of d.templatePacks) {
      if (
        typeof row.id === "string" &&
        typeof row.code === "string" &&
        typeof row.title === "string"
      ) {
        await db
          .insert(templatePacks)
          .values({
            id: row.id,
            code: row.code,
            title: row.title,
            slug: String(row.slug ?? row.id),
            description: String(row.description ?? ""),
            categoryId: String(row.categoryId),
            themeId: String(row.themeId),
            academicYearId: typeof row.academicYearId === "string" ? row.academicYearId : null,
            isFeatured: Boolean(row.isFeatured),
            isActive: row.isActive !== false,
            createdAt: String(row.createdAt ?? now),
            updatedAt: now,
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    for (const row of d.templatePackItems) {
      if (
        typeof row.id === "string" &&
        typeof row.packId === "string" &&
        typeof row.templateId === "string"
      ) {
        await db
          .insert(templatePackItems)
          .values({
            id: row.id,
            packId: row.packId,
            templateId: row.templateId,
            itemLabel: String(row.itemLabel ?? "Desain"),
            sortOrder: Number(row.sortOrder ?? 1),
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    for (const row of d.events) {
      if (
        typeof row.id === "string" &&
        typeof row.code === "string" &&
        typeof row.title === "string"
      ) {
        await db
          .insert(events)
          .values({
            id: row.id,
            code: row.code,
            academicYearId: String(row.academicYearId),
            categoryId: String(row.categoryId),
            packId: typeof row.packId === "string" ? row.packId : null,
            title: row.title,
            slug: String(row.slug ?? row.id),
            description: String(row.description ?? ""),
            location: String(row.location ?? "SMP Negeri 1 Dawe Kudus"),
            startDate: String(row.startDate ?? "2026-07-13"),
            endDate: String(row.endDate ?? "2026-07-13"),
            priority: (row.priority as "normal" | "important" | "urgent") ?? "normal",
            picUserId: null,
            isArchived: Boolean(row.isArchived),
            createdBy: actor.id,
            createdAt: String(row.createdAt ?? now),
            updatedAt: now,
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    for (const row of d.eventTasks) {
      if (
        typeof row.id === "string" &&
        typeof row.eventId === "string" &&
        typeof row.title === "string"
      ) {
        await db
          .insert(eventTasks)
          .values({
            id: row.id,
            eventId: row.eventId,
            title: row.title,
            formatId: typeof row.formatId === "string" ? row.formatId : null,
            templateId: typeof row.templateId === "string" ? row.templateId : null,
            picUserId: typeof row.picUserId === "string" ? row.picUserId : null,
            deadlineDate: String(row.deadlineDate ?? "2026-07-13"),
            status:
              (row.status as "todo" | "in_progress" | "in_review" | "done" | "cancelled") ?? "todo",
            notes: String(row.notes ?? ""),
            submissionCanvaUrl:
              typeof row.submissionCanvaUrl === "string" ? row.submissionCanvaUrl : null,
            reviewNotes: typeof row.reviewNotes === "string" ? row.reviewNotes : null,
            reviewedBy: null,
            completedAt: typeof row.completedAt === "string" ? row.completedAt : null,
            publishedUrl: typeof row.publishedUrl === "string" ? row.publishedUrl : null,
            printStatusNotes:
              typeof row.printStatusNotes === "string" ? row.printStatusNotes : null,
            sortOrder: Number(row.sortOrder ?? 1),
            createdAt: String(row.createdAt ?? now),
            updatedAt: now,
          })
          .onConflictDoNothing();
        restoredCounts++;
      }
    }

    // Check active year exists
    const activeYears = await db
      .select()
      .from(academicYears)
      .where(eq(academicYears.isActive, true));
    if (activeYears.length === 0) {
      const firstYear = await db.query.academicYears.findFirst();
      if (firstYear) {
        await db
          .update(academicYears)
          .set({ isActive: true })
          .where(eq(academicYears.id, firstYear.id));
      }
    }

    await rebuildSearchFts(c.env.DB);
    await recordAuditLog(db, {
      actorUserId: actor.id,
      action: "system.restore_backup",
      entityType: "system",
      entityId: "backup",
      summary: `Merestore snapshot backup JSON (${restoredCounts} entitas diproses)`,
      ipAddress: c.get("clientIp"),
    });

    return ok(c, { restoredCounts });
  });
