import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Captions,
  Clock,
  MessageSquareText,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  ShieldAlert,
  Volume2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BrandMark, ThemeToggle } from "@/components/layout/Navbar";
import { LocalCameraPreview } from "@/components/media/LocalCameraPreview";
import { AiSpeakingOrb } from "@/components/voice/AiSpeakingOrb";
import { Button, cn } from "@/components/ui/Button";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Spinner } from "@/components/ui/Spinner";
import { ErrorBanner, PageLoader } from "@/components/ui/States";
import { AudioWaveform } from "@/components/voice/AudioWaveform";
import { useToast } from "@/components/ui/Toast";
import { useLocalCamera } from "@/hooks/useLocalCamera";
import { getVoiceEngineLabel, sanitizeVoiceStatusReason, scrubInternalTechTerms } from "@/lib/voiceLabels";
import {
  apiCompleteVoiceSession,
  apiCreateVoiceSession,
  apiGetInterview,
  apiGetVoiceConfig,
  apiGetVoiceTranscript,
  apiVoiceHeartbeat,
  extractMessage,
  useAuth,
} from "@/hooks/useAuth";
import {
  useRealtimeVoice,
  type MicPermissionState,
  type VoiceConnectionState,
  type VoiceTurnState,
} from "@/hooks/useRealtimeVoice";
import type {
  Interview,
  VoiceConfig,
  VoiceSessionResponse,
  VoiceTranscriptInput,
} from "@/types";

function getConnectionMeta(state: VoiceConnectionState): { label: string; variant: BadgeVariant } {
  switch (state) {
    case "connected":
      return { label: "Connected", variant: "success" };
    case "connecting":
      return { label: "Connecting...", variant: "primary" };
    case "reconnecting":
      return { label: "Reconnecting...", variant: "warning" };
    case "error":
      return { label: "Connection error", variant: "danger" };
    case "disconnected":
      return { label: "Disconnected", variant: "warning" };
    default:
      return { label: "Ready", variant: "neutral" };
  }
}

function getMicMeta(state: MicPermissionState): { label: string; variant: BadgeVariant } {
  switch (state) {
    case "granted":
      return { label: "Mic granted", variant: "success" };
    case "denied":
      return { label: "Mic blocked", variant: "danger" };
    case "unsupported":
      return { label: "Mic unsupported", variant: "danger" };
    default:
      return { label: "Mic permission needed", variant: "neutral" };
  }
}

function getTurnLabel(state: VoiceTurnState, connectionState: VoiceConnectionState): string {
  if (connectionState === "connecting") {
    return "Connecting to AI voice interviewer...";
  }
  if (connectionState === "reconnecting") {
    return "Reconnecting voice session...";
  }
  if (connectionState === "error") {
    return "Voice connection interrupted";
  }
  if (connectionState === "disconnected") {
    return "Voice session disconnected";
  }
  switch (state) {
    case "ai_speaking":
      return "AI Interviewer is speaking...";
    case "listening":
      return "Listening to your response...";
    case "thinking":
      return "Processing response...";
    case "muted":
      return "Microphone muted";
    default:
      return "Click Start Voice Interview to begin";
  }
}

