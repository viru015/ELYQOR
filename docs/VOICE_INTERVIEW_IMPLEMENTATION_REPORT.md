# MockMate Real-Time AI Voice Interviewer — Implementation Report (Zero-Cost-First Architecture)

## 1. Executive Summary

MockMate now includes a **Real-Time AI Voice Interviewer** mode (`VOICE`) alongside the existing structured Text Interview (`TEXT`) flow, built with a strict **zero-cost-first** provider architecture:

1. **Primary Provider — Gemini Live API (Free Tier)** (`gemini-live`): Bidirectional WebSocket speech-to-speech via Google's `BidiGenerateContent` endpoint using native-audio Live models (`gemini-2.5-flash-native-audio-preview-12-2025`, with configurable model verification and fallback candidates).
2. **Fallback Provider — Self-Hosted Local Voice Stack** (`self-hosted`): Zero paid API dependency combining local STT (`faster-whisper` / HTTP STT), local LLM (Ollama `/api/chat`), and local TTS (Piper CLI + ONNX / HTTP TTS) orchestrated via the FastAPI `ai-service`.
3. **Graceful Unavailability & Zero Silent Paid Fallback**:
   - No OpenAI Realtime dependency or paid-API fallback exists.
   - `VoiceProviderRegistry` refuses to report a provider active unless it is explicitly enabled and verified reachable/configured.
   - Text Interview mode (`TEXT`) remains permanently available whenever voice providers are unconfigured, disabled, or quota-exhausted.
4. **Permanent Keys Stay Server-Side**: `GEMINI_API_KEY` never leaves Spring Boot; browsers authenticate with MockMate JWTs and connect only to MockMate's backend `/ws/voice/{interviewId}/{sessionId}` relay.

---

## 2. Gemini Live API Research & Configuration

Verified against official Google Gemini Live API (`ai.google.dev`) documentation before implementation:

- **Protocol & Endpoints**:
  - WebSocket endpoint: `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=<server-side-key>`
  - Model availability verification: `GET https://generativelanguage.googleapis.com/v1beta/models?key=<server-side-key>` (`GeminiLiveVoiceProvider` caches verified model selection for 900 seconds).
- **Configured Free-Tier Native Audio Models**:
  - Default: `gemini-2.5-flash-native-audio-preview-12-2025`
  - Verified fallback list (`voice.gemini.fallback-models`):
    - `gemini-2.5-flash-native-audio-preview-09-2025`
    - `gemini-3.1-flash-live-preview`
    - `gemini-2.0-flash-live-001`
- **Supported Voices**: `Aoede` (default), `Puck`, `Charon`, `Kore`, `Fenrir`, `Leda`, `Orus`, `Zephyr`.
- **Audio & Transcription Wire Format**:
  - Client -> Gemini Live: `realtimeInput.mediaChunks` (`audio/pcm;rate=16000` mono PCM16 base64).
  - Setup message: enables `inputAudioTranscription: {}` and `outputAudioTranscription: {}` alongside interviewer system instructions.
  - Gemini Live -> Client: `serverContent` delivering synthesized audio chunks (`modelTurn.parts[].inlineData`), `inputTranscription.text`, `outputTranscription.text`, `interrupted` (barge-in), and `turnComplete`.

### Environment Variables (`.env.example`, `docker-compose.yml`, `application.yml`)

| Variable | Default | Purpose |
|---|---|---|
| `VOICE_PROVIDER` | `gemini-live` | Active voice provider (`gemini-live`, `self-hosted`, or `disabled`) |
| `VOICE_ALLOW_LOCAL_FALLBACK` | `false` | Whether to fall back from `gemini-live` to `self-hosted` when `self-hosted` is genuinely available |
| `GEMINI_API_KEY` | *(unset)* | Server-side Gemini API key (never exposed to browser) |
| `GEMINI_LIVE_MODEL` | `gemini-2.5-flash-native-audio-preview-12-2025` | Primary Gemini Live model |
| `GEMINI_LIVE_VOICE` | `Aoede` | Default Gemini Live voice persona |
| `SELF_HOSTED_VOICE_ENABLED` | `false` | Master switch for local STT + LLM + TTS provider |
| `LOCAL_STT_ENGINE` / `LOCAL_STT_MODEL` / `LOCAL_STT_URL` | `faster-whisper` / `tiny.en` / *(unset)* | Local speech-to-text configuration |
| `LOCAL_LLM_URL` / `LOCAL_LLM_MODEL` | `http://host.docker.internal:11434` / `qwen2.5:1.5b` | Local Ollama endpoint and quantized model |
| `LOCAL_TTS_ENGINE` / `LOCAL_TTS_MODEL_PATH` / `LOCAL_TTS_URL` | `piper` / *(unset)* / *(unset)* | Local Piper TTS binary/model or HTTP TTS endpoint |

