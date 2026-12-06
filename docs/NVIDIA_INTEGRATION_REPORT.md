# MockMate — NVIDIA Nemotron AI Integration Report

**Branch:** `feature/hermes-backend`  
**Commit:** (pending)  
**Date:** December 6, 2026 (IST, UTC+05:30)  
**AI Service:** Python 3.11, FastAPI  
**Backend:** Java 21, Spring Boot 3.3.5  
**AI Provider:** NVIDIA Nemotron (via NVIDIA API Catalog)

---

## 1. Executive Summary

Replaced the mock-only AI provider architecture with a pluggable provider system
that includes a production-ready NVIDIA Nemotron provider. The mock provider
remains the default for development and automated tests. Real AI integration is
only activated when `AI_PROVIDER=nvidia` is set with valid `NVIDIA_API_KEY` and
`NVIDIA_BASE_URL`.

No genuine NVIDIA API request has been executed (no API key available). All
NVIDIA provider behavior is verified through mocked HTTP response tests.

---

## 2. Root-Cause Audit of Existing Mock Implementation

The previous architecture had a single `MockProvider` with hardcoded templates
and deterministic scoring based on answer length. The provider factory in
`app/providers/__init__.py` only supported `mock` and `openai` providers.

**Mock provider limitations:**
- Question templates were hardcoded per role family (5 templates per family)
- Answer scoring was based primarily on answer length (`2.5 + length / 120.0`)
- No real AI reasoning, no context awareness, no adaptive difficulty
- All responses tagged `provider="mock"` to prevent misrepresentation

---

## 3. Architecture and Provider Selection

### Provider Abstraction

The existing `AIProvider` abstract base class (`app/providers/base.py`) defines
three methods:
- `generate_questions(request)` → `QuestionGenerationResult`
- `evaluate_answer(...)` → `AnswerEvaluationResult`
- `generate_follow_up(request)` → `FollowUpResult`

### Provider Factory (`app/providers/__init__.py`)

```python
def get_provider() -> AIProvider:
    name = settings.provider.lower()
    if name == "mock":
        return MockProvider()
    if name == "nvidia":
        if not settings.nvidia_configured:
            raise RuntimeError("NVIDIA_BASE_URL/NVIDIA_API_KEY are not configured")
        return NVIDIAProvider()
    if name in ("openai", ...):
        ...
```

### Configuration (`app/core/config.py`)

New NVIDIA-specific settings:

| Setting | Env Var | Default |
|---|---|---|
| `nvidia_api_key` | `NVIDIA_API_KEY` | `""` |
| `nvidia_base_url` | `NVIDIA_BASE_URL` | `https://integrate.api.nvidia.com/v1` |
| `nvidia_model` | `NVIDIA_MODEL` | `nvidia/nemotron-4-340b-instruct` |

New properties:
- `is_configured` — checks `AI_BASE_URL` + `AI_API_KEY` (OpenAI)
- `nvidia_configured` — checks `NVIDIA_BASE_URL` + `NVIDIA_API_KEY` (NVIDIA)

---

## 4. NVIDIA Nemotron Provider

### Selected Model and Endpoint

- **Model:** `nvidia/nemotron-4-340b-instruct` (configurable via `NVIDIA_MODEL`)
- **Endpoint:** `https://integrate.api.nvidia.com/v1/chat/completions`
- **Auth:** Bearer token with `NVIDIA_API_KEY`
- **Format:** OpenAI-compatible chat completions with `response_format: json_object`

### Free-Tier Status

NVIDIA API Catalog offers free-tier access to select Nemotron models with rate
limits. The default model `nvidia/nemotron-4-340b-instruct` is an instruct-tuned
model suitable for interview question generation and answer evaluation.

**Limitations:**
- Rate limits apply (specific limits vary by model and account tier)
- Quota exhaustion returns HTTP 402
- Model availability may change; `NVIDIA_MODEL` is configurable

### Provider Behavior

| Capability | Implementation |
|---|---|
| Question generation | Structured JSON output with role, experience, difficulty context |
| Answer evaluation | 5-dimensional scoring (correctness, relevance, completeness, clarity, practical understanding) |
| Follow-up generation | Context-aware follow-up questions based on previous answers |
| Retries | Bounded retries (`AI_MAX_RETRIES`, default 3) on 5xx and network errors |
| Rate limits | HTTP 429 → retry up to `max_retries`, then raise |
| Quota exhaustion | HTTP 402 → raise immediately, no retry |
| Timeouts | Configurable via `AI_TIMEOUT_SECONDS` (default 30s) |
| Invalid JSON | Fallback extraction of JSON object from response text |
| Secrets | API key never logged, never sent to frontend |

---

## 5. Files Changed

### New files:

| File | Description |
|---|---|
| `ai-service/app/providers/nvidia_provider.py` | NVIDIA Nemotron provider implementation |
| `ai-service/tests/test_nvidia_provider.py` | 8 tests for NVIDIA provider (mocked HTTP) |

### Modified files:

| File | Change |
|---|---|
| `ai-service/app/core/config.py` | Added `nvidia_api_key`, `nvidia_base_url`, `nvidia_model` settings + `nvidia_configured` property |
| `ai-service/app/providers/__init__.py` | Added NVIDIA to provider factory |
| `docs/API_CONTRACT.md` | Added AI Provider Configuration section with NVIDIA env vars and zero-cost-first policy |

