import { test, expect } from "@playwright/test";
import crypto from "crypto";

test.describe("Elyqor E2E", () => {
  const e2eEmail = process.env.E2E_EMAIL;
  const e2ePassword = process.env.E2E_PASSWORD;

  test("landing page loads with correct assets and headline", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page).toHaveTitle(/Elyqor/);
    await expect(page.locator("h1")).toContainText(/Prepare smarter\.|Practice interviews/i);

    const cssCount = await page.locator('link[rel="stylesheet"], style').count();
    expect(cssCount).toBeGreaterThan(0);
  });

  test("registration page renders Google-only account creation cleanly", async ({ page }) => {
    await page.goto("/register", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toContainText(
      /Create account/i,
      { timeout: 10000 }
    );
    await expect(page.getByText("Create your Elyqor account securely with Google.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await expect(page.locator('input[id="fullName"]')).toHaveCount(0);
    await expect(page.locator('input[id="email"]')).toHaveCount(0);
    await expect(page.locator('input[id="password"]')).toHaveCount(0);
  });

  test("login page renders correctly and links new users to Google-only registration", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.locator("h1").first()).toContainText(
      /Welcome back/i,
      { timeout: 10000 }
    );
    await expect(page.locator('input[id="email"]')).toBeVisible();
    await expect(page.locator('input[id="password"]')).toBeVisible();

    await page.getByRole("link", { name: "Create an account with Google" }).click();
    await page.waitForURL("**/register", { timeout: 10000 });
    await expect(page.getByText("Create your Elyqor account securely with Google.")).toBeVisible();
  });

  test("full interview flow: existing-user login, configure, interview, answer, completion, report and dashboard", async ({ page }) => {
    test.skip(
      !e2eEmail || !e2ePassword,
      "Set E2E_EMAIL and E2E_PASSWORD for live backend interview E2E while email/password registration is disabled."
    );
    test.setTimeout(150000);

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', e2eEmail!);
    await page.fill('input[id="password"]', e2ePassword!);
    await page.click("button[type=submit]");
    await page.waitForURL(/configure|\/dashboard/, { timeout: 15000 });
    await page.goto("/configure", { waitUntil: "networkidle" });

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
        ).toBeVisible({ timeout: 90000 });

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

  test("backend rejects email/password registration and existing user can sign in", async ({ page }) => {
    test.skip(
      !e2eEmail || !e2ePassword,
      "Set E2E_EMAIL and E2E_PASSWORD to verify live backend registration policy and login."
    );
    const blockedEmail = `e2eblocked-${crypto.randomUUID().slice(0, 8)}@test.com`;

    const response = await page.request.post("/api/auth/register", {
      data: { email: blockedEmail, password: "password123", fullName: "Blocked User" },
    });

    expect(response.status()).toBe(403);
    const body = (await response.json()) as { error?: string };
    expect(body.error).toBe("REGISTRATION_DISABLED");

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', e2eEmail!);
    await page.fill('input[id="password"]', e2ePassword!);
    await page.click("button[type=submit]");

    await page.waitForURL("**/dashboard", { timeout: 15000 });
    await expect(page.locator("h1")).toContainText("Dashboard", {
      timeout: 10000,
    });
  });
});
