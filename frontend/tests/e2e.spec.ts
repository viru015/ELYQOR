import { test, expect } from "@playwright/test";

test.describe("MockMate E2E", () => {
  const email = `e2e${Date.now()}@test.com`;
  const password = "password123";
  const fullName = "E2E Test User";

  test("landing page loads with correct assets and headline", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveTitle(/MockMate/);
    await expect(page.locator("h1")).toContainText("Prepare smarter.");
    const cssCount = await page.locator('link[rel="stylesheet"], style').count();
    expect(cssCount).toBeGreaterThan(0);
  });

  test("registration page renders correctly", async ({ page }) => {
    await page.goto("/register", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText(/create account/i);
    await expect(page.locator('input[id="fullName"]')).toBeVisible();
    await expect(page.locator('input[id="email"]')).toBeVisible();
    await expect(page.locator('input[id="password"]')).toBeVisible();
    await expect(page.locator("button[type=submit]")).toBeVisible();
  });

  test("login page renders correctly", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.locator("h1")).toContainText(/welcome back/i);
    await expect(page.locator('input[id="email"]')).toBeVisible();
    await expect(page.locator('input[id="password"]')).toBeVisible();
  });

  test("full interview flow: register, configure, interview, answer, completion, report, dashboard", async ({ page }) => {
    test.setTimeout(150000);
    await page.goto("/register", { waitUntil: "networkidle" });
    await page.fill('input[id="fullName"]', fullName);
    await page.fill('input[id="email"]', email);
    await page.fill('input[id="password"]', password);
    await page.click("button[type=submit]");
    await page.waitForURL(/\/configure|\/dashboard/, { timeout: 15000 });

    await page.waitForSelector('input[id="jobRole"]', { state: "visible", timeout: 10000 });
    await page.fill('input[id="jobRole"]', "Software Engineer");
    await page.getByRole("button", { name: "3", exact: true }).click();
    await page.click("button:has-text('Start interview')");
    await page.waitForURL(/\/interview\//, { timeout: 90000 });

    const interviewUrl = page.url();
    const match = interviewUrl.match(/\/interview\/([^/]+)/);
    const interviewId = match?.[1];
    expect(interviewId).toBeTruthy();

    await expect(page.locator("textarea")).toBeVisible({ timeout: 15000 });
    await page.fill(
      "textarea",
      "I built a real-time chat application using React and Spring Boot with PostgreSQL persistence and automated integration tests.",
    );
    await page.click("button:has-text('Submit answer')");

    // Expect evaluation feedback panel to appear (allow live Nemotron latency)
    await expect(page.locator("text=Evaluation Feedback")).toBeVisible({ timeout: 90000 });
    await expect(page.locator("text=What was great")).toBeVisible();

    // Advance (either Next question, Answer follow-up, or View completion summary)
    const advanceBtn = page.locator(
      "button:has-text('View completion summary'), button:has-text('Next question'), button:has-text('Answer follow-up')",
    );
    await advanceBtn.first().click();

    // If it transitioned to Completion, open Report; if next question, end or navigate to report
    if (await page.locator("h1:has-text('Interview complete')").isVisible({ timeout: 5000 }).catch(() => false)) {
      await page.click("a:has-text('View detailed report')");
    } else {
      await page.goto(`/report/${interviewId}`, { waitUntil: "networkidle" });
    }

    await expect(page.locator("h1")).toContainText("Interview report", { timeout: 10000 });
    await page.click("button:has-text('Back to dashboard')");
    await page.waitForURL("/dashboard", { timeout: 15000 });
    await expect(page.locator("h1")).toContainText("Dashboard", { timeout: 10000 });
  });

  test("login with existing user via API pre-registration", async ({ page }) => {
    const loginEmail = `e2elogin${Date.now()}@test.com`;
    await page.request.post("/api/auth/register", {
      data: { email: loginEmail, password, fullName },
    });
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', loginEmail);
    await page.fill('input[id="password"]', password);
    await page.click("button[type=submit]");
    await page.waitForURL("/dashboard", { timeout: 15000 });
    await expect(page.locator("h1")).toContainText("Dashboard", { timeout: 10000 });
  });
});
