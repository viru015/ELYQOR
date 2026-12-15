import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowDownRight, GitCompare, History as HistoryIcon, PlusCircle, Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Input";
import { Badge, getScoreRating, getStatusBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/States";
import { Spinner } from "@/components/ui/Spinner";
import { getCachedData, setCachedData } from "@/lib/swrCache";
import { apiListInterviews, extractMessage } from "@/hooks/useAuth";
import type { InterviewSummary } from "@/types";

const PAGE_SIZE = 10;

export default function History() {
  const cachedInterviews = getCachedData<InterviewSummary[]>("interviews");
  const [interviews, setInterviews] = useState<InterviewSummary[]>(cachedInterviews ?? []);
  const [loading, setLoading] = useState(!cachedInterviews);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [compareFirstId, setCompareFirstId] = useState("");
  const [compareSecondId, setCompareSecondId] = useState("");

  const loadHistory = useCallback(async () => {
    if (!getCachedData("interviews")) setLoading(true);
    setError("");
    try {
      const list = await apiListInterviews();
      const normalized = Array.isArray(list) ? list : [];
      setInterviews(normalized);
      setCachedData("interviews", normalized);
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const roleOptions = useMemo(() => {
    const roles = Array.from(new Set(interviews.map((i) => i.jobRole).filter(Boolean)));
    return [
      { label: "All roles", value: "ALL" },
      ...roles.map((r) => ({ label: r, value: r })),
    ];
  }, [interviews]);

  const scoredCompleted = useMemo(
    () => interviews.filter((i) => i.status === "COMPLETED" && i.overallScore != null),
    [interviews],
  );

  useEffect(() => {
    if (scoredCompleted.length >= 2) {
      setCompareFirstId((prev) => prev || scoredCompleted[0]!.id);
      setCompareSecondId((prev) => prev || scoredCompleted[1]!.id);
    }
  }, [scoredCompleted]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews.filter((item) => {
      const matchesQuery =
        !q ||
        item.jobRole.toLowerCase().includes(q) ||
        item.experienceLevel.toLowerCase().includes(q);
      const matchesRole = roleFilter === "ALL" || item.jobRole === roleFilter;
      const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;
      const matchesDifficulty =
        difficultyFilter === "ALL" ||
        item.difficulty.toLowerCase() === difficultyFilter.toLowerCase();
      const matchesMode =
        modeFilter === "ALL" || (item.interviewMode || "TEXT").toUpperCase() === modeFilter;
      return matchesQuery && matchesRole && matchesStatus && matchesDifficulty && matchesMode;
    });
  }, [interviews, search, roleFilter, statusFilter, difficultyFilter, modeFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, statusFilter, difficultyFilter, modeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pagedItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const compareFirst = scoredCompleted.find((i) => i.id === compareFirstId) ?? scoredCompleted[0] ?? null;
  const compareSecond = scoredCompleted.find((i) => i.id === compareSecondId) ?? scoredCompleted[1] ?? null;
  const scoreDelta =
    compareFirst && compareSecond && compareFirst.overallScore != null && compareSecond.overallScore != null
      ? Number((compareFirst.overallScore - compareSecond.overallScore).toFixed(1))
      : null;

  return (
    <AppShell>
      <section className="mb-8 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-400">
              SESSION ARCHIVE
            </p>
            <h1 className="mt-1.5 text-3xl font-medium tracking-[-0.03em] text-ink-950 dark:text-white sm:text-4xl">
              Interview history
            </h1>
            <p className="mt-1.5 text-sm text-ink-500 dark:text-slate-400">
              Review past attempts, inspect detailed AI reports, or resume in-progress sessions.
            </p>
          </div>
          <Button
            asChild
            size="lg"
            className="rounded-full bg-[#111111] px-6 text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90"
          >
            <Link to="/configure">
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              New interview
            </Link>
          </Button>
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={loadHistory} className="mb-6" />}

      {loading ? (
        <div className="space-y-4" role="status" aria-live="polite">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-black/10 bg-white/50 px-4 py-2 text-xs font-medium text-ink-700 backdrop-blur-md dark:border-white/15 dark:bg-navy-900/50 dark:text-slate-200">
            <Spinner size="xs" className="text-[#2563EB]" />
            <span>Loading interview history...</span>
          </div>
          <div className="overflow-hidden rounded-2xl border border-black/10 bg-white/45 backdrop-blur-md dark:border-white/15 dark:bg-navy-900/45">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-4 border-b border-black/10 px-6 py-4 last:border-b-0 dark:border-white/10"
              >
                <div className="space-y-2">
                  <Skeleton className="h-4 w-44 rounded-md" />
                  <Skeleton className="h-3 w-28 rounded-md" />
                </div>
                <Skeleton className="h-8 w-24 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      ) : interviews.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon className="h-6 w-6" />}
          title="No interviews yet"
          description="Your completed and active mock interviews will appear here once you start your first session."
          action={
            <Button asChild>
              <Link to="/configure">Start your first interview</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {scoredCompleted.length >= 2 && compareFirst && compareSecond && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <GitCompare className="h-4 w-4 text-brand-500" aria-hidden="true" />
                      Performance comparison
                    </CardTitle>
                    <CardDescription>
                      Compare any two completed sessions by score, difficulty, and coverage
                    </CardDescription>
                  </div>
                  {scoreDelta !== null && (
                    <Badge variant={scoreDelta > 0 ? "success" : scoreDelta < 0 ? "warning" : "neutral"}>
                      {scoreDelta > 0 ? (
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      ) : scoreDelta < 0 ? (
                        <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                      ) : null}
                      {scoreDelta > 0 ? `+${scoreDelta} pts` : `${scoreDelta} pts`} difference
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/[0.02]">
                  <Select
                    aria-label="Compare primary session"
                    value={compareFirst.id}
                    onChange={(e) => setCompareFirstId(e.target.value)}
                    options={scoredCompleted.map((s) => ({
                      label: `${s.jobRole} · ${s.difficulty} (${s.overallScore?.toFixed(1) ?? "—"})`,
                      value: s.id,
                    }))}
                  />
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      {compareFirst.experienceLevel} ·{" "}
                      {compareFirst.completedAt ? new Date(compareFirst.completedAt).toLocaleDateString() : "Completed"}
                    </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {compareFirst.overallScore?.toFixed(1)} / 100
                    </span>
                  </div>
                </div>
                <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/[0.02]">
                  <Select
                    aria-label="Compare baseline session"
                    value={compareSecond.id}
                    onChange={(e) => setCompareSecondId(e.target.value)}
                    options={scoredCompleted.map((s) => ({
                      label: `${s.jobRole} · ${s.difficulty} (${s.overallScore?.toFixed(1) ?? "—"})`,
                      value: s.id,
                    }))}
                  />
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      {compareSecond.experienceLevel} ·{" "}
                      {compareSecond.completedAt ? new Date(compareSecond.completedAt).toLocaleDateString() : "Completed"}
                    </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {compareSecond.overallScore?.toFixed(1)} / 100
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card padding="none">
            {/* Genia-inspired table toolbar */}
            <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 dark:border-white/10 lg:flex-row lg:items-center lg:justify-between sm:px-6">
              <div className="w-full lg:max-w-xs">
                <Input
                  placeholder="Search role or level..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  icon={<Search className="h-4 w-4" />}
                  aria-label="Search interview history"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:flex-1 lg:max-w-2xl">
                <Select
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  options={roleOptions}
                />
                <Select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  options={[
                    { label: "All statuses", value: "ALL" },
                    { label: "Completed", value: "COMPLETED" },
                    { label: "In Progress", value: "ACTIVE" },
                    { label: "Ready to Start", value: "CREATED" },
                  ]}
                />
                <Select
                  aria-label="Filter by difficulty"
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value)}
                  options={[
                    { label: "All difficulties", value: "ALL" },
                    { label: "Easy", value: "Easy" },
                    { label: "Medium", value: "Medium" },
                    { label: "Hard", value: "Hard" },
                  ]}
                />
                <Select
                  aria-label="Filter by mode"
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value)}
                  options={[
                    { label: "All modes", value: "ALL" },
                    { label: "Text", value: "TEXT" },
                    { label: "Voice", value: "VOICE" },
                  ]}
                />
              </div>
            </div>

          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No interviews match your current filters.
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
                      <th className="px-6 py-3 font-semibold">Role</th>
                      <th className="px-4 py-3 font-semibold">Level</th>
                      <th className="px-4 py-3 font-semibold">Difficulty</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Score</th>
                      <th className="px-4 py-3 text-right font-semibold">Q&A</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-6 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {pagedItems.map((item) => {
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
                            {item.experienceLevel}
                          </td>
                          <td className="px-4 py-4 text-slate-600 dark:text-slate-300">
                            {item.difficulty}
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
                              : "—"}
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

              {/* Mobile / tablet card layout */}
              <div className="divide-y divide-slate-200/80 dark:divide-white/10 lg:hidden">
                {pagedItems.map((item) => {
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
                          {item.answerCount} / {item.questionCount} answered
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-400">
                          {item.completedAt
                            ? new Date(item.completedAt).toLocaleDateString()
                            : "In progress"}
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
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-200/80 px-4 py-3 text-xs text-slate-600 dark:border-white/10 dark:text-slate-300 sm:px-6">
                  <span>
                    Page {page} of {totalPages} ({filtered.length} sessions)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      </div>
      )}
    </AppShell>
  );
}
