import { test, expect, type Page } from "@playwright/test";

async function seedUser(page: Page) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.setItem("mockmate_token", "spinner-test-jwt");
    localStorage.setItem(
      "mockmate_user",
      JSON.stringify({ id: "u-spin", email: "spin@test.com", fullName: "Spinner Tester", role: "USER" }),
    );
  });
}

async function assertSpinnerContinuouslyRotates(page: Page) {
  const spinnerSvg = page.locator('[data-testid="loading-spinner"] svg.elyqor-spinner').first();
  await expect(spinnerSvg).toBeVisible();

  const anim = await spinnerSvg.evaluate((el) => {
    const cs = window.getComputedStyle(el);
    return {
      name: cs.animationName,
      iterationCount: cs.animationIterationCount,
      duration: cs.animationDuration,
      playState: cs.animationPlayState,
      t1: cs.transform,
    };
  });

  expect(anim.name).toBe("elyqor-spinner-rotate");
  expect(anim.iterationCount).toBe("infinite");
  expect(parseFloat(anim.duration)).toBeGreaterThan(0);
  expect(anim.playState).toBe("running");

  await page.waitForTimeout(140);
  const t2 = await spinnerSvg.evaluate((el) => window.getComputedStyle(el).transform);
  expect(t2).not.toBe(anim.t1);
}

