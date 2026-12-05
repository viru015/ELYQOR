import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { User, AlertCircle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import {
  apiGetProfile,
  apiUpdateProfile,
  extractMessage,
  useAuth,
} from "@/hooks/useAuth";

const LEVELS = ["Intern", "Entry", "Mid", "Senior", "Staff", "Principal"];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];

export default function Profile() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    targetRole: "",
    experienceLevel: "",
    difficulty: "",
    skills: "",
  });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGetProfile()
      .then((p: any) => {
        setForm({
          targetRole: p.targetRole ?? "",
          experienceLevel: p.experienceLevel ?? "",
          difficulty: p.difficulty ?? "",
          skills: Array.isArray(p.skills) ? p.skills.join(", ") : "",
        });
      })
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaved(false);
    const skills = form.skills.split(",").map((s) => s.trim()).filter(Boolean);
    try {
      await apiUpdateProfile({
        targetRole: form.targetRole || undefined,
        experienceLevel: form.experienceLevel || undefined,
        difficulty: form.difficulty || undefined,
        skills,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(extractMessage(err));
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading…</div>;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Profile</h1>
            <p className="text-slate-600 dark:text-slate-400">
              Set your interview preferences. These shape the questions MockMate generates for you.
            </p>
          </div>
          <Link to="/dashboard">
            <Button variant="outline">Back to dashboard</Button>
          </Link>
        </div>

        <Card>
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center gap-3">
            <User className="h-5 w-5 text-slate-500" />
            <span className="font-medium text-slate-900 dark:text-white">{user?.email}</span>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <Input
              label="Target job role"
              id="targetRole"
              placeholder="e.g. Software Engineer"
              value={form.targetRole}
              onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
            />
            <Input
              label="Experience level"
              id="experienceLevel"
              placeholder="e.g. Mid"
              value={form.experienceLevel}
              onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
            />
            <div className="grid md:grid-cols-2 gap-4">
              <Input
                label="Default difficulty"
                id="difficulty"
                placeholder="e.g. Medium"
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              />
              <Input
                label="Skills (comma-separated)"
                id="skills"
                placeholder="e.g. Java, Spring Boot, SQL, React"
                value={form.skills}
                onChange={(e) => setForm({ ...form, skills: e.target.value })}
              />
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Suggested levels: {LEVELS.join(", ")} · Difficulties: {DIFFICULTIES.join(", ")}
            </p>

            <div className="flex gap-3 pt-4">
              <Button type="submit" disabled={loading}>
                Save preferences
              </Button>
              {saved && (
                <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                  <CheckCircle className="h-3.5 w-3.5" /> Saved
                </div>
              )}
            </div>
          </form>
        </Card>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-300">
            <AlertCircle className="mr-2 h-4 w-4" /> {error}
          </div>
        )}
      </div>
    </div>
  );
}
