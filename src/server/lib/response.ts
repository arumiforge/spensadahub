import { zValidator } from "@hono/zod-validator";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { z } from "zod";
import { generateId } from "../../shared/lib/ulid";
import { nowIsoUtc } from "../../shared/lib/wib";
import type { ApiEnvelope, ApiPaginationMeta } from "../../shared/types/api";
import type { Database } from "../db/client";
import { auditLogs, notifications } from "../db/schema";
import type { AppEnv } from "../types";

export function ok<T>(
  c: Context<AppEnv>,
  data: T,
  meta?: ApiPaginationMeta,
  status: ContentfulStatusCode = 200,
) {
  const body: ApiEnvelope<T> = meta ? { ok: true, data, meta } : { ok: true, data };
  return c.json(body, status);
}

export function fail(
  c: Context<AppEnv>,
  status: ContentfulStatusCode,
  code: string,
  message: string,
  details?: unknown,
) {
  const body: ApiEnvelope<never> = {
    ok: false,
    error: details !== undefined ? { code, message, details } : { code, message },
  };
  return c.json(body, status);
}

export function validateJson<T extends z.ZodType>(schema: T) {
  return zValidator("json", schema, (result, c) => {
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      return c.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: firstIssue?.message ?? "Data masukan tidak valid.",
            details: result.error.issues.map((i) => ({
              path: i.path.join("."),
              message: i.message,
            })),
          },
        },
        400,
      );
    }
  });
}

export async function recordAuditLog(
  db: Database,
  params: {
    actorUserId?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    summary: string;
    metadata?: unknown;
    ipAddress?: string | null;
  },
): Promise<void> {
  await db.insert(auditLogs).values({
    id: generateId(),
    actorUserId: params.actorUserId ?? null,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    summary: params.summary,
    metadataJson: params.metadata !== undefined ? JSON.stringify(params.metadata) : null,
    ipAddress: params.ipAddress ?? null,
    createdAt: nowIsoUtc(),
  });
}

export async function pushNotification(
  db: Database,
  params: {
    userId: string;
    type:
      | "deadline_h3"
      | "deadline_h1"
      | "overdue"
      | "task_assigned"
      | "review_submitted"
      | "revision_requested"
      | "task_approved"
      | "template_request";
    title: string;
    body: string;
    linkPath: string;
    dedupeKey?: string;
  },
): Promise<void> {
  await db
    .insert(notifications)
    .values({
      id: generateId(),
      userId: params.userId,
      type: params.type,
      title: params.title,
      body: params.body,
      linkPath: params.linkPath,
      dedupeKey: params.dedupeKey ?? null,
      isRead: false,
      createdAt: nowIsoUtc(),
    })
    .onConflictDoNothing();
}

export function normalizeWhatsappTo62(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return null;
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export function buildWhatsappUrl(
  rawPhone: string | null | undefined,
  message: string,
): string | null {
  const phone = normalizeWhatsappTo62(rawPhone);
  if (!phone) return null;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function safeExecutionWaitUntil(c: Context<AppEnv>, promise: Promise<unknown>): void {
  try {
    c.executionCtx.waitUntil(promise.catch((err) => console.error("Background task error:", err)));
  } catch {
    // In direct unit tests without ExecutionContext, resolve silently without throwing
    void promise.catch((err) => console.error("Async task error:", err));
  }
}
