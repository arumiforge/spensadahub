import type { Context } from "hono";
import type { AuthUser } from "../shared/types/api";
import type { Database } from "./db/client";

export interface AppBindings {
  DB: D1Database;
  BUCKET: R2Bucket;
  APP_NAME?: string;
  SCHOOL_NAME?: string;
  TIMEZONE?: string;
  ALLOWED_ORIGINS?: string;
  INITIAL_ADMIN_EMAIL?: string;
  INITIAL_ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_BUCKET_NAME?: string;
  NOTIFICATION_WEBHOOK_URL?: string;
}

export interface AppVariables {
  db: Database;
  user: AuthUser | null;
  sessionId: string | null;
  requestId: string;
  clientIp: string;
}

export interface AppEnv {
  Bindings: AppBindings;
  Variables: AppVariables;
}

export type AppContext = Context<AppEnv>;