---

## 3. Architecture & Implemented Files

### A. Database Migration (`Flyway V2`)
- [V2__voice_interview_support.sql](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/resources/db/migration/V2__voice_interview_support.sql):
  - Extends `interviews` with `interview_mode` (`'TEXT'` | `'VOICE'`, default `'TEXT'`), `voice_provider`, and `voice_model`.
  - Creates `voice_sessions` with status lifecycle (`CREATED`, `ACTIVE`, `ENDED`, `EXPIRED`, `FAILED`), `duration_limit_seconds`, timestamps, and partial unique index `uq_voice_sessions_active_interview` preventing concurrent duplicate active sessions per interview.
  - Creates `voice_transcript_entries` with `(voice_session_id, sequence_index)` uniqueness, speaker constraint (`AI`, `CANDIDATE`, `SYSTEM`), finality flag, and optional `question_id` association.

### B. Spring Boot Backend (`backend/`)
- **Common Provider Abstraction**:
  - [VoiceProvider.java](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/java/com/mockmate/backend/service/voice/VoiceProvider.java): Defines `checkAvailability()`, `openBridge(...)`, `ProviderAvailability`, `VoiceBridgeHandle`, and `VoiceBridgeListener`.
  - [GeminiLiveVoiceProvider.java](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/java/com/mockmate/backend/service/voice/GeminiLiveVoiceProvider.java): Implements Gemini Live model verification and upstream `BidiGenerateContent` WebSocket bridge, forwarding audio, transcriptions, barge-in interruptions, turn completion, and quota/rate-limit errors.
  - [SelfHostedVoiceProvider.java](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/java/com/mockmate/backend/service/voice/SelfHostedVoiceProvider.java): Implements health checks (`/ai/voice/self-hosted/health`) and turn-based local speech pipeline calls to `ai-service`.
  - [VoiceProviderRegistry.java](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/java/com/mockmate/backend/service/voice/VoiceProviderRegistry.java): Resolves providers cleanly, enforces `VOICE_ALLOW_LOCAL_FALLBACK`, and never falls back to paid APIs or unconfigured local stacks.
