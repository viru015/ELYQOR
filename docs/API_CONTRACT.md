# MockMate API Contract

**Version:** 1.0.0  
**Base URL:** `http://localhost:8080/api` (via nginx: `http://localhost/api`)  
**Backend:** Java 21, Spring Boot 3.3.5  
**Auth:** JWT Bearer token (stateless)  
**Content-Type:** `application/json`

---

## Conventions

- All request/response bodies are JSON.
- All UUIDs are RFC 4122 strings.
- All timestamps are ISO-8601 UTC strings (e.g. `2026-12-06T07:52:21.065215Z`).
- Protected endpoints require `Authorization: Bearer <jwt>` header.
- The backend derives user identity from the JWT principal; the frontend must never supply a user ID.
- Error responses use the `ApiError` envelope (see [Error Envelope](#error-envelope)).
- CORS is configured for `http://localhost:5173` (dev) and `http://localhost` (production via nginx).

---

## Error Envelope

All error responses return this JSON body:

```json
{
  "error": "ERROR_CODE",
  "message": "Human readable description",
  "path": "/api/auth/register",
  "timestamp": "2026-12-06T07:52:21.065215Z"
}
```

Common status codes:
- `400` — `VALIDATION_ERROR`, `INVALID_REQUEST`, `INVALID_PARAMETER`
- `401` — `INVALID_CREDENTIALS`, missing/invalid JWT
- `403` — `ACCESS_DENIED` (cross-user access)
- `404` — `RESOURCE_NOT_FOUND`
- `409` — `EMAIL_EXISTS` (duplicate registration)
- `422` — field-level validation failures
- `429` — `RATE_LIMIT_EXCEEDED` (rate limit exceeded, see Retry-After header)
- `503` — `AI_SERVICE_ERROR` (AI service unavailable)
- `500` — `INTERNAL_SERVER_ERROR` (unexpected)

---

## 1. Authentication

### POST /api/auth/register

Register a new user and receive a JWT.

**Auth:** None  
**Body:** `AuthDto.RegisterRequest`

```json
{
  "email": "alice@example.com",
  "password": "password123",
  "fullName": "Alice Engineer"
}
```

| Field | Type | Required | Validation |
|---|---|---|---|
| email | string | Yes | `@Email`, `@NotBlank`, max 255 |
| password | string | Yes | `@NotBlank`, min 8, max 255 |
| fullName | string | Yes | `@NotBlank`, max 255 |

**Success (200):** `AuthDto.AuthResponse`

```json
{
  "id": "09a2eeec-d84b-4545-aaa1-d6f8b9493880",
  "token": "eyJhbG...",
  "type": "Bearer",
  "email": "alice@example.com",
  "fullName": "Alice Engineer"
}
```

**Errors:**
- `409 EMAIL_EXISTS` — email already registered
- `400 VALIDATION_ERROR` — field validation failures

---

### POST /api/auth/login

Authenticate with email and password, receive a JWT.

**Auth:** None  
**Body:** `AuthDto.LoginRequest`

```json
{
  "email": "alice@example.com",
  "password": "password123"
}
```

| Field | Type | Required | Validation |
|---|---|---|---|
| email | string | Yes | `@Email`, `@NotBlank` |
| password | string | Yes | `@NotBlank` |

**Success (200):** `AuthDto.AuthResponse` (same shape as register)

**Errors:**
- `401 INVALID_CREDENTIALS` — wrong email or password
- `403 ACCOUNT_INACTIVE` — account deactivated
- `400 VALIDATION_ERROR` — field validation failures

---

## 2. Profile

### GET /api/profile

Retrieve the authenticated user's profile. Creates an empty profile if none exists.

**Auth:** Required (JWT)

**Success (200):** `ProfileDto.ProfileResponse`

```json
{
  "id": "profile-uuid",
  "userId": "user-uuid",
  "email": "alice@example.com",
  "fullName": "Alice Engineer",
  "targetRole": null,
  "experienceLevel": null,
  "difficulty": null,
  "skills": [],
  "preferences": {}
}
```

| Field | Type | Notes |
|---|---|---|
| id | string | Profile UUID |
| userId | string | Owner user UUID |
| email | string | From user record |
| fullName | string | From user record |
| targetRole | string \| null | Optional |
| experienceLevel | string \| null | Optional |
| difficulty | string \| null | Optional |
| skills | string[] | Default `[]` |
| preferences | object \| {} | Default `{}` |

**Errors:**
- `401` — missing/invalid JWT
- `404` — user not found

---

### PUT /api/profile

Update the authenticated user's profile. Partial updates supported; omitted fields are preserved.

**Auth:** Required (JWT)  
**Body:** `ProfileDto.ProfileRequest`

```json
{
  "targetRole": "Software Engineer",
  "experienceLevel": "Mid",
  "difficulty": "Medium",
  "skills": ["Java", "Spring Boot", "React"],
  "preferences": {}
}
```

| Field | Type | Required | Validation |
|---|---|---|---|
| targetRole | string | No | max 255 |
| experienceLevel | string | No | max 50 |
| difficulty | string | No | max 50 |
| skills | string[] | No | null when not provided |
| preferences | object | No | null when not provided |

**Success (200):** `ProfileDto.ProfileResponse` (updated)

**Partial updates:** Only non-null fields in the request are updated. Omitted fields retain their existing values. To clear a field, explicitly send `null` or an empty collection.

**Errors:**
- `401` — missing/invalid JWT
- `400 VALIDATION_ERROR` — field validation failures

---

## 3. Interview

### POST /api/interviews

Create a new interview. Status is `CREATED`. Questions are not generated until `/start`.

**Auth:** Required (JWT)  
**Body:** `InterviewDto.InterviewRequest`

```json
{
  "jobRole": "Software Engineer",
  "experienceLevel": "Mid",
  "difficulty": "Medium",
  "durationMinutes": 30,
  "maxQuestions": 8,
  "interviewMode": "TEXT"
}
```

| Field | Type | Required | Validation | Default |
|---|---|---|---|---|
| jobRole | string | Yes | `@NotBlank`, max 255 | — |
| experienceLevel | string | Yes | `@NotBlank`, max 50 | — |
| difficulty | string | Yes | `@NotBlank`, max 50 | — |
| durationMinutes | integer | No | `@Min(15)`, `@Max(480)` | 30 |
| maxQuestions | integer | No | `@Min(1)`, `@Max(20)` | 8 |
| interviewMode | string | No | `"TEXT"` or `"VOICE"` | `"TEXT"` |

**Success (200):** `InterviewDto.InterviewResponse`

```json
{
  "id": "6caac443-30ac-4013-91f8-f347c98d80dc",
  "jobRole": "Software Engineer",
  "experienceLevel": "Mid",
  "difficulty": "Medium",
  "durationMinutes": 30,
  "maxQuestions": 8,
  "status": "CREATED",
  "interviewMode": "TEXT",
  "overallScore": null,
  "startedAt": null,
  "completedAt": null,
  "createdAt": "2026-12-06T07:52:21.065215Z"
}
```

**Errors:**
- `401` — missing/invalid JWT
- `400 VALIDATION_ERROR` — field validation failures

---

### GET /api/interviews

List all interviews for the authenticated user, ordered by createdAt descending.

**Auth:** Required (JWT)

**Success (200):** `List<InterviewDto.InterviewSummary>`

```json
[
  {
    "id": "6caac443-30ac-4013-91f8-f347c98d80dc",
    "jobRole": "Software Engineer",
    "experienceLevel": "Mid",
    "difficulty": "Medium",
    "status": "COMPLETED",
    "overallScore": 74.4,
    "completedAt": "2026-12-06T07:52:21.065215Z",
    "questionCount": 3,
    "answerCount": 3
  }
]
```

| Field | Type | Notes |
|---|---|---|
| id | string | Interview UUID |
| jobRole | string | Configured role |
| experienceLevel | string | Configured level |
| difficulty | string | Configured difficulty |
| status | string | CREATED / ACTIVE / COMPLETED / ABANDONED |
| overallScore | number \| null | 0-100 |
| completedAt | string \| null | ISO-8601 |
| questionCount | integer | Total questions |
| answerCount | integer | Total answered questions |

---

### GET /api/interviews/{id}

Retrieve a single interview by ID. Ownership is verified.

**Auth:** Required (JWT)  
**Path:** `id` = interview UUID

**Success (200):** `InterviewDto.InterviewResponse` (same as create response)

**Errors:**
- `401` — missing/invalid JWT
- `403 ACCESS_DENIED` — interview belongs to another user
- `404 RESOURCE_NOT_FOUND` — interview not found

---

### POST /api/interviews/{id}/start

Start an interview: generates questions via the AI service, persists them, and transitions status to `ACTIVE`. Returns the first question.

**Auth:** Required (JWT)  
**Path:** `id` = interview UUID  
**Body:** None

**Success (200):** `InterviewDto.InterviewStartResult`

```json
{
  "interview": {
    "id": "6caac443-30ac-4013-91f8-f347c98d80dc",
    "jobRole": "Software Engineer",
    "experienceLevel": "Mid",
    "difficulty": "Medium",
    "durationMinutes": 30,
    "maxQuestions": 8,
    "status": "ACTIVE",
    "overallScore": null,
    "startedAt": "2026-12-06T07:52:21.065215Z",
    "completedAt": null,
    "createdAt": "2026-12-06T07:52:21.065215Z"
  },
  "firstQuestion": {
    "id": "f823b2ce-c0aa-45bd-837e-0fee911e6dde",
    "questionText": "Walk me through a project you are most proud of...",
    "questionType": "opening",
    "orderIndex": 1,
    "isFollowUp": false
  }
}
```

**Errors:**
- `401` — missing/invalid JWT
- `403 ACCESS_DENIED` — cross-user access
- `404 RESOURCE_NOT_FOUND` — interview not found
- `400 INTERVIEW_NOT_CREATED` — interview already started/completed
- `503 AI_SERVICE_ERROR` — AI service unavailable or failed

**Idempotency:** Calling start on an already-ACTIVE interview returns 400.

---

### POST /api/interviews/{id}/questions/{questionId}/answers

Submit an answer for a question. The answer is persisted, then sent to the AI service for evaluation. Returns the evaluation result and optionally the next question.

**Auth:** Required (JWT)  
**Path:** `id` = interview UUID, `questionId` = question UUID  
**Body:** `AnswerDto.AnswerSubmitRequest`

```json
{
  "answerText": "I built a real-time chat application using React and Spring Boot."
}
```

| Field | Type | Required | Validation |
|---|---|---|---|
| answerText | string | Yes | `@NotBlank`, max 5000 |

**Success (200):** `InterviewDto.AnswerSubmissionResult`

```json
{
  "answer": {
    "id": "66e02a13-609c-46ae-8c63-8a04ce7f861a",
    "questionId": "f823b2ce-c0aa-45bd-837e-0fee911e6dde",
    "answerText": "I built a real-time chat application...",
    "aiScore": 74.4,
    "aiFeedback": "",
    "strengths": ["Provided a structured response", "Addressed the question directly"],
    "weaknesses": ["Could include more concrete examples", "Depth could be expanded"],
    "missingConcepts": ["Specific metrics or outcomes"],
    "improvements": ["Add a concrete example from your experience", "Quantify results where possible"],
    "betterExample": "A strong answer would describe the situation...",
    "followUpRecommended": false,
    "evaluationStatus": "COMPLETED",
    "criteria": {
      "correctness": 4.0,
      "relevance": 4.5,
      "completeness": 4.0,
      "clarity": 4.0,
      "practical_understanding": 4.5,
      "technicalCorrectness": 4.0,
      "conceptualUnderstanding": 4.5,
      "communicationClarity": 4.0
    },
    "createdAt": "2026-12-06T07:52:21.065215Z"
  },
  "nextQuestion": {
    "id": "next-question-uuid",
    "questionText": "How do you approach debugging...",
    "questionType": "technical",
    "orderIndex": 2,
    "isFollowUp": false
  },
  "interviewCompleted": false
}
```

`nextQuestion` is `null` when:
- The interview has reached its max question limit, OR
- No unanswered questions remain (interview auto-completes)

`interviewCompleted` is `true` when `nextQuestion` is `null`.

**AI evaluation failure:** If the AI service fails, the answer is persisted with `evaluationStatus: "FAILED"` and `aiScore: null`. The frontend should treat this as a non-fatal error.

**Errors:**
- `401` — missing/invalid JWT
- `403 ACCESS_DENIED` — interview/question belongs to another user
- `404 RESOURCE_NOT_FOUND` — interview or question not found
- `400 INTERVIEW_NOT_ACTIVE` — interview is not in ACTIVE status
- `400 VALIDATION_ERROR` — answerText validation failure
- `503 AI_SERVICE_ERROR` — AI service unavailable

**Idempotency:** One answer per question. Re-submitting to the same question returns the existing answer with `nextQuestion: null`.

---

### POST /api/interviews/{id}/end

Mark an interview as `COMPLETED` and calculate the final overall score.

**Auth:** Required (JWT)  
**Path:** `id` = interview UUID  
**Body:** None

**Success (200):** `InterviewDto.InterviewResponse` with `status: "COMPLETED"` and `overallScore` populated.

**Errors:**
- `401` — missing/invalid JWT
- `403 ACCESS_DENIED` — cross-user access
- `404 RESOURCE_NOT_FOUND` — interview not found

**Idempotency:** Calling end on an already-COMPLETED interview returns the existing response.

---

## 4. Reports

### GET /api/reports/{interviewId}

Retrieve a detailed report for a completed interview. Includes question-by-question breakdown with answers, scores, and feedback.

**Auth:** Required (JWT)  
**Path:** `interviewId` = interview UUID

**Success (200):** `ReportDto.InterviewReport`

```json
{
  "interviewId": "6caac443-30ac-4013-91f8-f347c98d80dc",
  "jobRole": "Software Engineer",
  "experienceLevel": "Mid",
  "difficulty": "Medium",
  "overallScore": 74.4,
  "totalQuestions": 3,
  "answeredQuestions": 3,
  "startedAt": "2026-12-06T07:52:21.065215Z",
  "completedAt": "2026-12-06T07:52:21.065215Z",
  "createdAt": "2026-12-06T07:52:21.065215Z",
  "questions": [
    {
      "questionId": "f823b2ce-c0aa-45bd-837e-0fee911e6dde",
      "questionText": "Walk me through a project you are most proud of...",
      "questionType": "opening",
      "orderIndex": 1,
      "answerText": "I built a real-time chat application...",
      "score": 74.4,
      "feedback": "",
      "strengths": ["Provided a structured response"],
      "weaknesses": ["Could include more concrete examples"],
      "missingConcepts": ["Specific metrics or outcomes"],
      "improvements": ["Add a concrete example from your experience"],
      "betterExample": "A strong answer would describe...",
      "followUp": false,
      "evaluationStatus": "COMPLETED",
      "criteria": {
        "correctness": 4.0,
        "relevance": 4.5,
        "completeness": 4.0,
        "clarity": 4.0,
        "practical_understanding": 4.5
      },
      "createdAt": "2026-12-06T07:52:21.065215Z"
    }
  ],
  "weakAreas": ["technical"],
  "recommendations": ["Add a concrete example from your experience"]
}
```

**ReportDto.QuestionReport fields:**

| Field | Type | Notes |
|---|---|---|
| questionId | string | Question UUID |
| questionText | string | The question text |
| questionType | string | opening / technical / behavioral / follow_up |
| orderIndex | integer | 1-based position |
| answerText | string \| null | Submitted answer (null if unanswered) |
| score | number \| null | 0-100 (null if not evaluated) |
| feedback | string \| null | AI feedback text |
| strengths | string[] | List of strengths |
| weaknesses | string[] | List of weaknesses |
| missingConcepts | string[] | List of missing concepts |
| improvements | string[] | List of suggested improvements |
| betterExample | string \| null | Example of a better answer |
| followUp | boolean | Whether follow-up was recommended |
| createdAt | string \| null | When answer was submitted |

**Errors:**
- `401` — missing/invalid JWT
- `403 ACCESS_DENIED` — cross-user access
- `404 RESOURCE_NOT_FOUND` — interview not found

**Persistence:** Report data is reconstructable from PostgreSQL after refresh, logout, login, or container restart.

---

## 5. Dashboard

### GET /api/dashboard

Retrieve dashboard statistics for the authenticated user.

**Auth:** Required (JWT)

**Success (200):** `DashboardDto.DashboardResponse`

```json
{
  "totalInterviews": 5,
  "averageScore": 78.5,
  "recentInterviews": [
    {
      "id": "interview-uuid",
      "jobRole": "Software Engineer",
      "experienceLevel": "Mid",
      "overallScore": 80.0,
      "completedAt": "2026-12-06T07:52:21.065215Z"
    }
  ],
  "progressOverTime": [
    {
      "period": "2026-12",
      "averageScore": 75.0,
      "interviewCount": 2
    }
  ],
  "weakSkillAreas": ["technical", "behavioral"],
  "recommendedImprovements": ["Add concrete examples", "Quantify results"]
}
| Field | Type | Notes |
|---|---|---|
| totalInterviews | integer | Count of completed interviews |
| averageScore | number \| null | Average of overall scores (0-100) |
| recentInterviews | object[] | Up to 10 most recent completed interviews |
| progressOverTime | object[] | Monthly score aggregation |
| weakSkillAreas | string[] | Question types with scores < 60 |
| recommendedImprovements | string[] | Deduplicated improvement suggestions |

**Errors:**
- `401` — missing/invalid JWT

---

## Data Types Reference

### Interview Status Lifecycle

```
CREATED → ACTIVE → COMPLETED
```

- `CREATED`: Interview created, questions not yet generated.
- `ACTIVE`: Interview started, questions generated, answers being submitted.
- `COMPLETED`: Interview ended, final score calculated.
- `ABANDONED`: Defined in schema but not used by current service.

### Answer Evaluation Status

- `PENDING`: Answer saved, evaluation not yet attempted.
- `COMPLETED`: Evaluation succeeded, score and feedback persisted.
- `FAILED`: Evaluation failed; answer text persisted, no score.

### Answer Score Range

All scores are 0–100, clamped and rounded to 2 decimal places by the backend.

### Question Types

- `opening` — First question
- `technical` — Technical competency question
- `behavioral` — Behavioral/HR question
- `follow_up` — Adaptive follow-up question

---

## Mock AI Provider

The default AI provider is **mock** (deterministic, template-based). Every response is tagged with `provider="mock"` in AI metadata. Mock evaluations are clearly identified as simulated/test evaluation — they are **not** real LLM results.

A real OpenAI-compatible provider is available via environment variables (`AI_PROVIDER=openai-compatible`, `AI_BASE_URL`, `AI_API_KEY`) but is not configured by default.

**AI credentials are never exposed to the frontend.** The frontend communicates only with the Java backend; the backend calls the AI service server-side.

---

## Integration Notes for Frontend (Antigravity)

1. **Base URL:** Use `http://localhost/api` (nginx proxies `/api` → `backend:8080`).
2. **Auth header:** Send `Authorization: Bearer <token>` on all protected requests. Store the token from the register/login response in localStorage.
3. **Interview flow:** Register → Login → Create Interview → Start Interview → (loop) Submit Answer → (if nextQuestion) display it → End Interview → Get Report → Get Dashboard.
4. **Question ID:** Use the `id` from `firstQuestion` (start) or `nextQuestion` (submit answer response). Never use array indices as question identifiers.
5. **Ownership:** The backend enforces ownership on every protected resource. The frontend does not need to (and must not) implement cross-user checks.
6. **Idempotency:** Start and end are idempotent. Answer submission is one-per-question.
7. **AI failures:** Handle `evaluationStatus: "FAILED"` gracefully — display the answer but indicate evaluation is unavailable.
8. **No hardcoded IDs:** All IDs come from backend responses.

---

## Security

### Rate Limiting

Rate limiting is enforced on authentication and AI endpoints to prevent abuse:

| Endpoint Group | Max Requests | Window | HTTP 429 Response |
|---|---|---|---|
| `POST /api/auth/register` | 5 | 60 seconds | `RATE_LIMIT_EXCEEDED` + `Retry-After` header |
| `POST /api/auth/login` | 10 | 60 seconds | `RATE_LIMIT_EXCEEDED` + `Retry-After` header |
| `POST /api/auth/*` (other) | 20 | 60 seconds | `RATE_LIMIT_EXCEEDED` + `Retry-After` header |
| `POST /api/interviews/*/start` | 30 | 60 seconds | `RATE_LIMIT_EXCEEDED` + `Retry-After` header |
| `POST /api/interviews/*/answers` | 30 | 60 seconds | `RATE_LIMIT_EXCEEDED` + `Retry-After` header |

Rate limits are configured via environment variables:
- `RATE_LIMIT_REGISTER_MAX`, `RATE_LIMIT_REGISTER_WINDOW`
- `RATE_LIMIT_LOGIN_MAX`, `RATE_LIMIT_LOGIN_WINDOW`
- `RATE_LIMIT_AUTH_MAX`, `RATE_LIMIT_AUTH_WINDOW`
- `RATE_LIMIT_AI_MAX`, `RATE_LIMIT_AI_WINDOW`

Rate limiting is in-memory (single-JVM). It does not require external infrastructure. For multi-instance deployments, a distributed store (e.g. Redis) would be needed.

### JWT Authentication

- JWT uses HMAC-SHA256 with a configurable secret (`JWT_SECRET` environment variable)
- Token expiration: 24 hours by default (`JWT_EXPIRATION_SECONDS`)
- The default JWT secret is weak and must be overridden in production via `JWT_SECRET`
- In production (`APP_ENV=production`), the application will refuse to start with the default weak secret
- JWT secrets are never logged or exposed through API responses

### CORS

Allowed origins: `http://localhost:5173` (development), `http://localhost` (production via nginx)

### Password Hashing

- BCrypt with cost factor 12

---

## AI Provider Configuration

### Provider Selection

The AI provider is selected via the `AI_PROVIDER` environment variable:

| Provider | `AI_PROVIDER` value | Description |
|---|---|---|
| Mock (default) | `mock` | Deterministic template-based provider for development and tests only |
| NVIDIA Nemotron | `nvidia` | Real NVIDIA Nemotron model via NVIDIA API Catalog |
| OpenAI-compatible | `openai`, `openai-compatible` | OpenAI-compatible API |

### NVIDIA Nemotron Provider

When `AI_PROVIDER=nvidia`, the following environment variables are required:

| Variable | Description | Example |
|---|---|---|
| `NVIDIA_API_KEY` | NVIDIA API key (server-side only) | `nvapi-xxxx` |
| `NVIDIA_BASE_URL` | NVIDIA API base URL | `https://integrate.api.nvidia.com/v1` |
| `NVIDIA_MODEL` | Nemotron model identifier | `nvidia/nemotron-4-340b-instruct` |
| `AI_TIMEOUT_SECONDS` | Request timeout in seconds | `30` |
| `AI_MAX_RETRIES` | Maximum retry attempts | `3` |

The NVIDIA provider:
- Uses the NVIDIA API Catalog OpenAI-compatible chat completions endpoint
- Never exposes API keys to the frontend
- Never logs API keys or sensitive prompts
- Implements bounded retries with exponential backoff
- Handles rate limits (HTTP 429) and quota exhaustion (HTTP 402) distinctly
- Returns structured JSON responses validated against Pydantic schemas

### Zero-Cost-First Policy

- Mock provider is the default (`AI_PROVIDER=mock`) for development and tests
- Real AI provider is only used when explicitly configured with valid credentials
- The application never silently falls back to mock AI when a real provider fails
- Quota exhaustion returns clear errors, not silent fallbacks

---

## Integration Notes for Frontend (Antigravity)

**Branch:** `feature/hermes-backend`  
**Commit:** API contract documentation  
**Location:** `docs/API_CONTRACT.md`

The frontend agent (Antigravity) should read this document before implementing frontend changes. If any contract change is unavoidable, it will be communicated via this document and a commit on `feature/hermes-backend`.
