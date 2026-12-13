import { inArray } from "drizzle-orm";
import { Hono } from "hono";
import { events, templatePacks, templates } from "../db/schema";
import { ok } from "../lib/response";
import { requireAuth } from "../middleware/auth";
import { querySearchFts } from "../services/search";
import type { AppEnv } from "../types";

export const searchRoutes = new Hono<AppEnv>().get("/", requireAuth, async (c) => {
  const q = c.req.query("q")?.trim() ?? "";
  if (!q) {
    return ok(c, { templates: [], packs: [], events: [], tasks: [] });
  }

  const db = c.get("db");
  const hits = await querySearchFts(c.env.DB, q, undefined, 40);

  const tplIds = hits.filter((h) => h.entityType === "template").map((h) => h.entityId);
  const packIds = hits.filter((h) => h.entityType === "pack").map((h) => h.entityId);
  const eventIds = hits.filter((h) => h.entityType === "event").map((h) => h.entityId);

  const [tplRows, packRows, eventRows] = await Promise.all([
    tplIds.length > 0
      ? db
          .select({ id: templates.id, slug: templates.slug, code: templates.code })
          .from(templates)
          .where(inArray(templates.id, tplIds))
      : Promise.resolve([]),
    packIds.length > 0
      ? db
          .select({ id: templatePacks.id, slug: templatePacks.slug, code: templatePacks.code })
          .from(templatePacks)
          .where(inArray(templatePacks.id, packIds))
      : Promise.resolve([]),
    eventIds.length > 0
      ? db
          .select({ id: events.id, slug: events.slug, code: events.code })
          .from(events)
          .where(inArray(events.id, eventIds))
      : Promise.resolve([]),
  ]);

  const tplSlugMap = new Map(tplRows.map((x) => [x.id, x.slug]));
  const packSlugMap = new Map(packRows.map((x) => [x.id, x.slug]));
  const eventSlugMap = new Map(eventRows.map((x) => [x.id, x.slug]));

  return ok(c, {
    templates: hits
      .filter((h) => h.entityType === "template")
      .slice(0, 10)
      .map((h) => ({ ...h, href: `/templates/${tplSlugMap.get(h.entityId) ?? h.entityId}` })),
    packs: hits
      .filter((h) => h.entityType === "pack")
      .slice(0, 6)
      .map((h) => ({ ...h, href: `/packs/${packSlugMap.get(h.entityId) ?? h.entityId}` })),
    events: hits
      .filter((h) => h.entityType === "event")
      .slice(0, 6)
      .map((h) => ({ ...h, href: `/events/${eventSlugMap.get(h.entityId) ?? h.entityId}` })),
    tasks: hits
      .filter((h) => h.entityType === "task")
      .slice(0, 8)
      .map((h) => ({ ...h, href: `/my-tasks?task=${h.entityId}` })),
  });
});
