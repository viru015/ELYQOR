import { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const Landing = lazy(() => import("@/pages/Landing"));
const Login = lazy(() => import("@/pages/Login"));
const Register = lazy(() => import("@/pages/Register"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Profile = lazy(() => import("@/pages/Profile"));
const InterviewConfig = lazy(() => import("@/pages/InterviewConfig"));
const InterviewRoom = lazy(() => import("@/pages/InterviewRoom"));
const Completion = lazy(() => import("@/pages/Completion"));
const Report = lazy(() => import("@/pages/Report"));
const History = lazy(() => import("@/pages/History"));

function Protected({ children }: { children?: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<Protected />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/configure" element={<InterviewConfig />} />
          <Route path="/interview/:id" element={<InterviewRoom />} />
          <Route path="/completion/:id" element={<Completion />} />
          <Route path="/report/:id" element={<Report />} />
          <Route path="/history" element={<History />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
