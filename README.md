# Elyqor — AI-Powered Mock Interview Platform

Elyqor helps students, freshers, and job seekers prepare for technical and HR interviews through realistic, interactive, AI-powered interview simulations with personalized feedback and progress tracking.

Elyqor is a full-stack mock interview platform with a Java Spring Boot backend, Python FastAPI AI service, PostgreSQL database, and React/TypeScript frontend. It features JWT + BCrypt authentication, Google OAuth 2.0 / OpenID Connect sign-in with account linking, AI-generated questions and evaluations, adaptive follow-up questions, voice interview support via Gemini Live, and a comprehensive performance dashboard.

## Features

- **Authentication**: Email/password registration & login with BCrypt hashing and JWT sessions; Google OAuth 2.0 / OIDC sign-in with RS256 ID token verification and account linking
- **Interview workflow**: Configure role, seniority, difficulty, duration, and question limit; AI-generated opening questions; adaptive follow-up questions based on answer quality
- **Evaluation**: Structured 5-criteria scoring (correctness, relevance, completeness, clarity, practical understanding) with strengths, weaknesses, missing concepts, and improvement suggestions
- **Dashboard**: Interview history, progress trends, weak-area identification, and per-question reports
- **Voice interviews**: Gemini Live WebSocket sessions with real-time transcript persistence, local camera preview, and AI speaking orb synchronized to audio state
- **Rate limiting**: Token-bucket rate limiting on auth and AI endpoints
- **Multi-provider AI**: Configurable mock, NVIDIA Nemotron, or OpenAI-compatible LLM provider

## Architecture

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Backend API | Java 21, Spring Boot 3.x |
| AI Service | Python 3.11, FastAPI |
| Database | PostgreSQL 15 |
| Migrations | Flyway |
| Infrastructure | Docker Compose |

The Java backend owns auth, interview lifecycle, persistence, and score aggregation. The Python AI service owns LLM orchestration (question generation, answer evaluation, adaptive follow-ups). The frontend talks only to the Java backend; AI credentials are never exposed to the browser.

## Repository Structure

```
elyqor/
├── backend/                 # Spring Boot application
│   ├── src/main/java/com/mockmate/backend/
│   │   ├── controller/      # REST controllers
│   │   ├── dto/             # Request/response DTOs
│   │   ├── entity/          # JPA entities
│   │   ├── exception/       # Global exception handling
│   │   ├── repository/      # Spring Data JPA repositories
│   │   ├── security/        # JWT auth, Google OAuth, rate limiting
│   │   ├── service/         # Business logic
│   │   └── voice/           # Gemini Live voice integration
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   └── db/migration/    # Flyway migrations (V1–V5)
│   └── src/test/            # JUnit 5 tests
├── ai-service/              # FastAPI AI service
│   ├── app/
│   │   ├── core/            # Configuration
│   │   ├── providers/       # LLM provider abstraction (mock, NVIDIA)
│   │   ├── services/        # Question generation, evaluation, follow-ups
│   │   └── main.py          # FastAPI app
│   └── tests/               # pytest tests
├── frontend/                # React application
│   ├── src/
│   │   ├── components/      # UI kit + layout
│   │   ├── hooks/           # useAuth + API client
│   │   ├── pages/           # All pages
│   │   ├── services/        # Axios client
│   │   └── types/           # TypeScript types
│   ├── tests/               # Vitest + Playwright tests
│   └── public/              # Static assets (favicon, manifest)
├── .github/workflows/
│   └── testcontainers.yml   # CI workflow for Linux Docker
├── docker-compose.yml       # Full-stack local environment
├── .env.example             # Configuration template
├── .dockerignore            # Docker build exclusions
├── .gitignore               # Git exclusions
├── PRODUCTION.md            # Production deployment guide
└── README.md
```

## Local Setup

### Option A: Docker Compose (recommended)

```bash
# Clone the repository
git clone https://github.com/viru015/ELYQOR.git
cd elyqor

# Copy environment template (do NOT commit .env)
cp .env.example .env
# Edit .env with your values (see Environment Variables section)

# Build and start all services
docker compose up --build

# Services:
# - Frontend: http://localhost:80
# - Backend API: http://localhost:8080
# - AI service: http://localhost:8001
# - PostgreSQL: localhost:5432
```

