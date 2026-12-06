import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test("debug login", async ({ page }) => {
  const email = `debug${Date.now()}@test.com`;
  
  // First register
  await page.goto("/register", { waitUntil: "networkidle" });
  await page.fill('input[id="fullName"]', "Debug User");
  await page.fill('input[id="email"]', email);
  await page.fill('input[id="password"]', "password123");
  await page.click("button[type=submit]");
  await page.waitForTimeout(3000);
  console.log("After register, URL:", page.url());
  
  // Now try login - go to login page
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.fill('input[id="email"]', email);
  await page.fill('input[id="password"]', "password123");
  console.log("Before login click, URL:", page.url());
  
  // Capture console errors
  const errors: string[] = [];
  page.on("console", msg => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  
  await page.click("button[type=submit]");
  await page.waitForTimeout(3000);
  console.log("After login click, URL:", page.url());
  console.log("Console errors:", errors);
  
  await page.screenshot({ path: "/tmp/debug-login.png", fullPage: true });
});
