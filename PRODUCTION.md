# Elyqor Production Configuration Guide

This document describes production deployment configuration for Elyqor.
**No secrets or API keys are included in this file.**

## 1. Environment Variables

### Backend (Java Spring Boot)

| Variable | Description | Default | Production Requirement |
|---|---|---|---|
| `DATASOURCE_URL` | PostgreSQL JDBC URL | `jdbc:postgresql://localhost:5432/mockmate` | **Required** - point to production DB |
| `DATASOURCE_USERNAME` | Database username | `mockmate` | **Required** |
| `DATASOURCE_PASSWORD` | Database password | `mockmate` | **Required** - change from default |
| `SERVER_PORT` | HTTP port | `8080` | Optional |
| `AI_SERVICE_URL` | AI service base URL | `http://localhost:8001` | **Required** - point to production AI service |
| `AI_INTERNAL_KEY` | Internal service authentication key | `dev-internal-key-change-me` | **Required** - must be changed |
| `AI_TIMEOUT_SECONDS` | AI service request timeout | `30` | Optional - increase for high latency |
| `JWT_SECRET` | JWT signing secret (base64-encoded, min 256 bits) | `QUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUEgQUFBQUE=` | **Required** - must be changed |
| `JWT_EXPIRATION_SECONDS` | JWT token expiration | `86400` (24h) | Optional - consider shorter for production |
| `CORS_ALLOWED_ORIGINS` | Allowed CORS origins | `http://localhost:5173` | **Required** - set to production frontend URL |
| `APP_ENV` | Application environment | `development` | **Required** - set to `production` |
| `RATE_LIMIT_ENABLED` | Enable rate limiting | `true` | Optional |
| `RATE_LIMIT_*_MAX` | Rate limit max tokens per window | varies | Optional - tune for production traffic |
| `RATE_LIMIT_*_WINDOW` | Rate limit window in seconds | `60` | Optional |

### AI Service (Python FastAPI)

| Variable | Description | Default | Production Requirement |
|---|---|---|---|
| `AI_PROVIDER` | AI provider: `mock`, `nvidia`, `openai-compatible` | `mock` | **Required** - set to `nvidia` for production |
| `AI_API_KEY` | Generic AI API key | `` | Required if using openai-compatible |
| `AI_BASE_URL` | Generic AI base URL | `` | Required if using openai-compatible |
| `AI_TIMEOUT_SECONDS` | Request timeout | `30` | Optional |
| `AI_MAX_RETRIES` | Max retry attempts | `3` | Optional |
| `AI_INTERNAL_KEY` | Internal service authentication key | `dev-internal-key-change-me` | **Required** - must match backend |
| `NVIDIA_API_KEY` | NVIDIA API key | `` | **Required** when AI_PROVIDER=nvidia |
| `NVIDIA_BASE_URL` | NVIDIA API base URL | `https://integrate.api.nvidia.com/v1` | Optional |
| `NVIDIA_MODEL` | NVIDIA model identifier | `nvidia/nemotron-3.5-super-vl-120b-a12b` | **Do not change** |
| `NVIDIA_REASONING_EFFORT` | Reasoning effort: none/low/high | `low` | **Do not change** |
| `NVIDIA_MAX_TOKENS` | Max completion tokens | `4096` | **Do not change** |

### Voice (Gemini Live)

| Variable | Description | Default | Production Requirement |
|---|---|---|---|
| `VOICE_PROVIDER` | Voice provider | `gemini-live` | Optional |
| `VOICE_ALLOW_LOCAL_FALLBACK` | Allow local fallback | `false` | Optional |
| `GEMINI_API_KEY` | Gemini API key | `` | **Required** for voice functionality |
| `GEMINI_LIVE_WS_URL` | Gemini Live WebSocket URL | `wss://generativelanguage.googleapis.com/...` | Optional |
| `GEMINI_LIVE_MODEL` | Gemini Live model | `gemini-2.5-flash-native-audio-preview-12-2025` | **Do not change** |
| `GEMINI_LIVE_VOICE` | Default voice | `Aoede` | Optional |
| `GEMINI_LIVE_TIMEOUT_SECONDS` | WebSocket timeout | `15` | Optional |

### Frontend (React/Vite)

| Variable | Description | Default | Production Requirement |
|---|---|---|---|
| `VITE_API_BASE_URL` | Backend API base URL | `/api` | **Required** - set to production backend URL |

## 2. Security Checklist