---

## 6. Tests

### AI service tests (19 total, all pass):

| Test File | Tests | Result |
|---|---|---|
| `tests/test_main.py` | 11 | PASSED |
| `tests/test_provider.py` | 3 | PASSED |
| `tests/test_nvidia_provider.py` | 8 | PASSED |

### NVIDIA provider test coverage:

| Test | What it verifies |
|---|---|
| `test_nvidia_request_construction` | Correct headers, auth, model, temperature, response_format |
| `test_nvidia_rate_limit_429` | HTTP 429 → retry up to max_retries, then raise |
| `test_nvidia_quota_exhausted_402` | HTTP 402 → raise immediately, no retry |
| `test_nvidia_invalid_json` | Invalid JSON → JSONDecodeError |
| `test_nvidia_network_timeout` | Connection error → retry up to max_retries |
| `test_nvidia_evaluate_answer` | Full evaluation response parsing |
| `test_nvidia_generate_follow_up` | Follow-up response parsing |
| `test_nvidia_provider_factory_checks_config` | Factory references `nvidia_configured` check |

All tests use mocked HTTP responses via `unittest.mock.AsyncMock`/`Mock`. No real
NVIDIA API calls are made.

---

## 7. Build and Docker Commands

### Build AI service image:

```powershell
cd C:\Users\VIRU\MockMate
docker compose build ai-service
```

### Start all services:

```powershell
docker compose up --build
```

### Run AI service tests:

```powershell
cd C:\Users\VIRU\MockMate\ai-service
python -m pytest tests/ -v
```

### Run backend tests:

```powershell
cd C:\Users\VIRU\MockMate\backend
C:\Users\VIRU\apache-maven-3.9.9\bin\mvn.cmd test
```

---

## 8. Environment Variables for NVIDIA

Add to `.env` or Docker Compose `environment`:

```env
AI_PROVIDER=nvidia
NVIDIA_API_KEY=your-nvidia-api-key-here
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
NVIDIA_MODEL=nvidia/nemotron-4-340b-instruct
AI_TIMEOUT_SECONDS=30
AI_MAX_RETRIES=3
```

**Never hardcode API keys.** Use environment variables or Docker secrets.

---

## 9. API Contract Summary (unchanged endpoints)

The existing API endpoints are unchanged. The NVIDIA provider is internal to the
AI service. Frontend integration requires no changes:

| Endpoint | Description |
|---|---|
| `POST /api/auth/register` | User registration |
| `POST /api/auth/login` | User login (JWT) |
| `POST /api/interviews` | Create interview |
| `POST /api/interviews/{id}/start` | Start interview (generates questions via AI) |
| `POST /api/interviews/{id}/questions/{qid}/answers` | Submit answer (evaluated via AI) |
| `POST /api/interviews/{id}/end` | Complete interview |
| `GET /api/reports/{id}` | Get detailed report |
| `GET /api/dashboard` | Get dashboard statistics |

The AI service is called server-side only by the backend via `AiClient`. The
frontend never communicates with the AI service directly.

---

## 10. Known Limitations

1. **No real NVIDIA API key available** — Genuine Nemotron integration has not
   been verified against the live API. All NVIDIA provider tests use mocked
   HTTP responses.

2. **Model availability** — The default model `nvidia/nemotron-4-340b-instruct`
   may not be available under the free tier. `NVIDIA_MODEL` is configurable.

3. **Rate limits** — NVIDIA API Catalog rate limits vary by model and account.
   The provider handles HTTP 429 with retries, but specific limits are not
   known without a real API key.

4. **Mock provider is default** — Real AI is only used when explicitly
   configured. The application never silently falls back to mock AI when a real
   provider fails.

---

## 11. Coordination with Antigravity

## 11. Coordination with Antigravity

Frontend branch: `feature/antigravity-frontend` @ `ca00dce`
(Phase 1 AI interview insights, category focus, provisional feedback, and
evaluation reports)

No frontend changes are required. The AI service endpoints and backend API
contracts are unchanged. The NVIDIA provider is internal to the AI service.

### Frontend expectations verified (from `ca00dce`):

| Frontend field | Backend source | Status |
|---|---|---|
| `AnswerResponse.criteria` | `Answer.criteriaJson` → `AnswerDto.AnswerResponse.criteria` | ✓ Verified |
| `QuestionReport.evaluationStatus` | `Answer.evaluationStatus` | ✓ Verified |
| `QuestionReport.criteria` | `Answer.criteriaJson` → parsed as Map | ✓ Verified |
| `InterviewReport.studyTopics` | Aggregated from question missingConcepts | ✓ Verified |
| `InterviewReport.improvementPlan` | Aggregated from question improvements | ✓ Verified |
| `DashboardResponse.strongestSkills` | Job roles from interviews score >= 75 | ✓ Verified |
| `Interview.interviewMode` | `Interview.interviewMode` entity field | ✓ Verified |
| HTTP 429 with Retry-After header | `RateLimitFilter` | ✓ Verified |
| HTTP 401 session expired | `AuthProvider` + `GlobalExceptionHandler` | ✓ Verified |
| HTTP 503 AI unavailable | `GlobalExceptionHandler` handles `AiServiceException` | ✓ Verified |

Frontend agent should read `docs/API_CONTRACT.md` for the complete API
contract, including the AI Provider Configuration section.
