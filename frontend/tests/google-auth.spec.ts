import { test, expect } from "@playwright/test";

test.describe("Elyqor Google Sign-In UI & OAuth Callback Flows", () => {
  test("renders Google Sign-In consistently on Login & Register across viewports without overflow", async ({
    page,
  }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      for (const route of ["/login", "/register"]) {
        await page.goto(route, { waitUntil: "networkidle" });
        await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
        if (route === "/register") {
          await expect(page.getByText("Create your Elyqor account securely with Google.")).toBeVisible();
          await expect(page.locator('input[id="email"]')).toHaveCount(0);
          await expect(page.locator('input[id="password"]')).toHaveCount(0);
        } else {
          await expect(page.locator('input[id="email"]')).toBeVisible();
          await expect(page.locator('input[id="password"]')).toBeVisible();
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Overflow on ${route} at ${vp.width}x${vp.height}`).toBe(false);
      }
    }
  });

  test("shows actionable message when Google OAuth client ID is not configured", async ({ page }) => {
    await page.route("**/api/auth/oauth/config", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          google: {
            enabled: false,
            configured: false,
            clientId: "",
            message: "Google Sign-In requires GOOGLE_CLIENT_ID to be configured on the backend.",
          },
        }),
      }),
    );

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect(page.getByRole("alert")).toContainText("GOOGLE_CLIENT_ID");
  });

  test("handles Google OAuth cancellation gracefully and keeps user signed out", async ({ page }) => {
    await page.goto("/login?error=access_denied", { waitUntil: "networkidle" });
    await expect(page.getByRole("alert")).toContainText(/canceled/i);
    const token = await page.evaluate(() => localStorage.getItem("mockmate_token"));
    expect(token).toBeNull();
  });

  test("completes mocked PKCE Google OAuth callback cleanly and accesses protected dashboard", async ({ page }) => {
    let seenAuthPayload: Record<string, unknown> | null = null;

    await page.route("**/api/auth/oauth/config", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          google: {
            enabled: true,
            configured: true,
            clientId: "mock-client.apps.googleusercontent.com",
            message: "Google Sign-In ready",
          },
        }),
      }),
    );

    await page.route("https://accounts.google.com/**", async (route) => {
      const reqUrl = new URL(route.request().url());
      const state = reqUrl.searchParams.get("state") ?? "";
      const redirectUri = reqUrl.searchParams.get("redirect_uri") ?? `${new URL(page.url()).origin}/login`;
      const callbackUrl = `${redirectUri}?code=mock-google-code-99&state=${encodeURIComponent(state)}`;
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: `<script>window.location.replace(${JSON.stringify(callbackUrl)});</script>`,
      });
    });

    await page.route("**/api/auth/google", async (route) => {
      seenAuthPayload = route.request().postDataJSON() as Record<string, unknown>;
      await new Promise((r) => setTimeout(r, 250));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "u-google-e2e",
          token: "mock-jwt-google-e2e",
          type: "Bearer",
          email: "oauth-user@gmail.com",
          fullName: "OAuth Candidate",
          newUser: false,
        }),
      });
    });

    await page.route("**/api/dashboard/summary", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          totalInterviews: 0,
          completedInterviews: 0,
          averageScore: null,
          weakAreas: [],
          strongestAreas: [],
          recommendedNextInterview: null,
          scoreTrend: [],
          recentActivity: [],
        }),
      }),
    );

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Continue with Google" }).click();

    await page.waitForURL("**/dashboard", { timeout: 15000 });
    await expect(page.locator("h1")).toContainText("Dashboard");
    expect(seenAuthPayload?.code).toBe("mock-google-code-99");
    expect(typeof seenAuthPayload?.codeVerifier).toBe("string");
    const storedToken = await page.evaluate(() => localStorage.getItem("mockmate_token"));
    expect(storedToken).toBe("mock-jwt-google-e2e");
  });

  test("handles backend Google auth failure (401) cleanly without saving session", async ({ page }) => {
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.evaluate(() => {
      sessionStorage.setItem(
        "mockmate_google_oauth_state",
        JSON.stringify({
          state: "valid-state-err",
          codeVerifier: "verifier-err",
          redirectUri: `${window.location.origin}/login`,
        }),
      );
    });

    await page.route("**/api/auth/google", (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          error: "INVALID_GOOGLE_TOKEN",
          message: "Invalid Google token audience",
        }),
      }),
    );

    await page.goto("/login?code=bad-code&state=valid-state-err", { waitUntil: "networkidle" });
    await expect(page.getByRole("alert")).toContainText("Invalid Google token audience");
    const storedToken = await page.evaluate(() => localStorage.getItem("mockmate_token"));
    expect(storedToken).toBeNull();
  });
});
