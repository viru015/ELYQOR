import { createContext, useContext, useEffect, useState } from "react";
import type { User } from "@/types";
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = localStorage.getItem("mockmate_token");
    const u = localStorage.getItem("mockmate_user");
    if (t && u) {
      setToken(t);
      try { setUser(JSON.parse(u)); } catch { setUser(null); }
    }
    setLoading(false);
  }, []);

  const login = (t: string, u: User) => {
    setToken(t);
    setUser(u);
    localStorage.setItem("mockmate_token", t);
    localStorage.setItem("mockmate_user", JSON.stringify(u));
  };

  const register = async () => {
    // Registration is handled on the Register page; this exists for API symmetry.
    throw new Error("Use the register endpoint directly");
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("mockmate_token");
    localStorage.removeItem("mockmate_user");
  };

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

export async function apiLogin(email: string, password: string) {
  const res = await api.post("/auth/login", { email, password });
  return res.data as { token: string; type: string; email: string; fullName: string; id: string };
}

export async function apiRegister(email: string, password: string, fullName: string) {
  const res = await api.post("/auth/register", { email, password, fullName });
  return res.data as { token: string; type: string; email: string; fullName: string; id: string };
}

export async function apiGetProfile() {
  const res = await api.get("/profile");
  return res.data;
}

export async function apiUpdateProfile(body: {
  targetRole?: string;
  experienceLevel?: string;
  difficulty?: string;
  skills?: string[];
  preferences?: Record<string, unknown>;
}) {
  const res = await api.put("/profile", body);
  return res.data;
}

export async function apiCreateInterview(body: {
  jobRole: string;
  experienceLevel: string;
  difficulty: string;
  durationMinutes: number;
  maxQuestions: number;
}) {
  const res = await api.post("/interviews", body);
  return res.data;
}

export async function apiListInterviews() {
  const res = await api.get("/interviews");
  return res.data;
}

export async function apiGetInterview(id: string) {
  const res = await api.get(`/interviews/${id}`);
  return res.data;
}

export async function apiStartInterview(id: string) {
  const res = await api.post(`/interviews/${id}/start`);
  return res.data;
}

export async function apiSubmitAnswer(interviewId: string, questionId: string, answerText: string) {
  const res = await api.post(`/interviews/${interviewId}/questions/${questionId}/answers`, {
    answerText,
  });
  return res.data;
}

export async function apiEndInterview(id: string) {
  const res = await api.post(`/interviews/${id}/end`);
  return res.data;
}

export async function apiGetReport(id: string) {
  const res = await api.get(`/reports/${id}`);
  return res.data;
}

export async function apiGetDashboard() {
  const res = await api.get("/dashboard");
  return res.data;
}

export { extractMessage };
