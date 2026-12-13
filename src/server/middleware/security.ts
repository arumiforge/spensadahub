import { createMiddleware } from "hono/factory";
import { secureHeaders } from "hono/secure-headers";
import { generateId } from "../../shared/lib/ulid";
import { createDb } from "../db/client";
import type { AppEnv } from "../types";

export const baseSecurityHeaders = secureHeaders({
  contentSecurityPolicy: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", "https://challenges.cloudflare.com"],
    styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
    imgSrc: ["'self'", "data:", "blob:", "https://*.googleusercontent.com"],
    connectSrc: [
      "'self'",
      "https://*.r2.cloudflarestorage.com",
      "https://challenges.cloudflare.com",
    ],
    frameSrc: ["https://challenges.cloudflare.com"],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    frameAncestors: ["'none'"],
  },
  xFrameOptions: "DENY",
  xContentTypeOptions: "nosniff",
  referrerPolicy: "strict-origin-when-cross-origin",
  strictTransportSecurity: "max-age=31536000; includeSubDomains",
  permissionsPolicy: {
    camera: [],
    microphone: [],
    geolocation: [],
  },
});

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Validates Origin/Referer against request host and ALLOWED_ORIGINS on mutating requests (CSRF protection).
 * Domain-agnostic so localhost, *.workers.dev, and custom school subdomains work automatically.
 */
export const csrfOriginGuard = createMiddleware<AppEnv>(async (c, next) => {
  if (!MUTATING_METHODS.has(c.req.method)) {
    return next();
  }

  const origin = c.req.header("origin");
  if (!origin) {
    // Non-browser API clients / same-origin CLI tests without Origin header are allowed when cookie auth isn't cross-site
    return next();
  }

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return c.json(
      { ok: false, error: { code: "INVALID_ORIGIN", message: "Origin header tidak valid." } },
      403,
    );
  }

  const reqHost = new URL(c.req.url).host.toLowerCase();
  const extraAllowed = (c.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .map((item) => {
      try {
        return item.includes("://") ? new URL(item).host.toLowerCase() : item;
      } catch {
        return item;
      }
    });

  if (originHost === reqHost || extraAllowed.includes(originHost)) {
    return next();
  }

  return c.json(
    {
      ok: false,
      error: {
        code: "CSRF_ORIGIN_MISMATCH",
        message: "Permintaan ditolak karena origin tidak diizinkan.",
      },
    },
    403,
  );
});

export const attachRequestContext = createMiddleware<AppEnv>(async (c, next) => {
  c.set("db", createDb(c.env.DB));
  c.set("user", null);
  c.set("sessionId", null);
  c.set("requestId", generateId());
  const ip =
    c.req.header("cf-connecting-ip") ??
    c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
    "127.0.0.1";
  c.set("clientIp", ip);
  await next();
});
