import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test.describe("Diagnostic - Global Errors", () => {
  const email = `glob${Date.now()}@test.com`;
  const password = "password123";
  const fullName = "Glob User";

  test("check for silent JS errors", async ({ page }) => {
    const jsErrors: string[] = [];
    const unhandledRejections: string[] = [];
    const consoleMessages: string[] = [];

    page.on("pageerror", (err) => {
      jsErrors.push(err.message);
      console.log("PAGE ERROR:", err.message);
    });

    page.on("console", (msg) => {
      consoleMessages.push(`[${msg.type()}] ${msg.text()}`);
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    page.on("requestfailed", (request) => {
      console.log("REQUEST FAILED:", request.method(), request.url(), request.failure()?.errorText);
    });

    page.on("response", (response) => {
      if (response.status() >= 400) {
        console.log("HTTP ERROR:", response.status(), response.url());
      }
    });

    // Inject global error handlers BEFORE the app loads
    await page.addInitScript(() => {
      window.__errors = [];
      window.onerror = (msg, url, line, col, err) => {
        window.__errors.push({ msg, url, line, col, err: err?.message });
        console.log("WINDOW ONERROR:", msg, url, line, col);
      };
      window.onunhandledrejection = (event) => {
        window.__errors.push({ type: "unhandledrejection", reason: event.reason?.message || event.reason });
        console.log("WINDOW UNHANDLED REJECTION:", event.reason);
      };
    });

    // Pre-register
    await page.request.post("/api/auth/register", {
      data: { email, password, fullName },
    });

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill('input[id="email"]', email);
    await page.fill('input[id="password"]', password);
    await page.click("button[type=submit]");

    await page.waitForTimeout(5000);
    console.log("URL:", page.url());

    // Check injected errors
    const injectedErrors = await page.evaluate(() => window.__errors || []);
    console.log("Injected errors:", JSON.stringify(injectedErrors));

    // Check if React is available
    const reactCheck = await page.evaluate(() => {
      return {
        hasReact: !!window.React,
        hasReactDOM: !!window.ReactDOM,
        rootExists: !!document.getElementById("root"),
        rootChildren: document.getElementById("root")?.children.length || 0,
        rootInnerHTML: document.getElementById("root")?.innerHTML?.substring(0, 200),
      };
    });
    console.log("React check:", JSON.stringify(reactCheck));

    // Check #root
    const rootHtml = await page.locator("#root").evaluate((el) => {
      if (!el) return "NO ROOT";
      return {
        children: el.children.length,
        firstChildTag: el.firstElementChild?.tagName,
        firstChildText: el.firstElementChild?.textContent?.substring(0, 100),
      };
    });
    console.log("#root:", JSON.stringify(rootHtml));

    console.log("All console messages:", consoleMessages.slice(0, 20));

    await page.screenshot({ path: "/tmp/global-error-diag.png", fullPage: true });
  });
});
