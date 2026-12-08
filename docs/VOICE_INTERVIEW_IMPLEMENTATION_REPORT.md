# Elyqor Real-Time AI Voice Interviewer — Implementation Report

## 1. Executive Summary

Elyqor includes a **Live Voice Interview** mode (`VOICE`) alongside the structured Text Interview (`TEXT`) flow:

1. **Primary Real-Time Voice Engine** (`gemini-live`): Server-side bidirectional WebSocket audio streaming supporting native speech-to-speech interaction, live audio transcription, interruption handling (barge-in), and turn completion events.
2. **Optional Local Voice Stack** (`self-hosted`): Turn-based local speech pipeline (`STT -> LLM -> TTS`) orchestrated via the backend `ai-service`.
3. **Graceful Unavailability & Fallback Guarantees**:
   - `VoiceProviderRegistry` reports an engine available only when it is explicitly enabled and verified reachable/configured.
   - Text Interview mode (`TEXT`) remains available whenever real-time voice engines are unconfigured or rate-limited.
4. **Credentials Stay Strictly Server-Side**: All external AI keys remain on the backend/AI service; browsers authenticate using Elyqor JWTs and connect exclusively to `/ws/voice/{interviewId}/{sessionId}`.

---

## 2. Environment Variables (`.env.example`, `docker-compose.yml`, `application.yml`)

| Variable | Default | Purpose |
|---|---|---|
| `VOICE_PROVIDER` | `gemini-live` *(in app config)* | Active voice engine identifier (`gemini-live`, `self-hosted`, or `disabled`) |
| `VOICE_ALLOW_LOCAL_FALLBACK` | `false` | Enables fallback to local speech stack when configured and available |
| `GEMINI_API_KEY` | *(unset)* | Server-side real-time voice API key (never exposed to browser) |
| `GEMINI_LIVE_MODEL` | *(server default)* | Server-configured real-time voice model identifier |
| `GEMINI_LIVE_VOICE` | `Aoede` | Default interviewer voice persona |
| `SELF_HOSTED_VOICE_ENABLED` | `false` | Enables optional local voice pipeline |
| `LOCAL_STT_ENGINE` / `LOCAL_STT_MODEL` / `LOCAL_STT_URL` | *(server config)* | Local speech-to-text configuration |
| `LOCAL_LLM_URL` / `LOCAL_LLM_MODEL` | *(server config)* | Local dialogue engine configuration |
| `LOCAL_TTS_ENGINE` / `LOCAL_TTS_MODEL_PATH` / `LOCAL_TTS_URL` | *(server config)* | Local speech synthesis configuration |

---

## 3. Architecture & Implemented Components

### A. Database Migration (`Flyway V2`)
- [V2__voice_interview_support.sql](../backend/src/main/resources/db/migration/V2__voice_interview_support.sql):
  - Extends `interviews` with `interview_mode` (`'TEXT'` | `'VOICE'`, default `'TEXT'`), `voice_provider`, and `voice_model`.
  - Creates `voice_sessions` (`CREATED`, `ACTIVE`, `ENDED`, `EXPIRED`, `FAILED`) and `voice_transcript_entries` (`AI`, `CANDIDATE`, `SYSTEM`).

### B. Backend Service (`backend/`)
- [VoiceProvider.java](../backend/src/main/java/com/mockmate/backend/service/voice/VoiceProvider.java), [VoiceProviderRegistry.java](../backend/src/main/java/com/mockmate/backend/service/voice/VoiceProviderRegistry.java), and provider adapters under `backend/src/main/java/com/mockmate/backend/service/voice/` manage session initialization and upstream streaming.
- [VoiceInstructionBuilder.java](../backend/src/main/java/com/mockmate/backend/service/VoiceInstructionBuilder.java) & [VoiceInterviewService.java](../backend/src/main/java/com/mockmate/backend/service/VoiceInterviewService.java): Handle `/api/voice/config`, ownership/duration checks, session persistence, transcript saving, and evaluation via `AiClient` & `ScoringService`.
- [VoiceInterviewController.java](../backend/src/main/java/com/mockmate/backend/controller/VoiceInterviewController.java) & [VoiceWebSocketHandler.java](../backend/src/main/java/com/mockmate/backend/websocket/VoiceWebSocketHandler.java): Expose `/api/voice/**` REST endpoints and authenticated `/ws/voice/{interviewId}/{sessionId}` WebSocket relay.

### C. AI Service (`ai-service/`)
- [config.py](../ai-service/app/core/config.py), [self_hosted_voice.py](../ai-service/app/services/self_hosted_voice.py), and [main.py](../ai-service/app/main.py): Expose `GET /ai/voice/self-hosted/health`, `POST /ai/voice/self-hosted/open`, and `POST /ai/voice/self-hosted/turn` protected by `X-Internal-Key`.

### D. Frontend (`frontend/`)
- [useRealtimeVoice.ts](../frontend/src/hooks/useRealtimeVoice.ts): Handles microphone capture (16 kHz PCM16), WebSocket audio relay, queued Web Audio playback, barge-in interruption, live audio levels, mute/reconnect controls, transcript flushing, and cleanup.
- [VoiceInterviewRoom.tsx](../frontend/src/pages/VoiceInterviewRoom.tsx), [AiSpeakingOrb.tsx](../frontend/src/components/voice/AiSpeakingOrb.tsx), and [AudioWaveform.tsx](../frontend/src/components/voice/AudioWaveform.tsx): Live voice studio with synchronized orb states, audio waveforms, local-only webcam preview, timer, captions drawer, and completion flow.
- [InterviewConfig.tsx](../frontend/src/pages/InterviewConfig.tsx), [Report.tsx](../frontend/src/pages/Report.tsx), [Completion.tsx](../frontend/src/pages/Completion.tsx), [Dashboard.tsx](../frontend/src/pages/Dashboard.tsx), [History.tsx](../frontend/src/pages/History.tsx): Integrated Text/Voice selection, engine availability status, mode badges, and voice transcript reports.
- [voiceLabels.ts](../frontend/src/lib/voiceLabels.ts): Sanitizes internal provider/model/stack strings before rendering in the UI.
- [vite.config.ts](../frontend/vite.config.ts) & [nginx.conf](../frontend/nginx.conf): Proxy `/api` and `/ws` endpoints cleanly.
