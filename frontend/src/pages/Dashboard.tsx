import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BarChart3,
  Compass,
  PlusCircle,
  Sparkles,
  Target,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ScoreTrendChart } from "@/components/charts/ScoreTrendChart";
import { Badge, getScoreRating, getStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/States";
import { Spinner } from "@/components/ui/Spinner";
import { getCachedData, setCachedData } from "@/lib/swrCache";
import {
  apiGetDashboard,
  apiGetProfile,
  apiListInterviews,
  extractMessage,
  useAuth,
} from "@/hooks/useAuth";
import type { DashboardResponse, InterviewSummary, Profile } from "@/types";

export default function Dashboard() {
  const { user } = useAuth();
  const cachedDash = getCachedData<DashboardResponse>("dashboard");
  const cachedList = getCachedData<InterviewSummary[]>("interviews");
  const cachedProf = getCachedData<Profile | null>("profile");
  const hasCache = Boolean(cachedDash && cachedList);

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(cachedDash);
  const [interviews, setInterviews] = useState<InterviewSummary[]>(cachedList ?? []);
  const [profile, setProfile] = useState<Profile | null>(cachedProf);
  const [loading, setLoading] = useState(!hasCache);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    if (!getCachedData("dashboard")) setLoading(true);
    setError("");
    try {
      const [dash, list, prof] = await Promise.all([
        apiGetDashboard(),
        apiListInterviews(),
        apiGetProfile().catch(() => null),
      ]);
      const normalizedList = Array.isArray(list) ? list : [];
      setDashboard(dash);
      setInterviews(normalizedList);
      setProfile(prof);
      setCachedData("dashboard", dash);
      setCachedData("interviews", normalizedList);
      setCachedData("profile", prof);
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const firstName = (user?.fullName || user?.email || "there").split(" ")[0];
  const totalInterviewsCount = interviews.length;
  const completedInterviews = interviews.filter((i) => i.status === "COMPLETED");
  const completedCount = dashboard?.totalInterviews ?? completedInterviews.length;
  const averageScore = completedCount > 0 ? (dashboard?.averageScore ?? null) : null;
  const avgRating = getScoreRating(averageScore);
  const recentList = interviews.slice(0, 6);
  const highScoringRoles = Array.from(
    new Set(
      completedInterviews
        .filter((i) => i.overallScore != null && i.overallScore >= 75)
        .map((i) => i.jobRole),
    ),
  );
  const strongestList =
    dashboard?.strongestSkills && dashboard.strongestSkills.length > 0
      ? dashboard.strongestSkills
      : highScoringRoles.length > 0
        ? highScoringRoles
        : [];

  const inProgressSession = interviews.find((i) => i.status === "ACTIVE" || i.status === "CREATED");
  const lowestScored = [...completedInterviews]
    .filter((i) => i.overallScore != null)
    .sort((a, b) => (a.overallScore ?? 100) - (b.overallScore ?? 100))[0];

  const weakAreas = dashboard?.weakSkillAreas ?? [];
  const recommendedRole =
    lowestScored?.jobRole || profile?.targetRole || interviews[0]?.jobRole || "Software Engineer";
  const recommendedDifficulty =
    lowestScored && (lowestScored.overallScore ?? 100) < 60
      ? "Medium"
      : profile?.difficulty || lowestScored?.difficulty || "Medium";
  const recommendedFocus =
    weakAreas.some((w) => w.toLowerCase().includes("behavior"))
      ? "behavioral"
      : weakAreas.some((w) => w.toLowerCase().includes("technical"))
        ? "technical"
        : undefined;

  return (
    <AppShell>
      {/* Editorial Hero Header over Global Pixel Backdrop */}
      <section className="mb-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-black/15 bg-white p-0.5 dark:border-white/15 dark:bg-navy-900">
                <img src="/icon.png" alt="" aria-hidden="true" className="h-full w-full object-contain" />
              </span>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-400 dark:text-slate-400">
                ELYQOR WORKSPACE · {firstName}
              </p>
            </div>
            <h1 className="mt-2 text-3xl font-medium tracking-[-0.035em] text-ink-950 dark:text-white sm:text-4xl">
              Dashboard
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-ink-500 dark:text-slate-400">
              {profile?.targetRole
                ? `Preparing for ${profile.targetRole}${profile.experienceLevel ? ` · ${profile.experienceLevel} level` : ""}.`
                : "Track your interview performance, spot focus areas, and launch new practice sessions."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              asChild
              size="lg"
              className="rounded-full bg-[#111111]/85 backdrop-blur-md px-6 text-white hover:bg-[#111111] dark:bg-white/85 dark:text-[#111111] dark:hover:bg-white"
            >
              <Link to="/configure">
                <PlusCircle className="h-4 w-4" aria-hidden="true" />
                Start new interview
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={fetchData} className="mb-6" />}

      {loading ? (
        <div className="space-y-6" role="status" aria-live="polite">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-black/10 bg-white/50 px-4 py-2 text-xs font-medium text-ink-700 backdrop-blur-md dark:border-white/15 dark:bg-navy-900/50 dark:text-slate-200">
            <Spinner size="xs" className="text-[#2563EB]" />
            <span>Loading dashboard analytics...</span>
          </div>
          <div className="grid overflow-hidden rounded-2xl border border-black/10 bg-white/40 backdrop-blur-md dark:border-white/15 dark:bg-navy-900/40 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-black/10 dark:lg:divide-white/10">
            {["01", "02", "03", "04"].map((idx) => (
              <div key={idx} className="space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3 w-24 rounded-md" />
                  <span className="inline-flex h-5 items-center rounded bg-[#111111]/75 px-1.5 font-mono text-[10px] text-white dark:bg-white/80 dark:text-[#111111]">
                    {idx}
                  </span>
                </div>
                <Skeleton className="h-8 w-16 rounded-lg" />
                <Skeleton className="h-3 w-32 rounded-md" />
              </div>
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-12">
            <Skeleton className="h-72 lg:col-span-8" />
            <Skeleton className="h-72 lg:col-span-4" />
          </div>
        </div>
      ) : (
        <>
          {/* Numbered 01-04 Editorial KPI Strip */}
          <div className="mb-8 grid overflow-hidden rounded-2xl border border-black/10 bg-white/50 backdrop-blur-md dark:border-white/15 dark:bg-navy-900/50 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-black/10 dark:lg:divide-white/10">
            <EditorialMetric
              index="01"
              title="Total interviews"
              value={totalInterviewsCount}
              subtitle="All created & completed sessions"
            />
            <EditorialMetric
              index="02"
              title="Completed interviews"
              value={completedCount}
              subtitle="Evaluated & scored sessions"
            />
            <EditorialMetric
              index="03"
              title="Average score"
              value={averageScore == null ? "—" : `${averageScore.toFixed(1)}`}
              suffix={averageScore == null ? undefined : "/ 100"}
              subtitle={averageScore == null ? "Complete a session to see score" : undefined}
              badge={averageScore != null ? <Badge variant={avgRating.variant}>{avgRating.label}</Badge> : undefined}
            />
            <EditorialMetric
              index="04"
              title="Weak skill areas"
              value={dashboard?.weakSkillAreas.length ?? 0}
              subtitle="Topics & categories below 60"
            />
          </div>

          {totalInterviewsCount === 0 ? (
            <EmptyState
              icon={<Compass className="h-6 w-6" />}
              title="No interviews yet"
              description="Configure your first mock interview to receive role-specific questions, structured AI feedback, and score analytics."
              action={
                <Button
                  asChild
                  size="lg"
                  className="rounded-full bg-[#111111]/80 backdrop-blur-md px-6 text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
                >
                  <Link to="/configure">
                    Configure your first interview
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-8">
              {/* Analytics & Focus Split */}
              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="min-w-0 border-black/10 bg-white/50 backdrop-blur-md dark:border-white/15 dark:bg-navy-900/50 lg:col-span-8">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-lg tracking-[-0.02em]">
                          <BarChart3 className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                          Score progress over time
                        </CardTitle>
                        <CardDescription>
                          Monthly average across completed interviews
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ScoreTrendChart points={dashboard?.progressOverTime ?? []} />
                  </CardContent>
                </Card>

                <Card className="min-w-0 border-black/10 bg-white/50 backdrop-blur-md dark:border-white/15 dark:bg-navy-900/50 lg:col-span-4">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg tracking-[-0.02em]">
                      <Sparkles className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                      Focus areas
                    </CardTitle>
                    <CardDescription>
                      Weak question categories & coaching tips
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div>
                      <h4 className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-300">
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        Strongest areas
                      </h4>
                      {strongestList.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {strongestList.slice(0, 6).map((skill) => (
                            <Badge key={skill} variant="success">
                              {skill.replace(/_/g, " ")}
                            </Badge>
                          ))}
                        </div>
                      ) : profile?.skills && profile.skills.length > 0 && completedCount > 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No scored sessions above 75 yet. Target skills on profile:{" "}
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {profile.skills.slice(0, 4).join(", ")}
                          </span>
                          .
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Score 75+ on completed interviews to highlight top strengths.
                        </p>
                      )}
                    </div>

                    <div className="border-t border-black/10 pt-4 dark:border-white/10">
                      <h4 className="mb-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-500 dark:text-slate-400">
                        Areas requiring improvement
                      </h4>
                      {weakAreas.length > 0 ? (
                        <ul className="space-y-2 text-xs leading-relaxed text-ink-800 dark:text-slate-200">
                          {weakAreas.slice(0, 5).map((area, idx) => (
                            <li key={area} className="flex items-start gap-2.5">
                              <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-amber-500/15 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                {idx + 1}
                              </span>
                              <span>{area.replace(/_/g, " ")}</span>
                            </li>
                          ))}
                          {weakAreas.length > 5 && (
                            <li className="pl-6 font-mono text-[11px] text-ink-400 dark:text-slate-400">
                              +{weakAreas.length - 5} more in full report
                            </li>
                          )}
                        </ul>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No weak categories flagged yet.
                        </p>
                      )}
                    </div>

                    <div className="border-t border-black/10 pt-4 dark:border-white/10">
                      <h4 className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-ink-500 dark:text-slate-400">
                        Recommended improvements
                      </h4>
                      {dashboard && dashboard.recommendedImprovements.length > 0 ? (
                        <ul className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {dashboard.recommendedImprovements.slice(0, 4).map((rec, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]" />
                              <span>{rec}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Complete interviews to unlock personalized improvement tips.
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Editorial Asymmetric Next Session Split */}
              <div className="grid gap-6 rounded-2xl border border-black/10 bg-white/50 p-6 backdrop-blur-md dark:border-white/15 dark:bg-navy-900/50 sm:grid-cols-12 sm:items-center sm:p-7">
                <div className="sm:col-span-5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#111111]/80 backdrop-blur-md text-white dark:bg-white dark:text-[#111111]">
                      <Target className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#2563EB] dark:text-brand-300">
                      Recommended next interview
                    </p>
                  </div>
                  <h2 className="mt-2.5 text-xl font-medium tracking-[-0.02em] text-ink-950 dark:text-white">
                    {inProgressSession
                      ? `Continue your ${inProgressSession.jobRole} session`
                      : `${recommendedRole} (${recommendedDifficulty})`}
                  </h2>
                </div>
                <div className="flex flex-col gap-4 sm:col-span-7 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm leading-relaxed text-ink-500 dark:text-slate-300">
                    {inProgressSession ? (
                      <>
                        {inProgressSession.experienceLevel} · {inProgressSession.difficulty} ·{" "}
                        {inProgressSession.answerCount} / {inProgressSession.questionCount} answered
                      </>
                    ) : lowestScored && lowestScored.overallScore != null ? (
                      `Suggested based on your ${lowestScored.overallScore.toFixed(1)} score in ${lowestScored.jobRole}${weakAreas.length > 0 ? ` and flagged areas (${weakAreas.slice(0, 2).join(", ").replace(/_/g, " ")})` : ""}.`
                    ) : (
                      "Targeted session pre-filled from your profile and recent practice history."
                    )}
                  </p>
                  {inProgressSession ? (
                    <Button
                      asChild
                      size="md"
                      className="shrink-0 rounded-full bg-[#111111]/80 backdrop-blur-md px-5 text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
                    >
                      <Link
                        to={
                          inProgressSession.interviewMode === "VOICE"
                            ? `/voice-interview/${inProgressSession.id}`
                            : `/interview/${inProgressSession.id}`
                        }
                      >
                        Resume interview
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      asChild
                      size="md"
                      className="shrink-0 rounded-full bg-[#111111]/80 backdrop-blur-md px-5 text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
                    >
                      <Link
                        to="/configure"
                        state={{
                          prefillRole: recommendedRole,
                          prefillDifficulty: recommendedDifficulty,
                          prefillFocus: recommendedFocus,
                        }}
                      >
                        Configure session
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                  )}
                </div>
              </div>

              {/* Recent Activity */}
              <Card padding="none" className="border-black/10 bg-white/50 backdrop-blur-md dark:border-white/15 dark:bg-navy-900/50">
                <div className="flex flex-col gap-2 border-b border-black/10 px-6 py-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-medium tracking-[-0.02em] text-ink-950 dark:text-white">
                      Recent activity
                    </h2>
                    <p className="text-xs text-ink-500 dark:text-slate-400">
                      Your latest interview sessions and reports
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" asChild className="rounded-full">
                    <Link to="/history">
                      View all ({totalInterviewsCount})
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>

                {/* Desktop table */}
                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-black/10 bg-[#fafaf8] font-mono text-[11px] uppercase tracking-[0.08em] text-ink-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
                        <th className="px-6 py-3 font-medium">Role</th>
                        <th className="px-4 py-3 font-medium">Level & Difficulty</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 text-right font-medium">Score</th>
                        <th className="px-4 py-3 text-right font-medium">Progress</th>
                        <th className="px-4 py-3 font-medium">Completed</th>
                        <th className="px-6 py-3 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/10 dark:divide-white/10">
                      {recentList.map((item) => {
                        const statusInfo = getStatusBadge(item.status);
                        const scoreInfo = getScoreRating(item.overallScore);
                        return (
                          <tr
                            key={item.id}
                            className="transition-colors hover:bg-[#fafaf8] dark:hover:bg-white/[0.02]"
                          >
                            <td className="px-6 py-4 font-medium text-ink-950 dark:text-white">
                              <div className="flex items-center gap-2">
                                <span>{item.jobRole}</span>
                                {item.interviewMode === "VOICE" && (
                                  <Badge variant="primary" className="text-[10px]">Voice</Badge>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-4 text-ink-600 dark:text-slate-300">
                              {item.experienceLevel} · {item.difficulty}
                            </td>
                            <td className="px-4 py-4">
                              <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                            </td>
                            <td className="px-4 py-4 text-right tabular-nums">
                              {item.overallScore != null ? (
                                <span className={`font-semibold ${scoreInfo.colorClass}`}>
                                  {item.overallScore.toFixed(1)}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-4 py-4 text-right tabular-nums text-ink-600 dark:text-slate-300">
                              {item.answerCount} / {item.questionCount}
                            </td>
                            <td className="px-4 py-4 text-ink-500 dark:text-slate-400">
                              {item.completedAt
                                ? new Date(item.completedAt).toLocaleDateString()
                                : "In session"}
                            </td>
                            <td className="px-6 py-4 text-right">
                              {item.status === "COMPLETED" ? (
                                <Button variant="outline" size="sm" asChild className="rounded-full">
                                  <Link to={`/report/${item.id}`}>View report</Link>
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  asChild
                                  className="rounded-full bg-[#111111]/80 backdrop-blur-md text-white hover:bg-black/85 dark:bg-white dark:text-[#111111]"
                                >
                                  <Link
                                    to={
                                      item.interviewMode === "VOICE"
                                        ? `/voice-interview/${item.id}`
                                        : `/interview/${item.id}`
                                    }
                                  >
                                    Resume
                                  </Link>
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile / tablet card view */}
                <div className="divide-y divide-black/10 dark:divide-white/10 lg:hidden">
                  {recentList.map((item) => {
                    const statusInfo = getStatusBadge(item.status);
                    return (
                      <div key={item.id} className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-ink-950 dark:text-white">{item.jobRole}</p>
                            <p className="text-xs text-ink-500 dark:text-slate-400">
                              {item.experienceLevel} · {item.difficulty}
                            </p>
                          </div>
                          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-ink-600 dark:text-slate-300">
                          <span className="tabular-nums">
                            Score:{" "}
                            <strong className="text-ink-950 dark:text-white">
                              {item.overallScore != null ? `${item.overallScore.toFixed(1)} / 100` : "—"}
                            </strong>
                          </span>
                          <span className="tabular-nums">
                            Q&A: {item.answerCount} / {item.questionCount}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs text-slate-400">
                            {item.completedAt
                              ? new Date(item.completedAt).toLocaleDateString()
                              : "In session"}
                          </span>
                          {item.status === "COMPLETED" ? (
                            <Button variant="outline" size="sm" asChild className="rounded-full">
                              <Link to={`/report/${item.id}`}>View report</Link>
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              asChild
                              className="rounded-full bg-[#111111]/80 backdrop-blur-md text-white hover:bg-black/85 dark:bg-white dark:text-[#111111]"
                            >
                              <Link
                                to={
                                  item.interviewMode === "VOICE"
                                    ? `/voice-interview/${item.id}`
                                    : `/interview/${item.id}`
                                }
                              >
                                Resume
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}

function EditorialMetric({
  index,
  title,
  value,
  suffix,
  subtitle,
  badge,
}: {
  index: string;
  title: string;
  value: React.ReactNode;
  suffix?: string;
  subtitle?: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between border-b border-black/10 p-5 last:border-b-0 dark:border-white/10 lg:border-b-0">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-400 dark:text-slate-400">
          {title}
        </p>
        <span className="inline-flex h-5 items-center rounded bg-[#111111]/80 backdrop-blur-md px-1.5 font-mono text-[10px] font-medium text-white dark:bg-white dark:text-[#111111]">
          {index}
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-mono tabular-nums text-3xl font-medium tracking-[-0.02em] text-ink-950 dark:text-white">
          {value}
        </span>
        {suffix && (
          <span className="font-mono text-xs text-ink-400 dark:text-slate-500">{suffix}</span>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        {subtitle && (
          <p className="truncate text-[11px] text-ink-500 dark:text-slate-400">{subtitle}</p>
        )}
        {badge}
      </div>
    </div>
  );
}
