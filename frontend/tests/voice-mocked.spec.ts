import { test, expect } from "@playwright/test";
import crypto from "crypto";

test.describe("Elyqor Voice Interview UI & Flow (Mocked WebSocket Bridge + API)", () => {
  test("configures live voice interview, connects mocked WebSocket bridge, toggles captions/mute, completes and views report", async ({
    page,
  }) => {
    const email = `voicemock-${crypto.randomUUID().slice(0, 8)}@test.com`;
    const interviewId = "11111111-1111-1111-1111-111111111111";
    const sessionId = "22222222-2222-2222-2222-222222222222";
    let completed = false;
    let completePayload: { entries?: Array<Record<string, unknown>> } | null = null;

    // Mock navigator.mediaDevices.getUserMedia & WebSocket bridge before app loads
    await page.addInitScript(() => {
      const win = window as unknown as {
        __voiceReadyDispatched?: boolean;
        __micCalledBeforeReady?: boolean;
        WebSocket: unknown;
      };
      win.__voiceReadyDispatched = false;
      win.__micCalledBeforeReady = false;

      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: async (constraints?: MediaStreamConstraints) => {
            if (constraints?.audio && !win.__voiceReadyDispatched) {
              win.__micCalledBeforeReady = true;
            }
            const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            const ctx = new Ctx();
            const osc = ctx.createOscillator();
            const dest = ctx.createMediaStreamDestination();
            osc.connect(dest);
            osc.start();
            return dest.stream;
          },
        },
      });

      const NativeWS = window.WebSocket;
      class MockVoiceWebSocket {
        static OPEN = 1;
        readyState = 1;
        onmessage: ((ev: MessageEvent) => void) | null = null;
        onerror: (() => void) | null = null;
        onclose: (() => void) | null = null;
        send() {}
        close() {}
        constructor(url: string) {
          if (!url.includes("/ws/voice/")) {
            return new NativeWS(url) as unknown as MockVoiceWebSocket;
          }
          setTimeout(() => {
            win.__voiceReadyDispatched = true;
            this.onmessage?.({
              data: JSON.stringify({
                type: "ready",
                provider: "gemini-live",
                providerDisplayName: "Gemini Live API (Free Tier)",
                model: "gemini-2.5-flash-native-audio-preview-12-2025",
                voice: "Aoede",
              }),
            } as MessageEvent);
          }, 80);
          setTimeout(() => {
            this.onmessage?.({
              data: JSON.stringify({
                type: "ai_audio",
                sampleRate: 24000,
                data: "AAAAAA==",
              }),
            } as MessageEvent);
          }, 120);
          setTimeout(() => {
            this.onmessage?.({
              data: JSON.stringify({
                type: "transcript",
                speaker: "AI",
                text: "Hello! Tell me about a high-throughput backend service you designed.",
                sequenceIndex: 0,
                isFinal: true,
              }),
            } as MessageEvent);
          }, 140);
          setTimeout(() => {
            this.onmessage?.({
              data: JSON.stringify({
                type: "turn_complete",
              }),
            } as MessageEvent);
          }, 160);
          setTimeout(() => {
            this.onmessage?.({
              data: JSON.stringify({
                type: "transcript",
                speaker: "CANDIDATE",
                text: "I built an idempotent payment API using Java and PostgreSQL.",
                sequenceIndex: 1,
                isFinal: true,
              }),
            } as MessageEvent);
          }, 210);
        }
      }
      win.WebSocket = MockVoiceWebSocket;
    });

    await page.route("**/api/profile", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "p-1",
          userId: "u-1",
          email,
          fullName: "Voice Tester",
          targetRole: "Backend Engineer",
          experienceLevel: "Senior",
          difficulty: "Medium",
          skills: ["Java", "PostgreSQL"],
          preferences: {},
        }),
      }),
    );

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
          message: "Gemini Live API ready",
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
              statusReason: "Gemini Live API ready (gemini-2.5-flash-native-audio-preview-12-2025).",
              quotaExceeded: false,
            },
            "self-hosted": {
              providerId: "self-hosted",
              displayName: "Self-Hosted Local Voice Stack (STT + LLM + TTS)",
              freeTier: true,
              configured: false,
              available: false,
              model: "local-unconfigured",
              defaultVoice: "en_US-lessac-medium",
              supportedVoices: ["en_US-lessac-medium"],
              statusReason: "Self-hosted voice provider is disabled.",
              quotaExceeded: false,
            },
          },
        }),
      }),
    );

    await page.route("**/api/interviews", (route) => {
      if (route.request().method() === "POST") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: interviewId,
            jobRole: "Backend Engineer",
            experienceLevel: "Senior",
            difficulty: "Medium",
            durationMinutes: 30,
            maxQuestions: 5,
            status: "CREATED",
            interviewMode: "VOICE",
            createdAt: "2026-12-06T08:00:00Z",
          }),
        });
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
          maxQuestions: 5,
          status: completed ? "COMPLETED" : "ACTIVE",
          interviewMode: "VOICE",
          overallScore: completed ? 86.0 : null,
          createdAt: "2026-12-06T08:00:00Z",
        }),
      }),
    );

    await page.route(`**/api/voice/interviews/${interviewId}/transcript`, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          completed
            ? [
                {
                  id: "t-1",
                  speaker: "AI",
                  transcriptText: "Hello! Tell me about a high-throughput backend service you designed.",
                  sequenceIndex: 0,
                  isFinal: true,
                },
                {
                  id: "t-2",
                  speaker: "CANDIDATE",
                  transcriptText: "I built an idempotent payment API using Java and PostgreSQL.",
                  sequenceIndex: 1,
                  isFinal: true,
                },
              ]
            : [],
        ),
      }),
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
          maxQuestions: 5,
          openingPrompt: "Greet candidate and ask Question 1.",
        }),
      }),
    );

    await page.route(`**/api/voice/interviews/${interviewId}/sessions/${sessionId}/transcripts`, (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
    );

    await page.route(`**/api/voice/interviews/${interviewId}/sessions/${sessionId}/complete`, (route) => {
      completed = true;
      completePayload = route.request().postDataJSON() as { entries?: Array<Record<string, unknown>> };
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
            maxQuestions: 5,
            status: "COMPLETED",
            interviewMode: "VOICE",
            overallScore: 86.0,
            createdAt: "2026-12-06T08:00:00Z",
          },
          report: {
            interviewId,
            jobRole: "Backend Engineer",
            experienceLevel: "Senior",
            difficulty: "Medium",
            interviewMode: "VOICE",
            overallScore: 86.0,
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
          interviewMode: "VOICE",
          overallScore: 86.0,
          totalQuestions: 1,
          answeredQuestions: 1,
          createdAt: "2026-12-06T08:00:00Z",
          questions: [
            {
              questionId: "q-1",
              questionText: "Hello! Tell me about a high-throughput backend service you designed.",
              questionType: "opening",
              orderIndex: 1,
              answerText: "I built an idempotent payment API using Java and PostgreSQL.",
              score: 86.0,
              feedback: "Clear ownership and reliability focus.",
              strengths: ["Idempotency design"],
              weaknesses: [],
              missingConcepts: [],
              improvements: ["Share throughput numbers"],
              betterExample: null,
              followUp: false,
            },
          ],
          weakAreas: [],
          recommendations: ["Share throughput numbers"],
        }),
      }),
    );

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.evaluate((em) => {
      localStorage.setItem("mockmate_token", "fake-jwt-token");
      localStorage.setItem(
        "mockmate_user",
        JSON.stringify({ id: "u-1", email: em, fullName: "Voice Tester", role: "USER" }),
      );
    }, email);

    await page.goto("/configure", { waitUntil: "networkidle" });
    await page.click("button:has-text('Real-Time AI Voice')");
    await expect(page.getByText("Voice engine & service status")).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/Gemini|Free Tier|Nemotron|NVIDIA/i);
    await page.click("button:has-text('Start interview')");
    await page.waitForURL(`/voice-interview/${interviewId}`);

    await expect(page.locator("h1")).toContainText("Elyqor AI Interviewer");
    await expect(page.locator("main").getByText("Live Voice Interview").first()).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/Gemini|Free Tier|gemini-2\.5-flash/i);
    await page.click("button:has-text('Start voice interview')");

    await expect(page.getByRole("banner").getByText("Connected")).toBeVisible({ timeout: 10000 });
    const micPremature = await page.evaluate(
      () => (window as unknown as { __micCalledBeforeReady?: boolean }).__micCalledBeforeReady,
    );
    expect(micPremature).toBe(false);
    await page.click("button:has-text('Live captions')");
    await expect(
      page.getByRole("region", { name: "Live captions and transcript" }).getByText("high-throughput backend service"),
    ).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=idempotent payment API")).toBeVisible({ timeout: 5000 });

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(mobileOverflow).toBe(false);

    await page.click("button:has-text('End interview')");
    await page.click("div[role='dialog'] button:has-text('Finish & evaluate')");
    await page.waitForURL(`/completion/${interviewId}`);
    expect(completePayload?.entries?.length).toBeGreaterThan(0);
    for (const entry of completePayload?.entries ?? []) {
      expect(typeof entry.final).toBe("boolean");
      expect("isFinal" in entry).toBe(false);
    }
    await expect(page.locator("h1")).toContainText("Interview complete");
    await expect(page.locator("text=Real-Time Voice")).toBeVisible();

    await page.click("a:has-text('View detailed report')");
    await page.waitForURL(`/report/${interviewId}`);
    await expect(page.locator("text=Full Voice Transcript")).toBeVisible();
  });
});
