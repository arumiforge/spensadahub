import { and, eq, inArray, lt } from "drizzle-orm";
import { diffDaysWib, formatWibDate, getTodayWib } from "../../shared/lib/wib";
import { createDb } from "../db/client";
import { auditLogs, events, eventTasks, mediaAssets, sessions, users } from "../db/schema";
import { pushNotification } from "../lib/response";
import type { AppBindings } from "../types";
import { deleteMediaAssetWithR2 } from "./r2";

export interface CronMaintenanceSummary {
  todayWib: string;
  notificationsCreated: number;
  orphanAssetsRemoved: number;
  auditLogsRotated: number;
  expiredSessionsRemoved: number;
  webhookDispatched: boolean;
}

/**
 * Daily 07:00 WIB (00:00 UTC) Cloudflare Cron Trigger handler.
 * Idempotent across retries via notifications.dedupe_key.
 */
export async function runDailyMaintenance(
  env: AppBindings,
  now: Date = new Date(),
): Promise<CronMaintenanceSummary> {
  const db = createDb(env.DB);
  const todayWib = getTodayWib(now);
  let notificationsCreated = 0;

  // 1. Evaluate active event tasks for H-3, H-1, and Overdue reminders in WIB
  const activeTasks = await db
    .select({
      id: eventTasks.id,
      title: eventTasks.title,
      deadlineDate: eventTasks.deadlineDate,
      status: eventTasks.status,
      picUserId: eventTasks.picUserId,
      eventId: eventTasks.eventId,
      eventTitle: events.title,
      eventSlug: events.slug,
    })
    .from(eventTasks)
    .innerJoin(events, eq(eventTasks.eventId, events.id))
    .where(inArray(eventTasks.status, ["todo", "in_progress", "in_review"]));

  const managers = await db
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.role, ["super_admin", "coordinator"]), eq(users.isActive, true)));

  const managerIds = managers.map((m) => m.id);
  const alertLines: string[] = [];

  for (const task of activeTasks) {
    const daysRemaining = diffDaysWib(task.deadlineDate, todayWib);
    let notifType: "deadline_h3" | "deadline_h1" | "overdue" | null = null;
    let headline = "";

    if (daysRemaining < 0) {
      notifType = "overdue";
      const lateDays = Math.abs(daysRemaining);
      headline =
        lateDays === 1 ? `1 day overdue: ${task.title}` : `${lateDays} days overdue: ${task.title}`;
    } else if (daysRemaining === 0 || daysRemaining === 1) {
      notifType = "deadline_h1";
      headline =
        daysRemaining === 0 ? `Due Today: ${task.title}` : `Due Tomorrow (D-1): ${task.title}`;
    } else if (daysRemaining === 3) {
      notifType = "deadline_h3";
      headline = `D-3 Reminder: ${task.title}`;
    }

    if (!notifType) continue;

    alertLines.push(`• ${headline} (${task.eventTitle})`);

    const recipients = new Set<string>(managerIds);
    if (task.picUserId) recipients.add(task.picUserId);

    for (const recipientId of recipients) {
      const dedupeKey = `${todayWib}:${notifType}:${task.id}:${recipientId}`;
      const before = await db.query.notifications.findFirst({
        where: (t, { eq: eqCol }) => eqCol(t.dedupeKey, dedupeKey),
        columns: { id: true },
      });
      if (!before) {
        await pushNotification(db, {
          userId: recipientId,
          type: notifType,
          title: headline,
          body: `Event "${task.eventTitle}" — due ${formatWibDate(task.deadlineDate, "long")}.`,
          linkPath: `/events/${task.eventSlug}?task=${task.id}`,
          dedupeKey,
        });
        notificationsCreated++;
      }
    }
  }

  // 2. Clean up orphaned pending R2 uploads older than 24 hours
  const uploadCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const orphanAssets = await db
    .select({ id: mediaAssets.id })
    .from(mediaAssets)
    .where(and(eq(mediaAssets.status, "pending"), lt(mediaAssets.createdAt, uploadCutoff)));

  for (const asset of orphanAssets) {
    await deleteMediaAssetWithR2(db, env.BUCKET, asset.id);
  }

  // 3. Rotate audit logs older than 365 days
  const auditCutoff = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000).toISOString();
  const deletedLogs = await db
    .delete(auditLogs)
    .where(lt(auditLogs.createdAt, auditCutoff))
    .returning({ id: auditLogs.id });

  // 4. Prune expired sessions
  const deletedSessions = await db
    .delete(sessions)
    .where(lt(sessions.expiresAt, now.toISOString()))
    .returning({ id: sessions.id });

  // 5. Optional external webhook (Telegram/WA gateway/etc.) if configured
  let webhookDispatched = false;
  if (env.NOTIFICATION_WEBHOOK_URL?.trim() && alertLines.length > 0) {
    try {
      await fetch(env.NOTIFICATION_WEBHOOK_URL.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app: "SPENSADA HUB",
          dateWib: todayWib,
          summary: `SPENSADA HUB Design Deadline Digest (${todayWib})`,
          items: alertLines,
        }),
      });
      webhookDispatched = true;
    } catch (err) {
      console.error("Optional NOTIFICATION_WEBHOOK_URL dispatch failed:", err);
    }
  }

  return {
    todayWib,
    notificationsCreated,
    orphanAssetsRemoved: orphanAssets.length,
    auditLogsRotated: deletedLogs.length,
    expiredSessionsRemoved: deletedSessions.length,
    webhookDispatched,
  };
}
