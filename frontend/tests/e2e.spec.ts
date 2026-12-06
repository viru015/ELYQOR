import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test.describe("MockMate E2E", () => {
  const email = `e2e${Date.now()}@test.com`;
  const password = "password123";
  const fullName = "E2E Test User";

  test("landing page loads with correct assets", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveTitle(/MockMate/);
    await expect(page.locator("h1")).toContainText("Practice interviews");
    const cssLinks = page.locator('link[rel="stylesheet"]');
    await expect(cssLinks.first()).toHaveAttribute("href", /\.css$/);
  });

  test("registration page renders correctly", async ({ page }) => {
    await page.goto("/register", { waitUntil: "networkidle" });
    await expect(page.locator("h1, h2, h3")).toContainText(/create account|sign up/i, { timeout: 10000 });
    await expect(page.locator('input[id="fullName"]')).toBeVisible();
    await expect(page.locator('input[id="email"]')).toBeVisible();
    await expect(page.locator('input[id="password"]')).toBeVisible();
    await expect(page.locator("button[type=submit]")).toBeVisible();
  });

  test("login page renders correctly", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.locator("h1, h2, h3")).toContainText(/welcome back|sign in/i, { timeout: 10000 });
    await expect(page.locator('input[id="email"]')).toBeVisible();
    await expect(page.locator('input[id="password"]')).toBeVisible();
  });

  test("full interview flow: register, login, create, interview, answer, report", async ({ page }) => {
    // Register
    await page.goto("/register", { waitUntil: "networkidle" });
    await page.fill('input[id="fullName"]', fullName);
    await page.fill('input[id="email"]', email);
    await page.fill('input[id="password"]', password);
    await page.click("button[type=submit]");
    await page.waitForURL(/configure|\/dashboard/, { timeout: 15000 });
    await page.waitForLoadState("networkidle");

    // Configure and start interview
    await page.waitForSelector('input[id="jobRole"]', { state: "visible", timeout: 10000 });
    await page.fill('input[id="jobRole"]', "Software Engineer");
    await page.click("button:has-text('Start interview')");
    await page.waitForURL(/\/interview\//, { timeout: 20000 });
    await expect(page.locator("p")).toContainText(/proud|project/i, { timeout: 15000 });

    // Submit answer
    await page.fill(
      "textarea",
      "I built a real-time chat application using React and Spring Boot. My role was full-stack developer.",
      { timeout: 10000 }
    );
    await page.click("button:has-text('Submit answer')", { timeout: 10000 });

    // Wait for either evaluation feedback (feedback view) or "Interview complete" (completed view)
    await page.waitForFunction(() => {
      const h2s = document.querySelectorAll("h2");
      const pTags = document.querySelectorAll("p");
      const hasFeedback = Array.from(pTags).some(p => /Strengths|Weaknesses|score/.test(p.textContent || ""));
      const hasCompleted = Array.from(h2s).some(h => h.textContent.includes("Interview complete"));
      return hasFeedback || hasCompleted;
    }, { timeout: 20000 });

    const isCompleted = await page.locator("h2:has-text('Interview complete')").isVisible({ timeout: 5000 });
    if (isCompleted) {
      // Navigate directly to report page by extracting interview ID from URL
      const currentUrl = page.url();
      const match = currentUrl.match(/\/interview\/([^/]+)/);
      if (match) {
        const interviewId = match[1];
        await page.goto(`/report/${interviewId}`, { waitUntil: "networkidle" });
      }
    } else {
      // Feedback view - click next question
      await page.click("button:has-text('Next question'), button:has-text('Answer follow-up')", { timeout: 10000 });
      await page.waitForTimeout(2000);
      const completedAfterNext = await page.locator("h2:has-text('Interview complete')").isVisible({ timeout: 5000 });
      if (completedAfterNext) {
        const currentUrl = page.url();
        const match = currentUrl.match(/\/interview\/([^/]+)/);
        if (match) {
          const interviewId = match[1];
          await page.goto(`/report/${interviewId}`, { waitUntil: "networkidle" });
        }
      }
    }
    await expect(page.locator("h2")).toContainText("Interview report", { timeout: 10000 });

    // View dashboard
    await page.click("a:has-text('Back to dashboard'), button:has-text('Back to dashboard')", { timeout: 10000 });
    await page.waitForURL("/dashboard", { timeout: 15000 });
    await expect(page.locator("h1")).toContainText("Dashboard", { timeout: 10000 });
  });

  test("login with existing user via API pre-registration", async ({ page }) => {
    // First register via API (not UI) to ensure user exists
    await page.request.post("/api/auth/register", {
      data: { email, password, fullName },
    });
    // Then login via UI
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', email);
    await page.fill('input[id="password"]', password);
    await page.click("button[type=submit]");
    await page.waitForURL("/dashboard", { timeout: 15000 });
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toContainText("Dashboard", { timeout: 10000 });
  });
});
