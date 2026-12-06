export type User = {
  id: string;
  email: string;
  fullName: string;
  role: string;
};

export type Profile = {
  id?: string;
  userId?: string;
  email?: string;
  fullName?: string;
  targetRole?: string;
  experienceLevel?: string;
  difficulty?: string;
  skills: string[];
  preferences: Record<string, unknown>;
};

export type Interview = {
  id: string;
  jobRole: string;
  experienceLevel: string;
  difficulty: string;
  durationMinutes: number;
  maxQuestions: number;
  status: string;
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
  status: string;
  overallScore?: number | null;
  completedAt?: string | null;
  questionCount: number;
  answerCount: number;
};

export type QuestionSummary = {
  id: string;
  questionText: string;
  questionType: string;
  orderIndex: number;
  isFollowUp: boolean;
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
  evaluationStatus: string;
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

export type DashboardResponse = {
  totalInterviews: number;
  averageScore: number | null;
  recentInterviews: InterviewSummary[];
  progressOverTime: Array<{
    period: string;
    averageScore: number;
    interviewCount: number;
  }>;
  weakSkillAreas: string[];
  recommendedImprovements: string[];
};

export type ApiError = {
  error: string;
  message: string;
  path: string;
  timestamp: string;
};
