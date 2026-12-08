# Elyqor — AI-Powered Mock Interview Platform

**🚀 Live Demo:** [https://elyqor-frontend.onrender.com](https://elyqor-frontend.onrender.com)

Elyqor helps students, graduates, and working professionals prepare for technical, behavioral, and HR interviews through realistic interactive practice, structured evaluation, and measurable progress analytics.

> **Note:** Initial requests after idle periods may take 30–60+ seconds while Render Free-tier services spin up from cold start.

## Key Features

- **Written Text & Live Voice Interviews:** Practice either in a timed written interview room or a real-time conversational voice studio with an interactive AI interviewer orb, synchronized audio waveforms, and optional live captions.
- **Structured 5-Criteria Feedback:** Every answer is scored on a 0–100 scale with strengths, areas to improve, missing concepts, sample stronger answers, and adaptive follow-up questions.
- **Role-Tailored Configuration:** Customize job role, seniority level, difficulty, category focus, duration, and question budget, synced with saved profile skills.
- **Privacy-First Local Camera Preview:** Optional webcam preview operates strictly inside the candidate's browser (`getUserMedia`); video streams are never transmitted or stored.
- **Analytics & Side-by-Side History Comparison:** Track overall score trends, strongest and weakest areas, and question-by-question reports across sessions.
- **Secure Authentication:** Sign up with Google Sign-In or log in to an existing account using stateless JWT authentication.

## Screenshots

| Landing Page (Light Mode) | Dashboard |
| :---: | :---: |
| ![Elyqor Landing Page](docs/screenshots/landing-light.png) | ![Elyqor Dashboard](docs/screenshots/dashboard-light.png) |

| Interview Setup | Text Interview |
| :---: | :---: |
| ![Elyqor Interview Setup](docs/screenshots/interview-setup-light.png) | ![Elyqor Text Interview](docs/screenshots/text-interview-light.png) |

| Live Voice Interview Studio |
| :---: |
| ![Elyqor Voice Interview Studio](docs/screenshots/voice-interview-light.png) |

## Deployment

Elyqor is deployed in production on **Render** and backed by **Neon PostgreSQL**:

- **Live Application:** [https://elyqor-frontend.onrender.com](https://elyqor-frontend.onrender.com)
- **Production Architecture:**
  - **React Frontend:** Static site (`Vite` + `TypeScript` + `Tailwind CSS`) hosted on Render.
  - **Spring Boot Backend (Oregon):** Java 21 REST API, JWT/Google OAuth authentication, Flyway migrations, and real-time voice WebSocket bridge hosted on Render Oregon.
  - **FastAPI AI Service:** Python microservice handling structured interview question generation, answer evaluation, and adaptive follow-ups.
  - **Neon PostgreSQL:** Managed serverless PostgreSQL database with versioned Flyway migrations.

> **Cold-Start Notice:** Because the production backend and AI service run on Render's Free tier, the first request after an idle period may take extra time while services wake up.

## Repository Structure

```text
├── backend/              # Java backend REST API, WebSocket voice relay, security, and Flyway migrations
├── ai-service/           # Python AI evaluation and interview orchestration service
├── frontend/             # Web application (Vite, TypeScript, Tailwind CSS)
├── docs/                 # Technical API contract and verification documentation
├── docker-compose.yml    # Full-stack local development orchestration
├── .env.example          # Environment variable template (placeholders only)
└── README.md
```

## Running Locally

### Option A: Docker Compose (Recommended)

```bash
docker compose up --build
```

Services started locally:
- Frontend: `http://localhost`
- Backend API: `http://localhost:8080`
- AI Service: `http://localhost:8001`
- PostgreSQL: `localhost:5432`

Database schema migrations run automatically on backend startup via Flyway.

### Option B: Run Services Individually

**Backend** (Java 21+ and Maven):

```bash
cd backend
mvn spring-boot:run
```

**AI Service** (Python 3.11+):

```bash
cd ai-service
pip install -r requirements.txt
AI_PROVIDER=mock AI_INTERNAL_KEY=dev-internal-key-change-me python app/main.py
```

**Frontend** (Node 18+):

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173
```

## Running Tests

**Backend (JUnit 5 + optional Testcontainers):**

```bash
cd backend
mvn test
```

**AI Service (`pytest`):**

```bash
cd ai-service
python -m pytest tests/
```

**Frontend (Vitest + TypeScript/Vite build + Playwright):**

```bash
cd frontend
npm run test
npm run build
npx playwright test
```

## Deployment Configuration

All production secrets and external service settings must be provided strictly through server-side environment variables and never committed to Git:

- **Database & Security:** `DATASOURCE_URL`, `DATASOURCE_USERNAME`, `DATASOURCE_PASSWORD`, `JWT_SECRET`, `CORS_ALLOWED_ORIGINS`
- **Google Sign-In:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_ALLOWED_REDIRECT_URIS`
- **Backend / AI Service:** `SERVER_PORT` (or `PORT`), `AI_SERVICE_URL`, `AI_INTERNAL_KEY`, `AI_PROVIDER`
- **Voice Engine:** `VOICE_PROVIDER` and associated server-side voice configuration variables (kept strictly server-side; disabled or mocked cleanly when unconfigured)
- **Frontend Build:** `VITE_API_BASE` and `VITE_WS_BASE` (optional; defaults to relative `/api` and `/ws` proxies locally)

## Security & Privacy

- Stateless HMAC-SHA256 JWT authentication (`JWT_SECRET`) and BCrypt password hashing for existing password accounts.
- Strict per-user ownership checks across profiles, interviews, transcripts, and reports.
- Rate limiting on authentication and interview evaluation endpoints.
- All AI provider credentials stay strictly server-side; candidate webcam streams remain local to the browser.

## License

MIT — see [LICENSE](LICENSE) for details.
