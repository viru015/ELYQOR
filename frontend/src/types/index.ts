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

export type InterviewStatus = "CREATED" | "ACTIVE" | "COMPLETED" | "ABANDONED";

export type Interview = {
  id: string;
  jobRole: string;
  experienceLevel: string;
  difficulty: string;
  durationMinutes: number;
  maxQuestions: number;
  status: InterviewStatus | string;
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
  createdAt?: string | null;
};

export type InterviewReport = {
  interviewId: string;
  jobRole: string;
  experienceLevel: string;
  difficulty: string;
  overallScore?: number | null;
  totalQuestions: number;
  answeredQuestions: number;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
  questions: QuestionReport[];
  weakAreas: string[];
  recommendations: string[];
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
};

export type ApiError = {
  error: string;
  message: string;
  path: string;
  timestamp: string;
};
