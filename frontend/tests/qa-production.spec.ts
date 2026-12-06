import { test, expect, type Page } from "@playwright/test";
import crypto from "crypto";

async function seedAuth(page: Page, emailPrefix: string) {
  const email = `${emailPrefix}-${crypto.randomUUID().slice(0, 8)}@test.com`;
  await page.route("**/api/profile", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "p-qa",
        userId: "u-qa",
        email,
        fullName: "QA Tester",
        targetRole: "Backend Engineer",
        experienceLevel: "Senior",
        difficulty: "Medium",
        skills: ["TypeScript", "PostgreSQL"],
        preferences: {},
      }),
    }),
  );

  await page.goto("/login", { waitUntil: "networkidle" });
  await page.evaluate((em) => {
    localStorage.setItem("mockmate_token", "qa-jwt-token");
    localStorage.setItem(
      "mockmate_user",
      JSON.stringify({ id: "u-qa", email: em, fullName: "QA Tester", role: "USER" }),
    );
  }, email);
  return email;
}

async function mockVoiceAndTextRoutes(page: Page, interviewId: string, mode: "TEXT" | "VOICE") {
  const sessionId = "22222222-2222-2222-2222-222222222222";
  let status = mode === "VOICE" ? "ACTIVE" : "ACTIVE";

  await page.route("**/api/dashboard/summary", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        totalInterviews: 1,
        completedInterviews: 1,
        averageScore: 84.5,
        weakAreas: ["Distributed locks"],
        strongestAreas: ["API design"],
        recommendedNextInterview: {
          jobRole: "Backend Engineer",
          experienceLevel: "Senior",
          difficulty: "Medium",
          reason: "Build mastery on consistency trade-offs.",
        },
        scoreTrend: [{ period: "2026-12", averageScore: 84.5, count: 1 }],
        recentActivity: [
          {
            interviewId,
            jobRole: "Backend Engineer",
            experienceLevel: "Senior",
            difficulty: "Medium",
            status: "COMPLETED",
            overallScore: 84.5,
            answeredCount: 2,
            maxQuestions: 3,
            createdAt: "2026-12-06T08:00:00Z",
          },
        ],
      }),
    }),
  );

  await page.route("**/api/interviews", (route) => {
    if (route.request().method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
    }
    return route.continue();
  });

  await page.route(`**/api/interviews/${interviewId}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: interviewId,
        jobRole: "Backend Engineer",
        experienceLevel: "Senior",
        difficulty: "Medium",
        durationMinutes: 30,
        maxQuestions: 3,
        status,
        interviewMode: mode,
        overallScore: status === "COMPLETED" ? 84.5 : null,
        createdAt: "2026-12-06T08:00:00Z",
      }),
    }),
  );

  await page.route(`**/api/interviews/${interviewId}/end`, (route) => {
    status = "COMPLETED";
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: interviewId,
        jobRole: "Backend Engineer",
        experienceLevel: "Senior",
        difficulty: "Medium",
        durationMinutes: 30,
        maxQuestions: 3,
        status: "COMPLETED",
        interviewMode: mode,
        overallScore: 84.5,
        createdAt: "2026-12-06T08:00:00Z",
      }),
    });
  });

  await page.route("**/api/voice/config", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        available: true,
        activeProvider: "gemini-live",
        providerDisplayName: "Gemini Live API (Free Tier)",
        freeTier: true,
        allowLocalFallback: false,
        model: "gemini-2.5-flash-native-audio-preview-12-2025",
        defaultVoice: "Aoede",
        supportedVoices: ["Aoede", "Puck"],
        textModeAvailable: true,
        message: "Ready",
        providers: {
          "gemini-live": {
            providerId: "gemini-live",
            displayName: "Gemini Live API (Free Tier)",
            freeTier: true,
            configured: true,
            available: true,
            model: "gemini-2.5-flash-native-audio-preview-12-2025",
            defaultVoice: "Aoede",
            supportedVoices: ["Aoede", "Puck"],
            statusReason: "Ready",
            quotaExceeded: false,
          },
        },
      }),
    }),
  );

  await page.route(`**/api/voice/interviews/${interviewId}/transcript`, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );

  await page.route(`**/api/voice/interviews/${interviewId}/sessions`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        sessionId,
        interviewId,
        provider: "gemini-live",
        providerDisplayName: "Gemini Live API (Free Tier)",
        freeTier: true,
        fallbackActivated: false,
        model: "gemini-2.5-flash-native-audio-preview-12-2025",
        voice: "Aoede",
        status: "ACTIVE",
        wsPath: `/ws/voice/${interviewId}/${sessionId}`,
        remainingSeconds: 1800,
        maxQuestions: 3,
        openingPrompt: "Tell me about a distributed service you built.",
      }),
    }),
  );

  await page.route(`**/api/voice/interviews/${interviewId}/sessions/${sessionId}/complete`, (route) => {
    status = "COMPLETED";
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        interview: {
          id: interviewId,
          jobRole: "Backend Engineer",
          experienceLevel: "Senior",
          difficulty: "Medium",
          durationMinutes: 30,
          maxQuestions: 3,
          status: "COMPLETED",
          interviewMode: mode,
          overallScore: 84.5,
          createdAt: "2026-12-06T08:00:00Z",
        },
        report: {
          interviewId,
          jobRole: "Backend Engineer",
          experienceLevel: "Senior",
          difficulty: "Medium",
          interviewMode: mode,
          overallScore: 84.5,
          totalQuestions: 1,
          answeredQuestions: 1,
          createdAt: "2026-12-06T08:00:00Z",
          questions: [],
          weakAreas: [],
          recommendations: [],
        },
      }),
    });
  });

  await page.route(`**/api/reports/${interviewId}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        interviewId,
        jobRole: "Backend Engineer",
        experienceLevel: "Senior",
        difficulty: "Medium",
        interviewMode: mode,
        overallScore: 84.5,
        totalQuestions: 1,
        answeredQuestions: 1,
        createdAt: "2026-12-06T08:00:00Z",
        questions: [
          {
            questionId: "q-qa-1",
            questionText: "How do you prevent duplicate webhook processing?",
            questionType: "technical",
            orderIndex: 1,
            answerText: mode === "TEXT" ? null : "Use idempotency keys with unique database constraints.",
            score: mode === "TEXT" ? null : 84.5,
            feedback: "Clear idempotency architecture.",
            strengths: ["Idempotency key storage"],
            weaknesses: [],
            missingConcepts: [],
            improvements: ["Mention dead-letter handling"],
            betterExample: null,
            followUp: false,
          },
        ],
        weakAreas: ["Dead-letter retries"],
        recommendations: ["Practice backpressure and DLQ design"],
      }),
    }),
  );
}