The first build downloads dependencies and may take several minutes. Flyway migrates the database automatically on backend startup.

### Option B: Without Docker

**Backend** (Java 21+ and Maven):

```bash
cd backend
mvn spring-boot:run   # or: mvn spring-boot:run
```

**AI service** (Python 3.11+):

```bash
cd ai-service
pip install -r requirements.txt
AI_PROVIDER=mock AI_INTERNAL_KEY=dev-internal-key-change-me python -m app.main
```

**Frontend** (Node 18+):

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173, proxies /api to localhost:8080
```

## Docker Compose

```bash
# Start all services
docker compose up --build

# Start in detached mode
docker compose up --build -d

# Stop and remove containers
docker compose down

# View logs
docker compose logs -f

# Rebuild a single service
docker compose up --build backend
```

Service ports:
| Service | Port |
|---------|------|
| Frontend | 80 |
| Backend API | 8080 |
| AI service | 8001 |
| PostgreSQL | 5432 |

## Environment Variables

Copy `.env.example` to `.env` and fill in your values. **Never commit `.env`.**

### Backend

| Variable | Description | Default | Required in Production |
|----------|-------------|---------|----------------------|
| `DATASOURCE_URL` | PostgreSQL JDBC URL | `jdbc:postgresql://localhost:5432/mockmate` | Yes |
| `DATASOURCE_USERNAME` | Database username | `mockmate` | Yes |
| `DATASOURCE_PASSWORD` | Database password | `mockmate` | Yes |
| `SERVER_PORT` | HTTP port | `8080` | No |
| `JWT_SECRET` | JWT signing secret (base64, min 256 bits) | Weak default | **Yes** |
| `JWT_EXPIRATION_SECONDS` | Token expiration | `86400` (24h) | No |
| `AI_SERVICE_URL` | AI service base URL | `http://localhost:8001` | Yes |
| `AI_INTERNAL_KEY` | Backend-to-AI-service auth key | Weak default | **Yes** |
| `CORS_ALLOWED_ORIGINS` | Allowed CORS origins | `http://localhost:5173` | Yes |
| `APP_ENV` | Application environment | `development` | Yes (set to `production`) |

### AI Service

| Variable | Description | Default | Required in Production |
|----------|-------------|---------|----------------------|
| `AI_PROVIDER` | `mock`, `nvidia`, or `openai-compatible` | `mock` | Yes |
| `AI_API_KEY` | Generic AI API key | `` | If using openai-compatible |
| `AI_BASE_URL` | Generic AI base URL | `` | If using openai-compatible |
| `AI_INTERNAL_KEY` | Must match backend `AI_INTERNAL_KEY` | Weak default | **Yes** |
| `NVIDIA_API_KEY` | NVIDIA API key | `` | If `AI_PROVIDER=nvidia` |
| `NVIDIA_BASE_URL` | NVIDIA API base URL | `https://integrate.api.nvidia.com/v1` | No |
| `NVIDIA_MODEL` | NVIDIA model identifier | `nvidia/nemotron-3.5-super-vl-120b-a12b` | No |
| `NVIDIA_REASONING_EFFORT` | Reasoning effort: none/low/high | `low` | No |
| `NVIDIA_MAX_TOKENS` | Max completion tokens | `4096` | No |
| `AI_TIMEOUT_SECONDS` | Request timeout | `30` | No |
| `AI_MAX_RETRIES` | Max retry attempts | `3` | No |

### Voice (Gemini Live)

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `GEMINI_API_KEY` | Gemini API key | `` | Yes, for voice |
| `GEMINI_LIVE_MODEL` | Gemini Live model | `gemini-2.5-flash-native-audio-preview-12-2025` | No |
| `GEMINI_LIVE_VOICE` | Default voice | `Aoede` | No |

