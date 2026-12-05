# MockMate — AI-Powered Mock Interview Platform

MockMate helps students, freshers, and job seekers prepare for technical and HR interviews through realistic, interactive, AI-powered interview simulations with personalized feedback and progress tracking.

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

## Repository structure

```
MockMate/
├── backend/              # Spring Boot application
│   ├── src/main/java/com/mockmate/backend/
│   │   ├── controller/   # REST controllers (auth, profile, interviews, reports, dashboard)
│   │   ├── dto/          # Request/response DTOs
│   │   ├── entity/       # JPA entities
│   │   ├── exception/    # Global exception handling
│   │   ├── mapper/       # (merged into DTOs/services)
│   │   ├── repository/   # Spring Data JPA repositories
│   │   ├── security/     # JWT auth (BCrypt, JWT filter)
│   │   └── service/      # Business logic (scoring, interview workflow)
│   ├── src/main/resources/
│   │   ├── application.yml
│   │   └── db/migration/ # Flyway migrations
│   └── src/test/         # JUnit 5 tests (incl. Testcontainers integration)
├── ai-service/           # FastAPI AI service
│   ├── app/
│   │   ├── core/         # Configuration
│   │   ├── providers/    # LLM provider abstraction (mock + OpenAI-compatible)
│   │   ├── services/     # Question generation, answer evaluation, follow-ups
│   │   ├── schemas.py    # Pydantic schemas
│   │   └── main.py       # FastAPI app
│   ├── prompts/          # External prompt templates
│   └── tests/            # pytest tests
├── frontend/             # React application
│   ├── src/
│   │   ├── components/   # UI kit + layout
│   │   ├── hooks/        # useAuth + API client
│   │   ├── pages/        /* All pages */
│   │   ├── services/     # Axios client
│   │   └── types/        # TypeScript types
│   ├── tests run with Vitest + React Testing Library
├── docker-compose.yml    # Full-stack local environment
├── .env.example          # Configuration template
└── README.md
```

## Running locally

### Option A: Docker Compose (recommended)

```bash
docker compose up --build
```

Services:
- Frontend: http://localhost:80
- Backend API: http://localhost:8080
- AI service: http://localhost:8001
- PostgreSQL: localhost:5432

The first build downloads dependencies and may take several minutes. Flyway migrates the database automatically on backend startup.

### Option B: Without Docker

**Backend** (Java 21+ and Maven):

```bash
cd backend
./mvnw -q spring-boot:run   # or: mvn spring-boot:run
```

**AI service** (Python 3.11+):

```bash
cd ai-service
pip install -r requirements.txt
AI_PROVIDER=mock AI_INTERNAL_KEY=dev-internal-key-change-me python app/main.py
```

**Frontend** (Node 18+):

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173, proxies /api to localhost:8080
```

## Running tests

**Backend:**

```bash
cd backend
mvn test
```

Includes JUnit 5 unit tests and a Testcontainers-based integration test (skipped automatically if Docker is unreachable).

**AI service:**

```bash
cd ai-service
pip install pytest
python -m pytest tests/
```

**Frontend:**

```bash
cd frontend
npm run test
```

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
- JWT access tokens, short-lived, stateless
- JWT signed with HMAC-SHA256 (configure via `JWT_SECRET`)
- CORS restricted to configured frontend origin
- User ownership enforced on every protected resource
- No secrets in Git; configuration via environment variables
- AI provider credentials never reach the browser
- Rate limiting considerations noted for auth and AI endpoints

## AI provider

The AI service supports a configurable provider (`AI_PROVIDER=mock|openai-compatible`). The mock provider is clearly identified as mock and is used by default — no API key is required to run the platform. Connect a real OpenAI-compatible endpoint via `AI_BASE_URL` and `AI_API_KEY`.

## MVP scope & limitations

Text-based interviews only; no voice/video, no WebSockets, no payments, no multi-tenant organizations. Follow-up questions adapt to answer quality. AI feedback is an estimate for practice, not a guarantee of real interview performance.

## License

MIT