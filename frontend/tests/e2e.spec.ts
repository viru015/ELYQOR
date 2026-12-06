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

    // Submit answers in a loop until interview completes (max 12 iterations)
    let answerCount = 0;
    const maxAttempts = 12;

    while (answerCount < maxAttempts) {
      // Check if we're on the completed view
      const completed = await page.locator("h2:has-text('Interview complete')").isVisible({ timeout: 2000 });
      if (completed) break;

      // Check if we're on the feedback view
      const feedbackVisible = await page.locator("text=/\\d+\\.\\d+\\/100/").isVisible({ timeout: 2000 });
      if (feedbackVisible) {
        // Click next question / answer follow-up
        const nextBtn = page.locator("button:has-text('Next question'), button:has-text('Answer follow-up')");
        if (await nextBtn.isVisible({ timeout: 2000 })) {
          await nextBtn.click({ timeout: 10000 });
          await page.waitForTimeout(2000);
          answerCount++;
          continue;
        }
      }

      // We're on the question view - submit an answer
      const textarea = page.locator("textarea");
      if (await textarea.isVisible({ timeout: 2000 })) {
        await textarea.fill(
          "I built a real-time chat application using React and Spring Boot. My role was full-stack developer.",
          { timeout: 10000 }
        );
        await page.click("button:has-text('Submit answer')", { timeout: 10000 });
        await page.waitForTimeout(3000);
        answerCount++;
        continue;
      }

      break;
    }

    // Navigate to report page
    const currentUrl = page.url();
    const match = currentUrl.match(/\/interview\/([^/]+)/);
    if (match) {
      const interviewId = match[1];
      await page.goto(`/report/${interviewId}`, { waitUntil: "networkidle" });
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
