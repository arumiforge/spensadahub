import { Hono } from "hono";
import { getTodayWib } from "../shared/lib/wib";
import { fail, ok } from "./lib/response";
import { resolveSession } from "./middleware/auth";
import { attachRequestContext, baseSecurityHeaders, csrfOriginGuard } from "./middleware/security";
import { assetsRoutes } from "./routes/assets";
import { authRoutes } from "./routes/auth";
import { brandRoutes } from "./routes/brand";
import { catalogRoutes } from "./routes/catalog";
import { dashboardRoutes } from "./routes/dashboard";
import { eventsRoutes } from "./routes/events";
import { notificationsRoutes } from "./routes/notifications";
import { packsRoutes } from "./routes/packs";
import { requestsRoutes } from "./routes/requests";
import { searchRoutes } from "./routes/search";
import { systemRoutes } from "./routes/system";
import { tasksRoutes } from "./routes/tasks";
import { taxonomiesRoutes } from "./routes/taxonomies";
import { usersRoutes } from "./routes/users";
import type { AppEnv } from "./types";

const baseApp = new Hono<AppEnv>();

baseApp.use("/api/*", baseSecurityHeaders);
baseApp.use("/api/*", csrfOriginGuard);
baseApp.use("/api/*", attachRequestContext);
baseApp.use("/api/*", resolveSession);

const apiRoutes = baseApp
  .basePath("/api")
  .get("/health", async (c) => {
    // Lightweight D1 connectivity check
    const dbCheck = await c.env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>();
    return ok(c, {
      status: dbCheck?.ok === 1 ? "healthy" : "degraded",
      app: c.env.APP_NAME ?? "SPENSADA HUB",
      school: c.env.SCHOOL_NAME ?? "SMP Negeri 1 Dawe Kudus",
      runtime: "cloudflare-workers",
      timezone: "Asia/Jakarta",
      todayWib: getTodayWib(),
    });
  })
  .route("/", authRoutes)
  .route("/assets", assetsRoutes)
  .route("/taxonomies", taxonomiesRoutes)
  .route("/templates", catalogRoutes)
  .route("/packs", packsRoutes)
  .route("/events", eventsRoutes)
  .route("/tasks", tasksRoutes)
  .route("/requests", requestsRoutes)
  .route("/brand", brandRoutes)
  .route("/users", usersRoutes)
  .route("/search", searchRoutes)
  .route("/admin", dashboardRoutes)
  .route("/notifications", notificationsRoutes)
  .route("/system", systemRoutes);

baseApp.notFound((c) => {
  if (c.req.path.startsWith("/api/")) {
    return fail(c, 404, "ENDPOINT_NOT_FOUND", "Endpoint API tidak ditemukan.");
  }
  return c.text("Not Found", 404);
});

baseApp.onError((err, c) => {
  console.error("Unhandled API Error:", err);
  return fail(
    c,
    500,
    "INTERNAL_ERROR",
    "Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.",
  );
});

export type AppType = typeof apiRoutes;
export { baseApp as app };
