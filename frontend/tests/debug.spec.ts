import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test("debug registration", async ({ page }) => {
  const email = `debug${Date.now()}@test.com`;
  await page.goto("/register", { waitUntil: "networkidle" });
  await page.fill('input[id="fullName"]', "Debug User");
  await page.fill('input[id="email"]', email);
  await page.fill('input[id="password"]', "password123");
  console.log("Before click, URL:", page.url());
  await page.click("button[type=submit]");
  console.log("After click, URL:", page.url());
  await page.waitForTimeout(3000);
  console.log("After 3s, URL:", page.url());
  // Check for error messages
  const errorText = await page.locator('text=/error/i').allTextContents();
  console.log("Error messages:", errorText);
  await page.screenshot({ path: "/tmp/debug-register.png", fullPage: true });
});
