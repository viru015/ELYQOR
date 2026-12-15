import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  MessageSquare,
  Send,
  Sparkles,
} from "lucide-react";
import { BrandMark, ThemeToggle } from "@/components/layout/Navbar";
import { LocalCameraPreview } from "@/components/media/LocalCameraPreview";
import { Button, cn } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { TextArea } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/Progress";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Spinner } from "@/components/ui/Spinner";
import { ErrorBanner, PageLoader } from "@/components/ui/States";
import { EvaluationPanel } from "@/components/evaluation/EvaluationPanel";
import { useToast } from "@/components/ui/Toast";
import { useLocalCamera } from "@/hooks/useLocalCamera";
import {
  apiEndInterview,
  apiGetInterview,
  apiGetReport,
  apiStartInterview,
  apiSubmitAnswer,
  extractMessage,
} from "@/hooks/useAuth";
import {
  isQuestionFollowUp,
  type AnswerResponse,
  type Interview,
  type QuestionSummary,
} from "@/types";

type View = "question" | "feedback";

type AnsweredHistoryItem = {
  questionId: string;
  questionText: string;
  questionType: string;
  orderIndex: number;
  answerText?: string | null;
  score?: number | null;
  evaluationStatus: string;
  evaluation?: AnswerResponse | null;
};

type LocationState = {
  initialInterview?: Interview;
  initialQuestion?: QuestionSummary;
} | null;

const MAX_ANSWER_LENGTH = 5000;