test.describe("Elyqor Phase 2 Production QA", () => {
  test("camera handles granted, disabled, disconnected, and route-change cleanup cleanly", async ({ page }) => {
    const interviewId = "33333333-3333-3333-3333-333333333331";
    await page.addInitScript(() => {
      const win = window as unknown as {
        __qaCameraStopCount?: number;
        __qaTriggerDisconnect?: () => void;
      };
      win.__qaCameraStopCount = 0;

      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: async () => {
            const canvas = document.createElement("canvas");
            canvas.width = 64;
            canvas.height = 48;
            const stream = canvas.captureStream(5);
            const track = stream.getVideoTracks()[0];
            if (track) {
              const origStop = track.stop.bind(track);
              track.stop = () => {
                win.__qaCameraStopCount = (win.__qaCameraStopCount ?? 0) + 1;
                origStop();
              };
              win.__qaTriggerDisconnect = () => {
                track.onended?.(new Event("ended"));
              };
            }
            return stream;
          },
        },
      });
    });

    await mockVoiceAndTextRoutes(page, interviewId, "TEXT");
    await seedAuth(page, "qa-cam");
    await page.goto(`/interview/${interviewId}`, { waitUntil: "networkidle" });

    const cam = page.locator('[aria-label="Local camera preview"]');
    await expect(cam).toHaveAttribute("data-camera-status", "active");

    // Disable camera
    await page.getByRole("button", { name: "Turn camera off" }).click();
    await expect(cam).toHaveAttribute("data-camera-status", "off");
    await expect(cam.getByText("Camera preview paused")).toBeVisible();
    const stopAfterOff = await page.evaluate(
      () => (window as unknown as { __qaCameraStopCount?: number }).__qaCameraStopCount ?? 0,
    );
    expect(stopAfterOff).toBeGreaterThanOrEqual(1);

    // Re-enable camera
    await page.getByRole("button", { name: "Turn camera on" }).click();
    await expect(cam).toHaveAttribute("data-camera-status", "active");

    // Simulate physical device disconnect
    await page.evaluate(() => {
      (window as unknown as { __qaTriggerDisconnect?: () => void }).__qaTriggerDisconnect?.();
    });
    await expect(cam).toHaveAttribute("data-camera-status", "disconnected");
    await expect(cam.getByText("Camera disconnected").first()).toBeVisible();

    // Retry camera reconnects cleanly, then navigating away stops stream tracks
    await page.getByRole("button", { name: "Retry camera" }).click();
    await expect(cam).toHaveAttribute("data-camera-status", "active");
    const stopsBeforeNav = await page.evaluate(
      () => (window as unknown as { __qaCameraStopCount?: number }).__qaCameraStopCount ?? 0,
    );

    await page.getByRole("link", { name: "Return to dashboard" }).click();
    await page.waitForURL("/dashboard");
    await expect(page.locator("h1")).toContainText("Dashboard");
    const stopsAfterNav = await page.evaluate(
      () => (window as unknown as { __qaCameraStopCount?: number }).__qaCameraStopCount ?? 0,
    );
    expect(stopsAfterNav).toBeGreaterThan(stopsBeforeNav);
  });

  test("camera permission denial does not block interview start and completion cleans up camera", async ({ page }) => {
    const interviewId = "33333333-3333-3333-3333-333333333332";
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: async (constraints?: MediaStreamConstraints) => {
            if (constraints?.video) {
              throw Object.assign(new Error("Camera permission denied"), { name: "NotAllowedError" });
            }
            const Ctx = window.AudioContext;
            const ctx = new Ctx();
            const dest = ctx.createMediaStreamDestination();
            return dest.stream;
          },
        },
      });
    });

    await mockVoiceAndTextRoutes(page, interviewId, "VOICE");
    await seedAuth(page, "qa-cam-deny");
    await page.goto(`/voice-interview/${interviewId}`, { waitUntil: "networkidle" });

    const cam = page.locator('[aria-label="Local camera preview"]');
    await expect(cam).toHaveAttribute("data-camera-status", "error");
    await expect(cam).toHaveAttribute("data-camera-permission", "denied");
    await expect(cam.getByText("Camera permission blocked")).toBeVisible();
    await expect(page.getByRole("button", { name: "Start voice interview" })).toBeEnabled();

    await page.getByRole("button", { name: "End interview" }).last().click();
    await page.getByRole("button", { name: "Finish & evaluate" }).click();
    await page.waitForURL(`/completion/${interviewId}`);
    await expect(page.locator("h1")).toContainText("Interview complete");
  });

  test("AI orb transitions through idle, thinking, speaking, and listening synced to WebSocket + audio state", async ({
    page,
  }) => {
    const interviewId = "33333333-3333-3333-3333-333333333333";
    await page.addInitScript(() => {
      const win = window as unknown as {
        WebSocket: unknown;
        __qaSocket?: { onmessage: ((ev: MessageEvent) => void) | null };
      };
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: async () => {
            const Ctx = window.AudioContext;
            const ctx = new Ctx();
            return ctx.createMediaStreamDestination().stream;
          },
        },
      });

      const NativeWS = window.WebSocket;
      class QaVoiceSocket {
        static OPEN = 1;
        readyState = 1;
        onmessage: ((ev: MessageEvent) => void) | null = null;
        onerror: (() => void) | null = null;
        onclose: (() => void) | null = null;
        send() {}
        close() {}
        constructor(url: string) {
          if (!url.includes("/ws/voice/")) {
            return new NativeWS(url) as unknown as QaVoiceSocket;
          }
          win.__qaSocket = this;
        }
      }
      win.WebSocket = QaVoiceSocket;
    });

    await mockVoiceAndTextRoutes(page, interviewId, "VOICE");
    await seedAuth(page, "qa-orb");
    await page.goto(`/voice-interview/${interviewId}`, { waitUntil: "networkidle" });

    const orb = page.locator("[data-orb-state]");
    await expect(orb).toHaveAttribute("data-orb-state", "idle");

    await page.getByRole("button", { name: "Start voice interview" }).click();
    await expect(orb).toHaveAttribute("data-orb-state", "thinking");

    await page.evaluate(() => {
      const sock = (window as unknown as { __qaSocket?: { onmessage: ((ev: MessageEvent) => void) | null } })
        .__qaSocket;
      sock?.onmessage?.({ data: JSON.stringify({ type: "ready", provider: "gemini-live" }) } as MessageEvent);
    });
    await expect(page.getByRole("banner").getByText("Connected")).toBeVisible();
    await expect(orb).toHaveAttribute("data-orb-state", "thinking");

    // Non-silent PCM tone triggers real audio playback & speaking state
    await page.evaluate(() => {
      const samples = new Int16Array(2400);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.round(Math.sin(i * 0.25) * 16000);
      }
      const bytes = new Uint8Array(samples.buffer);
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
      const sock = (window as unknown as { __qaSocket?: { onmessage: ((ev: MessageEvent) => void) | null } })
        .__qaSocket;
      sock?.onmessage?.({
        data: JSON.stringify({ type: "ai_audio", sampleRate: 24000, data: btoa(bin) }),
      } as MessageEvent);
    });
    await expect(orb).toHaveAttribute("data-orb-state", "speaking");

    await page.evaluate(() => {
      const sock = (window as unknown as { __qaSocket?: { onmessage: ((ev: MessageEvent) => void) | null } })
        .__qaSocket;
      sock?.onmessage?.({ data: JSON.stringify({ type: "turn_complete" }) } as MessageEvent);
    });
    await expect(orb).toHaveAttribute("data-orb-state", "listening", { timeout: 5000 });
  });

  test("mobile, tablet, and desktop viewports have zero horizontal overflow across all routes", async ({ page }) => {
    const interviewId = "33333333-3333-3333-3333-333333333334";
    await mockVoiceAndTextRoutes(page, interviewId, "TEXT");

    const viewports = [
      { width: 390, height: 844, label: "mobile-390" },
      { width: 768, height: 1024, label: "tablet-768" },
      { width: 1440, height: 900, label: "desktop-1440" },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ["/", "/login", "/register"]) {
        await page.goto(route, { waitUntil: "networkidle" });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Overflow on ${route} (${vp.label})`).toBe(false);
      }
    }

    await seedAuth(page, "qa-resp");
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of [
        "/dashboard",
        "/configure",
        "/history",
        "/profile",
        `/interview/${interviewId}`,
        `/completion/${interviewId}`,
        `/report/${interviewId}`,
      ]) {
        await page.goto(route, { waitUntil: "networkidle" });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Overflow on ${route} (${vp.label})`).toBe(false);
      }
    }
  });

  test("keyboard navigation, skip link, modal Escape/focus trap, and API error retry states work", async ({ page }) => {
    const interviewId = "33333333-3333-3333-3333-333333333335";
    await mockVoiceAndTextRoutes(page, interviewId, "TEXT");
    await seedAuth(page, "qa-a11y");

    // 1. Mobile navbar drawer closes with Escape
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByRole("button", { name: "Close navigation menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Open navigation menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );

    // 2. Skip-to-content link & ConfirmDialog focus trap + Escape restore on Desktop
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();

    await page.goto(`/interview/${interviewId}`, { waitUntil: "networkidle" });
    const endBtn = page.getByRole("button", { name: "End interview" });
    await endBtn.focus();
    await endBtn.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    // Tab inside dialog stays inside dialog controls
    await page.keyboard.press("Tab");
    const focusInside = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      return Boolean(dlg && document.activeElement && dlg.contains(document.activeElement));
    });
    expect(focusInside).toBe(true);

    // Escape closes dialog and restores focus back to trigger
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(endBtn).toBeFocused();

    // 3. ErrorBanner role="alert" & Retry recovery when interview fetch initially fails
    let failOnce = true;
    await page.unroute(`**/api/interviews/${interviewId}`);
    await page.route(`**/api/interviews/${interviewId}`, (route) => {
      if (failOnce) {
        failOnce = false;
        return route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ message: "Temporary database maintenance" }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: interviewId,
          jobRole: "Backend Engineer",
          experienceLevel: "Senior",
          difficulty: "Medium",
          durationMinutes: 30,
          maxQuestions: 3,
          status: "ACTIVE",
          interviewMode: "TEXT",
          createdAt: "2026-12-06T08:00:00Z",
        }),
      });
    });

    await page.goto(`/interview/${interviewId}`, { waitUntil: "networkidle" });
    const alertBanner = page.getByRole("alert");
    await expect(alertBanner).toContainText("Temporary database maintenance");
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.locator("#answerEditor")).toBeVisible();
  });

  test("Elyqor logo, icon, favicon, and manifest load cleanly on navbar, auth, and dashboard in light/dark themes", async ({
    page,
  }) => {
    for (const asset of ["/favicon.png", "/icon.png", "/logo.png", "/manifest.webmanifest"]) {
      const res = await page.request.get(asset);
      expect(res.ok(), `Expected ${asset} to return HTTP 200`).toBe(true);
    }

    for (const route of ["/", "/login", "/register"]) {
      await page.goto(route, { waitUntil: "networkidle" });
      const imgsLoaded = await page.evaluate(() =>
        Array.from(document.querySelectorAll("img"))
          .filter((img) => {
            const style = window.getComputedStyle(img);
            return style.display !== "none" && img.offsetParent !== null;
          })
          .every((img) => img.complete && img.naturalWidth > 0),
      );
      expect(imgsLoaded, `Expected visible logo/icon images to load on ${route}`).toBe(true);
    }

    await mockVoiceAndTextRoutes(page, "33333333-3333-3333-3333-333333333336", "TEXT");
    await seedAuth(page, "qa-logo-dash");
    await page.goto("/dashboard", { waitUntil: "networkidle" });
    await expect(page.getByRole("banner").getByText("Elyqor")).toBeVisible();
    await page.getByRole("button", { name: /Switch to dark theme/i }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    const dashImgsLoaded = await page.evaluate(() =>
      Array.from(document.querySelectorAll("img"))
        .filter((img) => img.offsetParent !== null)
        .every((img) => img.complete && img.naturalWidth > 0),
    );
    expect(dashImgsLoaded).toBe(true);
  });
});
