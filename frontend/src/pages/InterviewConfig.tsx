import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card } from "@/components/ui/Card";
import { apiCreateInterview, apiStartInterview, extractMessage } from "@/hooks/useAuth";

const LEVELS = ["Intern", "Entry", "Mid", "Senior", "Staff", "Principal"];
const DIFFICULTIES = ["Easy", "Medium", "Hard"];
const DURATIONS = [15, 30, 45, 60];
const QUESTION_COUNTS = [5, 8, 10, 12];

export default function InterviewConfig() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    jobRole: "",
    experienceLevel: "Mid",
    difficulty: "Medium",
    durationMinutes: 30,
    maxQuestions: 8,
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const interview = await apiCreateInterview({
        jobRole: form.jobRole,
        experienceLevel: form.experienceLevel,
        difficulty: form.difficulty,
        durationMinutes: form.durationMinutes,
        maxQuestions: form.maxQuestions,
      });
      await apiStartInterview(interview.id);
      navigate(`/interview/${interview.id}`);
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">New mock interview</h1>
          <p className="text-slate-600 dark:text-slate-400">
            Configure your session. MockMate generates role-specific questions and adapts follow-ups to your answers.
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <Input
              label="Job role"
              id="jobRole"
              placeholder="e.g. Software Engineer, Product Manager, Data Analyst"
              value={form.jobRole}
              onChange={(e) => setForm({ ...form, jobRole: e.target.value })}
              required
            />

            <div className="grid md:grid-cols-3 gap-4">
              <SelectField
                label="Experience level"
                value={form.experienceLevel}
                onChange={(e) => setForm({ ...form, experienceLevel: e.target.value })}
                options={LEVELS}
              />
              <SelectField
                label="Difficulty"
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                options={DIFFICULTIES}
              />
              <SelectField
                label="Duration (min)"
                value={String(form.durationMinutes)}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                options={DURATIONS.map(String)}
              />
            </div>

            <SelectField
              label="Number of questions"
              value={String(form.maxQuestions)}
              onChange={(e) => setForm({ ...form, maxQuestions: Number(e.target.value) })}
              options={QUESTION_COUNTS.map(String)}
              helperText="Follow-up questions count toward this total."
            />

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-300">
                <AlertCircle className="mr-2 h-4 w-4" /> {error}
              </div>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Start interview"}
            </Button>
          </form>
        </Card>

        <p className="mt-6 text-xs text-slate-500 dark:text-slate-400 text-center">
          MockMate is text-based. AI feedback is an estimate for practice — not a guarantee of real interview outcomes.
        </p>
      </div>
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
  helperText,
}: {
  label: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options: string[];
  helperText?: string;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>
      <select
        className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        value={value}
        onChange={onChange}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      {helperText && <p className="text-xs text-slate-500 dark:text-slate-400">{helperText}</p>}
    </div>
  );
}
