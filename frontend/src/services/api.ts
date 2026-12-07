import type { AxiosError, AxiosInstance } from "axios";
import axios from "axios";
import type { ApiError } from "@/types";

/**
 * Resolves the API base URL from VITE_API_BASE while preserving relative `/api`
 * fallback for local Vite dev server and Docker Nginx proxying.
 */
export function resolveApiBase(rawBase?: string): string {
  const trimmed = typeof rawBase === "string" ? rawBase.trim().replace(/\/+$/, "") : "";
  if (!trimmed) {
    return "/api";
  }
  if (trimmed === "/api" || trimmed.endsWith("/api")) {
    return trimmed;
  }
  return `${trimmed}/api`;
}

export const API_BASE = resolveApiBase(import.meta.env.VITE_API_BASE);

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE,
  timeout: 120000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("mockmate_token") : null;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err: AxiosError<ApiError>) => {
    if (err.response?.status === 401) {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem("mockmate_token");
        localStorage.removeItem("mockmate_user");
      }
      if (typeof window !== "undefined") {
        const p = window.location.pathname;
        if (p !== "/" && !p.includes("/login") && !p.includes("/register")) {
          window.location.href = "/login";
        }
      }
    }
    return Promise.reject(err);
  },
);

function cleanBackendMessage(raw: string): string {
  const trimmed = raw.trim();
  // Strip Spring ResponseStatusException prefixes like `404 NOT_FOUND "..."` cleanly
  const quoted = trimmed.match(/^\d{3}\s+[A-Z0-9_]+\s+"?([^"]+)"?$/);
  const candidate = quoted?.[1]?.trim() || trimmed;
  if (
    /(^|\s)(java\.|org\.springframework\.|org\.hibernate\.|PSQLException|SQL \[|PreparedStatementCallback)/i.test(
      candidate,
    )
  ) {
    return "An unexpected server error occurred. Please try again.";
  }
  return candidate;
}

export function extractMessage(err: unknown): string {
  const e = err as AxiosError<ApiError | string>;
  if (e?.code === "ECONNABORTED" || (typeof e?.message === "string" && /timeout/i.test(e.message))) {
    return "The request took too long to respond. Your data is safe—please retry.";
  }
  if (e?.response?.status === 429) {
    const retryAfter = e.response.headers?.["retry-after"];
    const baseMsg =
      e.response.data && typeof e.response.data === "object" && "message" in e.response.data && typeof e.response.data.message === "string"
        ? cleanBackendMessage(e.response.data.message)
        : "Too many requests. Please wait a moment before retrying.";
    return retryAfter ? `${baseMsg} (Retry after ${retryAfter}s)` : baseMsg;
  }
  const data = e?.response?.data;
  if (data && typeof data === "object" && "message" in data && typeof data.message === "string" && data.message.trim()) {
    return cleanBackendMessage(data.message.trim());
  }
  if (typeof data === "string" && data.trim() && !data.trim().startsWith("<")) {
    return cleanBackendMessage(data.trim());
  }
  if (e?.response?.status === 401) {
    return "Your session has expired. Please sign in again.";
  }
  if (e?.response?.status === 503) {
    return "The AI evaluation service is temporarily unavailable. Please try again in a moment.";
  }
  if (e?.response?.status === 502 || e?.response?.status === 504) {
    return "The server took too long to respond. Your data is safe—please retry.";
  }
  return e?.message || "An unexpected error occurred";
}
