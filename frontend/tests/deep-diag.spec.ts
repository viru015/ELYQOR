import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test.describe("Diagnostic - Blank Dashboard Deep", () => {
  const email = `deep${Date.now()}@test.com`;
  const password = "password123";
  const fullName = "Deep User";

  test("deep diagnose blank dashboard", async ({ page }) => {
    const jsErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on("pageerror", (err) => {
      jsErrors.push(err.message);
    });

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    // Pre-register
    await page.request.post("/api/auth/register", {
      data: { email, password, fullName },
    });

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', email);
    await page.fill('input[id="password"]', password);
    await page.click("button[type=submit]");

    await page.waitForTimeout(3000);
    console.log("URL after login:", page.url());

    // Check React root
    const rootHtml = await page.locator("#root").evaluate((el) => {
      if (!el) return "NO #ROOT ELEMENT";
      return {
        children: el.children.length,
        innerHTML: el.innerHTML.substring(0, 500),
        className: el.className,
      };
    });
    console.log("#root state:", JSON.stringify(rootHtml));

    // Check all scripts
    const scripts = await page.locator("script").evaluateAll((els) =>
      els.map((s) => ({ src: s.src, type: s.type, textLen: s.textContent?.length }))
    );
    console.log("Scripts:", JSON.stringify(scripts));

    // Check link tags
    const links = await page.locator("link").evaluateAll((els) =>
      els.map((l) => ({ rel: l.rel, href: l.href }))
    );
    console.log("Links:", JSON.stringify(links));

    // Window location and localStorage
    const winInfo = await page.evaluate(() => ({
      pathname: window.location.pathname,
      hasToken: !!localStorage.getItem("mockmate_token"),
      hasUser: !!localStorage.getItem("mockmate_user"),
      tokenVal: localStorage.getItem("mockmate_token")?.substring(0, 20),
    }));
    console.log("Window info:", JSON.stringify(winInfo));

    console.log("JS errors:", jsErrors);
    console.log("Console errors:", consoleErrors);

    await page.screenshot({ path: "/tmp/deep-diag.png", fullPage: true });
  });
});
