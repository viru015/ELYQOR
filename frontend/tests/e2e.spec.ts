import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test.describe("MockMate E2E", () => {
  const password = "password123";
  const fullName = "E2E Test User";

  test("landing page loads with correct assets and headline", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveTitle(/MockMate/);
    await expect(page.locator("h1")).toContainText(/Prepare smarter\.|Practice interviews/i);

    const cssCount = await page.locator('link[rel="stylesheet"], style').count();
    expect(cssCount).toBeGreaterThan(0);
  });

  test("registration page renders correctly", async ({ page }) => {
    await page.goto("/register", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toContainText(
      /Create account/i,
      { timeout: 10000 }
    );
    await expect(page.locator('input[id="fullName"]')).toBeVisible();
    await expect(page.locator('input[id="email"]')).toBeVisible();
    await expect(page.locator('input[id="password"]')).toBeVisible();
    await expect(page.locator("button[type=submit]")).toBeVisible();
  });

  test("login page renders correctly", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toContainText(
      /Welcome back/i,
      { timeout: 10000 }
    );
    await expect(page.locator('input[id="email"]')).toBeVisible();
    await expect(page.locator('input[id="password"]')).toBeVisible();
  });

  test("full interview flow: register, configure, interview, answer, completion, report and dashboard", async ({ page }) => {
    test.setTimeout(150000);
    const email = `e2e${Date.now()}@test.com`;
    await page.goto("/register", { waitUntil: "networkidle" });
    await page.fill('input[id="fullName"]', fullName);
    await page.fill('input[id="email"]', email);
    await page.fill('input[id="password"]', password);
    await page.click("button[type=submit]");
    await page.waitForURL(/configure|\/dashboard/, { timeout: 15000 });
    await page.waitForLoadState("networkidle");

    // Configure and start interview
    await page.waitForSelector('input[id="jobRole"]', {
      state: "visible",
      timeout: 10000,
    });
    await page.fill('input[id="jobRole"]', "Software Engineer");
    await page.getByRole("button", { name: "3", exact: true }).click();
    await page.click("button:has-text('Start interview')");
    await page.waitForURL(/\/interview\//, { timeout: 90000 });

    const match = page.url().match(/\/interview\/([^/]+)/);
    const interviewId = match?.[1];
    expect(interviewId).toBeTruthy();

    await expect(page.locator("textarea")).toBeVisible({ timeout: 15000 });

    // Expect evaluation feedback panel to appear (allow live Nemotron latency)
    await expect(page.locator("text=Evaluation Feedback")).toBeVisible({ timeout: 90000 });
    await expect(page.locator("text=What was great")).toBeVisible();

    // Submit answers until the interview completes.
    let answerCount = 0;
    const maxAttempts = 12;
    let sawEvaluation = false;

    while (answerCount < maxAttempts) {
      const completed = await page
        .getByText("Interview complete", { exact: false })
        .first()
        .isVisible()
        .catch(() => false);

      if (completed) break;

      const feedbackVisible = await page
        .getByText("Evaluation Feedback", { exact: true })
        .isVisible()
        .catch(() => false);

      if (feedbackVisible) {
        sawEvaluation = true;

        const advanceBtn = page.locator(
          "button:has-text('View completion summary'), button:has-text('Next question'), button:has-text('Answer follow-up')"
        );

        if (await advanceBtn.first().isVisible().catch(() => false)) {
          await advanceBtn.first().click({ timeout: 10000 });
          await page.waitForTimeout(1000);
          continue;
        }
      }

      const textarea = page.locator("textarea");

      if (await textarea.isVisible().catch(() => false)) {
        await textarea.fill(
          "I built a real-time chat application using React and Spring Boot with PostgreSQL persistence and automated integration tests."
        );

        await page.click("button:has-text('Submit answer')", {
          timeout: 10000,
        });

        await expect(
          page.getByText("Evaluation Feedback", { exact: true })
        ).toBeVisible({ timeout: 20000 });

        sawEvaluation = true;
        answerCount++;
        continue;
      }

      // Allow a short transition before deciding the flow has stopped.
      await page.waitForTimeout(1500);

      if (
        await page.getByText("Interview complete", { exact: false })
          .first()
          .isVisible()
          .catch(() => false)
      ) {
        break;
      }

      if (!(await textarea.isVisible().catch(() => false))) {
        break;
      }
    }

    expect(answerCount).toBeGreaterThan(0);
    expect(sawEvaluation).toBe(true);

    // Open the report for this interview.
    await page.goto(`/report/${interviewId}`, {
      waitUntil: "networkidle",
    });

    await expect(
      page.getByText("Interview report", { exact: false }).first()
    ).toBeVisible({ timeout: 15000 });

    // Return to dashboard.
    await page
      .locator("a:has-text('Back to dashboard'), button:has-text('Back to dashboard')")
      .first()
      .click();

    await page.waitForURL("**/dashboard", { timeout: 15000 });
    await expect(page.locator("h1")).toContainText("Dashboard", {
      timeout: 10000,
    });
  });

  test("login with existing user via API pre-registration", async ({ page }) => {
    const loginEmail = `e2elogin${Date.now()}@test.com`;

    const response = await page.request.post("/api/auth/register", {
      data: { email: loginEmail, password, fullName },
    });

    expect(response.ok()).toBeTruthy();

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', loginEmail);
    await page.fill('input[id="password"]', password);
    await page.click("button[type=submit]");

    await page.waitForURL("**/dashboard", { timeout: 15000 });
    await expect(page.locator("h1")).toContainText("Dashboard", {
      timeout: 10000,
    });
  });
});
