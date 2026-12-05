import type { AxiosError, AxiosInstance } from "axios";
import axios from "axios";
import type { ApiError } from "@/types";

const API_BASE = "/api";

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = typeof localStorage !== "undefined" ? localStorage.getItem("mockmate_token") : null;
  if (token) config.headers.Authorization = `Bearer ${token}`;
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
      if (!window.location.pathname.includes("/login") && !window.location.pathname.includes("/register")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  },
);

export function extractMessage(err: unknown): string {
  const e = err as AxiosError<ApiError>;
  return e.response?.data?.message || e.message || "An unexpected error occurred";
}