export default function InterviewRoom() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const initialState = (location.state as LocationState) ?? null;

  const [interview, setInterview] = useState<Interview | null>(initialState?.initialInterview ?? null);
  const [question, setQuestion] = useState<QuestionSummary | null>(initialState?.initialQuestion ?? null);
  const [nextQuestion, setNextQuestion] = useState<QuestionSummary | null>(null);
  const [interviewCompleted, setInterviewCompleted] = useState(false);

  const [answerText, setAnswerText] = useState("");
  const [validationError, setValidationError] = useState("");
  const [evaluation, setEvaluation] = useState<AnswerResponse | null>(null);
  const [answeredItems, setAnsweredItems] = useState<AnsweredHistoryItem[]>([]);

  const [view, setView] = useState<View>("question");
  const [loading, setLoading] = useState(!initialState?.initialInterview);
  const [evaluating, setEvaluating] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [ending, setEnding] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [expandedLogIdx, setExpandedLogIdx] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [timeLeft, setTimeLeft] = useState<number>(() =>
    initialState?.initialInterview ? initialState.initialInterview.durationMinutes * 60 : 0,
  );
  const [timerInitialized, setTimerInitialized] = useState(Boolean(initialState?.initialInterview));

  const submittingRef = useRef(false);
  const advancingRef = useRef(false);
  const endingRef = useRef(false);
  const timerEndedRef = useRef(false);
  const camera = useLocalCamera({ autoStart: true });

  const loadSession = useCallback(async () => {
    if (!id) return;
    setError("");
    if (!initialState?.initialInterview) {
      setLoading(true);
    }
    try {
      const iv = await apiGetInterview(id);
      setInterview(iv);
      if (!timerInitialized) {
        setTimeLeft(iv.durationMinutes * 60);
        setTimerInitialized(true);
      }

      if (iv.status === "COMPLETED") {
        navigate(`/completion/${id}`, { replace: true });
        return;
      }

      if (iv.status === "CREATED") {
        const started = await apiStartInterview(id);
        setInterview(started.interview);
        setQuestion(started.firstQuestion);
        return;
      }

      // ACTIVE session: if we didn't just receive initialQuestion, recover progress from report
      if (!initialState?.initialQuestion) {
        const report = await apiGetReport(id);
        const completed = (report.questions || [])
          .filter((q) => q.answerText != null)
          .map((q) => ({
            questionId: q.questionId,
            questionText: q.questionText,
            questionType: q.questionType,
            orderIndex: q.orderIndex,
            answerText: q.answerText,
            score: q.score,
            evaluationStatus: q.evaluationStatus ?? (q.score != null ? "COMPLETED" : "FAILED"),
          }));
        setAnsweredItems(completed);

        const nextUnanswered = (report.questions || []).find((q) => !q.answerText);
        if (nextUnanswered) {
          setQuestion({
            id: nextUnanswered.questionId,
            questionText: nextUnanswered.questionText,
            questionType: nextUnanswered.questionType,
            orderIndex: nextUnanswered.orderIndex ?? completed.length + 1,
            followUp: nextUnanswered.followUp,
          });
        } else {
          await apiEndInterview(id);
          navigate(`/completion/${id}`, { replace: true });
        }
      }
    } catch (err) {
      setError(extractMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, initialState?.initialInterview, initialState?.initialQuestion, navigate, timerInitialized]);

  useEffect(() => {
    loadSession();
    // Only run when session id changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleEndInterview = useCallback(async () => {
    if (!id || endingRef.current || ending) return;
    endingRef.current = true;
    setEnding(true);
    setError("");
    try {
      await apiEndInterview(id);
      camera.stopCamera();
      setConfirmEndOpen(false);
      navigate(`/completion/${id}`, { replace: true });
    } catch (err) {
      setError(extractMessage(err));
      endingRef.current = false;
      setEnding(false);
    }
  }, [camera, ending, id, navigate]);

  // Countdown timer: runs once per second while in question view
  useEffect(() => {
    if (!timerInitialized || view !== "question" || !interview) return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerInitialized, view, interview]);

  useEffect(() => {
    if (
      timerInitialized &&
      timeLeft === 0 &&
      view === "question" &&
      interview &&
      !evaluating &&
      !timerEndedRef.current
    ) {
      timerEndedRef.current = true;
      toast({
        type: "info",
        title: "Time expired",
        description: "Finalizing your interview session.",
      });
      handleEndInterview();
    }
  }, [timerInitialized, timeLeft, view, interview, evaluating, handleEndInterview, toast]);

  const submitAnswer = async () => {
    if (!id || !question || !interview) return;
    if (submittingRef.current || evaluating) return;

    const trimmed = answerText.trim();
    if (!trimmed) {
      setValidationError("Please write an answer before submitting.");
      return;
    }

    setValidationError("");
    setError("");
    submittingRef.current = true;
    setEvaluating(true);

    try {
      const result = await apiSubmitAnswer(id, question.id, answerText);
      const evalFailedMidSession =
        result.answer.evaluationStatus === "FAILED" &&
        !result.nextQuestion &&
        !result.interviewCompleted &&
        answeredItems.length + 1 < interview.maxQuestions;
      setEvaluation(result.answer);
      setNextQuestion(result.nextQuestion);
      setInterviewCompleted(
        Boolean(result.interviewCompleted || (!result.nextQuestion && !evalFailedMidSession)),
      );
      setAnsweredItems((prev) => [
        ...prev,
        {
          questionId: question.id,
          questionText: question.questionText,
          questionType: question.questionType,
          orderIndex: question.orderIndex,
          answerText: result.answer.answerText,
          score: result.answer.aiScore,
          evaluationStatus: result.answer.evaluationStatus,
          evaluation: result.answer,
        },
      ]);
      setView("feedback");
    } catch (err) {
      // Preserve answerText on failure so the user never loses their work
      setError(extractMessage(err));
    } finally {
      submittingRef.current = false;
      setEvaluating(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitAnswer();
  };

  const handleContinue = async () => {
    if (advancingRef.current || advancing) return;
    if (interviewCompleted) {
      advancingRef.current = true;
      setAdvancing(true);
      camera.stopCamera();
      navigate(`/completion/${id}`, { replace: true });
      return;
    }
    if (nextQuestion) {
      setQuestion(nextQuestion);
      setNextQuestion(null);
      setEvaluation(null);
      setAnswerText("");
      setValidationError("");
      setError("");
      setView("question");
      return;
    }
    if (!id) return;
    advancingRef.current = true;
    setAdvancing(true);
    try {
      const report = await apiGetReport(id);
      const answeredIds = new Set(answeredItems.map((item) => item.questionId));
      const nextUnanswered = (report.questions || []).find(
        (q) => !q.answerText && !answeredIds.has(q.questionId),
      );
      if (nextUnanswered) {
        setQuestion({
          id: nextUnanswered.questionId,
          questionText: nextUnanswered.questionText,
          questionType: nextUnanswered.questionType,
          orderIndex: nextUnanswered.orderIndex ?? answeredItems.length + 1,
          followUp: nextUnanswered.followUp,
        });
        setNextQuestion(null);
        setEvaluation(null);
        setAnswerText("");
        setValidationError("");
        setError("");
        setView("question");
        advancingRef.current = false;
        setAdvancing(false);
        return;
      }
    } catch {
      // Fall through to completion if session report recovery fails
    }
    camera.stopCamera();
    navigate(`/completion/${id}`, { replace: true });
  };

  const mm = Math.floor(timeLeft / 60);
  const ss = timeLeft % 60;
  const isLowTime = timerInitialized && timeLeft > 0 && timeLeft <= 120;

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--mm-bg)]">
        <PageLoader message="Preparing your interview room..." />
      </div>
    );
  }

  if (!interview) {
    return (
      <div className="min-h-screen bg-[var(--mm-bg)] px-4 py-12">
        <div className="mx-auto max-w-lg space-y-4">
          <ErrorBanner
            title="Could not load interview"
            message={error || "Interview session not found."}
            onRetry={loadSession}
          />
          <Button variant="outline" asChild>
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const totalQuestions = interview.maxQuestions;
  const currentStep = question?.orderIndex ?? answeredItems.length + 1;
  const isFollowUp = isQuestionFollowUp(question);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--mm-bg)] text-[var(--mm-text)]">
      {/* Focused Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#111111] text-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <Link to="/dashboard" className="shrink-0" aria-label="Return to dashboard">
              <BrandMark size="sm" tone="light" />
            </Link>
            <div className="hidden h-5 w-px bg-white/15 sm:block" aria-hidden="true" />
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-semibold text-white">{interview.jobRole}</p>
              <p className="text-[11px] text-slate-300">
                {interview.experienceLevel} · {interview.difficulty}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums",
                isLowTime
                  ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                  : "border-white/15 bg-white/5 text-slate-100",
              )}
              aria-label="Remaining session time"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
              </span>
            </div>

            <ThemeToggle tone="light" />

            <Button
              variant="dangerOutline"
              size="sm"
              onClick={() => setConfirmEndOpen(true)}
              disabled={evaluating || ending}
              className="rounded-full border-red-400/40 bg-red-500/10 px-4 text-red-200 hover:bg-red-500/20 hover:text-white"
            >
              End interview
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Mobile role summary */}
        <div className="mb-4 flex items-center justify-between gap-2 sm:hidden">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{interview.jobRole}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {interview.experienceLevel} · {interview.difficulty}
            </p>
          </div>
          <Badge variant="primary" className="tabular-nums">
            Q{currentStep} / {totalQuestions}
          </Badge>
        </div>

        {error && <ErrorBanner message={error} className="mb-6" />}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Primary Question / Feedback Workspace */}
          <div className="space-y-6 lg:col-span-8">
            {view === "question" && question && (
              <Card padding="lg">
                <div className="mb-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Question {currentStep} of {totalQuestions}
                      </span>
                      {isFollowUp && <Badge variant="primary">Follow-up</Badge>}
                    </div>
                    <Badge variant="neutral" className="capitalize">
                      {question.questionType.replace(/_/g, " ")}
                    </Badge>
                  </div>
                  <ProgressBar
                    value={currentStep}
                    max={totalQuestions}
                    label={`Question ${currentStep} of ${totalQuestions}`}
                  />
                </div>

                <div className="mb-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="text-base font-medium leading-relaxed text-slate-900 dark:text-white sm:text-lg">
                    {question.questionText}
                  </p>
                </div>

                <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
                  <TextArea
                    label="Your response"
                    id="answerEditor"
                    rows={8}
                    maxLength={MAX_ANSWER_LENGTH}
                    showCount
                    placeholder="Structure your answer clearly. For behavioral prompts, include context, actions, and measurable outcomes."
                    value={answerText}
                    disabled={evaluating}
                    error={validationError}
                    onChange={(e) => {
                      setAnswerText(e.target.value);
                      if (validationError) setValidationError("");
                    }}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        submitAnswer();
                      }
                    }}
                    required
                  />

                  <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Press <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-white/20">Ctrl</kbd> +{" "}
                      <kbd className="rounded border border-slate-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-white/20">Enter</kbd> to submit
                    </p>
                    <Button type="submit" loading={evaluating} size="lg" className="w-full sm:w-auto">
                      {evaluating ? (
                        "Evaluating answer..."
                      ) : (
                        <>
                          <Send className="h-4 w-4" aria-hidden="true" />
                          Submit answer
                        </>
                      )}
                    </Button>
                  </div>
                </form>

                {evaluating && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mt-5 flex items-center gap-3 rounded-xl border border-brand-200/80 bg-brand-50/60 px-4 py-3 text-xs font-medium text-brand-700 dark:border-brand-400/25 dark:bg-brand-500/15 dark:text-brand-200"
                  >
                    <Spinner size="sm" />
                    <span>
                      Saving your answer and running AI evaluation. Please wait before moving on...
                    </span>
                  </div>
                )}
              </Card>
            )}

            {view === "feedback" && evaluation && (
              <Card padding="lg" className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-white/10">
                  <div>
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-brand-500" aria-hidden="true" />
                      <span className="text-xs font-semibold uppercase tracking-wider text-brand-500 dark:text-brand-300">
                        Evaluation Feedback
                      </span>
                    </div>
                    <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                      Question {question?.orderIndex ?? answeredItems.length} Assessment
                    </h2>
                  </div>
                  {isQuestionFollowUp(nextQuestion) && (
                    <Badge variant="primary">Follow-up queued</Badge>
                  )}
                </div>

                {question && (
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-white/[0.02]">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Prompt & your answer
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                      {question.questionText}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {evaluation.answerText}
                    </p>
                  </div>
                )}

                <EvaluationPanel
                  provisional
                  data={{
                    score: evaluation.aiScore,
                    feedback: evaluation.aiFeedback,
                    strengths: evaluation.strengths,
                    weaknesses: evaluation.weaknesses,
                    missingConcepts: evaluation.missingConcepts,
                    improvements: evaluation.improvements,
                    betterExample: evaluation.betterExample,
                    evaluationStatus: evaluation.evaluationStatus,
                    criteria: evaluation.criteria,
                  }}
                />

                <div className="flex flex-col gap-3 border-t border-slate-200/80 pt-5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {interviewCompleted
                      ? "All questions in this session are complete."
                      : isQuestionFollowUp(nextQuestion)
                        ? "The AI interviewer prepared a contextual follow-up question."
                        : "Ready for the next question in your session."}
                  </p>
                  <Button
                    onClick={handleContinue}
                    loading={advancing}
                    size="lg"
                    className="w-full rounded-full bg-[#111111] px-6 text-white hover:bg-black/85 dark:bg-white dark:text-[#111111] dark:hover:bg-white/90 sm:w-auto"
                  >
                    {interviewCompleted
                      ? "View completion summary"
                      : isQuestionFollowUp(nextQuestion)
                        ? "Answer follow-up"
                        : "Next question"}
                    {!advancing && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  </Button>
                </div>
              </Card>
            )}
          </div>

          {/* Right Session Progress / Local Camera & Transcript Drawer */}
          <aside className="space-y-4 lg:col-span-4">
            <LocalCameraPreview
              compact
              stream={camera.stream}
              status={camera.status}
              permission={camera.permission}
              deviceLabel={camera.deviceLabel}
              error={camera.error}
              onStart={() => void camera.startCamera()}
              onStop={camera.stopCamera}
            />
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <MessageSquare className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  Session overview
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Answered
                    </p>
                    <p className="mt-1 tabular-nums text-lg font-bold text-slate-900 dark:text-white">
                      {answeredItems.length}{" "}
                      <span className="text-xs font-normal text-slate-400">/ {totalQuestions}</span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Difficulty
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                      {interview.difficulty}
                    </p>
                  </div>
                </div>

                <div className="border-t border-slate-200/80 pt-3 dark:border-white/10">
                  <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Question log
                  </p>
                  {answeredItems.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Your evaluated responses will appear here as you progress.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {answeredItems.map((item, idx) => {
                        const isExpanded = expandedLogIdx === idx;
                        return (
                          <li
                            key={item.questionId ?? idx}
                            className="rounded-xl border border-slate-200/80 bg-slate-50/60 text-xs dark:border-white/10 dark:bg-white/[0.02]"
                          >
                            <button
                              type="button"
                              onClick={() => setExpandedLogIdx(isExpanded ? null : idx)}
                              aria-expanded={isExpanded}
                              className="flex w-full items-start justify-between gap-2.5 p-3 text-left transition-colors hover:bg-slate-100/70 dark:hover:bg-white/[0.03]"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-800 dark:text-slate-200">
                                  Q{item.orderIndex} · {item.questionType.replace(/_/g, " ")}
                                </p>
                                <p className="mt-0.5 line-clamp-2 text-slate-500 dark:text-slate-400">
                                  {item.questionText}
                                </p>
                              </div>
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                {item.evaluationStatus === "PENDING"
                                  ? "Pending"
                                  : item.score != null
                                    ? Math.round(item.score)
                                    : "Saved"}
                              </span>
                            </button>
                            {isExpanded && item.answerText && (
                              <div className="space-y-2 border-t border-slate-200/80 px-3 py-2.5 dark:border-white/10">
                                <p className="font-semibold uppercase tracking-wider text-[10px] text-slate-400">
                                  Submitted answer
                                </p>
                                <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                                  {item.answerText}
                                </p>
                                {item.evaluation?.aiFeedback && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Feedback: {item.evaluation.aiFeedback}
                                  </p>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-300">
                  <p className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                    <Flag className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
                    Tip
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Include concrete technologies, constraints, and measurable results to maximize your score.
                  </p>
                </div>
              </CardContent>
            </Card>
          </aside>
        </div>
      </main>

      <ConfirmDialog
        open={confirmEndOpen}
        title="End interview now?"
        description="Your answered questions are already saved. Ending now will finalize your overall score and take you to the completion summary."
        confirmLabel="End interview"
        cancelLabel="Keep practicing"
        destructive
        loading={ending}
        onConfirm={handleEndInterview}
        onCancel={() => setConfirmEndOpen(false)}
      />
    </div>
  );
}
