
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { BarChart3, Clock, TrendingUp, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { apiGetDashboard, extractMessage, useAuth } from "@/hooks/useAuth";

type Period = { period: string; averageScore: number; interviewCount: number };

export default function Dashboard() {
  const { user, loading } = useAuth();
  const [data, setData] = useState<{
    totalInterviews: number;
    averageScore: number | null;
    recentInterviews: any[];
    progressOverTime: Period[];
    weakSkillAreas: string[];
    recommendedImprovements: string[];
  } | null>(null);
  const [error, setError] = useState("");
  const [dataLoading, setDataLoading] = useState(true);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
          <p className="text-sm text-slate-600 dark:text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  useEffect(() => {
    apiGetDashboard()
      .then((d: any) => setData(d))
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setDataLoading(false));
  }, []);

  if (dataLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-600" />
          <p className="text-sm text-slate-600 dark:text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="max-w-md mx-auto">
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-300">
            {error}
          </div>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 btn btn-primary"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const empty = !data || data.totalInterviews === 0;
  const avg = data!.averageScore == null ? "—" : data!.averageScore.toFixed(1);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Dashboard</h1>
            <p className="text-slate-600 dark:text-slate-400">Track your interview progress over time.</p>
          </div>
          <Link to="/configure" className="mt-4 md:mt-0">
            <Button>New interview</Button>
          </Link>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 mb-6 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
          <StatCard title="Interviews completed" value={data!.totalInterviews} icon={<BarChart3 />} />
          <StatCard title="Average score" value={avg} icon={<TrendingUp />} />
          <StatCard title="Weak areas" value={data!.weakSkillAreas.length} icon={<AlertTriangle />} />
          <StatCard title="Recommendations" value={data!.recommendedImprovements.length} icon={<Clock />} />
        </div>

        {empty ? (
          <Card className="text-center py-20">
            <p className="text-slate-600 dark:text-slate-400 mb-6">No interviews yet</p>
            <Link to="/configure">
              <Button>Configure your first interview</Button>
            </Link>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Score progress</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  {data!.progressOverTime.map((p) => (
                    <div key={p.period} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900/50">
                      <p className="text-xs text-slate-500 dark:text-slate-400">{p.period}</p>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white">{p.averageScore.toFixed(1)}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{p.interviewCount} interview{p.interviewCount === 1 ? "" : "s"}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="grid md:grid-cols-3 gap-8">
              <Card className="col-span-2 md:col-span-2">
                <CardHeader>
                  <CardTitle>Recent interviews</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-700">
                          <th className="text-left pb-2 text-slate-500">Role</th>
                          <th className="text-left pb-2 text-slate-500">Level / Difficulty</th>
                          <th className="text-right pb-2 text-slate-500">Score</th>
                          <th className="text-right pb-2 text-slate-500">Q&A</th>
                          <th className="text-left pb-2 text-slate-500">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data!.recentInterviews.map((i: any) => (
                          <tr key={i.id} className="border-b border-slate-100 dark:border-slate-800/50">
                            <td className="py-3 text-slate-900 dark:text-white">{i.jobRole}</td>
                            <td className="py-3 text-slate-600 dark:text-slate-400">{i.experienceLevel} / {i.difficulty}</td>
                            <td className="py-3 text-right font-medium">{i.overallScore == null ? "—" : i.overallScore.toFixed(1)}</td>
                            <td className="py-3 text-right text-slate-600 dark:text-slate-400">{i.answerCount} / {i.questionCount}</td>
                            <td className="py-3 text-slate-600 dark:text-slate-400">{i.completedAt ? new Date(i.completedAt).toLocaleDateString() : "—"}</td>
                          </tr>
                        ))}
                        {!data!.recentInterviews.length && (
                          <tr><td colSpan={5} className="py-8 text-center text-slate-500">No completed interviews yet.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              <Card className="md:col-span-1">
                <CardHeader>
                  <CardTitle>Focus areas</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Weak skill areas</h3>
                    <div className="flex flex-wrap gap-2">
                      {data!.weakSkillAreas.map((a: string) => (
                        <span key={a} className="rounded-full border border-slate-200 bg-amber-50 px-2.5 py-0.5 text-xs text-amber-800 dark:border-amber-900/30 dark:bg-amber-900/20 dark:text-amber-200">
                          {a}
                        </span>
                      ))}
                      {!data!.weakSkillAreas.length && <span className="text-xs text-slate-500">None yet</span>}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Recommended improvements</h3>
                    <ul className="list-disc list-inside text-sm text-slate-600 dark:text-slate-400 space-y-1">
                      {data!.recommendedImprovements.map((r: string, i: number) => (
                        <li key={i}>{r}</li>
                      ))}
                      {!data!.recommendedImprovements.length && (
                        <li className="text-slate-500">Complete interviews to get recommendations.</li>
                      )}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value, icon }: { title: string; value: React.ReactNode; icon: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{title}</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-900/20 flex items-center justify-center text-brand-600 dark:text-brand-400">
          {icon}
        </div>
      </div>
    </Card>
  );
}