- [ ] Change `JWT_SECRET` from the default base64 value to a strong, randomly generated secret (min 256 bits)
- [ ] Change `AI_INTERNAL_KEY` from `dev-internal-key-change-me` to a strong random value
- [ ] Change `NVIDIA_API_KEY` from empty to a valid NVIDIA API key
- [ ] Configure `GEMINI_API_KEY` if using voice interviews
- [ ] Set `CORS_ALLOWED_ORIGINS` to your production frontend domain only
- [ ] Set `APP_ENV=production`
- [ ] Ensure `management.endpoint.health.show-details=never` (already configured)
- [ ] Use HTTPS in production with valid TLS certificates
- [ ] Do not commit `.env` files or any file containing secrets to version control
- [ ] Rotate JWT_SECRET periodically; all existing tokens will be invalidated

## 3. Database

### Migrations
Flyway manages schema versioning. Migrations are located at:
`backend/src/main/resources/db/migration/`

- `V1__initial_schema.sql` - Core tables (users, profiles, interviews, questions, answers, refresh_tokens)
- `V2__voice_interview_support.sql` - Voice sessions and transcripts
- `V3__add_criteria_json_to_answers.sql` - Structured evaluation criteria
- `V4__add_performance_indexes.sql` - Dashboard and reporting indexes
- `V5__google_auth_support.sql` - Google OAuth user columns (auth_provider, google_sub, email_verified)

### Indexes
The following indexes support query performance:
- `idx_users_email` - User lookup by email
- `idx_interviews_user_id_status` - Dashboard queries (V4)
- `idx_interviews_completed_at` - Progress over time (V4)
- `idx_questions_interview_id` - Question listing per interview
- `idx_questions_parent` - Follow-up relationship queries
- `idx_answers_interview_id` - Answer listing per interview
- `idx_answers_evaluation_status` - Dashboard weak areas (V4)
- `idx_voice_sessions_interview_id` - Voice session lookup
- `idx_voice_transcript_interview_seq` - Transcript ordering

### Backup and Recovery
- Use `pg_dump` for logical backups: `pg_dump -h <host> -U <user> -d mockmate > backup.sql`
- Use `pg_basebackup` for physical backups and point-in-time recovery
- Enable WAL archiving for point-in-time recovery
- Test restore procedures regularly
- **Do not delete PostgreSQL volumes or user data**

## 4. Rate Limiting

Rate limiting is implemented as an in-memory token bucket filter (`RateLimitFilter`).
- **Limitation**: Single-JVM only. For horizontal scaling with multiple backend instances,
  use a distributed rate-limit store (e.g., Redis) or an API gateway with rate limiting.
- Endpoints covered: `/api/auth/register`, `/api/auth/login`, `/api/auth/*`, `/api/interviews/*/answers`, `/api/interviews/*/start`
- Rate limit responses include `Retry-After` header and `X-RateLimit-*` headers

## 5. Health Checks

- Backend: `GET /actuator/health` - returns overall status and database connectivity
- AI Service: `GET /health` - returns provider status and model info
- Both endpoints are configured with `show-details: never` to avoid exposing internals

## 6. Docker Compose

`docker-compose.yml` defines four services:
- `postgres` - PostgreSQL 15
- `backend` - Java Spring Boot backend
- `ai-service` - Python FastAPI AI service
- `frontend` - React/Vite frontend served by nginx

For production, consider:
- Using dedicated PostgreSQL (managed service or self-hosted)
- Using a reverse proxy (nginx/Traefik) with TLS termination
- Running backend and AI service as separate scalable deployments
- Configuring resource limits and health checks

## 7. What Not to Change

- **NVIDIA model**: `nvidia/nemotron-3.5-super-vl-120b-a12b` - do not change
- **NVIDIA reasoning effort**: `low` - do not change
- **NVIDIA max tokens**: `4096` - do not change
- **Gemini Live model**: `gemini-2.5-flash-native-audio-preview-12-2025` - do not change
- **Gemini Live voice**: `Aoede` - do not change
- **Live AI integrations**: Do not replace with mocks in production

## 8. Known Limitations

- Rate limiting is in-memory; not shared across multiple backend instances
- No refresh token mechanism (refresh_tokens table exists but is unused)
- JWT access tokens are long-lived (24h default)
- Testcontainers integration tests cannot run on Windows Docker Desktop (CLI proxy pipe, not full Docker API)
- Live camera/Gemini WebSocket features require browser-based verification
