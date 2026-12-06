import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test("simple load test", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle", timeout: 30000 });
  console.log("Page title:", await page.title());
  const h1 = page.locator("h1");
  console.log("H1 count:", await h1.count());
  if (await h1.count() > 0) {
    console.log("H1 text:", await h1.textContent());
  }
  // Take a screenshot for debugging
  await page.screenshot({ path: "/tmp/test-screenshot.png", fullPage: true });
  console.log("Screenshot saved");
});
