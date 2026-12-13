import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { notifications } from "../db/schema";
import { ok } from "../lib/response";
import { requireAuth } from "../middleware/auth";
import type { AppEnv } from "../types";

export const notificationsRoutes = new Hono<AppEnv>()
  .get("/", requireAuth, async (c) => {
    const db = c.get("db");
    const user = c.get("user")!;
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30);

    const unreadCount = rows.filter((n) => !n.isRead).length;
    return ok(c, { unreadCount, items: rows });
  })
  .post("/:id/read", requireAuth, async (c) => {
    const id = c.req.param("id");
    const db = c.get("db");
    const user = c.get("user")!;
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, user.id)));
    return ok(c, { read: true });
  })
  .post("/read-all", requireAuth, async (c) => {
    const db = c.get("db");
    const user = c.get("user")!;
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.userId, user.id));
    return ok(c, { readAll: true });
  });
