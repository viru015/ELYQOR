import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Compass,
  Clock,
  Layers,
  MessageSquareText,
  Mic,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, cn } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import {
  apiCreateInterview,
  apiGetProfile,
  apiGetVoiceConfig,
  apiStartInterview,
  apiUpdateProfile,
  extractMessage,
} from "@/hooks/useAuth";
import type { InterviewMode, Profile, VoiceConfig } from "@/types";
import { getVoiceEngineLabel, sanitizeVoiceStatusReason } from "@/lib/voiceLabels";

const LEVELS = ["Intern", "Entry", "Mid", "Senior", "Staff", "Principal"];
const CATEGORIES = [
  {
    value: "technical",
    label: "Technical",
    subtitle: "Architecture, algorithms, debugging & system trade-offs",
  },
  {
    value: "behavioral",
    label: "Behavioral",
    subtitle: "STAR stories, ownership, conflict & team collaboration",
  },
  {
    value: "hr",
    label: "HR & Culture",
    subtitle: "Career motivation, values alignment & role expectations",
  },
  {
    value: "balanced",
    label: "Balanced Mix",
    subtitle: "Opening intro, technical depth & behavioral follow-ups",
  },
];
const DIFFICULTIES = [
  { value: "Easy", subtitle: "Core concepts & clear structure" },
  { value: "Medium", subtitle: "Practical trade-offs & follow-ups" },
  { value: "Hard", subtitle: "Deep systems & edge-case rigor" },
];
const DURATIONS = [15, 30, 45, 60];
const QUESTION_COUNTS = [3, 5, 8, 10, 12];
const ROLE_PRESETS = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Engineer",
  "Full-Stack Developer",
  "Product Manager",
  "Data Analyst",
];

type ConfigLocationState = {
  prefillRole?: string;
  prefillLevel?: string;
  prefillDifficulty?: string;
  prefillFocus?: string;
} | null;

