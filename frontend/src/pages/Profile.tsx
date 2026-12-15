import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Briefcase,
  CheckCircle2,
  Mail,
  Plus,
  Save,
  Sliders,
  User as UserIcon,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, cn } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Select, TextArea } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { ErrorBanner, PageLoader } from "@/components/ui/States";
import { useToast } from "@/components/ui/Toast";
import { apiGetProfile, apiUpdateProfile, extractMessage, useAuth } from "@/hooks/useAuth";

const LEVELS = ["Intern", "Entry", "Mid", "Senior", "Staff", "Principal"];
const DIFFICULTIES = [
  { value: "Easy", desc: "Foundational concepts & warm-up pacing" },
  { value: "Medium", desc: "Realistic production scenarios & trade-offs" },
  { value: "Hard", desc: "Deep architectural & edge-case probing" },
];
const SUGGESTED_SKILLS = [
  "Java",
  "Spring Boot",
  "React",
  "TypeScript",
  "Python",
  "PostgreSQL",
  "System Design",
  "REST APIs",
];

export default function Profile() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [identity, setIdentity] = useState({
    fullName: user?.fullName ?? "",
    email: user?.email ?? "",
  });
  const [targetRole, setTargetRole] = useState("");
  const [experienceLevel, setExperienceLevel] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [preferences, setPreferences] = useState<Record<string, unknown>>({});
  const [interviewFocus, setInterviewFocus] = useState("balanced");
  const [prepGoal, setPrepGoal] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const p = await apiGetProfile();
      setIdentity({
        fullName: p.fullName || user?.fullName || "",
        email: p.email || user?.email || "",
      });
      setTargetRole(p.targetRole ?? "");
      setExperienceLevel(p.experienceLevel ?? "");
      setDifficulty(p.difficulty ?? "");
      setSkills(Array.isArray(p.skills) ? p.skills : []);
      const prefs = p.preferences && typeof p.preferences === "object" ? p.preferences : {};
      setPreferences(prefs);
      setInterviewFocus(typeof prefs.interviewFocus === "string" ? prefs.interviewFocus : "balanced");
      setPrepGoal(typeof prefs.prepGoal === "string" ? prefs.prepGoal : "");
      setDirty(false);
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user?.email, user?.fullName]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const addSkill = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkillInput("");
      return;
    }
    setSkills((prev) => [...prev, trimmed]);
    setSkillInput("");
    setDirty(true);
    setSaved(false);
  };

  const removeSkill = (skill: string) => {
    setSkills((prev) => prev.filter((s) => s !== skill));
    setDirty(true);
    setSaved(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current || saving) return;
    savingRef.current = true;
    setError("");
    setSaved(false);
    setSaving(true);

    const nextPreferences: Record<string, unknown> = {
      ...preferences,
      interviewFocus,
      ...(prepGoal.trim() ? { prepGoal: prepGoal.trim() } : {}),
    };
    if (!prepGoal.trim()) {
      delete nextPreferences.prepGoal;
    }

    try {
      const updated = await apiUpdateProfile({
        targetRole: targetRole.trim() || null,
        experienceLevel: experienceLevel.trim() || null,
        difficulty: difficulty.trim() || null,
        skills,
        preferences: nextPreferences,
      });
      setPreferences(updated.preferences ?? nextPreferences);
      setDirty(false);
      setSaved(true);
      toast({
        type: "success",
        title: "Profile saved",
        description: "Your interview preferences are updated.",
      });
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AppShell maxWidth="4xl">
        <PageLoader message="Loading your profile..." />
      </AppShell>
    );
  }

  return (
    <AppShell maxWidth="4xl">
      <section className="mb-8 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-black/15 bg-white p-0.5 dark:border-white/15 dark:bg-navy-900">
                <img src="/icon.png" alt="" aria-hidden="true" className="h-full w-full object-contain" />
              </span>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-400">
                ELYQOR PROFILE
              </p>
            </div>
            <h1 className="mt-1.5 text-3xl font-medium tracking-[-0.03em] text-ink-950 dark:text-white sm:text-4xl">
              Profile
            </h1>
            <p className="mt-1.5 text-sm text-ink-500 dark:text-slate-400">
              Keep your target role, skills, and defaults up to date so Elyqor tailors generated questions to you.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Button variant="outline" asChild className="rounded-full border-black/15 px-5 dark:border-white/15">
              <Link to="/dashboard">Back to dashboard</Link>
            </Button>
            <Button
              asChild
              className="rounded-full bg-[#111111] px-5 text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
            >
              <Link to="/configure">Start interview</Link>
            </Button>
          </div>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={loadProfile} className="mb-6" />}

      <div className="space-y-6">
        {/* Account identity card */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <UserIcon className="h-4 w-4 text-brand-500" aria-hidden="true" />
              Account identity
            </CardTitle>
            <CardDescription>
              Registered account details used across your interview history and reports.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Full name
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                  {identity.fullName || "—"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <Mail className="h-3 w-3" aria-hidden="true" /> Email
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                  {identity.email || "—"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Editable preferences form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Briefcase className="h-4 w-4 text-brand-500" aria-hidden="true" />
                Target role & experience
              </CardTitle>
              <CardDescription>
                Defaults pre-fill new mock interview configurations and guide question generation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <Input
                label="Target job role"
                id="targetRole"
                placeholder="e.g. Software Engineer, Frontend Developer, Data Analyst"
                value={targetRole}
                maxLength={255}
                onChange={(e) => {
                  setTargetRole(e.target.value);
                  setDirty(true);
                  setSaved(false);
                }}
              />

              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Experience level
                </span>
                <div className="flex flex-wrap gap-2">
                  {LEVELS.map((lvl) => {
                    const active = experienceLevel.toLowerCase() === lvl.toLowerCase();
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          setExperienceLevel(lvl);
                          setDirty(true);
                          setSaved(false);
                        }}
                        className={cn(
                          "rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors",
                          active
                            ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/25 dark:text-brand-200"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-navy-900 dark:text-slate-300 dark:hover:bg-white/5",
                        )}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Default difficulty
                </span>
                <div className="grid gap-3 sm:grid-cols-3">
                  {DIFFICULTIES.map((item) => {
                    const active = difficulty.toLowerCase() === item.value.toLowerCase();
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          setDifficulty(item.value);
                          setDirty(true);
                          setSaved(false);
                        }}
                        className={cn(
                          "rounded-xl border p-3.5 text-left transition-all",
                          active
                            ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/20"
                            : "border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-navy-900 dark:hover:border-white/20",
                        )}
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.value}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {item.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sliders className="h-4 w-4 text-brand-500" aria-hidden="true" />
                Skills & preparation preferences
              </CardTitle>
              <CardDescription>
                Skills are sent directly to the question generator when you start an interview.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2.5">
                <label htmlFor="skillInput" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Skills
                </label>
                <div className="flex gap-2">
                  <Input
                    id="skillInput"
                    placeholder="Add a skill (e.g. React, Spring Boot, SQL)"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSkill(skillInput);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => addSkill(skillInput)}
                    disabled={!skillInput.trim()}
                    className="shrink-0"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add
                  </Button>
                </div>

                {skills.length > 0 ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {skills.map((skill) => (
                      <Badge key={skill} variant="primary" className="py-1 pl-3 pr-1.5 text-xs">
                        <span>{skill}</span>
                        <button
                          type="button"
                          onClick={() => removeSkill(skill)}
                          aria-label={`Remove ${skill}`}
                          className="rounded-full p-0.5 hover:bg-brand-200/70 dark:hover:bg-white/20"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No skills added yet. Add skills below or type your own.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-medium text-slate-400">Suggestions:</span>
                  {SUGGESTED_SKILLS.filter(
                    (s) => !skills.some((existing) => existing.toLowerCase() === s.toLowerCase()),
                  ).map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => addSkill(suggestion)}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-brand-400/40"
                    >
                      + {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 border-t border-slate-200/80 pt-5 dark:border-white/10 sm:grid-cols-2">
                <Select
                  label="Practice focus preference"
                  value={interviewFocus}
                  onChange={(e) => {
                    setInterviewFocus(e.target.value);
                    setDirty(true);
                    setSaved(false);
                  }}
                  options={[
                    { label: "Balanced (Technical + Behavioral)", value: "balanced" },
                    { label: "Technical Deep Dive", value: "technical" },
                    { label: "Behavioral & Leadership", value: "behavioral" },
                    { label: "HR & Culture Alignment", value: "hr" },
                    { label: "System Architecture", value: "architecture" },
                  ]}
                />
                <div className="sm:col-span-2">
                  <TextArea
                    label="Preparation goal (optional)"
                    rows={2}
                    placeholder="e.g. Preparing for mid-level backend engineer loops next month."
                    value={prepGoal}
                    onChange={(e) => {
                      setPrepGoal(e.target.value);
                      setDirty(true);
                      setSaved(false);
                    }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-black/10 bg-white px-6 py-4 shadow-card dark:border-white/10 dark:bg-navy-900">
            <div className="flex items-center gap-2 text-xs">
              {saved && !dirty && (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  All changes saved
                </span>
              )}
              {dirty && (
                <span className="font-medium text-amber-600 dark:text-amber-400">
                  You have unsaved changes
                </span>
              )}
              {!dirty && !saved && (
                <span className="text-slate-500 dark:text-slate-400">Profile is up to date</span>
              )}
            </div>
            <Button
              type="submit"
              loading={saving}
              size="lg"
              className="rounded-full bg-[#111111] px-6 text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
            >
              {!saving && <Save className="h-4 w-4" aria-hidden="true" />}
              {saving ? "Saving..." : "Save preferences"}
            </Button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
