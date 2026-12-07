import { describe, it, expect, afterEach, vi } from "vitest";
import { resolveApiBase } from "@/services/api";

describe("resolveApiBase & production VITE_API_BASE configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("preserves relative /api fallback for local dev and Docker Nginx", () => {
    expect(resolveApiBase(undefined)).toBe("/api");
    expect(resolveApiBase("")).toBe("/api");
    expect(resolveApiBase("   ")).toBe("/api");
    expect(resolveApiBase("/")).toBe("/api");
    expect(resolveApiBase("/api")).toBe("/api");
    expect(resolveApiBase("/api/")).toBe("/api");
  });

  it("normalizes trailing slashes and /api suffixes for deployed backend origins", () => {
    expect(resolveApiBase("https://elyqor.onrender.com")).toBe("https://elyqor.onrender.com/api");
    expect(resolveApiBase("https://elyqor.onrender.com/")).toBe("https://elyqor.onrender.com/api");
    expect(resolveApiBase("https://elyqor.onrender.com///")).toBe("https://elyqor.onrender.com/api");
    expect(resolveApiBase("https://elyqor.onrender.com/api")).toBe("https://elyqor.onrender.com/api");
    expect(resolveApiBase("https://elyqor.onrender.com/api/")).toBe("https://elyqor.onrender.com/api");
    expect(resolveApiBase("  http://localhost:8080/api/  ")).toBe("http://localhost:8080/api");
  });

  it("configures axios instance baseURL from import.meta.env.VITE_API_BASE", async () => {
    vi.stubEnv("VITE_API_BASE", "https://elyqor.onrender.com/");
    vi.resetModules();
    const prodModule = await import("@/services/api");
    expect(prodModule.API_BASE).toBe("https://elyqor.onrender.com/api");
    expect(prodModule.api.defaults.baseURL).toBe("https://elyqor.onrender.com/api");

    vi.stubEnv("VITE_API_BASE", "");
    vi.resetModules();
    const localModule = await import("@/services/api");
    expect(localModule.API_BASE).toBe("/api");
    expect(localModule.api.defaults.baseURL).toBe("/api");
  });
});