- **Session, Instructions, Persistence & Evaluation**:
  - [VoiceInstructionBuilder.java](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/java/com/mockmate/backend/service/VoiceInstructionBuilder.java): Builds structured interviewer instructions enforcing natural intro, single-question turns, contextual follow-ups, adaptive difficulty, zero hint/answer leakage, reconnect awareness, and configured duration/question budgets.
  - [VoiceInterviewService.java](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/java/com/mockmate/backend/service/VoiceInterviewService.java): Handles `/api/voice/config`, interview ownership & duration enforcement, session creation/resumption, explicit transcript persistence, heartbeat tracking, and Q&A extraction + evaluation via `AiClient` & `ScoringService` so completed voice interviews feed directly into `ReportService` and `DashboardService`.
  - [VoiceInterviewController.java](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/java/com/mockmate/backend/controller/VoiceInterviewController.java): Exposes REST endpoints under `/api/voice/**`.
  - [VoiceWebSocketHandler.java](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/java/com/mockmate/backend/websocket/VoiceWebSocketHandler.java) & [VoiceWebSocketConfig.java](file:///c:/Users/VIRU/MockMate-Antigravity/backend/src/main/java/com/mockmate/backend/websocket/VoiceWebSocketConfig.java): Authenticated WebSocket endpoint `/ws/voice/{interviewId}/{sessionId}?token=<jwt>` relaying `audio_chunk`, `end_of_turn`, and `interrupt` from browser to active provider and streaming `ready`, `ai_audio`, `transcript`, `interrupted`, `turn_complete`, `error`, and `provider_closed` back while saving final transcripts automatically.

### C. FastAPI Local Voice Pipeline (`ai-service/`)
- [config.py](file:///c:/Users/VIRU/MockMate-Antigravity/ai-service/app/core/config.py) & [self_hosted_voice.py](file:///c:/Users/VIRU/MockMate-Antigravity/ai-service/app/services/self_hosted_voice.py): Implements `check_self_hosted_health()`, PCM16<->WAV conversion, `transcribe_local_pcm16()`, `generate_local_llm_reply()`, `synthesize_local_tts()`, `run_opening_turn()`, and `run_speech_turn()`.
- [main.py](file:///c:/Users/VIRU/MockMate-Antigravity/ai-service/app/main.py): Exposes `GET /ai/voice/self-hosted/health`, `POST /ai/voice/self-hosted/open`, and `POST /ai/voice/self-hosted/turn` protected by `X-Internal-Key`.

### D. React Frontend (`frontend/`)
- [useRealtimeVoice.ts](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/src/hooks/useRealtimeVoice.ts): Captures microphone audio via Web Audio (`MediaStream` -> 16 kHz PCM16 downsample -> base64 over WebSocket), plays AI PCM audio seamlessly via queued `AudioBufferSourceNode` buffers with instant `interrupted` barge-in stop, tracks live mic & AI `AnalyserNode` levels, monitors silence/VAD turn endings, exposes mute/unmute and reconnect controls, syncs/flushes transcripts cleanly, and tears down tracks & `AudioContext` on exit.
- [VoiceInterviewRoom.tsx](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/src/pages/VoiceInterviewRoom.tsx) & [AudioWaveform.tsx](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/src/components/voice/AudioWaveform.tsx): Dedicated voice studio (not a chat window) displaying AI interviewer avatar/speaking rings, dual waveforms, mic permission banner, active provider/model badge, timer, `Q{n}/{max}` counter, collapsible live captions, mute/reconnect controls, and confirmation dialog to finish & evaluate.
- [InterviewConfig.tsx](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/src/pages/InterviewConfig.tsx), [Report.tsx](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/src/pages/Report.tsx), [Completion.tsx](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/src/pages/Completion.tsx), [Dashboard.tsx](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/src/pages/Dashboard.tsx), [History.tsx](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/src/pages/History.tsx): Added Text vs. Voice mode selection, live provider availability & voice picker (omitting `interviewMode` on `"TEXT"` requests for baseline backwards compatibility), mode badges, and full voice transcript rendering inside reports.
- [vite.config.ts](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/vite.config.ts) & [nginx.conf](file:///c:/Users/VIRU/MockMate-Antigravity/frontend/nginx.conf): Configured `/ws` WebSocket proxy upgrades alongside `/api`.

---

## 4. Hardware Requirements & Limitations of the Self-Hosted Option

Inspected on this development host prior to implementation:
- **Host RAM**: `7,955 MB` (~7.8 GiB total system memory)
- **Docker Container Memory Allocation**: `3,982,131,200` bytes (~3.7 GiB available to Docker containers)
- **CPU Cores**: `8` CPUs
- **GPU**: None detected (`nvidia-smi` unavailable; CPU-only execution)

### Practical Implications & Limitations
1. **CPU-Only Memory & Latency Constraints**: Running `faster-whisper` (`tiny.en`/`base.en` int8) + a quantized 1.5B-3B Ollama LLM (`qwen2.5:1.5b` or `llama3.2:3b`) + `piper` ONNX simultaneously inside Docker's `3.7 GiB` memory ceiling risks OOM or heavy swapping. **Recommendation**: run Ollama natively on the host where up to ~7.8 GiB RAM is addressable (via `LOCAL_LLM_URL=http://host.docker.internal:11434`), keeping models `<= 1.5B-3B` parameters (4-bit quantization).
2. **Turn Latency vs. Gemini Live**: Unlike Gemini Live's native audio-to-audio full-duplex stream (sub-second turn latency and mid-sentence barge-in), the self-hosted pipeline operates turn-by-turn (`STT -> LLM -> TTS`), resulting in noticeable multi-second response latency on CPU (`~2-6s` depending on utterance length and model size).
3. **No False Positive Readiness**: Unless `SELF_HOSTED_VOICE_ENABLED=true` AND STT (`faster-whisper` / `LOCAL_STT_URL`), LLM (`Ollama` with target model pulled), and TTS (`piper` CLI + `.onnx` / `LOCAL_TTS_URL`) are all reachable, MockMate marks `self-hosted` unavailable rather than pretending it works.

---

## 5. Verification Summary (Mocked vs. Live Credentials)

All automated checks below were re-run after final code/migration edits and **verified passing**:

| Check | Scope & Mode | Result | Notes |
|---|---|---|---|
| **Backend JUnit Tests** (`mvn test` in `maven:3.9-eclipse-temurin-21`) | `ScoringServiceTest` (4), `UserServiceTest` (2), `VoiceProviderRegistryTest` (2), `VoiceInstructionBuilderTest` (2), `VoiceInterviewServiceTest` (4) — **mocked providers/repos** | **14 / 14 passed** | Ran after final `V2__voice_interview_support.sql` update (`BUILD SUCCESS`) |
| **Backend JAR Package** | `mvn package -DskipTests` in `maven:3.9-eclipse-temurin-21` | **Passed** | Built `backend-1.0.0-MVP.jar` |
| **FastAPI `ai-service` Tests** (`python -m pytest -v` in `python:3.11-slim`) | `test_main.py` (7), `test_provider.py` (4), `test_self_hosted_voice.py` (4) — **mocked local HTTP STT/LLM/TTS** | **15 / 15 passed** | Verifies health unavailable/enabled states & turn pipeline |
| **Frontend Unit Tests & Build** (`npm.cmd run test` + `npm.cmd run build`) | 5 Vitest suites (`EvaluationPanel`, `useRealtimeVoice`, `useAuth`, `VoiceInterviewRoom`, `InterviewRoom`) + `tsc --noEmit && vite build` | **13 / 13 tests passed**, build clean | Mocked WebSocket & Web Audio in Vitest |
| **Live Docker Compose + Flyway + Config Verification** | Isolated stack (`mockmate-agy-verify`: Postgres 15 + FastAPI + Spring Boot `18080`) | **Passed** | Flyway migrated schema to **v2** cleanly; `POST /api/auth/register` & `GET /api/voice/config` returned exact unconfigured status for `gemini-live` & `self-hosted` |
| **Playwright E2E + Voice Room Spec** | `tests/e2e.spec.ts` (5), `tests/redesign-e2e.spec.ts` (1 full authenticated pass with 0 console/HTTP errors), `tests/voice-mocked.spec.ts` (1 — **mocked WS bridge & API + real `MediaStreamDestination`**) | **7 / 7 passed** | Executed against Vite `5173` + live isolated Spring Boot `18080` |
| **Live End-to-End Voice Audio (Real Provider)** | Real microphone -> `GEMINI_API_KEY` Gemini Live WebSocket or local Ollama+Whisper+Piper | **Not executed (Blocked on credentials/local stack)** | Confirmed `.env` absent, `GEMINI_API_KEY` unset, and Ollama (`:11434`) / `piper` not running on host |

---

## 6. Enabling Live Voice Mode (Quick Setup)

1. **Free-Tier Cloud (Recommended on 8 GB CPU-only Host)**:
   - Obtain a free-tier Gemini API key from Google AI Studio and set `GEMINI_API_KEY=<your-key>` in `.env`.
   - Keep `VOICE_PROVIDER=gemini-live`, then run `docker compose up --build`.
2. **Self-Hosted Local Stack (Optional, Offline Zero-Cost)**:
   - Install Ollama on host (`ollama pull qwen2.5:1.5b`), install `faster-whisper` or HTTP Whisper server, install Piper + `.onnx` voice model, and set `SELF_HOSTED_VOICE_ENABLED=true` (and `VOICE_PROVIDER=self-hosted` or `VOICE_ALLOW_LOCAL_FALLBACK=true`).
