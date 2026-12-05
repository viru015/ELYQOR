import { Link } from "react-router-dom";
import { ArrowRight, Mail, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export default function Landing() {
  return (
    <div className="min-h-screen flex flex-col">
      <section className="relative overflow-hidden bg-brand-50 dark:bg-brand-900/30 py-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-1.5 text-xs font-semibold text-brand-600 shadow-sm dark:bg-white/10 dark:text-brand-400 mb-8 backdrop-blur">
            <Zap className="h-3.5 w-3.5" /> AI-powered mock interviews
          </div>
          <h1 className="text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-6xl mb-6">
            Practice interviews that <span className="text-brand-600">feel real</span>
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            MockMate helps students, freshers, and job seekers prepare for technical
            and HR interviews through realistic AI simulations, personalized feedback,
            and progress tracking.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" asChild>
              <Link to="/register">Get started — it's free</Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link to="/login">Sign in</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="py-20 px-4 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-12 text-center">How it works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: <Mail className="h-6 w-6" />,
                title: "Sign up & set your target",
                body: "Create an account and tell us your target role, experience level, and preferred difficulty.",
              },
              {
                icon: <ShieldCheck className="h-6 w-6" />,
                title: "Run a mock interview",
                body: "Answer AI-generated questions, get adaptive follow-ups, and receive instant structured feedback.",
              },
              {
                icon: <ArrowRight className="h-6 w-6" />,
                title: "Improve with reports",
                body: "Review scores, weak areas, and recommendations across your interview history.",
              },
            ].map((item, i) => (
              <Card key={i} padding="md" className="h-full hover:border-brand-200 transition border-brand-0">
                <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-900/20 flex items-center justify-center text-brand-600 dark:text-brand-400 mb-4">{item.icon}</div>
                <h3 className="font-semibold text-slate-900 dark:text-white mb-2">{item.title}</h3>
                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">{item.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 px-4 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-7xl mx-auto text-center">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-4">Ready to interview?</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-8">Join thousands of candidates improving their interview skills.</p>
          <Button size="lg" asChild>
            <Link to="/register">Create your account</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
