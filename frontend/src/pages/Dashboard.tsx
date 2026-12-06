import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Compass,
  PlusCircle,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge, getScoreRating, getStatusBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/States";
import { ScoreTrendChart } from "@/components/charts/ScoreTrendChart";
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
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [interviews, setInterviews] = useState<InterviewSummary[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dashData, listData, profData] = await Promise.all([
        apiGetDashboard(),
        apiListInterviews(),
        apiGetProfile().catch(() => null),
      ]);
      setDashboard(dashData);
      setInterviews(Array.isArray(listData) ? listData : []);
      setProfile(profData);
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

  // Derive strongest real roles/skills strictly from backend data without fabricating scores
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

  // Derive real recommended next step from actual incomplete sessions, lowest score, or profile target
  const inProgressSession = interviews.find((i) => i.status === "ACTIVE" || i.status === "CREATED");
  const lowestScored = [...completedInterviews]
    .filter((i) => i.overallScore != null)
    .sort((a, b) => (a.overallScore ?? 100) - (b.overallScore ?? 100))[0];
  const weakAreas = dashboard?.weakSkillAreas ?? [];
  const recommendedRole = lowestScored?.jobRole || profile?.targetRole || interviews[0]?.jobRole || "Software Engineer";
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
      {/* Cofounder Editorial Welcome Header */}
      <div className="mb-8 flex flex-col gap-4 rounded-2xl border border-black/10 bg-white p-6 shadow-card dark:border-white/10 dark:bg-navy-900 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-black/10 bg-white p-0.5 dark:border-white/15">
              <img src="/icon.png" alt="" aria-hidden="true" className="h-full w-full object-contain" />
            </span>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400">
              ELYQOR WORKSPACE · {firstName}
            </p>
          </div>
          <h1 className="mt-1 text-2xl font-medium tracking-[-0.025em] text-ink-900 dark:text-white sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-ink-500 dark:text-slate-400">
            {profile?.targetRole
              ? `Preparing for ${profile.targetRole}${profile.experienceLevel ? ` · ${profile.experienceLevel} level` : ""}.`
              : "Track your interview performance, spot focus areas, and launch new practice sessions."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" asChild>
            <Link to="/history">View history</Link>
          </Button>
          <Button asChild size="lg">
            <Link to="/configure">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              Start new interview
            </Link>
          </Button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchData} className="mb-6" />}

      {loading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <Skeleton className="h-72 lg:col-span-2" />
            <Skeleton className="h-72" />
          </div>
        </div>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total interviews"
              value={totalInterviewsCount}
              subtitle="All created & completed sessions"
              icon={<ClipboardList className="h-5 w-5" />}
            />
            <StatCard
              title="Completed interviews"
              value={completedCount}
              subtitle="Evaluated & scored sessions"
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <StatCard
              title="Average score"
              value={averageScore == null ? "—" : `${averageScore.toFixed(1)}`}
              suffix={averageScore == null ? undefined : "/ 100"}
              subtitle={averageScore == null ? "Complete a session to see score" : undefined}
              badge={averageScore != null ? <Badge variant={avgRating.variant}>{avgRating.label}</Badge> : undefined}
              icon={<TrendingUp className="h-5 w-5" />}
            />
            <StatCard
              title="Weak skill areas"
              value={dashboard?.weakSkillAreas.length ?? 0}
              subtitle="Topics & categories below 60"
              icon={<AlertTriangle className="h-5 w-5" />}
            />
          </div>

          {totalInterviewsCount === 0 ? (
            <EmptyState
              icon={<Compass className="h-6 w-6" />}
              title="No interviews yet"
              description="Configure your first mock interview to receive role-specific questions, structured AI feedback, and score analytics."
              action={
                <Button asChild size="lg">
                  <Link to="/configure">
                    Configure your first interview
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-6">
              {/* Analytics & Focus Row */}
              <div className="grid gap-6 lg:grid-cols-12">
                <Card className="min-w-0 lg:col-span-8">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <BarChart3 className="h-4 w-4 text-brand-500" aria-hidden="true" />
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

                <Card className="min-w-0 lg:col-span-4">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-brand-500" aria-hidden="true" />
                      Focus areas
                    </CardTitle>
                    <CardDescription>
                      Weak question categories & coaching tips
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div>
                      <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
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

                    <div className="border-t border-slate-200/80 pt-4 dark:border-white/10">
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Areas requiring improvement
                      </h4>
                      {weakAreas.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {weakAreas.slice(0, 8).map((area) => (
                            <Badge key={area} variant="warning" className="capitalize">
                              {area.replace(/_/g, " ")}
                            </Badge>
                          ))}
                          {weakAreas.length > 8 && (
                            <Badge variant="neutral">+{weakAreas.length - 8} more</Badge>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No weak categories flagged yet.
                        </p>
                      )}
                    </div>

                    <div className="border-t border-slate-200/80 pt-4 dark:border-white/10">
                      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Recommended improvements
                      </h4>
                      {dashboard && dashboard.recommendedImprovements.length > 0 ? (
                        <ul className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {dashboard.recommendedImprovements.slice(0, 4).map((rec, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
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

              {/* Recommended Next Interview Banner */}
              <Card className="bg-grid-paper border-black/10 bg-white dark:border-white/15 dark:bg-navy-900">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow-card">
                      <Target className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-brand-600 dark:text-brand-300">
                        Recommended next interview
                      </p>
                      {inProgressSession ? (
                        <>
                          <h3 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-white">
                            Continue your {inProgressSession.jobRole} session
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                            {inProgressSession.experienceLevel} · {inProgressSession.difficulty} ·{" "}
                            {inProgressSession.answerCount} / {inProgressSession.questionCount} answered
                          </p>
                        </>
                      ) : (
                        <>
                          <h3 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-white">
                            {recommendedRole} ({recommendedDifficulty})
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                            {lowestScored && lowestScored.overallScore != null
                              ? `Suggested based on your ${lowestScored.overallScore.toFixed(1)} score in ${lowestScored.jobRole}${weakAreas.length > 0 ? ` and flagged areas (${weakAreas.slice(0, 2).join(", ").replace(/_/g, " ")})` : ""}.`
                              : "Targeted session pre-filled from your profile and recent practice history."}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  {inProgressSession ? (
                    <Button asChild size="md" className="shrink-0">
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
                    <Button asChild size="md" className="shrink-0">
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
              </Card>

              {/* Recent Activity */}
              <Card padding="none">
                <div className="flex flex-col gap-2 border-b border-slate-200/80 px-6 py-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                      Recent activity
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Your latest interview sessions and reports
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" asChild>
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
                      <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
                        <th className="px-6 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Level & Difficulty</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 text-right font-semibold">Score</th>
                        <th className="px-4 py-3 text-right font-semibold">Progress</th>
                        <th className="px-4 py-3 font-semibold">Completed</th>
                        <th className="px-6 py-3 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                      {recentList.map((item) => {
                        const statusInfo = getStatusBadge(item.status);
                        const scoreInfo = getScoreRating(item.overallScore);
                        return (
                          <tr
                            key={item.id}
                            className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                          >
                            <td className="px-6 py-4 font-medium text-slate-900 dark:text-white">
                              <div className="flex items-center gap-2">
                                <span>{item.jobRole}</span>
                                {item.interviewMode === "VOICE" && (
                                  <Badge variant="primary" className="text-[10px]">Voice</Badge>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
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
                            <td className="px-4 py-4 text-right tabular-nums text-slate-600 dark:text-slate-300">
                              {item.answerCount} / {item.questionCount}
                            </td>
                            <td className="px-4 py-4 text-slate-500 dark:text-slate-400">
                              {item.completedAt
                                ? new Date(item.completedAt).toLocaleDateString()
                                : "In session"}
                            </td>
                            <td className="px-6 py-4 text-right">
                              {item.status === "COMPLETED" ? (
                                <Button variant="outline" size="sm" asChild>
                                  <Link to={`/report/${item.id}`}>View report</Link>
                                </Button>
                              ) : (
                                <Button size="sm" asChild>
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
                <div className="divide-y divide-slate-200/80 dark:divide-white/10 lg:hidden">
                  {recentList.map((item) => {
                    const statusInfo = getStatusBadge(item.status);
                    return (
                      <div key={item.id} className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">{item.jobRole}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {item.experienceLevel} · {item.difficulty}
                            </p>
                          </div>
                          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                          <span className="tabular-nums">
                            Score:{" "}
                            <strong className="text-slate-900 dark:text-white">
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
                            <Button variant="outline" size="sm" asChild>
                              <Link to={`/report/${item.id}`}>View report</Link>
                            </Button>
                          ) : (
                            <Button size="sm" asChild>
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

function StatCard({
  title,
  value,
  suffix,
  subtitle,
  badge,
  icon,
}: {
  title: string;
  value: React.ReactNode;
  suffix?: string;
  subtitle?: string;
  badge?: React.ReactNode;
  icon: React.ReactNode;
}) {
  return (
    <Card padding="sm" className="flex flex-col justify-between">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-400 dark:text-slate-400">
            {title}
          </p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-mono tabular-nums text-2xl font-medium text-ink-900 dark:text-white sm:text-3xl">
              {value}
            </span>
            {suffix && (
              <span className="font-mono text-xs text-ink-400 dark:text-slate-500">{suffix}</span>
            )}
          </div>
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black/10 bg-paper-50 text-ink-700 dark:border-white/10 dark:bg-white/5 dark:text-brand-300">
          {icon}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        {subtitle && (
          <p className="truncate text-[11px] text-ink-500 dark:text-slate-400">{subtitle}</p>
        )}
        {badge}
      </div>
    </Card>
  );
}
