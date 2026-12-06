export type User = {
  id: string;
  email: string;
  fullName: string;
  role: string;
};

export type AuthResponse = {
  id: string;
  token: string;
  type: string;
  email: string;
  fullName: string;
  newUser?: boolean;
};

export type OAuthConfigResponse = {
  google: {
    enabled: boolean;
    configured: boolean;
    clientId: string;
    message: string;
  };
};

export type GoogleAuthRequest = {
  idToken?: string;
  code?: string;
  codeVerifier?: string;
  redirectUri?: string;
};

export type Profile = {
  id?: string;
  userId?: string;
  email?: string;
  fullName?: string;
  targetRole?: string | null;
  experienceLevel?: string | null;
  difficulty?: string | null;
  skills: string[];
  preferences: Record<string, unknown>;
};

export type ProfileUpdateRequest = {
  targetRole?: string | null;
  experienceLevel?: string | null;
  difficulty?: string | null;
  skills: string[];
  preferences: Record<string, unknown>;
};

export type InterviewMode = "TEXT" | "VOICE";

export type InterviewStatus = "CREATED" | "ACTIVE" | "COMPLETED" | "ABANDONED";

export type Interview = {
  id: string;
  jobRole: string;
  experienceLevel: string;
  difficulty: string;
  durationMinutes: number;
  maxQuestions: number;
  status: InterviewStatus | string;
  interviewMode?: InterviewMode | string;
  overallScore?: number | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
};

export type InterviewSummary = {
  id: string;
  jobRole: string;
  experienceLevel: string;
  difficulty: string;
  status: InterviewStatus | string;
  interviewMode?: InterviewMode | string;
  overallScore?: number | null;
  completedAt?: string | null;
  questionCount: number;
  answerCount: number;
};

export type DashboardInterviewSummary = {
  id: string;
  jobRole: string;
  experienceLevel: string;
  overallScore?: number | null;
  completedAt?: string | null;
};

export type QuestionSummary = {
  id: string;
  questionText: string;
  questionType: string;
  orderIndex: number;
  /** Jackson serializes Java `isFollowUp()` as `followUp`; `isFollowUp` kept for contract compatibility. */
  followUp?: boolean;
  isFollowUp?: boolean;
};

export function isQuestionFollowUp(q: Pick<QuestionSummary, "followUp" | "isFollowUp"> | null | undefined): boolean {
  if (!q) return false;
  return Boolean(q.followUp ?? q.isFollowUp);
}

export type EvaluationStatus = "PENDING" | "COMPLETED" | "FAILED";

export type EvaluationCriteria = {
  correctness?: number | null;
  relevance?: number | null;
  completeness?: number | null;
  clarity?: number | null;
  practical_understanding?: number | null;
  technicalCorrectness?: number | null;
  conceptualUnderstanding?: number | null;
  communicationClarity?: number | null;
};

export type AnswerResponse = {
  id: string;
  questionId: string;
  answerText: string;
  aiScore?: number | null;
  aiFeedback?: string | null;
  strengths: string[];
  weaknesses: string[];
  missingConcepts: string[];
  improvements: string[];
  betterExample?: string | null;
  followUpRecommended: boolean;
  evaluationStatus: EvaluationStatus | string;
  criteria?: EvaluationCriteria | null;
  createdAt: string;
};

export type AnswerSubmissionResult = {
  answer: AnswerResponse;
  nextQuestion: QuestionSummary | null;
  interviewCompleted: boolean;
};

export type InterviewStartResult = {
  interview: Interview;
  firstQuestion: QuestionSummary;
};

export type QuestionReport = {
  questionId: string;
  questionText: string;
  questionType: string;
  orderIndex: number;
  answerText?: string | null;
  score?: number | null;
  feedback?: string | null;
  strengths: string[];
  weaknesses: string[];
  missingConcepts: string[];
  improvements: string[];
  betterExample?: string | null;
  followUp: boolean;
  evaluationStatus?: EvaluationStatus | string;
  criteria?: EvaluationCriteria | null;
  createdAt?: string | null;
};

export type InterviewReport = {
  interviewId: string;
  jobRole: string;
  experienceLevel: string;
  difficulty: string;
  interviewMode?: InterviewMode | string;
  overallScore?: number | null;
  totalQuestions: number;
  answeredQuestions: number;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  questions: QuestionReport[];
  weakAreas: string[];
  recommendations: string[];
  studyTopics?: string[];
  improvementPlan?: string[];
};

export type ProgressPoint = {
  period: string;
  averageScore: number;
  interviewCount: number;
};

export type DashboardResponse = {
  totalInterviews: number;
  averageScore: number | null;
  recentInterviews: DashboardInterviewSummary[];
  progressOverTime: ProgressPoint[];
  weakSkillAreas: string[];
  recommendedImprovements: string[];
  strongestSkills?: string[];
};

export type ApiError = {
  error: string;
  message: string;
  path: string;
  timestamp: string;
};

export type VoiceProviderStatus = {
  providerId: string;
  displayName: string;
  freeTier: boolean;
  configured: boolean;
  available: boolean;
  model: string;
  defaultVoice: string;
  supportedVoices: string[];
  statusReason: string;
  quotaExceeded: boolean;
};

export type VoiceConfig = {
  available: boolean;
  activeProvider: string;
  providerDisplayName: string;
  freeTier: boolean;
  allowLocalFallback: boolean;
  model: string;
  defaultVoice: string;
  supportedVoices: string[];
  textModeAvailable: boolean;
  message: string;
  providers: Record<string, VoiceProviderStatus>;
};

export type VoiceSessionResponse = {
  sessionId: string;
  interviewId: string;
  provider: string;
  providerDisplayName: string;
  freeTier: boolean;
  fallbackActivated: boolean;
  model: string;
  voice: string;
  status: string;
  wsPath: string;
  remainingSeconds: number;
  maxQuestions: number;
  openingPrompt: string;
};

export type VoiceSpeaker = "AI" | "CANDIDATE" | "SYSTEM";

export type VoiceTranscriptInput = {
  speaker: VoiceSpeaker;
  transcriptText: string;
  realtimeItemId?: string;
  sequenceIndex: number;
  final: boolean;
  spokenAt: string;
};

export type VoiceTranscriptEntry = {
  id: string;
  speaker: VoiceSpeaker | string;
  transcriptText: string;
  realtimeItemId?: string | null;
  sequenceIndex: number;
  final?: boolean;
  isFinal?: boolean;
  spokenAt?: string | null;
  questionId?: string | null;
};

export type VoiceHeartbeatResponse = {
  sessionId: string;
  status: string;
  remainingSeconds: number;
  shouldEnd: boolean;
};

export type VoiceCompleteResponse = {
  interview: Interview;
  report: InterviewReport;
};
