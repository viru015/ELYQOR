import { test, expect, type Page } from "@playwright/test";
import path from "path";
import fs from "fs";

const SCREENSHOT_DIR =
  process.env.SCREENSHOT_DIR ||
  path.resolve(process.cwd(), "test-results", "screenshots");

function ensureDir(dir: string) {
  fs.mkdirSync(dir, { recursive: true });
}

function attachNetworkAndConsoleGuards(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("favicon")) {
      failedRequests.push(`${res.status()} ${res.request().method()} ${res.url()}`);
    }
  });

  return { consoleErrors, pageErrors, failedRequests };
}

test.describe("Elyqor Redesign Full Integration, Themes & Responsive Verification", () => {
  test("public landing, Google-only register, and login UI render cleanly with zero console or HTTP errors", async ({ page }) => {
    ensureDir(SCREENSHOT_DIR);
    const guards = attachNetworkAndConsoleGuards(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText("Prepare smarter.");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01-landing-desktop.png"), fullPage: true });

    await page.goto("/register", { waitUntil: "networkidle" });
    await expect(page.getByText("Create your Elyqor account securely with Google.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await expect(page.locator('input[id="fullName"]')).toHaveCount(0);
    await expect(page.locator('input[id="email"]')).toHaveCount(0);
    await expect(page.locator('input[id="password"]')).toHaveCount(0);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02-register-desktop.png"), fullPage: true });

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="password"]', "SamplePass123!");
    await page.click("button[aria-label='Show password']");
    await expect(page.locator('input[id="password"]')).toHaveAttribute("type", "text");
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Create an account with Google" })).toHaveAttribute("href", "/register");

    expect(guards.pageErrors, `Uncaught page errors: ${guards.pageErrors.join("; ")}`).toEqual([]);
    expect(guards.consoleErrors, `Console errors: ${guards.consoleErrors.join("; ")}`).toEqual([]);
    expect(guards.failedRequests, `Failed HTTP requests: ${guards.failedRequests.join("; ")}`).toEqual([]);
  });

  test("all authenticated pages work end-to-end with zero console or HTTP errors", async ({ page }) => {
    const email = process.env.E2E_EMAIL;
    const password = process.env.E2E_PASSWORD;
    test.skip(
      !email || !password,
      "Set E2E_EMAIL and E2E_PASSWORD for live authenticated redesign verification while email/password registration is disabled.",
    );

    test.setTimeout(180000);
    ensureDir(SCREENSHOT_DIR);
    const guards = attachNetworkAndConsoleGuards(page);

    // 1. Landing Page & Google-only Register Page (Desktop 1440x900)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText("Prepare smarter.");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "01-landing-desktop.png"), fullPage: true });

    await page.goto("/register", { waitUntil: "networkidle" });
    await expect(page.getByText("Create your Elyqor account securely with Google.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "02-register-desktop.png"), fullPage: true });

    // 2. Existing-user Login
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', email!);
    await page.fill('input[id="password"]', password!);
    await page.click("button[aria-label='Show password']");
    await expect(page.locator('input[id="password"]')).toHaveAttribute("type", "text");
    await page.click("button[type=submit]");
    await page.waitForURL(/\/dashboard|\/configure/, { timeout: 15000 });

    // 3. Profile update & persistence
    await page.goto("/profile", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText("Profile");
    await page.fill('input[id="targetRole"]', "Backend Engineer");
    await page.click("button:has-text('Senior')");
    await page.click("button:has-text('Hard')");
    await page.fill('input[id="skillInput"]', "PostgreSQL");
    await page.click("button:has-text('Add')");
    await page.click("button:has-text('Save preferences')");
    await expect(page.locator("text=All changes saved")).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "03-profile-desktop.png"), fullPage: true });

    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator('input[id="targetRole"]')).toHaveValue("Backend Engineer");

    // 4. Interview Config (verify pre-filled from profile)
    await page.goto("/configure", { waitUntil: "networkidle" });
    await expect(page.locator('input[id="jobRole"]')).toHaveValue("Backend Engineer");
    await page.getByRole("button", { name: "3", exact: true }).click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "04-configure-desktop.png"), fullPage: true });
    await page.click("button:has-text('Start interview')");
    await page.waitForURL(/\/interview\//, { timeout: 90000 });

    // 5. Interview Room & Answer Submission + Evaluation
    await expect(page.locator("textarea")).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "05-interview-question.png"), fullPage: true });

    await page.fill(
      "textarea",
      "I architected a distributed order-processing service in Java and Spring Boot backed by PostgreSQL with idempotency keys, reducing duplicate charges to zero and keeping p99 latency under 120ms.",
    );
    await page.click("button:has-text('Submit answer')");
    await expect(page.locator("text=Evaluation Feedback")).toBeVisible({ timeout: 90000 });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "06-interview-evaluation.png"), fullPage: true });

    // Complete interview
    const nextOrComplete = page.locator(
      "button:has-text('View completion summary'), button:has-text('Next question'), button:has-text('Answer follow-up')",
    );
    await nextOrComplete.first().click();

    if (!(await page.locator("h1:has-text('Interview complete')").isVisible({ timeout: 4000 }).catch(() => false))) {
      await page.click("button:has-text('End interview')");
      await page.click("div[role='dialog'] button:has-text('End interview')");
    }

    await page.waitForURL(/\/completion\//, { timeout: 15000 });
    await expect(page.locator("h1")).toContainText("Interview complete");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "07-completion-desktop.png"), fullPage: true });

    // 6. Report
    await page.click("a:has-text('View detailed report')");
    await page.waitForURL(/\/report\//, { timeout: 15000 });
    await expect(page.locator("h1")).toContainText("Interview report");
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "08-report-desktop.png"), fullPage: true });

    // 7. History
    await page.goto("/history", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText("Interview history");
    await expect(page.locator("table").getByText("Backend Engineer").first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "09-history-desktop.png"), fullPage: true });

    // 8. Dashboard
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText("Dashboard");
    await expect(page.locator("table").getByText("Backend Engineer").first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "10-dashboard-light.png"), fullPage: true });

    // 9. Dark theme toggle & persistence
    await page.click("button[aria-label*='theme']");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "11-dashboard-dark.png"), fullPage: true });

    // Switch back to light for responsive checks
    await page.click("button[aria-label*='theme']");
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    // 10. Responsive viewport checks (no horizontal overflow)
    const viewports = [
      { width: 1920, height: 1080, name: "1920x1080" },
      { width: 1440, height: 900, name: "1440x900" },
      { width: 1366, height: 768, name: "1366x768" },
      { width: 768, height: 1024, name: "768x1024" },
      { width: 390, height: 844, name: "390x844" },
      { width: 360, height: 800, name: "360x800" },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ["/dashboard", "/configure", "/history", "/profile"]) {
        await page.goto(route, { waitUntil: "networkidle" });
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth + 2;
        });
        expect(overflow, `Horizontal overflow on ${route} at ${vp.name}`).toBe(false);
      }
      if (vp.name === "390x844") {
        await page.goto("/dashboard", { waitUntil: "networkidle" });
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, "12-dashboard-mobile-390.png"), fullPage: true });
        await page.goto("/", { waitUntil: "networkidle" });
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, "13-landing-mobile-390.png"), fullPage: true });
      }
    }

    // 11. Sign out & Login check
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await page.click("button[aria-label='Sign out']");
    await page.waitForURL(/\/login|\//, { timeout: 10000 });
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', email!);
    await page.fill('input[id="password"]', password!);
    await page.click("button[type=submit]");
    await page.waitForURL("/dashboard", { timeout: 15000 });

    expect(guards.pageErrors, `Uncaught page errors: ${guards.pageErrors.join("; ")}`).toEqual([]);
    expect(guards.consoleErrors, `Console errors: ${guards.consoleErrors.join("; ")}`).toEqual([]);
    expect(guards.failedRequests, `Failed HTTP requests: ${guards.failedRequests.join("; ")}`).toEqual([]);
  });
});
