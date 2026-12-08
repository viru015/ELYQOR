# Elyqor — External AI Evaluation Integration Report

**Date:** December 6, 2026 (IST, UTC+05:30)  
**AI Service:** Python 3.11, FastAPI  
**Backend:** Java 21, Spring Boot 3.3.5

---

## 1. Executive Summary

Added a pluggable external LLM evaluation provider architecture to `ai-service` alongside the deterministic `mock` provider. The `mock` provider remains the default for local development and offline tests. External AI evaluation is activated only when `AI_PROVIDER` and its corresponding server-side credentials and base URL are configured.

Offline test suites validate external provider HTTP request formatting, retries, rate-limit handling, quota-exhausted responses, and schema validation using mocked HTTP transport.

---

## 2. Architecture and Provider Selection

### Provider Abstraction

The `AIProvider` abstract base class (`app/providers/base.py`) defines three core operations:
- `generate_questions(request)` → `QuestionGenerationResult`
- `evaluate_answer(...)` → `AnswerEvaluationResult`
- `generate_follow_up(request)` → `FollowUpResult`

### Provider Factory (`app/providers/__init__.py`)

Selects the configured provider based on `AI_PROVIDER` (`mock` by default, plus configurable external HTTP providers checked via `settings.is_configured` / `settings.nvidia_configured`).

### Configuration (`app/core/config.py`)

External evaluation environment variables:

| Setting | Env Var | Purpose |
|---|---|---|
| `nvidia_api_key` | `NVIDIA_API_KEY` | Server-side external provider API key |
| `nvidia_base_url` | `NVIDIA_BASE_URL` | External provider API base URL |
| `nvidia_model` | `NVIDIA_MODEL` | Configured model identifier |

Related checks:
- `is_configured` — checks `AI_BASE_URL` + `AI_API_KEY`
- `nvidia_configured` — checks `NVIDIA_BASE_URL` + `NVIDIA_API_KEY`

---

## 3. External Provider Behavior & Safeguards

- **Server-side only:** API keys stay strictly inside `ai-service` and are never exposed to the browser or logged.
- **Resilience:** Bounded retries with exponential backoff, HTTP 429 `Retry-After` handling, distinct HTTP 402 quota handling, request timeouts, and Pydantic response validation.
- **No silent fake fallback:** When external evaluation fails or lacks credentials, the service surfaces an explicit error rather than silently returning mock scores as real AI feedback.

---

## 4. Verification Commands & API Summary

```powershell
# Run AI service tests
cd ai-service
python -m pytest tests/ -v

# Run backend tests
cd backend
mvn test
```

Existing backend endpoints (`/api/auth/*`, `/api/interviews/*`, `/api/reports/*`, `/api/dashboard`) and contracts documented in [API_CONTRACT.md](API_CONTRACT.md) remain unchanged because the backend communicates with `ai-service` exclusively server-side via `AiClient`.
