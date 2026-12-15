import { DurableObject } from "cloudflare:workers";
import { verifyJwt } from "../lib/crypto.ts";
import { dbQuery } from "../lib/db.ts";
import { safeJsonArray, safeJsonObject } from "../lib/mappers.ts";
import type { Env, InterviewRow, ProfileRow, UserRow, VoiceSessionRow, VoiceTranscriptRow } from "../types.ts";

interface GeminiServerContent {
  modelTurn?: {
    parts?: Array<{
      inlineData?: { mimeType?: string; data?: string };
      text?: string;
    }>;
  };
  inputTranscription?: { text?: string; finished?: boolean };
  outputTranscription?: { text?: string; finished?: boolean };
  interrupted?: boolean;
  turnComplete?: boolean;
}

export class VoiceBridgeDO extends DurableObject<Env> {
  private clientWs: WebSocket | null = null;
  private geminiWs: WebSocket | null = null;
  private aiTurnText = "";
  private candTurnText = "";
  private seqCounter = 0;
  private setupDone = false;
  private interviewId = "";
  private sessionId = "";
  private model = "";
  private voice = "";
  private openingPrompt = "";
  private remainingSeconds = 1800;

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }

    const url = new URL(request.url);
    const segments = url.pathname.split("/").filter(Boolean);
    // /ws/voice/{interviewId}/{sessionId}
    if (segments.length < 4) {
      return new Response("Invalid voice WebSocket path", { status: 400 });
    }
    this.interviewId = segments[segments.length - 2]!;
    this.sessionId = segments[segments.length - 1]!;
    const token = url.searchParams.get("token")?.trim() || "";

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    server.accept();

    if (this.clientWs) {
      try {
        this.clientWs.close(1000, "Superseded by new connection");
      } catch {}
    }
    this.clientWs = server;

    if (!token) {
      this.sendClientError("AUTH_FAILED", "Missing authentication token for voice session.", false);
      server.close(1008, "Missing token");
      return new Response(null, { status: 101, webSocket: client });
    }

    this.ctx.waitUntil(this.initializeBridge(server, token));
    return new Response(null, { status: 101, webSocket: client });
  }

  private async initializeBridge(server: WebSocket, token: string): Promise<void> {
    try {
      const claims = await verifyJwt(token, this.env.JWT_SECRET);
      const userRes = await dbQuery<UserRow>(
        this.env,
        "SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1",
        [claims.sub.trim().toLowerCase()],
      );
      const user = userRes.rows[0];
      if (!user || !user.is_active) {
        this.sendClientError("AUTH_FAILED", "User account is inactive.", false);
        server.close(1008, "Inactive user");
        return;
      }

      const ivRes = await dbQuery<InterviewRow>(
        this.env,
        "SELECT * FROM interviews WHERE id = $1",
        [this.interviewId],
      );
      const iv = ivRes.rows[0];
      if (!iv || iv.user_id !== user.id) {
        this.sendClientError("UNAUTHORIZED_OR_EXPIRED", "Unauthorized voice session.", false);
        server.close(1008, "Unauthorized");
        return;
      }

      const vsRes = await dbQuery<VoiceSessionRow>(
        this.env,
        "SELECT * FROM voice_sessions WHERE id = $1 AND interview_id = $2",
        [this.sessionId, this.interviewId],
      );
      const vs = vsRes.rows[0];
      if (!vs || vs.status === "ENDED" || vs.status === "EXPIRED") {
        this.sendClientError("UNAUTHORIZED_OR_EXPIRED", "Voice session is ended or expired.", false);
        server.close(1008, "Session ended");
        return;
      }

      const seqRes = await dbQuery<VoiceTranscriptRow>(
        this.env,
        "SELECT sequence_index FROM voice_transcript_entries WHERE interview_id = $1 ORDER BY sequence_index DESC LIMIT 1",
        [this.interviewId],
      );
      this.seqCounter = seqRes.rows[0] ? seqRes.rows[0].sequence_index + 1 : 0;

      const profRes = await dbQuery<ProfileRow>(
        this.env,
        "SELECT * FROM profiles WHERE user_id = $1 LIMIT 1",
        [user.id],
      );
      const skills = profRes.rows[0] ? safeJsonArray(profRes.rows[0].skills) : [];
      const prefs = profRes.rows[0] ? safeJsonObject(profRes.rows[0].preferences) : {};

      this.model = vs.model || this.env.GEMINI_LIVE_MODEL || "gemini-2.5-flash-native-audio-preview-12-2025";
      this.voice = vs.voice || this.env.GEMINI_LIVE_VOICE || "Aoede";
      const firstName = user.full_name.trim().split(/\s+/)[0] || "there";
      const isReconnect = this.seqCounter > 0;
      const startedMs = vs.started_at ? new Date(vs.started_at).getTime() : Date.now();
      this.remainingSeconds = Math.max(30, vs.duration_limit_seconds - Math.floor((Date.now() - startedMs) / 1000));

      const instructions = [
        "You are Elyqor's professional real-time AI interviewer conducting a live spoken mock interview.",
        "Stay strictly in character as a realistic human interviewer.",
        `Candidate first name: ${firstName}`,
        `Target role: ${iv.job_role} (${iv.experience_level}, ${iv.difficulty})`,
        `Total planned questions: ${iv.max_questions}`,
        `Candidate skills: ${skills.join(", ") || "general competencies"}`,
        `Focus preference: ${String(prefs.interviewFocus || "balanced")}`,
        isReconnect
          ? "This session reconnected. Briefly acknowledge and continue seamlessly without repeating earlier questions."
          : "Start immediately with a brief warm introduction as Elyqor's interviewer and ask Question 1.",
        "Ask strictly ONE clear question at a time and keep turns concise.",
      ].join("\n");

      this.openingPrompt = isReconnect
        ? `The audio connection has been restored. Briefly let ${firstName} know you are connected and ask the next question.`
        : `Greet ${firstName} naturally, introduce yourself as their Elyqor interviewer for the ${iv.experience_level} ${iv.job_role} interview, and ask Question 1.`;

      server.addEventListener("message", (evt) => {
        if (typeof evt.data === "string") {
          this.handleClientMessage(evt.data);
        }
      });
      server.addEventListener("close", () => {
        this.closeUpstream();
      });

      console.log("VoiceBridgeDO: opening Gemini Live WS", { sessionId: this.sessionId, model: this.model });
      await this.openGeminiUpstream(instructions);
    } catch (err) {
      console.error("VoiceBridgeDO initializeBridge error:", err);
      const msg = err instanceof Error ? err.message : "Failed to initialize voice session.";
      this.sendClientError("BRIDGE_OPEN_FAILED", msg, false);
      try {
        server.close(1011, "Bridge error");
      } catch {}
    }
  }

  private async openGeminiUpstream(instructions: string): Promise<void> {
    const apiKey = this.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      this.sendClientError("GEMINI_UNCONFIGURED", "GEMINI_API_KEY is not configured.", false);
      return;
    }

    const upstreamUrl = `https://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(upstreamUrl, {
      headers: { Upgrade: "websocket" },
    });
    const ws = resp.webSocket;
    if (!ws) {
      const errText = await resp.text().catch(() => "");
      console.error("VoiceBridgeDO upstream non-WS response:", resp.status, errText.slice(0, 200));
      this.sendClientError(
        "GEMINI_CONNECT_FAILED",
        `Failed to connect to Gemini Live (${resp.status}): ${errText.slice(0, 200)}`,
        resp.status === 429,
      );
      return;
    }
    console.log("VoiceBridgeDO: Gemini Live WS upgraded 101");
    ws.accept();
    this.geminiWs = ws;

    ws.addEventListener("message", async (evt) => {
      let text = "";
      if (typeof evt.data === "string") {
        text = evt.data;
      } else if (evt.data instanceof ArrayBuffer || ArrayBuffer.isView(evt.data)) {
        text = new TextDecoder().decode(evt.data);
      } else if (evt.data instanceof Blob) {
        text = await evt.data.text();
      }
      console.log("VoiceBridgeDO: Gemini msg", { dataType: typeof evt.data, len: text.length, preview: text.slice(0, 120) });
      if (text) {
        await this.handleGeminiMessage(text);
      }
    });
    ws.addEventListener("error", (evt) => {
      console.error("VoiceBridgeDO: Gemini Live WS error", evt);
    });

    ws.addEventListener("close", (evt) => {
      console.warn("VoiceBridgeDO: Gemini Live WS closed", { code: evt.code, reason: evt.reason, setupDone: this.setupDone });
      const quota = evt.code === 1008 || (evt.reason || "").toLowerCase().includes("quota");
      if (quota) {
        this.sendClientError("QUOTA_EXCEEDED", "Gemini Live quota or policy limit reached.", true);
      } else if (!this.setupDone) {
        this.sendClientError(
          "GEMINI_SETUP_FAILED",
          `Gemini Live closed before setup completed (${evt.code} ${evt.reason || ""}).`,
          false,
        );
      }
      this.sendToClient({ type: "provider_closed", reason: evt.reason || `closed (${evt.code})` });
    });

    ws.send(
      JSON.stringify({
        setup: {
          model: `models/${this.model}`,
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: this.voice },
              },
            },
          },
          systemInstruction: { parts: [{ text: instructions }] },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
      }),
    );
  }

  private async handleGeminiMessage(raw: string): Promise<void> {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    if (msg.error && typeof msg.error === "object") {
      const errObj = msg.error as { message?: string };
      const errMsg = errObj.message || "Gemini Live returned an error.";
      this.sendClientError(
        errMsg.toLowerCase().includes("quota") ? "QUOTA_EXCEEDED" : "GEMINI_ERROR",
        errMsg,
        errMsg.toLowerCase().includes("quota"),
      );
      return;
    }

    if (msg.setupComplete !== undefined && !this.setupDone) {
      console.log("VoiceBridgeDO: Gemini Live setupComplete received", { model: this.model });
      this.setupDone = true;
      this.sendToClient({
        type: "ready",
        provider: "gemini-live",
        providerDisplayName: "Gemini Live API (Free Tier)",
        model: this.model,
        voice: this.voice,
        remainingSeconds: this.remainingSeconds,
      });
      this.geminiWs?.send(
        JSON.stringify({
          clientContent: {
            turns: [{ role: "user", parts: [{ text: this.openingPrompt }] }],
            turnComplete: true,
          },
        }),
      );
      return;
    }

    const sc = msg.serverContent as GeminiServerContent | undefined;
    if (!sc) return;

    if (sc.interrupted) {
      await this.flushTranscripts();
      this.sendToClient({ type: "interrupted" });
    }

    if (sc.modelTurn?.parts) {
      for (const part of sc.modelTurn.parts) {
        if (part.inlineData?.data) {
          this.sendToClient({ type: "ai_audio", sampleRate: 24000, data: part.inlineData.data });
        }
      }
    }

    if (sc.inputTranscription?.text) {
      this.candTurnText += sc.inputTranscription.text;
      this.sendToClient({
        type: "transcript",
        speaker: "CANDIDATE",
        text: this.candTurnText,
        sequenceIndex: this.seqCounter,
        isFinal: Boolean(sc.inputTranscription.finished),
      });
      if (sc.inputTranscription.finished) {
        await this.persistTurn("CANDIDATE", this.candTurnText);
        this.candTurnText = "";
      }
    }

    if (sc.outputTranscription?.text) {
      this.aiTurnText += sc.outputTranscription.text;
      this.sendToClient({
        type: "transcript",
        speaker: "AI",
        text: this.aiTurnText,
        sequenceIndex: this.seqCounter,
        isFinal: Boolean(sc.outputTranscription.finished),
      });
      if (sc.outputTranscription.finished) {
        await this.persistTurn("AI", this.aiTurnText);
        this.aiTurnText = "";
      }
    }

    if (sc.turnComplete) {
      await this.flushTranscripts();
      this.sendToClient({ type: "turn_complete" });
    }
  }

  private async flushTranscripts(): Promise<void> {
    if (this.candTurnText.trim()) {
      await this.persistTurn("CANDIDATE", this.candTurnText);
      this.candTurnText = "";
    }
    if (this.aiTurnText.trim()) {
      await this.persistTurn("AI", this.aiTurnText);
      this.aiTurnText = "";
    }
  }

  private async persistTurn(speaker: "AI" | "CANDIDATE", text: string): Promise<void> {
    const clean = text.trim();
    if (!clean) return;
    const seq = this.seqCounter++;
    this.sendToClient({
      type: "transcript",
      speaker,
      text: clean,
      sequenceIndex: seq,
      isFinal: true,
    });
    await dbQuery(
      this.env,
      `INSERT INTO voice_transcript_entries
         (interview_id, voice_session_id, speaker, transcript_text, sequence_index, is_final, spoken_at)
       VALUES ($1, $2, $3, $4, $5, TRUE, NOW())
       ON CONFLICT (voice_session_id, sequence_index) DO UPDATE SET
         transcript_text = EXCLUDED.transcript_text,
         is_final = TRUE`,
      [this.interviewId, this.sessionId, speaker, clean, seq],
    ).catch(() => {});
  }

  private handleClientMessage(raw: string): void {
    if (!this.geminiWs || !this.setupDone) return;
    try {
      const msg = JSON.parse(raw) as { type?: string; data?: string };
      if (msg.type === "audio_chunk" && msg.data) {
        this.geminiWs.send(
          JSON.stringify({
            realtimeInput: {
              mediaChunks: [{ mimeType: "audio/pcm;rate=16000", data: msg.data }],
            },
          }),
        );
      } else if (msg.type === "end_of_turn") {
        this.geminiWs.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
      }
    } catch {}
  }

  private sendToClient(payload: Record<string, unknown>): void {
    try {
      this.clientWs?.send(JSON.stringify(payload));
    } catch {}
  }

  private sendClientError(code: string, message: string, quotaExceeded: boolean): void {
    this.sendToClient({ type: "error", code, message, quotaExceeded });
  }

  private closeUpstream(): void {
    try {
      this.geminiWs?.close(1000, "Client disconnected");
    } catch {}
    this.geminiWs = null;
  }
}
