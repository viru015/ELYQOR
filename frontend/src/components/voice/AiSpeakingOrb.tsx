import { memo } from "react";
import { cn } from "@/components/ui/Button";
import type { VoiceConnectionState, VoiceTurnState } from "@/hooks/useRealtimeVoice";

export type OrbVisualState = "idle" | "listening" | "thinking" | "speaking";

const PETAL_INDICES = Array.from({ length: 24 }, (_, idx) => idx);

export function resolveOrbState(
  turnState: VoiceTurnState,
  connectionState: VoiceConnectionState,
): OrbVisualState {
  if (connectionState === "connecting" || connectionState === "reconnecting" || turnState === "thinking") {
    return "thinking";
  }
  if (turnState === "ai_speaking") {
    return "speaking";
  }
  if (turnState === "listening" || (connectionState === "connected" && turnState !== "muted")) {
    return "listening";
  }
  return "idle";
}

export const AiSpeakingOrb = memo(function AiSpeakingOrb({
  turnState,
  connectionState,
  aiAudioLevel,
  micAudioLevel = 0,
  isMuted = false,
}: {
  turnState: VoiceTurnState;
  connectionState: VoiceConnectionState;
  aiAudioLevel: number;
  micAudioLevel?: number;
  isMuted?: boolean;
}) {
  const orbState = resolveOrbState(turnState, connectionState);
  const clampedAi = Math.min(1, Math.max(0, aiAudioLevel));
  const clampedMic = Math.min(1, Math.max(0, micAudioLevel));

  // Real audio-driven modulation for speaking & listening (never an arbitrary timer loop)
  const activeLevel =
    orbState === "speaking" ? clampedAi : orbState === "listening" && !isMuted ? clampedMic * 0.6 : 0;

  const coreScale =
    orbState === "speaking"
      ? 1 + clampedAi * 0.14
      : orbState === "listening" && !isMuted
        ? 1 + clampedMic * 0.05
        : 1;

  const stateTitle = {
    idle: isMuted ? "Muted · Standby" : "Ready",
    listening: "Listening",
    thinking: "Thinking",
    speaking: "Speaking",
  }[orbState];

  return (
    <div
      className="relative flex h-44 w-44 items-center justify-center sm:h-52 sm:w-52"
      role="img"
      aria-label={`AI Interviewer orb state: ${stateTitle}`}
      data-orb-state={orbState}
      data-audio-level={activeLevel.toFixed(2)}
    >
      {/* Ambient aura modulated directly by Gemini Live audio level */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-4 rounded-full blur-2xl transition-all duration-100",
          orbState === "speaking" && "bg-brand-400/50",
          orbState === "listening" && "bg-emerald-400/30",
          orbState === "thinking" && "bg-brand-300/35",
          orbState === "idle" && "bg-brand-500/15",
        )}
        style={{
          transform: `scale(${1 + activeLevel * 0.42})`,
          opacity: orbState === "speaking" ? 0.55 + clampedAi * 0.45 : orbState === "idle" ? 0.45 : 0.75,
        }}
      />

      {/* Orbiting arc during thinking / connecting */}
      {orbState === "thinking" && (
        <div
          aria-hidden="true"
          className="animate-orb-orbit absolute inset-3 rounded-full border-2 border-transparent border-t-brand-300 border-r-sky-200/70"
        />
      )}

      {/* Radial audio-responsive waveform ring (24 radial bars) */}
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {PETAL_INDICES.map((i) => {
          const angleDeg = i * 15;
          const harmonic = 0.45 + 0.55 * Math.abs(Math.sin(i * 0.9 + activeLevel * 4));
          const len =
            orbState === "speaking"
              ? 8 + clampedAi * 24 * harmonic
              : orbState === "listening" && !isMuted
                ? 5 + clampedMic * 12 * harmonic
                : orbState === "thinking"
                  ? 6 + (i % 3) * 2
                  : 4;
          const innerR = 64;
          const outerR = innerR + len;

          return (
            <line
              key={i}
              x1="100"
              y1={100 - innerR}
              x2="100"
              y2={100 - outerR}
              transform={`rotate(${angleDeg} 100 100)`}
              stroke="currentColor"
              strokeWidth={orbState === "speaking" ? 2.6 : 2}
              strokeLinecap="round"
              className={cn(
                "transition-all duration-75",
                orbState === "speaking" && "text-brand-300",
                orbState === "listening" && "text-emerald-300/80",
                orbState === "thinking" && "text-sky-200/70",
                orbState === "idle" && "text-white/20",
              )}
            />
          );
        })}
      </svg>

      {/* Main circular orb sphere */}
      <div
        className={cn(
          "relative flex h-28 w-28 items-center justify-center rounded-full border transition-transform duration-75 sm:h-32 sm:w-32",
          orbState === "idle" && "animate-orb-breathe",
          orbState === "speaking" &&
            "border-sky-200/80 bg-gradient-to-br from-brand-400 via-brand-500 to-brand-700 shadow-glow",
          orbState === "listening" &&
            "border-emerald-300/70 bg-gradient-to-br from-emerald-500/85 via-teal-600/85 to-navy-900 shadow-[0_0_36px_-8px_rgba(16,185,129,0.5)]",
          orbState === "thinking" &&
            "border-sky-300/60 bg-gradient-to-br from-brand-500/80 via-navy-800 to-navy-950 shadow-[0_0_32px_-8px_rgba(59,163,245,0.45)]",
          orbState === "idle" &&
            "border-white/20 bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950",
        )}
        style={{ transform: `scale(${coreScale})` }}
      >
        {/* Specular inner glass highlight */}
        <div
          aria-hidden="true"
          className="absolute inset-1.5 rounded-full bg-[radial-gradient(circle_at_32%_28%,rgba(255,255,255,0.45),transparent_58%)]"
        />

        {/* Crisp inner concentric ring + state glyph */}
        <div className="relative flex flex-col items-center gap-1 text-center">
          <span
            className={cn(
              "h-2.5 w-2.5 rounded-full transition-colors",
              orbState === "speaking" && "bg-white shadow-[0_0_12px_#fff]",
              orbState === "listening" && "bg-emerald-200 shadow-[0_0_10px_#a7f3d0]",
              orbState === "thinking" && "bg-sky-200 animate-pulse",
              orbState === "idle" && (isMuted ? "bg-amber-300" : "bg-white/50"),
            )}
          />
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-white/90">
            {stateTitle}
          </span>
        </div>
      </div>
    </div>
  );
});
