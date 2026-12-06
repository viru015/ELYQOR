import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://localhost" });

test("debug interview room", async ({ page }) => {
  const consoleMessages: string[] = [];
  const jsErrors: string[] = [];

  page.on("console", (msg) => {
    consoleMessages.push(`[${msg.type()}] ${msg.text()}`);
    if (msg.type() === "error") consoleMessages.push(`ERROR: ${msg.text()}`);
  });

  page.on("pageerror", (err) => {
    jsErrors.push(err.message);
  });

  const email = `debug${Date.now()}@test.com`;
  await page.request.post("/api/auth/register", {
    data: { email, password: "password123", fullName: "Debug User" },
  });
  const loginRes = await page.request.post("/api/auth/login", {
    data: { email, password: "password123" },
  });
  const loginData = await loginRes.json();
  const token = loginData.token;

  const createRes = await page.request.post("/api/interviews", {
    data: { jobRole: "Software Engineer", experienceLevel: "Mid", difficulty: "Medium", durationMinutes: 30, maxQuestions: 3 },
    headers: { Authorization: `Bearer ${token}` },
  });
  const createData = await createRes.json();
  const intId = createData.id;

  const startRes = await page.request.post(`/api/interviews/${intId}/start`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const startData = await startRes.json();
  console.log("Start data firstQuestion:", JSON.stringify(startData.firstQuestion));

  await page.goto("/login", { waitUntil: "networkidle" });
  await page.evaluate(({ t, em }) => {
  localStorage.setItem("mockmate_token", t);
  localStorage.setItem("mockmate_user", JSON.stringify({ id: "test", email: em, fullName: "Debug User", role: "USER" }));
  }, { t: token, em: email });

  await page.goto(`/interview/${intId}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);

  console.log("URL:", page.url());
  console.log("H1 count:", await page.locator("h1").count());
  const bodyText = await page.locator("body").textContent();
  console.log("Body text:", bodyText?.substring(0, 500));
  console.log("JS errors:", jsErrors);
  console.log("Console messages:", consoleMessages.slice(0, 10));

  console.log("Question text count:", await page.locator("p.text-lg").count());
  console.log("Textarea count:", await page.locator("textarea").count());
  console.log("Submit button count:", await page.locator("button:has-text('Submit answer')").count());

  await page.screenshot({ path: "/tmp/interview-room-debug.png", fullPage: true });
});
