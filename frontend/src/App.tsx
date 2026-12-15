import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@/components/layout/AppShell";
import { GlobalPixelBackdrop } from "@/components/ui/GlobalPixelBackdrop";
import { PageLoader } from "@/components/ui/States";

const Landing = lazy(() => import("@/pages/Landing"));
const Login = lazy(() => import("@/pages/Login"));
const Register = lazy(() => import("@/pages/Register"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Profile = lazy(() => import("@/pages/Profile"));
const InterviewConfig = lazy(() => import("@/pages/InterviewConfig"));
const InterviewRoom = lazy(() => import("@/pages/InterviewRoom"));
const VoiceInterviewRoom = lazy(() => import("@/pages/VoiceInterviewRoom"));
const Completion = lazy(() => import("@/pages/Completion"));
const Report = lazy(() => import("@/pages/Report"));
const History = lazy(() => import("@/pages/History"));

export default function App() {
  return (
    <div className="relative min-h-screen bg-[var(--mm-bg)] text-[var(--mm-text)]">
      <GlobalPixelBackdrop />
      <div className="relative z-10">
        <Suspense
          fallback={
            <div className="min-h-screen bg-transparent">
              <PageLoader message="Loading Elyqor..." />
            </div>
          }
        >
          <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/configure"
          element={
            <ProtectedRoute>
              <InterviewConfig />
            </ProtectedRoute>
          }
        />
        <Route
          path="/interview/:id"
          element={
            <ProtectedRoute>
              <InterviewRoom />
            </ProtectedRoute>
          }
        />
        <Route
          path="/voice-interview/:id"
          element={
            <ProtectedRoute>
              <VoiceInterviewRoom />
            </ProtectedRoute>
          }
        />
        <Route
          path="/completion/:id"
          element={
            <ProtectedRoute>
              <Completion />
            </ProtectedRoute>
          }
        />
        <Route
          path="/report/:id"
          element={
            <ProtectedRoute>
              <Report />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
      </div>
    </div>
  );
}
