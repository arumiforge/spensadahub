import { app } from "./app";
import { runDailyMaintenance } from "./services/cron";
import type { AppBindings } from "./types";

export default {
  fetch: app.fetch,
  async scheduled(
    _controller: ScheduledController,
    env: AppBindings,
    ctx: ExecutionContext,
  ): Promise<void> {
    ctx.waitUntil(
      runDailyMaintenance(env).catch((err) => {
        console.error("Daily Cron maintenance failed:", err);
      }),
    );
  },
} satisfies ExportedHandler<AppBindings>;