### Frontend

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_BASE_URL` | Backend API base URL | `/api` |

### Security Checklist (Production)

- [ ] Change `JWT_SECRET` from the default to a strong, randomly generated value (min 256 bits / 32 bytes base64-encoded)
- [ ] Change `AI_INTERNAL_KEY` from `dev-internal-key-change-me` to a strong random value
- [ ] Set `APP_ENV=production`
- [ ] Set `CORS_ALLOWED_ORIGINS` to your production frontend domain
- [ ] Configure `NVIDIA_API_KEY` if using NVIDIA provider
- [ ] Configure `GEMINI_API_KEY` if using voice interviews
- [ ] Use HTTPS with valid TLS certificates
- [ ] The application fails to start in production if insecure defaults are detected


## Testing

### Backend (JUnit 5)

```bash
cd backend
mvn test
```

Includes unit tests and Testcontainers-based integration tests (skipped automatically if Docker is unreachable on Windows).

Test categories:
- Authentication & authorization
- Interview lifecycle
- AI evaluation failure handling
- Dashboard scoring (including zero interviews)
- maxQuestions boundary handling
- Follow-up parentQuestion relationships
- Voice interview service

### AI Service (pytest)

```bash
cd ai-service
pip install -r requirements.txt
python -m pytest tests/
```

26 tests covering mock and NVIDIA providers with mocked HTTP (no live API calls).

### Frontend (Vitest + Playwright)

```bash
cd frontend

# Unit tests
npm run test

# TypeScript check
npx tsc --noEmit

# Production build
npm run build

# E2E tests (requires running servers)
npx playwright test
```

Test categories:
- Component unit tests (Vitest + React Testing Library)
- Google Sign-In UI and OAuth callback flows
- Camera permission handling (granted, denied, disabled, disconnected)
- AI orb state synchronization
- Responsive layouts (mobile, tablet, desktop)
- Keyboard navigation and accessibility
- Full interview E2E flows

## API overview

`POST /api/auth/register` — register  
`POST /api/auth/login` — login (returns JWT)  
`GET/PUT /api/profile` — profile & preferences  
`POST /api/interviews` — create interview  
`GET /api/interviews` — list interviews  
`GET /api/interviews/{id}` — get interview  
`POST /api/interviews/{id}/start` — start interview (generates questions via AI service)  
`POST /api/interviews/{id}/questions/{questionId}/answers` — submit answer (triggers AI evaluation)  
`POST /api/interviews/{id}/end` — end & score interview  
`GET /api/reports/{interviewId}` — detailed question-wise report  
`GET /api/dashboard` — progress dashboard (totals, averages, weak areas)

All protected endpoints require `Authorization: Bearer <token>`. Users can only access their own resources.

## Security

- Passwords hashed with BCrypt (cost 12)
- JWT access tokens, stateless, configurable expiration
- JWT signed with HMAC-SHA256 (configure via `JWT_SECRET`)
- CORS restricted to configured frontend origin
- User ownership enforced on every protected resource
- No secrets in Git; configuration via environment variables
- AI provider credentials never reach the browser
- Rate limiting on registration, login, auth, and AI endpoints
- `/actuator/health` and `/health` endpoints with limited detail exposure
- Google OAuth ID tokens verified via RS256 against Google JWKS
- Application fails to start in production if insecure defaults are detected

## AI Provider

The AI service supports configurable providers:

- **`mock`** (default): Deterministic mock provider for development — no API key required
- **`nvidia`**: NVIDIA Nemotron via NVIDIA API Catalog — requires `NVIDIA_API_KEY`
- **`openai-compatible`**: Any OpenAI-compatible endpoint — requires `AI_BASE_URL` and `AI_API_KEY`

Set `AI_PROVIDER` to select the provider. The default model is `nvidia/nemotron-3.5-super-vl-120b-a12b` with `reasoning_effort=low` and `max_tokens=4096`.

## Voice Interview (Gemini Live)

Voice interviews use Google's Gemini Live API via WebSocket:

- Real-time bidirectional audio
- Transcript persistence (AI and candidate turns)
- AI speaking orb synchronized with audio state
- Session duration limits and automatic cleanup
- Requires `GEMINI_API_KEY`

## MVP Scope & Limitations

Text-based interviews with optional voice (Gemini Live); no payments, no multi-tenant organizations. Follow-up questions adapt to answer quality. AI feedback is an estimate for practice, not a guarantee of real interview performance.

## Contributing

1. Fork the repository and create a feature branch from `hermes/elyqor-branding-integration`
2. Make your changes and verify with `npm run build`, `npx tsc --noEmit`, `npm run test`, and `mvn test`
3. Ensure no secrets are committed (`.env` is gitignored; `.env.example` is the template)
4. Open a pull request against `hermes/elyqor-branding-integration`

## License

MIT