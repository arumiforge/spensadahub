import { QueryClient } from "@tanstack/react-query";
import { hc } from "hono/client";
import type { AppType } from "../../server/app";
import type { ApiEnvelope } from "../../shared/types/api";

export const rpcClient = hc<AppType>("/");

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 600_000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});

export class ApiError extends Error {
  code: string;
  status: number;
  details?: unknown;

  constructor(message: string, code = "API_ERROR", status = 400, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const resp = await fetch(path, {
    ...options,
    headers,
    credentials: "same-origin",
  });

  const contentType = resp.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    if (!resp.ok) {
      throw new ApiError(`Request failed (${resp.status})`, "HTTP_ERROR", resp.status);
    }
    return (await resp.text()) as unknown as T;
  }

  const json = (await resp.json()) as ApiEnvelope<T>;
  if (!resp.ok || !json.ok) {
    throw new ApiError(
      json.error?.message || "An error occurred while processing the request.",
      json.error?.code || "API_ERROR",
      resp.status,
      json.error?.details,
    );
  }

  return json.data as T;
}

export async function apiRequestWithMeta<T>(
  path: string,
  options: RequestInit = {},
): Promise<{ data: T; meta: NonNullable<ApiEnvelope<T>["meta"]> }> {
  const resp = await fetch(path, {
    ...options,
    credentials: "same-origin",
  });
  const json = (await resp.json()) as ApiEnvelope<T>;
  if (!resp.ok || !json.ok) {
    throw new ApiError(
      json.error?.message || "Failed to load data.",
      json.error?.code || "API_ERROR",
      resp.status,
      json.error?.details,
    );
  }
  return {
    data: json.data as T,
    meta: json.meta ?? { page: 1, pageSize: 24, total: 0, totalPages: 1 },
  };
}
