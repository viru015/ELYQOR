import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test.describe("Diagnostic - All Routes", () => {
  test("check if landing page renders", async ({ page }) => {
    const consoleMessages: string[] = [];
    const jsErrors: string[] = [];

    page.on("console", (msg) => {
      consoleMessages.push(`[${msg.type()}] ${msg.text()}`);
    });

    page.on("pageerror", (err) => {
      jsErrors.push(err.message);
    });

    await page.goto("/", { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);

    console.log("URL:", page.url());
    console.log("Title:", await page.title());
    console.log("H1 count:", await page.locator("h1").count());
    console.log("Body text length:", (await page.locator("body").textContent())?.length || 0);
    console.log("JS errors:", jsErrors);
    console.log("Console messages (first 10):", consoleMessages.slice(0, 10));

    const rootHtml = await page.locator("#root").evaluate((el) => {
      if (!el) return "NO ROOT";
      return {
        children: el.children.length,
        firstChildTag: el.firstElementChild?.tagName,
        textLength: el.textContent?.length || 0,
        textPreview: el.textContent?.substring(0, 200),
      };
    });
    console.log("#root:", JSON.stringify(rootHtml));

    await page.screenshot({ path: "/tmp/landing-diag.png", fullPage: true });

    // Assertions
    await expect(page).toHaveTitle(/MockMate/);
    const h1Count = await page.locator("h1").count();
    expect(h1Count).toBeGreaterThanOrEqual(1);
    expect(jsErrors.length).toBe(0);
  });

  test("check if dashboard renders with token in localStorage", async ({ page }) => {
    // Pre-register
    const email = `route${Date.now()}@test.com`;
    await page.request.post("/api/auth/register", {
      data: { email, password: "password123", fullName: "Route User" },
    });

    // Login via API to get token
    const loginRes = await page.request.post("/api/auth/login", {
      data: { email, password: "password123" },
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // Set token in localStorage and navigate directly to dashboard
    await page.goto("/login", { waitUntil: "networkidle" });
    const userJson = JSON.stringify({ id: "test", email, fullName: "Route User", role: "USER" });
    await page.evaluate(
      `localStorage.setItem("mockmate_token", ${JSON.stringify(token)}); localStorage.setItem("mockmate_user", ${JSON.stringify(userJson)});`
    );

    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);

    console.log("=== DIRECT DASHBOARD NAVIGATION ===");
    console.log("URL:", page.url());
    console.log("H1 count:", await page.locator("h1").count());
    console.log("Body text:", (await page.locator("body").textContent())?.substring(0, 200));

    const rootHtml = await page.locator("#root").evaluate((el) => {
      if (!el) return "NO ROOT";
      return {
        children: el.children.length,
        firstChildTag: el.firstElementChild?.tagName,
        textLength: el.textContent?.length || 0,
        textPreview: el.textContent?.substring(0, 200),
      };
    });
    console.log("#root:", JSON.stringify(rootHtml));

    await page.screenshot({ path: "/tmp/dashboard-direct.png", fullPage: true });

    // Assertions
    await expect(page.url()).toContain("/dashboard");
    await expect(page.locator("h1")).toContainText(/Dashboard/i);
  });
});
