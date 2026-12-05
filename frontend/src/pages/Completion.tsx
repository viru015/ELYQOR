import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { apiEndInterview, apiGetInterview, extractMessage } from "@/hooks/useAuth";
import type { Interview } from "@/types";

export default function Completion() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [interview, setInterview] = useState<Interview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    apiGetInterview(id)
      .then((iv: any) => {
        setInterview(iv);
        if (iv.status !== "COMPLETED") {
          // Auto-complete if the user lands here mid-interview
          apiEndInterview(id)
            .then((ended: any) => setInterview(ended))
            .catch(() => {});
        }
      })
      .catch((err) => setError(extractMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  const score = interview?.overallScore == null ? "—" : interview.overallScore.toFixed(1);
  const duration = interview?.durationMinutes ?? 0;

  if (loading) return <div className="min-h-screen flex items-center justify-center p-4">Finalizing…</div>;
  if (error) return <div className="min-h-screen flex items-center justify-center p-4">{error}</div>;
  if (!interview) return null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <Card className="text-center py-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 dark:bg-brand-900/30 mb-6">
            <ChevronRight className="h-8 w-8 text-brand-600 dark:text-brand-400" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Interview complete</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-6">
            Your answers have been evaluated and saved.
          </p>
          <div className="grid grid-cols-2 gap-4 mb-8 text-left">
            <div>
              <p className="text-xs text-slate-500">Overall score</p>
              <p className="text-3xl font-bold text-slate-900 dark:text-white">{score} / 100</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Duration</p>
              <p className="text-3xl font-bold text-slate-900 dark:text-white">{duration} min</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button asChild onClick={() => navigate(`/report/${id}`)}>
              View detailed report
            </Button>
            <Button variant="outline" asChild onClick={() => navigate("/dashboard")}>
              Back to dashboard
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
