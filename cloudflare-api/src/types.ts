export interface Env {
  HYPERDRIVE?: Hyperdrive;
  /** Optional local/test fallback when Hyperdrive is not bound */
  DATABASE_URL?: string;
  JWT_SECRET: string;
  JWT_EXPIRATION_SECONDS?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_ALLOWED_REDIRECT_URIS?: string;
  CORS_ALLOWED_ORIGINS?: string;
  APP_ENV?: string;
  AI_PROVIDER?: string;
  AI_INTERNAL_KEY?: string;
  NVIDIA_API_KEY?: string;
  NVIDIA_BASE_URL?: string;
  NVIDIA_MODEL?: string;
  NVIDIA_REASONING_EFFORT?: string;
  NVIDIA_MAX_TOKENS?: string;
  AI_TIMEOUT_SECONDS?: string;
  AI_MAX_RETRIES?: string;
  VOICE_PROVIDER?: string;
  GEMINI_API_KEY?: string;
  GEMINI_LIVE_MODEL?: string;
  GEMINI_LIVE_FALLBACK_MODELS?: string;
  GEMINI_LIVE_VOICE?: string;
}

export interface UserRow {
  id: string;
  email: string;
  password_hash: string | null;
  full_name: string;
  role: string;
  is_active: boolean;
  auth_provider: string;
  google_sub: string | null;
  email_verified: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProfileRow {
  id: string;
  user_id: string;
  target_role: string | null;
  experience_level: string | null;
  difficulty: string | null;
  skills: string;
  preferences: string;
  created_at: string;
  updated_at: string;
}

export interface InterviewRow {
  id: string;
  user_id: string;
  job_role: string;
  experience_level: string;
  difficulty: string;
  duration_minutes: number;
  max_questions: number;
  status: "CREATED" | "ACTIVE" | "COMPLETED" | "ABANDONED";
  interview_mode: "TEXT" | "VOICE";
  voice_provider: string | null;
  voice_model: string | null;
  overall_score: string | number | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuestionRow {
  id: string;
  interview_id: string;
  parent_question_id: string | null;
  question_text: string;
  question_type: string;
  order_index: number;
  expected_focus: string;
  ai_metadata: string;
  created_at: string;
}

export interface AnswerRow {
  id: string;
  question_id: string;
  interview_id: string;
  answer_text: string;
  ai_score: string | number | null;
  ai_feedback: string | null;
  strengths: string;
  weaknesses: string;
  missing_concepts: string;
  improvements: string;
  better_example: string | null;
  follow_up_recommended: boolean;
  evaluation_status: "PENDING" | "COMPLETED" | "FAILED";
  evaluation_error: string | null;
  criteria_json: string;
  created_at: string;
  updated_at: string;
}

export interface VoiceSessionRow {
  id: string;
  interview_id: string;
  user_id: string;
  provider: string;
  model: string;
  voice: string;
  status: "CREATED" | "ACTIVE" | "ENDED" | "EXPIRED" | "FAILED";
  realtime_session_id: string | null;
  ephemeral_expires_at: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration_limit_seconds: number;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface VoiceTranscriptRow {
  id: string;
  interview_id: string;
  voice_session_id: string;
  question_id: string | null;
  speaker: "AI" | "CANDIDATE" | "SYSTEM";
  transcript_text: string;
  realtime_item_id: string | null;
  sequence_index: number;
  is_final: boolean;
  spoken_at: string;
  created_at: string;
}

export class ApiHttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
