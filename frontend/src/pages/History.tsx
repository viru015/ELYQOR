import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { History as HistoryIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { apiListInterviews, extractMessage } from "@/hooks/useAuth";
import type { InterviewSummary } from "@/types";

export default function History() {
  const [interviews, setInterviews] = useState<InterviewSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiListInterviews()
      .then((list: any) => setInterviews(list))
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="min-h-screen flex items-center justify-center p-4">Loading history…</div>;
  if (error) return <div className="min-h-screen flex items-center justify-center p-4">{error}</div>;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Interview history</h1>
            <p className="text-slate-600 dark:text-slate-400">Review your past attempts and progress.</p>
          </div>
          <Link to="/configure">
            <Button>New interview</Button>
          </Link>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 mb-6 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-300">
            {error}
          </div>
        )}

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left pb-3 text-slate-500">Role</th>
                  <th className="text-left pb-3 text-slate-500">Level / Difficulty</th>
                  <th className="text-right pb-3 text-slate-500">Score</th>
                  <th className="text-right pb-3 text-slate-500">Progress</th>
                  <th className="text-left pb-3 text-slate-500">Date</th>
                  <th className="text-right pb-3 text-slate-500">Action</th>
                </tr>
              </thead>
              <tbody>
                {interviews.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <HistoryIcon className="h-8 w-8 mx-auto mb-3" />
                      <p>No interviews yet</p>
                    </td>
                  </tr>
                ) : (
                  interviews.map((i) => (
                    <tr key={i.id} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50/50 dark:hover:bg-slate-950/50">
                      <td className="py-3 text-slate-900 dark:text-white">{i.jobRole}</td>
                      <td className="py-3 text-slate-600 dark:text-slate-400">
                        {i.experienceLevel} / {i.difficulty}
                      </td>
                      <td className="py-3 text-right font-medium">
                        {i.overallScore == null ? "—" : i.overallScore.toFixed(1)}
                      </td>
                      <td className="py-3 text-right text-slate-600 dark:text-slate-400">
                        {i.answerCount} / {i.questionCount}
                      </td>
                      <td className="py-3 text-slate-600 dark:text-slate-400">
                        {i.completedAt ? new Date(i.completedAt).toLocaleDateString() : "—"}
                      </td>
                      <td className="py-3 text-right">
                        {i.status === "COMPLETED" ? (
                          <Link to={`/report/${i.id}`}>
                            <Button variant="outline" size="sm">View report</Button>
                          </Link>
                        ) : (
                          <Button variant="outline" size="sm" disabled>In progress</Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