export default function InterviewConfig() {
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = (location.state as ConfigLocationState) ?? null;

  const [jobRole, setJobRole] = useState(prefill?.prefillRole ?? "");
  const [interviewMode, setInterviewMode] = useState<InterviewMode>("TEXT");
  const [interviewCategory, setInterviewCategory] = useState(
    prefill?.prefillFocus && CATEGORIES.some((c) => c.value === prefill.prefillFocus)
      ? prefill.prefillFocus
      : "balanced",
  );
  const [selectedProvider, setSelectedProvider] = useState<string>("gemini-live");
  const [voiceConfig, setVoiceConfig] = useState<VoiceConfig | null>(null);
  const [voiceConfigLoading, setVoiceConfigLoading] = useState(true);
  const [experienceLevel, setExperienceLevel] = useState(
    prefill?.prefillLevel && LEVELS.includes(prefill.prefillLevel) ? prefill.prefillLevel : "Mid",
  );
  const [difficulty, setDifficulty] = useState(
    prefill?.prefillDifficulty && DIFFICULTIES.some((d) => d.value === prefill.prefillDifficulty)
      ? prefill.prefillDifficulty
      : "Medium",
  );
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [maxQuestions, setMaxQuestions] = useState(8);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileSkills, setProfileSkills] = useState<string[]>([]);
  const [roleError, setRoleError] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    let active = true;
    apiGetProfile()
      .then((p) => {
        if (!active) return;
        setProfile(p);
        if (p.targetRole && !prefill?.prefillRole) setJobRole((prev) => prev || p.targetRole || "");
        if (p.experienceLevel && LEVELS.includes(p.experienceLevel) && !prefill?.prefillLevel) {
          setExperienceLevel(p.experienceLevel);
        }
        if (p.difficulty && DIFFICULTIES.some((d) => d.value === p.difficulty) && !prefill?.prefillDifficulty) {
          setDifficulty(p.difficulty);
        }
        const rawFocus =
          p.preferences && typeof p.preferences.interviewFocus === "string"
            ? p.preferences.interviewFocus
            : null;
        const normalizedFocus = rawFocus === "architecture" ? "technical" : rawFocus;
        if (normalizedFocus && CATEGORIES.some((c) => c.value === normalizedFocus) && !prefill?.prefillFocus) {
          setInterviewCategory(normalizedFocus);
        }
        if (Array.isArray(p.skills)) {
          setProfileSkills(p.skills);
        }
      })
      .catch(() => {
        // Non-blocking: user can still configure manually
      });
    apiGetVoiceConfig()
      .then((cfg) => {
        if (!active) return;
        setVoiceConfig(cfg);
        if (cfg.activeProvider) {
          setSelectedProvider(cfg.activeProvider);
        }
      })
      .catch(() => {
        // Non-blocking
      })
      .finally(() => {
        if (active) setVoiceConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, [prefill?.prefillDifficulty, prefill?.prefillFocus, prefill?.prefillLevel, prefill?.prefillRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    setError("");
    setRoleError("");

    const trimmedRole = jobRole.trim();
    if (!trimmedRole) {
      setRoleError("Enter a target job role to begin.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      // Save interview category focus in documented Profile.preferences when changed
      if (profile && profile.preferences?.interviewFocus !== interviewCategory) {
        await apiUpdateProfile({
          skills: profile.skills ?? [],
          preferences: {
            ...(profile.preferences ?? {}),
            interviewFocus: interviewCategory,
          },
        }).catch(() => {});
      }

      const payload = {
        jobRole: trimmedRole,
        experienceLevel,
        difficulty,
        durationMinutes,
        maxQuestions,
        ...(interviewMode === "VOICE" ? { interviewMode: "VOICE" as const } : {}),
      };
      const interview = await apiCreateInterview(payload);
      if (interviewMode === "VOICE") {
        navigate(`/voice-interview/${interview.id}`, {
          state: { preferredProvider: selectedProvider },
        });
      } else {
        const started = await apiStartInterview(interview.id);
        navigate(`/interview/${interview.id}`, {
          state: {
            initialInterview: started.interview,
            initialQuestion: started.firstQuestion,
          },
        });
      }
    } catch (err) {
      setError(extractMessage(err));
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <AppShell maxWidth="5xl">
      <section className="mb-8 space-y-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-400">
            SESSION SETUP · STEP 01
          </p>
          <h1 className="mt-1.5 text-3xl font-medium tracking-[-0.03em] text-ink-950 dark:text-white sm:text-4xl">
            Configure your mock interview
          </h1>
          <p className="mt-1.5 text-sm text-ink-500 dark:text-slate-400">
            Tailor role, seniority, difficulty, and pacing. Elyqor generates opening questions and adaptive follow-ups from your settings.
          </p>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12" noValidate>
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mic className="h-4 w-4 text-brand-500" aria-hidden="true" />
                Interview mode
              </CardTitle>
              <CardDescription>
                Choose between a real-time spoken voice interview or a written text interview.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setInterviewMode("TEXT")}
                className={cn(
                  "rounded-xl border p-4 text-left transition-all",
                  interviewMode === "TEXT"
                    ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-navy-900",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <MessageSquareText className="h-4 w-4 text-brand-500" aria-hidden="true" />
                    Text Interview
                  </span>
                  <Badge variant="neutral">Written</Badge>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Write structured responses with instant per-question scoring and follow-ups.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setInterviewMode("VOICE")}
                className={cn(
                  "rounded-xl border p-4 text-left transition-all",
                  interviewMode === "VOICE"
                    ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-navy-900",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <Mic className="h-4 w-4 text-brand-500" aria-hidden="true" />
                    Real-Time AI Voice
                  </span>
                  <Badge variant={voiceConfigLoading ? "neutral" : voiceConfig?.available ? "success" : "warning"}>
                    {voiceConfigLoading ? (
                      <>
                        <Spinner size="xs" />
                        Checking...
                      </>
                    ) : voiceConfig?.available ? (
                      "Live Voice Ready"
                    ) : (
                      "Setup Required"
                    )}
                  </Badge>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Real-time conversational voice interview with adaptive follow-up questions.
                </p>
              </button>
            </CardContent>
            {interviewMode === "VOICE" && voiceConfig && (
              <div className="border-t border-slate-200/80 px-6 pb-6 pt-4 dark:border-white/10">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Voice engine &amp; service status
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {Object.values(voiceConfig.providers || {}).map((prov) => {
                    const active = selectedProvider === prov.providerId;
                    return (
                      <button
                        key={prov.providerId}
                        type="button"
                        onClick={() => setSelectedProvider(prov.providerId)}
                        className={cn(
                          "rounded-xl border p-3 text-left text-xs transition-all",
                          active
                            ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/20"
                            : "border-slate-200 bg-white dark:border-white/10 dark:bg-navy-900",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {getVoiceEngineLabel(prov.providerId)}
                          </span>
                          <Badge variant={prov.available ? "success" : prov.quotaExceeded ? "danger" : "neutral"}>
                            {prov.available ? "Ready" : prov.quotaExceeded ? "Usage Limit" : "Unavailable"}
                          </Badge>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                          {sanitizeVoiceStatusReason(prov.statusReason, {
                            available: prov.available,
                            quotaExceeded: prov.quotaExceeded,
                          })}
                        </p>
                      </button>
                    );
                  })}
                </div>
                {!voiceConfig.available && (
                  <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                    Voice service is currently unavailable ({sanitizeVoiceStatusReason(voiceConfig.message, { available: false })}). Text Interview mode remains available anytime.
                  </p>
                )}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <SlidersHorizontal className="h-4 w-4 text-brand-500" aria-hidden="true" />
                Role & seniority
              </CardTitle>
              <CardDescription>
                Specify the exact job title you are interviewing for.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <Input
                  label="Job role"
                  id="jobRole"
                  name="jobRole"
                  placeholder="e.g. Software Engineer, Product Manager, Data Analyst"
                  value={jobRole}
                  maxLength={255}
                  error={roleError}
                  onChange={(e) => {
                    setJobRole(e.target.value);
                    if (roleError) setRoleError("");
                  }}
                  required
                />
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-400">Quick fill:</span>
                  {ROLE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setJobRole(preset);
                        setRoleError("");
                      }}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                        jobRole === preset
                          ? "border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-400 dark:bg-brand-500/20 dark:text-brand-200"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300",
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Experience level
                </span>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {LEVELS.map((level) => {
                    const active = experienceLevel === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setExperienceLevel(level)}
                        className={cn(
                          "rounded-xl border py-2 text-xs font-medium transition-colors",
                          active
                            ? "border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/25 dark:text-brand-200"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-navy-900 dark:text-slate-300 dark:hover:bg-white/5",
                        )}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Difficulty
                </span>
                <div className="grid gap-3 sm:grid-cols-3">
                  {DIFFICULTIES.map((item) => {
                    const active = difficulty === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => setDifficulty(item.value)}
                        className={cn(
                          "rounded-xl border p-3.5 text-left transition-all",
                          active
                            ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/20"
                            : "border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-navy-900",
                        )}
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.value}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {item.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                    <Compass className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                    Interview category
                  </span>
                  <span className="text-[11px] text-slate-400">Saved to your profile focus</span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {CATEGORIES.map((cat) => {
                    const active = interviewCategory === cat.value;
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => setInterviewCategory(cat.value)}
                        className={cn(
                          "rounded-xl border p-3.5 text-left transition-all",
                          active
                            ? "border-brand-500 bg-brand-50/70 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/20"
                            : "border-slate-200 bg-white hover:border-slate-300 dark:border-white/10 dark:bg-navy-900",
                        )}
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {cat.label}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {cat.subtitle}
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
                <Clock className="h-4 w-4 text-brand-500" aria-hidden="true" />
                Duration & question limit
              </CardTitle>
              <CardDescription>
                Follow-up questions count toward the session question limit.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Duration (minutes)
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {DURATIONS.map((d) => {
                    const active = durationMinutes === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDurationMinutes(d)}
                        className={cn(
                          "tabular-nums rounded-xl border py-2.5 text-xs font-semibold transition-colors",
                          active
                            ? "border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/25 dark:text-brand-200"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-navy-900 dark:text-slate-300",
                        )}
                      >
                        {d}m
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Question limit
                </span>
                <div className="grid grid-cols-5 gap-2">
                  {QUESTION_COUNTS.map((q) => {
                    const active = maxQuestions === q;
                    return (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setMaxQuestions(q)}
                        className={cn(
                          "tabular-nums rounded-xl border py-2.5 text-xs font-semibold transition-colors",
                          active
                            ? "border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500 dark:border-brand-400 dark:bg-brand-500/25 dark:text-brand-200"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-navy-900 dark:text-slate-300",
                        )}
                      >
                        {q}
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Layers className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  Profile skills context
                </CardTitle>
                <Link
                  to="/profile"
                  className="text-xs font-medium text-brand-500 hover:underline dark:text-brand-300"
                >
                  Edit skills in profile
                </Link>
              </div>
              <CardDescription>
                Skills saved on your profile are automatically included when generating questions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {profileSkills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {profileSkills.map((s) => (
                    <Badge key={s} variant="primary">
                      {s}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No skills set in your profile yet. Elyqor will generate general questions for your selected role.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Summary & Start CTA */}
        <div className="lg:col-span-4">
          <div className="sticky top-24 space-y-4">
            <Card className="border-black/15 dark:border-white/15">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  Configuration summary
                </CardTitle>
                <CardDescription>Review before launching your session</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <dl className="space-y-3 text-sm">
                  <SummaryRow label="Mode" value={interviewMode === "VOICE" ? "Real-Time Voice" : "Text"} />
                  <SummaryRow label="Role" value={jobRole.trim() || "Not set yet"} />
                  <SummaryRow
                    label="Category"
                    value={CATEGORIES.find((c) => c.value === interviewCategory)?.label ?? "Balanced Mix"}
                  />
                  <SummaryRow label="Experience" value={experienceLevel} />
                  <SummaryRow label="Difficulty" value={difficulty} />
                  <SummaryRow label="Duration" value={`${durationMinutes} minutes`} />
                  <SummaryRow label="Max questions" value={`${maxQuestions} questions`} />
                  <SummaryRow
                    label="Skills attached"
                    value={profileSkills.length > 0 ? `${profileSkills.length} from profile` : "Role default"}
                  />
                </dl>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  loading={submitting}
                  size="lg"
                  className="w-full rounded-full bg-[#111111] text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
                >
                  {submitting ? "Preparing questions..." : "Start interview"}
                  {!submitting && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </Button>

                <p className="text-center text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {interviewMode === "VOICE"
                    ? "Real-time spoken conversation using the AI voice engine. Transcripts are evaluated at completion."
                    : "Text-based practice session. AI evaluation is for preparation feedback and skill growth."}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </AppShell>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2.5 last:border-0 last:pb-0 dark:border-white/10">
      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="text-right text-xs font-semibold text-slate-900 dark:text-white">{value}</dd>
    </div>
  );
}
