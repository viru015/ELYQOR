import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { apiGetReport, extractMessage } from "@/hooks/useAuth";
import type { QuestionReport } from "@/types";

export default function Report() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    apiGetReport(id)
      .then((r: any) => setReport(r))
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="min-h-screen flex items-center justify-center p-4">Loading report…</div>;
  if (error) return <div className="min-h-screen flex items-center justify-center p-4">{error}</div>;
  if (!report) return null;

  const score = report.overallScore == null ? "—" : report.overallScore.toFixed(1);
  const answered = report.answeredQuestions;
  const total = report.totalQuestions;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6 flex items-center gap-2">
          <Button variant="outline" size="sm" asChild onClick={() => navigate("/dashboard")}>
            <ChevronLeft className="mr-2 h-4 w-4" /> Back to dashboard
          </Button>
        </div>

        <Card className="mb-6">
          <div className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Interview report
                </h2>
                <p className="text-slate-600 dark:text-slate-400">
                  {report.jobRole} · {report.experienceLevel} · {report.difficulty}
                </p>
              </div>
              <div className="flex items-center justify-end gap-4">
                <div className="text-right">
                  <p className="text-xs text-slate-500">Overall score</p>
                  <p className="text-4xl font-bold text-brand-600 dark:text-brand-400">{score} / 100</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Questions answered</p>
                  <p className="text-xl font-semibold text-slate-900 dark:text-white">
                    {answered} / {total}
                  </p>
                </div>
              </div>
            </div>

            {(report.weakAreas || []).length > 0 && (
              <div className="flex flex-wrap gap-2 mb-6">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 block">Weak areas</span>
                {(report.weakAreas as string[]).map((a, i) => (
                  <span key={i} className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    {a}
                  </span>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card>
          <div className="p-6">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Question-by-question breakdown
            </h3>
            <div className="space-y-4">
              {(report.questions || []).map((q: QuestionReport, i: number) => (
                <Card key={q.questionId} className="p-4 border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-slate-500">
                      Q{i + 1} · {q.questionType}
                    </span>
                    {q.score != null ? (
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {q.score.toFixed(1)} / 100
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Not answered</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-900 dark:text-white mb-2">{q.questionText}</p>
                  {(q.answerText || q.score != null) && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 mb-3 dark:border-slate-700 dark:bg-slate-900/40">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Your answer</p>
                      <p className="text-sm text-slate-700 dark:text-slate-300">{q.answerText}</p>
                    </div>
                  )}
                  {(q.feedback || q.strengths?.length || q.improvements?.length) && (
                    <div className="space-y-2">
                      {q.feedback && (
                        <p className="text-sm text-slate-600 dark:text-slate-300">{q.feedback}</p>
                      )}
                      <div className="flex gap-4 text-xs">
                        <div>
                          <p className="font-semibold text-green-700 dark:text-green-400 mb-1">Strengths</p>
                          <ul className="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-0.5">
                            {(q.strengths || []).map((s, j) => <li key={j}>{s}</li>)}
                          </ul>
                        </div>
                        <div>
                          <p className="font-semibold text-amber-700 dark:text-amber-400 mb-1">Improvements</p>
                          <ul className="list-disc list-inside text-slate-600 dark:text-slate-400 space-y-0.5">
                            {(q.improvements || []).map((s, j) => <li key={j}>{s}</li>)}
                          </ul>
                        </div>
                      </div>
                      {q.betterExample && (
                        <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">Better example</p>
                          <p className="text-sm text-slate-600 dark:text-slate-300">{q.betterExample}</p>
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
