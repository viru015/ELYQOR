import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test("debug login", async ({ page }) => {
  const email = `debug${Date.now()}@test.com`;
  const password = "password123";

  // First register
  await page.goto("/register", { waitUntil: "networkidle" });
  await expect(page.locator("h1").first()).toContainText(/Create account/i);
  await page.fill('input[id="fullName"]', "Debug User");
  await page.fill('input[id="email"]', email);
  await page.fill('input[id="password"]', password);
  await page.click("button[type=submit]");
  await page.waitForURL(/configure|\/dashboard/, { timeout: 15000 });

  // Registration should redirect to configure or dashboard
  await expect(page.url()).toMatch(/configure|\/dashboard/);

  // Clear auth state to test login flow separately
  await page.evaluate(() => {
    localStorage.removeItem("mockmate_token");
    localStorage.removeItem("mockmate_user");
  });

  // Now try login - go to login page
  await page.goto("/login", { waitUntil: "networkidle" });
  await expect(page.locator("h1").first()).toContainText(/Welcome back/i);
  await page.fill('input[id="email"]', email);
  await page.fill('input[id="password"]', password);

  // Capture console errors
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.click("button[type=submit]");
  await page.waitForURL(/\/dashboard/, { timeout: 15000 });

  // Login should redirect to dashboard
  await expect(page.url()).toContain("/dashboard");
  await expect(page.locator("h1")).toContainText(/Dashboard/i);

  // No console errors
  expect(errors.length).toBe(0);

  await page.screenshot({ path: "/tmp/debug-login.png", fullPage: true });
});
