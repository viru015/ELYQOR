import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { History as HistoryIcon, PlusCircle, Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select } from "@/components/ui/Input";
import { Badge, getScoreRating, getStatusBadge } from "@/components/ui/Badge";
import { EmptyState, ErrorBanner, Skeleton } from "@/components/ui/States";
import { apiListInterviews, extractMessage } from "@/hooks/useAuth";
import type { InterviewSummary } from "@/types";

export default function History() {
  const [interviews, setInterviews] = useState<InterviewSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState("ALL");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await apiListInterviews();
      setInterviews(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews.filter((item) => {
      const matchesQuery =
        !q ||
        item.jobRole.toLowerCase().includes(q) ||
        item.experienceLevel.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;
      const matchesDifficulty =
        difficultyFilter === "ALL" ||
        item.difficulty.toLowerCase() === difficultyFilter.toLowerCase();
      return matchesQuery && matchesStatus && matchesDifficulty;
    });
  }, [interviews, search, statusFilter, difficultyFilter]);

  return (
    <AppShell>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
            Interview history
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review past attempts, inspect detailed AI reports, or resume in-progress sessions.
          </p>
        </div>
        <Button asChild size="lg">
          <Link to="/configure">
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            New interview
          </Link>
        </Button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadHistory} className="mb-6" />}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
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
        <Card padding="none">
          {/* Genia-inspired table toolbar */}
          <div className="flex flex-col gap-3 border-b border-slate-200/80 p-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="w-full sm:max-w-xs">
              <Input
                placeholder="Search role or level..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                icon={<Search className="h-4 w-4" />}
                aria-label="Search interview history"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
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
                className="sm:w-40"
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
                className="sm:w-36"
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
                    {filtered.map((item) => {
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
                {filtered.map((item) => {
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
            </>
          )}
        </Card>
      )}
    </AppShell>
  );
}