test.describe("Global Loading Spinners & Async Lifecycle Verification", () => {
  test("login spinner rotates continuously during delayed request, blocks double submit, and stops on error/success", async ({
    page,
  }) => {
    let loginCalls = 0;
    let shouldFail = true;

    await page.route("**/api/auth/login", async (route) => {
      loginCalls++;
      await new Promise((r) => setTimeout(r, 450));
      if (shouldFail) {
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify({ error: "INVALID_CREDENTIALS", message: "Invalid email or password" }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: "u-1",
            token: "jwt-ok",
            type: "Bearer",
            email: "tester@example.com",
            fullName: "Test User",
          }),
        });
      }
    });

    await page.route("**/api/dashboard", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ totalInterviews: 0, averageScore: null, weakSkillAreas: [], strongestSkills: [] }),
      }),
    );
    await page.route("**/api/interviews", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
    );
    await page.route("**/api/profile", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ targetRole: "Engineer", experienceLevel: "Mid", difficulty: "Medium", skills: [], preferences: {} }),
      }),
    );

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', "tester@example.com");
    await page.fill('input[id="password"]', "wrongpass");

    const submitBtn = page.locator("button[type=submit]");
    await submitBtn.click();
    await expect(submitBtn).toBeDisabled();
    await expect(submitBtn).toContainText("Signing in...");
    await assertSpinnerContinuouslyRotates(page);

    // Must stop spinner and reveal error when request fails
    await expect(page.getByRole("alert")).toContainText("Invalid email or password");
    await expect(submitBtn).toBeEnabled();
    await expect(page.locator('[data-testid="loading-spinner"]')).toHaveCount(0);
    expect(loginCalls).toBe(1);

    // Retry with succeeding response
    shouldFail = false;
    await submitBtn.click();
    await expect(submitBtn).toBeDisabled();
    await assertSpinnerContinuouslyRotates(page);
    await page.waitForURL("**/dashboard", { timeout: 10000 });
    await expect(page.locator("h1")).toContainText("Dashboard");
  });

  test("Google Sign-In button spinner rotates during delayed OAuth config request and clears on error", async ({
    page,
  }) => {
    let oauthCalls = 0;
    await page.route("**/api/auth/oauth/config", async (route) => {
      oauthCalls++;
      await new Promise((r) => setTimeout(r, 420));
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "OAuth config unavailable" }),
      });
    });

    await page.goto("/register", { waitUntil: "networkidle" });
    const googleBtn = page.getByRole("button", { name: "Continue with Google" });
    await googleBtn.click();

    await expect(googleBtn).toBeDisabled();
    await expect(googleBtn).toContainText("Connecting to Google...");
    await assertSpinnerContinuouslyRotates(page);

    await expect(page.getByRole("alert")).toContainText("OAuth config unavailable");
    await expect(googleBtn).toBeEnabled();
    await expect(page.locator('[data-testid="loading-spinner"]')).toHaveCount(0);
    expect(oauthCalls).toBe(1);
  });

  test("InterviewConfig, InterviewRoom, and Profile spinners rotate across delayed APIs, themes, and viewports", async ({
    page,
  }) => {
    const ivId = "iv-spin-1";
    const q1 = {
      id: "q-spin-1",
      questionText: "Explain idempotency in distributed APIs.",
      questionType: "technical",
      orderIndex: 1,
      followUp: false,
    };

    await page.route("**/api/profile", async (route) => {
      if (route.request().method() === "PUT") {
        await new Promise((r) => setTimeout(r, 420));
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: "p-1",
            userId: "u-spin",
            email: "spin@test.com",
            fullName: "Spinner Tester",
            targetRole: "Staff Engineer",
            experienceLevel: "Senior",
            difficulty: "Hard",
            skills: ["TypeScript"],
            preferences: { interviewFocus: "technical" },
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "p-1",
          userId: "u-spin",
          email: "spin@test.com",
          fullName: "Spinner Tester",
          targetRole: "Backend Engineer",
          experienceLevel: "Mid",
          difficulty: "Medium",
          skills: ["TypeScript"],
          preferences: {},
        }),
      });
    });

    await page.route("**/api/voice/config", async (route) => {
      await new Promise((r) => setTimeout(r, 150));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          available: false,
          activeProvider: "gemini-live",
          providerDisplayName: "Live Voice Interview",
          freeTier: true,
          allowLocalFallback: false,
          model: "",
          defaultVoice: "Aoede",
          supportedVoices: ["Aoede"],
          textModeAvailable: true,
          message: "Unavailable",
          providers: {},
        }),
      });
    });

    await page.route(`**/api/interviews`, async (route) => {
      if (route.request().method() === "POST") {
        await new Promise((r) => setTimeout(r, 450));
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: ivId,
            jobRole: "Backend Engineer",
            experienceLevel: "Mid",
            difficulty: "Medium",
            durationMinutes: 30,
            maxQuestions: 3,
            status: "CREATED",
            interviewMode: "TEXT",
            createdAt: "2026-12-08T00:00:00Z",
          }),
        });
        return;
      }
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    });

    await page.route(`**/api/interviews/${ivId}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: ivId,
          jobRole: "Backend Engineer",
          experienceLevel: "Mid",
          difficulty: "Medium",
          durationMinutes: 30,
          maxQuestions: 3,
          status: "ACTIVE",
          interviewMode: "TEXT",
          createdAt: "2026-12-08T00:00:00Z",
        }),
      });
    });

    await page.route(`**/api/interviews/${ivId}/start`, async (route) => {
      await new Promise((r) => setTimeout(r, 400));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          interview: {
            id: ivId,
            jobRole: "Backend Engineer",
            experienceLevel: "Mid",
            difficulty: "Medium",
            durationMinutes: 30,
            maxQuestions: 3,
            status: "ACTIVE",
            interviewMode: "TEXT",
            createdAt: "2026-12-08T00:00:00Z",
          },
          firstQuestion: q1,
        }),
      });
    });

    await page.route(`**/api/interviews/${ivId}/questions/${q1.id}/answers`, async (route) => {
      await new Promise((r) => setTimeout(r, 420));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          answer: {
            id: "a-1",
            questionId: q1.id,
            answerText: "Use idempotency keys stored uniquely per client operation.",
            aiScore: 86,
            aiFeedback: "Clear answer.",
            strengths: ["Mentioned unique idempotency keys"],
            weaknesses: [],
            missingConcepts: [],
            improvements: [],
            betterExample: null,
            followUpRecommended: false,
            evaluationStatus: "COMPLETED",
            createdAt: "2026-12-08T00:01:00Z",
          },
          nextQuestion: null,
          interviewCompleted: true,
        }),
      });
    });

    await seedUser(page);

    // Desktop + Profile save spinner
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/profile", { waitUntil: "networkidle" });
    const saveBtn = page.locator("form button[type=submit]");
    await saveBtn.click();
    await expect(saveBtn).toBeDisabled();
    await expect(saveBtn).toContainText("Saving...");
    await assertSpinnerContinuouslyRotates(page);
    await expect(page.getByText("All changes saved")).toBeVisible();
    await expect(saveBtn).toBeEnabled();

    // Toggle dark theme + Tablet viewport on InterviewConfig
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.click("button[aria-label*='theme']");
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.goto("/configure", { waitUntil: "networkidle" });
    const startBtn = page.locator("form button[type=submit]");
    await startBtn.click();
    await expect(startBtn).toBeDisabled();
    await expect(startBtn).toContainText("Preparing questions...");
    await assertSpinnerContinuouslyRotates(page);

    await page.waitForURL(`/interview/${ivId}`, { timeout: 10000 });
    await expect(page.locator("textarea")).toBeVisible();

    // Mobile viewport + Answer submission spinner in InterviewRoom
    await page.setViewportSize({ width: 390, height: 844 });
    await page.fill("textarea", "Use idempotency keys stored uniquely per client operation.");
    const answerBtn = page.locator("form button[type=submit]");
    await answerBtn.click();
    await expect(answerBtn).toBeDisabled();
    await expect(answerBtn).toContainText("Evaluating answer...");
    await assertSpinnerContinuouslyRotates(page);
    await expect(page.getByText("Evaluation Feedback")).toBeVisible();
  });

  test("prefers-reduced-motion switches Spinner to low-motion pulse fallback rather than freezing dead", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/api/auth/oauth/config", async (route) => {
      await new Promise((r) => setTimeout(r, 400));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ google: { enabled: false, configured: false, clientId: "", message: "Unconfigured" } }),
      });
    });

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Continue with Google" }).click();

    const spinnerSvg = page.locator('[data-testid="loading-spinner"] svg.elyqor-spinner').first();
    await expect(spinnerSvg).toBeVisible();
    const anim = await spinnerSvg.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      return { name: cs.animationName, iterationCount: cs.animationIterationCount, duration: cs.animationDuration };
    });
    expect(anim.name).toBe("elyqor-spinner-reduced-pulse");
    expect(anim.iterationCount).toBe("infinite");
    expect(parseFloat(anim.duration)).toBeGreaterThan(0.5);
  });
});
