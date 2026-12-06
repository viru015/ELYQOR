import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test.describe("Diagnostic - Blank Dashboard", () => {
  const email = `diag${Date.now()}@test.com`;
  const password = "password123";
  const fullName = "Diag User";

  test("reproduce blank dashboard after login", async ({ page }) => {
    // Pre-register user via API so login will succeed
    await page.request.post("/api/auth/register", {
      data: { email, password, fullName },
    });
    console.log("Pre-registered user:", email);

    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    page.on("requestfailed", (request) => {
      failedRequests.push(`${request.method()} ${request.url()} - ${request.failure()?.errorText}`);
    });

    page.on("response", async (response) => {
      if (response.status() >= 400) {
        const body = await response.text().catch(() => "N/A");
        failedRequests.push(`${response.request().method()} ${response.url()} - ${response.status()} - ${body.substring(0, 200)}`);
      }
    });

    // Step 1: Open login page directly
    await page.goto("/login", { waitUntil: "networkidle" });
    console.log("Login page loaded:", page.url());
    await page.screenshot({ path: "/tmp/diag-01-login.png", fullPage: true });

    // Check inputs exist
    const emailInput = await page.locator('input[id="email"]').count();
    const passInput = await page.locator('input[id="password"]').count();
    const submitBtn = await page.locator("button[type=submit]").count();
    console.log("Inputs - email:", emailInput, "password:", passInput, "submit:", submitBtn);

    // Step 3: Fill and submit login
    await page.fill('input[id="email"]', email);
    await page.fill('input[id="password"]', password);
    await page.click("button[type=submit]");

    // Step 3: Wait a bit and check URL
    await page.waitForTimeout(3000);
    console.log("After submit, URL:", page.url());
    await page.screenshot({ path: "/tmp/diag-02-after-submit.png", fullPage: true });

    // Check what's on the page
    const h1Count = await page.locator("h1").count();
    const h1Text = h1Count > 0 ? await page.locator("h1").first().textContent() : "NO H1";
    const bodyText = await page.locator("body").textContent();
    const url = page.url();

    console.log("=== RESULTS ===");
    console.log("URL:", url);
    console.log("H1 count:", h1Count);
    console.log("H1 text:", h1Text);
    console.log("Body text:", bodyText?.substring(0, 500) || "EMPTY");
    console.log("Console errors:", consoleErrors);
    console.log("Failed requests:", failedRequests);

    // Step 4: If we're on /dashboard, check content
    if (url.includes("/dashboard")) {
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2000);
      console.log("=== DASHBOARD DETAILS ===");
      console.log("URL after wait:", page.url());
      const h1After = await page.locator("h1").count();
      console.log("H1 count on dashboard:", h1After);
      await page.screenshot({ path: "/tmp/diag-03-dashboard.png", fullPage: true });
    }
  });
});
