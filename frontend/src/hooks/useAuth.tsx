import { createContext, useCallback, useContext, useState } from "react";
import type {
  AnswerSubmissionResult,
  AuthResponse,
  DashboardResponse,
  GoogleAuthRequest,
  Interview,
  InterviewReport,
  InterviewStartResult,
  InterviewSummary,
  OAuthConfigResponse,
  Profile,
  ProfileUpdateRequest,
  User,
  VoiceCompleteResponse,
  VoiceConfig,
  VoiceHeartbeatResponse,
  VoiceSessionResponse,
  VoiceTranscriptEntry,
  VoiceTranscriptInput,
} from "@/types";
import { api, extractMessage } from "@/services/api";

type AuthContextType = {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  register: () => Promise<void>;
  logout: () => void;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function isJwtExpired(token: string | null | undefined, nowMs = Date.now()): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.trim().split(".");
  if (parts.length !== 3 || !parts[1]) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof payload.exp === "number" && payload.exp * 1000 <= nowMs;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const rawToken = typeof localStorage !== "undefined" ? localStorage.getItem("mockmate_token") : null;
  const expiredOnLoad = isJwtExpired(rawToken);
  if (expiredOnLoad && typeof localStorage !== "undefined") {
    localStorage.removeItem("mockmate_token");
    localStorage.removeItem("mockmate_user");
  }
  const initialToken = expiredOnLoad ? null : rawToken;
  const initialUserRaw =
    !expiredOnLoad && typeof localStorage !== "undefined" ? localStorage.getItem("mockmate_user") : null;

  const [user, setUser] = useState<User | null>(() => {
    try {
      return initialUserRaw ? JSON.parse(initialUserRaw) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(initialToken);
  const [loading] = useState(false);

  const login = useCallback((t: string, u: User) => {
    setToken(t);
    setUser(u);
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("mockmate_token", t);
      localStorage.setItem("mockmate_user", JSON.stringify(u));
    }
  }, []);

  const register = useCallback(async () => {
    throw new Error("Use the register endpoint directly");
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem("mockmate_token");
      localStorage.removeItem("mockmate_user");
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export async function apiLogin(email: string, password: string): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>("/auth/login", { email, password });
  return res.data;
}

export async function apiRegister(email: string, password: string, fullName: string): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>("/auth/register", { email, password, fullName });
  return res.data;
}

export async function apiGetOAuthConfig(): Promise<OAuthConfigResponse> {
  const res = await api.get<OAuthConfigResponse>("/auth/oauth/config");
  return res.data;
}

export async function apiGoogleAuth(payload: GoogleAuthRequest): Promise<AuthResponse> {
  const res = await api.post<AuthResponse>("/auth/google", payload);
  return res.data;
}

export async function apiGetProfile(): Promise<Profile> {
  const res = await api.get<Profile>("/profile");
  return res.data;
}

export async function apiUpdateProfile(body: ProfileUpdateRequest): Promise<Profile> {
  const res = await api.put<Profile>("/profile", body);
  return res.data;
}

export async function apiCreateInterview(body: {
  jobRole: string;
  experienceLevel: string;
  difficulty: string;
  durationMinutes: number;
  maxQuestions: number;
  interviewMode?: "TEXT" | "VOICE";
}): Promise<Interview> {
  const res = await api.post<Interview>("/interviews", body);
  return res.data;
}

export async function apiListInterviews(): Promise<InterviewSummary[]> {
  const res = await api.get<InterviewSummary[]>("/interviews");
  return res.data;
}

export async function apiGetInterview(id: string): Promise<Interview> {
  const res = await api.get<Interview>(`/interviews/${id}`);
  return res.data;
}

export async function apiStartInterview(id: string): Promise<InterviewStartResult> {
  const res = await api.post<InterviewStartResult>(`/interviews/${id}/start`);
  return res.data;
}

export async function apiSubmitAnswer(
  interviewId: string,
  questionId: string,
  answerText: string,
): Promise<AnswerSubmissionResult> {
  const res = await api.post<AnswerSubmissionResult>(
    `/interviews/${interviewId}/questions/${questionId}/answers`,
    { answerText },
  );
  return res.data;
}

export async function apiEndInterview(id: string): Promise<Interview> {
  const res = await api.post<Interview>(`/interviews/${id}/end`);
  return res.data;
}

export async function apiGetReport(id: string): Promise<InterviewReport> {
  const res = await api.get<InterviewReport>(`/reports/${id}`);
  return res.data;
}

export async function apiGetDashboard(): Promise<DashboardResponse> {
  const res = await api.get<DashboardResponse>("/dashboard");
  return res.data;
}

export async function apiGetVoiceConfig(): Promise<VoiceConfig> {
  const res = await api.get<VoiceConfig>("/voice/config");
  return res.data;
}

export async function apiCreateVoiceSession(
  interviewId: string,
  options?: { provider?: string; voice?: string },
): Promise<VoiceSessionResponse> {
  const res = await api.post<VoiceSessionResponse>(
    `/voice/interviews/${interviewId}/sessions`,
    options ?? {},
  );
  return res.data;
}

function serializeTranscriptInputs(entries: VoiceTranscriptInput[]) {
  return entries.map((entry) => ({
    speaker: entry.speaker,
    transcriptText: entry.transcriptText,
    ...(entry.realtimeItemId ? { realtimeItemId: entry.realtimeItemId } : {}),
    sequenceIndex: entry.sequenceIndex,
    final: Boolean(entry.final ?? (entry as { isFinal?: boolean }).isFinal ?? true),
    spokenAt: entry.spokenAt,
  }));
}

export async function apiSaveVoiceTranscripts(
  interviewId: string,
  sessionId: string,
  entries: VoiceTranscriptInput[],
): Promise<VoiceTranscriptEntry[]> {
  const res = await api.post<VoiceTranscriptEntry[]>(
    `/voice/interviews/${interviewId}/sessions/${sessionId}/transcripts`,
    { entries: serializeTranscriptInputs(entries) },
  );
  return res.data;
}

export async function apiGetVoiceTranscript(interviewId: string): Promise<VoiceTranscriptEntry[]> {
  const res = await api.get<VoiceTranscriptEntry[]>(`/voice/interviews/${interviewId}/transcript`);
  return res.data;
}

export async function apiVoiceHeartbeat(
  interviewId: string,
  sessionId: string,
): Promise<VoiceHeartbeatResponse> {
  const res = await api.post<VoiceHeartbeatResponse>(
    `/voice/interviews/${interviewId}/sessions/${sessionId}/heartbeat`,
  );
  return res.data;
}

export async function apiCompleteVoiceSession(
  interviewId: string,
  sessionId: string,
  entries: VoiceTranscriptInput[],
  endReason?: string,
): Promise<VoiceCompleteResponse> {
  const res = await api.post<VoiceCompleteResponse>(
    `/voice/interviews/${interviewId}/sessions/${sessionId}/complete`,
    { entries: serializeTranscriptInputs(entries), endReason },
  );
  return res.data;
}

export { extractMessage };