export default function VoiceInterviewRoom() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { token } = useAuth();
  const { toast } = useToast();

  const preferredProvider =
    (location.state as { preferredProvider?: string } | null)?.preferredProvider ?? undefined;

  const [interview, setInterview] = useState<Interview | null>(null);
  const [voiceConfig, setVoiceConfig] = useState<VoiceConfig | null>(null);
  const [session, setSession] = useState<VoiceSessionResponse | null>(null);
  const [initialTranscript, setInitialTranscript] = useState<VoiceTranscriptInput[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [showCaptions, setShowCaptions] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string>(preferredProvider ?? "gemini-live");
  const [selectedVoice, setSelectedVoice] = useState<string>("");
  const [pageError, setPageError] = useState("");
  const [completionError, setCompletionError] = useState("");
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  const timerExpiredRef = useRef(false);
  const startingRef = useRef(false);
  const completingRef = useRef(false);
  const camera = useLocalCamera({ autoStart: true });

  const voice = useRealtimeVoice({
    interviewId: id ?? "",
    authToken: token,
    initialEntries: initialTranscript,
    onServerError: (msg, isQuota) => {
      toast({
        type: "error",
        title: isQuota ? "Service limit reached" : "Voice session notice",
        description: scrubInternalTechTerms(msg),
      });
    },
  });

  const loadInterview = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setPageError("");
    try {
      const [iv, cfg] = await Promise.all([
        apiGetInterview(id),
        apiGetVoiceConfig().catch(() => null),
      ]);
      setInterview(iv);
      if (cfg) {
        setVoiceConfig(cfg);
        const targetProv = preferredProvider ?? cfg.activeProvider;
        setSelectedProvider(targetProv);
        const provMeta = cfg.providers?.[targetProv];
        setSelectedVoice(provMeta?.defaultVoice || cfg.defaultVoice || "");
      }

      if (iv.status === "COMPLETED") {
        navigate(`/completion/${id}`, { replace: true });
        return;
      }
      if (iv.interviewMode && iv.interviewMode !== "VOICE") {
        navigate(`/interview/${id}`, { replace: true });
        return;
      }
      setRemainingSeconds(iv.durationMinutes * 60);

      const existing = await apiGetVoiceTranscript(id).catch(() => []);
      if (existing.length > 0) {
        setInitialTranscript(
          existing.map((e) => ({
            speaker: e.speaker === "AI" || e.speaker === "SYSTEM" ? e.speaker : "CANDIDATE",
            transcriptText: e.transcriptText,
            realtimeItemId: e.realtimeItemId ?? undefined,
            sequenceIndex: e.sequenceIndex,
            final: Boolean(e.final ?? e.isFinal ?? true),
            spokenAt: e.spokenAt ?? new Date().toISOString(),
          })),
        );
      }
    } catch (err) {
      setPageError(extractMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, navigate, preferredProvider]);

  useEffect(() => {
    loadInterview();
  }, [loadInterview]);

  const startOrReconnectVoice = useCallback(
    async (isReconnect = false) => {
      if (
        !id ||
        startingRef.current ||
        completingRef.current ||
        completing ||
        voice.connectionState === "connecting" ||
        voice.connectionState === "reconnecting"
      ) {
        return;
      }
      startingRef.current = true;
      setStarting(true);
      setPageError("");
      // Unlock AudioContext immediately inside the click gesture before async requests
      voice.preparePlaybackAudio();
      try {
        const created = await apiCreateVoiceSession(id, {
          provider: selectedProvider,
          voice: selectedVoice || undefined,
        });
        setSession(created);
        setRemainingSeconds(created.remainingSeconds);
        await voice.connect(created, isReconnect);
      } catch (err) {
        setPageError(extractMessage(err));
      } finally {
        startingRef.current = false;
        setStarting(false);
      }
    },
    [completing, id, selectedProvider, selectedVoice, voice],
  );

  const handleCancelConnecting = useCallback(() => {
    startingRef.current = false;
    setStarting(false);
    setPageError("");
    voice.cancelConnect();
  }, [voice]);

  const handleCompleteInterview = useCallback(
    async (reason = "user_ended") => {
      if (!id || completingRef.current) return;
      completingRef.current = true;
      setCompleting(true);
      setCompletionError("");
      try {
        let entries: VoiceTranscriptInput[] = voice.getUnsavedAndAllTranscripts();
        try {
          entries = await voice.disconnect();
        } catch {
          entries = voice.getUnsavedAndAllTranscripts();
        }
        if (session?.sessionId) {
          await apiCompleteVoiceSession(id, session.sessionId, entries, reason);
        }
        camera.stopCamera();
        setConfirmEndOpen(false);
        toast({
          type: "success",
          title: "Voice interview completed",
          description: "Your spoken responses have been saved and evaluated.",
        });
        navigate(`/completion/${id}`, { replace: true });
      } catch (err) {
        setCompletionError(extractMessage(err));
        completingRef.current = false;
        setCompleting(false);
      }
    },
    [camera, id, navigate, session?.sessionId, toast, voice],
  );

  useEffect(() => {
    if (!session || completing) return;
    const tick = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(tick);
  }, [session, completing]);

  useEffect(() => {
    if (!id || !session?.sessionId || completing) return;
    const hb = window.setInterval(() => {
      apiVoiceHeartbeat(id, session.sessionId)
        .then((res) => {
          setRemainingSeconds(res.remainingSeconds);
          if (res.shouldEnd && !timerExpiredRef.current) {
            timerExpiredRef.current = true;
            void handleCompleteInterview("duration_expired");
          }
        })
        .catch(() => {});
    }, 30000);
    return () => window.clearInterval(hb);
  }, [completing, handleCompleteInterview, id, session?.sessionId]);

  useEffect(() => {
    if (session && remainingSeconds === 0 && !timerExpiredRef.current && !completing) {
      timerExpiredRef.current = true;
      toast({
        type: "info",
        title: "Session time reached",
        description: "Saving your transcript and generating your evaluation report.",
      });
      void handleCompleteInterview("duration_expired");
    }
  }, [completing, handleCompleteInterview, remainingSeconds, session, toast]);

  if (loading) {
    return (
      <div className="min-h-screen bg-navy-950 text-white">
        <PageLoader message="Preparing voice interview studio..." />
      </div>
    );
  }

  if (!interview) {
    return (
      <div className="min-h-screen bg-[var(--mm-bg)] px-4 py-12">
        <div className="mx-auto max-w-lg space-y-4">
          <ErrorBanner
            title="Could not load voice interview"
            message={pageError || "Interview not found."}
            onRetry={loadInterview}
          />
          <Button variant="outline" asChild>
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  const mm = Math.floor(remainingSeconds / 60);
  const ss = remainingSeconds % 60;
  const connMeta = getConnectionMeta(voice.connectionState);
  const micMeta = getMicMeta(voice.micPermission);
  const activeQuestionDisplay = Math.min(
    interview.maxQuestions,
    Math.max(voice.questionCount, session ? 1 : 0),
  );
  const latestAiPrompt =
    voice.activeAiCaption ||
    [...voice.transcript].reverse().find((t) => t.speaker === "AI")?.transcriptText ||
    "";
  const combinedError = pageError || voice.error;

  const activeProviderMeta = voiceConfig?.providers?.[selectedProvider];
  const voiceEngineLabel = getVoiceEngineLabel(session?.provider ?? selectedProvider);
  const isConnectingVoice =
    starting || voice.connectionState === "connecting" || voice.connectionState === "reconnecting";
  const availableVoices = activeProviderMeta?.supportedVoices?.length
    ? activeProviderMeta.supportedVoices
    : voiceConfig?.supportedVoices?.length
      ? voiceConfig.supportedVoices
      : ["Aoede", "Puck", "Charon"];

  return (
    <div className="min-h-screen flex flex-col bg-navy-950 text-white">
      {/* Focused Studio Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-navy-900/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <Link to="/dashboard" className="shrink-0" aria-label="Back to dashboard">
              <BrandMark size="sm" tone="light" />
            </Link>
            <div className="hidden h-5 w-px bg-white/15 sm:block" aria-hidden="true" />
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-semibold text-white">{interview.jobRole}</p>
              <p className="text-[11px] text-slate-300">
                {interview.experienceLevel} · {interview.difficulty} · {voiceEngineLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Badge variant={connMeta.variant} className="hidden sm:inline-flex">
              {voice.connectionState === "connected" ? (
                <Wifi className="h-3 w-3" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3 w-3" aria-hidden="true" />
              )}
              {connMeta.label}
            </Badge>

            <Badge variant="navy" className="shrink-0 whitespace-nowrap tabular-nums">
              Q{activeQuestionDisplay} / {interview.maxQuestions}
            </Badge>

            <div
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold tabular-nums",
                remainingSeconds > 0 && remainingSeconds <= 120
                  ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                  : "border-white/15 bg-white/5 text-slate-100",
              )}
              aria-label="Remaining time"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
              </span>
            </div>

            <ThemeToggle tone="light" />

            <Button
              variant="destructive"
              size="sm"
              onClick={() => setConfirmEndOpen(true)}
              disabled={completing}
              className="rounded-full px-4"
            >
              <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">End interview</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Voice Studio Stage */}
      <main className="relative flex flex-1 flex-col items-center justify-between overflow-hidden px-4 py-8 sm:px-6 lg:px-8">
        <div className="hero-radial-glow pointer-events-none absolute inset-0" aria-hidden="true" />

        <div className="relative z-10 w-full max-w-6xl space-y-6">
          {/* Active Provider + Permission Status Badges */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge variant={connMeta.variant} className="sm:hidden">
              {connMeta.label}
            </Badge>
            <Badge variant={micMeta.variant}>
              {voice.micPermission === "granted" ? (
                <Mic className="h-3 w-3" aria-hidden="true" />
              ) : (
                <MicOff className="h-3 w-3" aria-hidden="true" />
              )}
              {micMeta.label}
            </Badge>
            <Badge variant="primary">{voiceEngineLabel}</Badge>
            {session?.fallbackActivated && <Badge variant="warning">Backup Engine Active</Badge>}
          </div>

          {voice.audioAutoplayBlocked && voice.connectionState === "connected" && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-950/60 px-4 py-3 text-xs text-amber-100"
            >
              <span>Browser paused AI audio playback. Click Enable audio to hear the interviewer.</span>
              <Button size="sm" variant="secondary" onClick={() => void voice.resumePlaybackAudio()}>
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                Enable audio
              </Button>
            </div>
          )}

          {completionError && !confirmEndOpen && (
            <div
              role="alert"
              className="rounded-2xl border border-red-400/30 bg-red-950/60 p-4 text-sm text-red-100 backdrop-blur"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Could not complete interview</p>
                    <p className="mt-0.5 text-xs text-red-200">{completionError}</p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setConfirmEndOpen(true)}
                  loading={completing}
                >
                  Retry completion
                </Button>
              </div>
            </div>
          )}

          {combinedError && (
            <div
              role="alert"
              className="rounded-2xl border border-red-400/30 bg-red-950/60 p-4 text-sm text-red-100 backdrop-blur"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-300" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">
                      {voice.quotaExceeded ? "Service limit reached" : "Voice session notice"}
                    </p>
                    <p className="mt-0.5 text-xs text-red-200">{scrubInternalTechTerms(combinedError)}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => startOrReconnectVoice(true)}
                    loading={isConnectingVoice}
                    className="border-white/20 bg-white/10 text-white hover:bg-white/20"
                  >
                    {!isConnectingVoice && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                    {isConnectingVoice ? "Retrying..." : "Retry"}
                  </Button>
                  <Button size="sm" variant="secondary" asChild>
                    <Link to="/configure">
                      <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                      Switch to Text Mode
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Central AI Interviewer Stage + Persistent Local Camera Studio */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col items-center rounded-3xl border border-white/15 bg-navy-900/80 px-6 py-9 text-center shadow-elevated backdrop-blur-md sm:px-10 sm:py-11 lg:col-span-8">
              <AiSpeakingOrb
                turnState={voice.turnState}
                connectionState={voice.connectionState}
                aiAudioLevel={voice.aiAudioLevel}
                micAudioLevel={voice.micAudioLevel}
                isMuted={voice.isMuted}
                getLiveAudioLevels={voice.getLiveAudioLevels}
              />

            <h1 className="mt-6 text-xl font-bold text-white sm:text-2xl">
              Elyqor AI Interviewer
            </h1>
            <p className="mt-1.5 text-sm font-medium text-brand-200" aria-live="polite">
              {completing
                ? "Saving transcript & evaluating responses..."
                : getTurnLabel(voice.turnState, voice.connectionState)}
            </p>

            {/* Dual Audio Waveforms (AI Speech & Candidate Mic) */}
            <div className="mt-8 grid w-full max-w-xl gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Volume2 className="h-3.5 w-3.5 text-brand-300" aria-hidden="true" />
                    AI Speech
                  </span>
                  <span>{voice.turnState === "ai_speaking" ? "Speaking" : "Standby"}</span>
                </div>
                <AudioWaveform
                  level={voice.aiAudioLevel}
                  active={voice.turnState === "ai_speaking"}
                  variant="ai"
                  label="AI interviewer audio waveform"
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    {voice.isMuted ? (
                      <MicOff className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                    ) : (
                      <Mic className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    )}
                    Your Microphone
                  </span>
                  <span>{voice.isMuted ? "Muted" : voice.connectionState === "connected" ? "Live" : "Idle"}</span>
                </div>
                <AudioWaveform
                  level={voice.micAudioLevel}
                  active={!voice.isMuted && voice.connectionState === "connected"}
                  variant="mic"
                  label="Candidate microphone waveform"
                />
              </div>
            </div>

            {/* Pre-connection Start CTA & Provider/Voice Picker */}
            {voice.connectionState === "idle" && (
              <div className="mt-8 space-y-4">
                <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-300">
                  AI engine: <strong className="text-white">{voiceEngineLabel}</strong>.
                  When you start, your browser will connect to the voice session, initialize audio, and the AI interviewer will greet you.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {voiceConfig?.providers && (
                    <select
                      aria-label="AI engine"
                      value={selectedProvider}
                      onChange={(e) => {
                        const nextProv = e.target.value;
                        setSelectedProvider(nextProv);
                        const nextDefault = voiceConfig.providers?.[nextProv]?.defaultVoice;
                        if (nextDefault) setSelectedVoice(nextDefault);
                      }}
                      className="h-11 rounded-xl border border-white/20 bg-navy-800 px-3.5 text-sm text-white focus:border-brand-400 focus:outline-none"
                    >
                      {Object.values(voiceConfig.providers).map((p) => (
                        <option key={p.providerId} value={p.providerId}>
                          {getVoiceEngineLabel(p.providerId)} {p.available ? "(Ready)" : "(Unavailable)"}
                        </option>
                      ))}
                    </select>
                  )}

                  <select
                    aria-label="Interviewer voice"
                    value={selectedVoice || availableVoices[0] || "Aoede"}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    className="h-11 rounded-xl border border-white/20 bg-navy-800 px-3.5 text-sm text-white focus:border-brand-400 focus:outline-none"
                  >
                    {availableVoices.map((v) => (
                      <option key={v} value={v}>
                        Voice: {v}
                      </option>
                    ))}
                  </select>

                  <Button size="lg" onClick={() => startOrReconnectVoice(false)} loading={isConnectingVoice}>
                    {isConnectingVoice ? "Connecting voice..." : "Start voice interview"}
                  </Button>
                </div>

                {activeProviderMeta && !activeProviderMeta.available && (
                  <p className="mx-auto max-w-lg rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                    {sanitizeVoiceStatusReason(activeProviderMeta.statusReason, {
                      available: activeProviderMeta.available,
                      quotaExceeded: activeProviderMeta.quotaExceeded,
                    })}{" "}
                    <Link to="/configure" className="underline font-semibold">
                      Use Text Interview mode instead
                    </Link>
                    .
                  </p>
                )}
              </div>
            )}

            {(voice.connectionState === "connecting" || voice.connectionState === "reconnecting") && (
              <div className="mt-8 flex flex-col items-center gap-3">
                <p className="inline-flex items-center gap-2 text-xs text-slate-300">
                  <Spinner size="xs" className="text-brand-300" />
                  Initializing {voiceEngineLabel} and verifying audio readiness...
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCancelConnecting}
                    className="border-white/20 bg-white/5 text-white hover:bg-white/15"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Subtle current question subtitle */}
            {latestAiPrompt && (
              <div className="mt-7 w-full max-w-2xl rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-3.5 text-left">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-brand-200">
                  Interviewer prompt
                </p>
                <p className="mt-1 text-sm leading-relaxed text-slate-100">{latestAiPrompt}</p>
              </div>
            )}
            </div>

            {/* Persistent Local Webcam Preview & Studio Telemetry */}
            <aside className="space-y-4 lg:col-span-4">
              <LocalCameraPreview
                variant="studio"
                stream={camera.stream}
                status={camera.status}
                permission={camera.permission}
                deviceLabel={camera.deviceLabel}
                error={camera.error}
                onStart={() => void camera.startCamera()}
                onStop={camera.stopCamera}
              />

              <div className="rounded-2xl border border-white/10 bg-navy-900/75 p-4 text-xs text-slate-300 backdrop-blur-md">
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  STUDIO STATUS
                </p>
                <dl className="mt-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400">Question turn</dt>
                    <dd className="font-mono font-semibold text-white">
                      {activeQuestionDisplay} / {interview.maxQuestions}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400">Transcript turns</dt>
                    <dd className="font-mono font-semibold text-white">{voice.transcript.length}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400">Video upload</dt>
                    <dd className="font-mono text-emerald-300">Disabled (local)</dd>
                  </div>
                </dl>
              </div>
            </aside>
          </div>

          {/* Optional Collapsible Live Captions / Transcript */}
          {showCaptions && (
            <section
              aria-label="Live captions and transcript"
              className="rounded-2xl border border-white/10 bg-navy-900/90 p-5"
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Live Captions ({voice.transcript.length} turns recorded)
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCaptions(false)}
                  className="text-xs text-brand-200 hover:underline"
                >
                  Hide
                </button>
              </div>
              <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1 text-xs">
                {voice.transcript.length === 0 && !voice.activeAiCaption && !voice.activeCandidateCaption && (
                  <p className="text-slate-400">Live speech captions will appear here once conversation begins.</p>
                )}
                {voice.transcript.map((item) => (
                  <div
                    key={item.sequenceIndex}
                    className={cn(
                      "rounded-xl px-3.5 py-2.5",
                      item.speaker === "AI"
                        ? "bg-brand-500/15 text-slate-100"
                        : "bg-white/[0.06] text-emerald-100",
                    )}
                  >
                    <span className="font-semibold uppercase tracking-wider text-[10px] opacity-75">
                      {item.speaker === "AI" ? "Interviewer" : "You"}
                    </span>
                    <p className="mt-0.5 leading-relaxed">{item.transcriptText}</p>
                  </div>
                ))}
                {voice.activeCandidateCaption && (
                  <div className="rounded-xl border border-emerald-400/20 bg-white/[0.04] px-3.5 py-2 text-emerald-200">
                    <span className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                      You (speaking...)
                    </span>
                    <p className="mt-0.5">{voice.activeCandidateCaption}</p>
                  </div>
                )}
                {voice.activeAiCaption && (
                  <div className="rounded-xl border border-brand-400/20 bg-brand-500/10 px-3.5 py-2 text-brand-100">
                    <span className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                      Interviewer (speaking...)
                    </span>
                    <p className="mt-0.5">{voice.activeAiCaption}</p>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Bottom Voice Control Dock */}
        <div className="relative z-10 mt-8 flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/10 bg-navy-900/90 px-5 py-3 shadow-elevated backdrop-blur-md">
          <Button
            type="button"
            variant={voice.isMuted ? "dangerOutline" : "secondary"}
            onClick={voice.toggleMute}
            disabled={voice.connectionState !== "connected" || completing}
            aria-label={voice.isMuted ? "Unmute microphone" : "Mute microphone"}
          >
            {voice.isMuted ? (
              <>
                <MicOff className="h-4 w-4" aria-hidden="true" />
                Unmute mic
              </>
            ) : (
              <>
                <Mic className="h-4 w-4" aria-hidden="true" />
                Mute mic
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={() => setShowCaptions((s) => !s)}
            className="border-white/20 bg-white/5 text-white hover:bg-white/15"
          >
            <Captions className="h-4 w-4" aria-hidden="true" />
            {showCaptions ? "Hide captions" : "Live captions"}
          </Button>

          {(voice.connectionState === "disconnected" || voice.connectionState === "error") && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => startOrReconnectVoice(Boolean(session))}
              loading={isConnectingVoice}
            >
              {!isConnectingVoice && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
              {isConnectingVoice ? "Connecting..." : session ? "Reconnect" : "Retry start"}
            </Button>
          )}

          <Button
            type="button"
            variant="destructive"
            onClick={() => setConfirmEndOpen(true)}
            disabled={completing}
          >
            {completing ? (
              <>
                <Spinner size="sm" />
                Evaluating...
              </>
            ) : (
              <>
                <PhoneOff className="h-4 w-4" aria-hidden="true" />
                End interview
              </>
            )}
          </Button>
        </div>
      </main>

      <ConfirmDialog
        open={confirmEndOpen}
        title="End voice interview?"
        description="Elyqor will save your full spoken transcript, evaluate each question and answer, and prepare your final score report."
        errorMessage={completionError || undefined}
        confirmLabel="Finish & evaluate"
        cancelLabel="Keep talking"
        destructive
        loading={completing}
        onConfirm={() => void handleCompleteInterview("user_ended")}
        onCancel={() => {
          if (!completing) {
            setConfirmEndOpen(false);
          }
        }}
      />
    </div>
  );
}
