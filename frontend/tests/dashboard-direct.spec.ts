import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test.describe("Dashboard Direct Navigation", () => {
  const email = `direct${Date.now()}@test.com`;
  const password = "password123";
  const fullName = "Direct User";

  test("dashboard with token in localStorage", async ({ page }) => {
    const consoleMessages: string[] = [];
    const jsErrors: string[] = [];

    page.on("console", (msg) => {
      consoleMessages.push(`[${msg.type()}] ${msg.text()}`);
    });

    page.on("pageerror", (err) => {
      jsErrors.push(err.message);
    });

    // Pre-register and login via API to get token
    await page.request.post("/api/auth/register", {
      data: { email, password, fullName },
    });
    const loginRes = await page.request.post("/api/auth/login", {
      data: { email, password },
    });
    const loginData = await loginRes.json();
    const token = loginData.token;

    // Set token in localStorage on login page, then navigate to dashboard
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.evaluate(({ t, em, fn }) => {
      localStorage.setItem("mockmate_token", t);
      localStorage.setItem(
        "mockmate_user",
        JSON.stringify({ id: "test-direct", email: em, fullName: fn, role: "USER" })
      );
    }, { t: token, em: email, fn: fullName });

    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await page.waitForTimeout(3000);

    console.log("=== DIRECT DASHBOARD NAVIGATION ===");
    console.log("URL:", page.url());
    console.log("Title:", await page.title());

    // Count H1 elements
    const h1Count = await page.locator("h1").count();
    console.log("H1 count:", h1Count);
    if (h1Count > 0) {
      console.log("H1 text:", await page.locator("h1").first().textContent());
    }

    // Check #root
    const rootInfo = await page.locator("#root").evaluate((el) => {
      if (!el) return { exists: false };
      return {
        exists: true,
        children: el.children.length,
        hasH1: !!el.querySelector("h1"),
        textLength: el.textContent?.length || 0,
        textPreview: el.textContent?.substring(0, 200),
      };
    }, {});
    console.log("#root info:", JSON.stringify(rootInfo));

    // Check body text
    const bodyText = await page.locator("body").textContent();
    console.log("Body text preview:", bodyText?.substring(0, 300));

    console.log("JS errors:", jsErrors);
    console.log("Console messages:", consoleMessages.slice(0, 10));

    await page.screenshot({ path: "/tmp/dashboard-direct-final.png", fullPage: true });
  });

  test("landing page renders correctly", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await page.waitForTimeout(2000);

    console.log("=== LANDING PAGE ===");
    console.log("URL:", page.url());
    console.log("H1 count:", await page.locator("h1").count());
    console.log("Title:", await page.title());

    const rootInfo = await page.locator("#root").evaluate((el) => {
      if (!el) return { exists: false };
      return {
        exists: true,
        children: el.children.length,
        hasH1: !!el.querySelector("h1"),
        textLength: el.textContent?.length || 0,
      };
    }, {});
    console.log("#root info:", JSON.stringify(rootInfo));

    await page.screenshot({ path: "/tmp/landing-final.png", fullPage: true });
  });
});
