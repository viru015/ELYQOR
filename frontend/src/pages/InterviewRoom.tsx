import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Clock, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  apiGetInterview,
  apiStartInterview,
  apiSubmitAnswer,
  apiEndInterview,
  apiGetReport,
  extractMessage,
} from "@/hooks/useAuth";
import type { Interview, QuestionSummary, AnswerResponse } from "@/types";

type View = "question" | "feedback" | "completed";

export default function InterviewRoom() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const timerRef = useRef<number>(0);

  const [interview, setInterview] = useState<Interview | null>(null);
  const [question, setQuestion] = useState<QuestionSummary | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [evaluation, setEvaluation] = useState<AnswerResponse | null>(null);
  const [view, setView] = useState<View>("question");
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState("");
  const [timeLeft, setTimeLeft] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const iv = await apiGetInterview(id!);
      setInterview(iv);
      setTimeLeft(iv.durationMinutes * 60);
      if (iv.status === "CREATED") {
        const started = await apiStartInterview(id);
        setQuestion(started.firstQuestion);
        return;
      }
      if (iv.status === "COMPLETED") {
        navigate(`/completion/${id!}`, { replace: true });
        return;
      }
      // Active: resume from the first unanswered question via the report.
      const report = await apiGetReport(id);
      const next = report.questions.find((q: any) => !q.answerText);
      if (next) {
        setQuestion({
          id: next.questionId,
          questionText: next.questionText,
          questionType: next.questionType,
          orderIndex: next.orderIndex ?? 0,
          isFollowUp: next.followUp,
        });
      } else {
        await apiEndInterview(id!);
        navigate(`/completion/${id!}`, { replace: true });
      }
    } catch (err) {
      setError(extractMessage(err));
    }
  }, [id, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  // Timer
  useEffect(() => {
    if (view !== "question" || timeLeft <= 0 || !interview) return;
    timerRef.current = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [view, timeLeft, interview]);

  useEffect(() => {
    if (timeLeft === 0 && view === "question" && interview) {
      handleEndInterview();
    }
  }, [timeLeft, view, interview]);

  const mm = Math.floor(timeLeft / 60);
  const ss = timeLeft % 60;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question || !interview) return;
    setError("");
    setEvaluating(true);
    try {
      const result = await apiSubmitAnswer(id!, question!.id, answerText);
      setEvaluation(result.answer);
      if (result.interviewCompleted || !result.nextQuestion) {
        setView("completed");
      } else {
        setQuestion(result.nextQuestion);
        setAnswerText("");
        setView("feedback");
      }
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setEvaluating(false);
    }
  };

  const handleContinue = () => {
    setEvaluation(null);
    setView("question");
  };

  const handleEndInterview = async () => {
    clearInterval(timerRef.current);
    try {
      await apiEndInterview(id!);
      navigate(`/completion/${id!}`, { replace: true });
    } catch (err) {
      setError(extractMessage(err));
    }
  };

  if (!interview) return <div className="min-h-screen flex items-center justify-center p-4">{error || <Loader2 className="h-6 w-6 animate-spin" />}</div>;

  const total = interview.maxQuestions;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <nav className="border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        <div className="px-6 mx-auto max-w-4xl h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-500" />
            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {interview.jobRole} · {interview.difficulty}
            </span>
            <Button variant="outline" size="sm" onClick={handleEndInterview}>
              End interview
            </Button>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-4xl px-6 py-8">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 mb-6 dark:border-red-900/30 dark:bg-red-900/20 dark:text-red-300">
            <AlertCircle className="mr-2 h-4 w-4" /> {error}
          </div>
        )}

        {view === "completed" && (
          <Card className="text-center py-16">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Interview complete</h2>
            <p className="text-slate-600 dark:text-slate-400 mb-6">
              Your interview has been saved. View your detailed report below.
            </p>
            <Button onClick={() => (window.location.href = `/report/${id}`)}>
                  View report
                </Button>
          </Card>
        )}

        {view === "feedback" && evaluation && (
          <Card>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-slate-500">Evaluation</span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {evaluation.aiScore != null ? evaluation.aiScore.toFixed(1) + "/100" : "—"}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
                {evaluation.aiFeedback}
              </p>
              <div className="grid gap-3 md:grid-cols-2 text-sm">
                                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                  <p className="text-xs font-semibold text-green-700 dark:text-green-400 mb-1">Strengths</p>
                  <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-1">
                    {(evaluation.strengths || []).map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">Weaknesses</p>
                  <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-1">
                    {(evaluation.weaknesses || []).map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              </div>
              {(evaluation.missingConcepts || []).length > 0 && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">Missing concepts</p>
                  <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-400 space-y-1">
                    {(evaluation.missingConcepts || []).map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              )}
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                <p className="text-xs font-semibold text-slate-500 mb-1">Suggested improvement</p>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {(evaluation.improvements || [])[0] || evaluation.betterExample || "Keep practicing!"}
                </p>
              </div>
            </div>
            <div className="px-6 py-4">
              <Button onClick={handleContinue} className="w-full">
                {evaluation.followUpRecommended ? "Answer follow-up" : "Next question"}
              </Button>
            </div>
          </Card>
        )}

        {view === "question" && question && (
          <Card>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-medium text-slate-500">
                  Question {question.orderIndex} of {total}{question.isFollowUp ? " · Follow-up" : ""}
                </span>
                <span className="text-xs font-medium rounded-full border border-slate-200 px-2 py-0.5 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  {question.questionType}
                </span>
              </div>
              <p className="text-lg text-slate-900 dark:text-white leading-relaxed mb-6">
                {question.questionText}
              </p>
              <form onSubmit={handleSubmit} className="space-y-3">
                <textarea
                  className="flex w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  rows={6}
                  placeholder="Type your answer here…"
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  required
                />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    {answerText.length} characters
                  </span>
                  <Button type="submit" disabled={evaluating}>
                    {evaluating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Submit answer"}
                  </Button>
                </div>
              </form>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
