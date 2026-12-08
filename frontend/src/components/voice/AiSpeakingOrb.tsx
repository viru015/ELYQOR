import { memo, useEffect, useRef, useState } from "react";
import { cn } from "@/components/ui/Button";
import type { VoiceConnectionState, VoiceTurnState } from "@/hooks/useRealtimeVoice";

export type OrbVisualState = "idle" | "listening" | "thinking" | "speaking";

export interface LiveAudioLevels {
  ai: number;
  mic: number;
}

const PETAL_INDICES = Array.from({ length: 24 }, (_, idx) => idx);
const INNER_RADIUS = 62;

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

function computeBarLength(state: OrbVisualState, idx: number, phase: number, aiLevel: number, micLevel: number, isMuted: boolean): number {
  const angle = (idx / PETAL_INDICES.length) * Math.PI * 2;
  if (state === "speaking") {
    const waveA = 0.5 + 0.5 * Math.sin(angle * 3 - phase * 1.45);
    const waveB = 0.5 + 0.5 * Math.cos(angle * 5 + phase * 1.9);
    const harmonic = waveA * 0.62 + waveB * 0.38;
    // Continuous base motion guarantees the orb visibly animates throughout speaking even between syllables
    const dynamicSpan = 9 + Math.max(aiLevel, 0.14) * 23;
    return 7 + dynamicSpan * harmonic;
  }
  if (state === "listening" && !isMuted) {
    const gentleWave = 0.5 + 0.5 * Math.sin(angle * 2 + phase * 0.65);
    return 5 + (3 + micLevel * 15) * gentleWave;
  }
  if (state === "thinking") {
    const orbitSweep = 0.5 + 0.5 * Math.sin(angle * 2 - phase * 1.2);
    return 5 + orbitSweep * 7;
  }
  const idleWave = 0.5 + 0.5 * Math.sin(angle * 2 + phase * 0.3);
  return 3.5 + idleWave * 1.5;
}

export const AiSpeakingOrb = memo(function AiSpeakingOrb({
  turnState,
  connectionState,
  aiAudioLevel,
  micAudioLevel = 0,
  isMuted = false,
  getLiveAudioLevels,
}: {
  turnState: VoiceTurnState;
  connectionState: VoiceConnectionState;
  aiAudioLevel: number;
  micAudioLevel?: number;
  isMuted?: boolean;
  getLiveAudioLevels?: () => LiveAudioLevels;
}) {
  const orbState = resolveOrbState(turnState, connectionState);
  const clampedAi = Math.min(1, Math.max(0, aiAudioLevel));
  const clampedMic = Math.min(1, Math.max(0, micAudioLevel));

  const activeLevel =
    orbState === "speaking" ? clampedAi : orbState === "listening" && !isMuted ? clampedMic * 0.6 : 0;

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );

  const auraRef = useRef<HTMLDivElement | null>(null);
  const sphereRef = useRef<HTMLDivElement | null>(null);
  const innerRingRef = useRef<HTMLDivElement | null>(null);
  const barRefs = useRef<Array<SVGLineElement | null>>([]);

  const propsRef = useRef({
    orbState,
    ai: clampedAi,
    mic: clampedMic,
    isMuted,
    getLiveAudioLevels,
  });
  propsRef.current = {
    orbState,
    ai: clampedAi,
    mic: clampedMic,
    isMuted,
    getLiveAudioLevels,
  };

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mq.matches);
    setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Direct rAF visual driver updates GPU transforms & 24 SVG bar endpoints without React re-renders
  useEffect(() => {
    if (typeof window === "undefined") return;

    let rafId: number | null = null;
    let lastTime = performance.now();
    let phase = 0;
    let smoothedAi = propsRef.current.ai;
    let smoothedMic = propsRef.current.mic;

    const applyStatic = () => {
      const { orbState: state, ai, mic, isMuted: muted } = propsRef.current;
      const lvl = state === "speaking" ? ai : state === "listening" && !muted ? mic * 0.6 : 0;
      const coreScale =
        state === "speaking"
          ? 1 + lvl * 0.14
          : state === "listening" && !muted
            ? 1 + mic * 0.05
            : 1;
      if (sphereRef.current) {
        sphereRef.current.style.transform = `scale(${coreScale.toFixed(4)})`;
      }
      if (auraRef.current) {
        auraRef.current.style.transform = `scale(${(1 + lvl * 0.42).toFixed(4)})`;
        auraRef.current.style.opacity =
          state === "speaking" ? String(0.55 + ai * 0.45) : state === "idle" ? "0.45" : "0.75";
      }
      if (innerRingRef.current) {
        innerRingRef.current.style.transform = "scale(1)";
      }
      for (let i = 0; i < PETAL_INDICES.length; i++) {
        const line = barRefs.current[i];
        if (!line) continue;
        const len =
          state === "speaking"
            ? 8 + ai * 20
            : state === "listening" && !muted
              ? 5 + mic * 10
              : state === "thinking"
                ? 6 + (i % 3) * 2
                : 4;
        line.setAttribute("y2", (100 - INNER_RADIUS - len).toFixed(2));
      }
    };

    if (reducedMotion) {
      applyStatic();
      return;
    }

    const tick = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.06);
      lastTime = now;

      const {
        orbState: state,
        ai: propAi,
        mic: propMic,
        isMuted: muted,
        getLiveAudioLevels: readLive,
      } = propsRef.current;

      const live = readLive?.();
      const targetAi = Math.min(1, Math.max(0, live ? Math.max(live.ai, propAi * 0.7) : propAi));
      const targetMic = muted
        ? 0
        : Math.min(1, Math.max(0, live ? Math.max(live.mic, propMic * 0.7) : propMic));

      // Smooth attack / gentle release so speaking <-> listening / idle transitions stay fluid
      const aiRate = targetAi > smoothedAi ? 14 : 6;
      const micRate = targetMic > smoothedMic ? 14 : 7;
      smoothedAi += (targetAi - smoothedAi) * (1 - Math.exp(-dt * aiRate));
      smoothedMic += (targetMic - smoothedMic) * (1 - Math.exp(-dt * micRate));

      const phaseVelocity =
        state === "speaking"
          ? 4.2 + smoothedAi * 4.4
          : state === "thinking"
            ? 2.8
            : state === "listening"
              ? 1.5 + smoothedMic * 2.0
              : 0.9;
      phase += dt * phaseVelocity;

      const organicPulse =
        state === "speaking"
          ? 0.032 + 0.024 * Math.sin(phase * 1.15)
          : state === "listening"
            ? 0.015 * Math.sin(phase * 0.9)
            : state === "thinking"
              ? 0.02 * Math.sin(phase * 1.3)
              : 0;

      const scaleBoost =
        state === "speaking"
          ? organicPulse + smoothedAi * 0.16
          : state === "listening" && !muted
            ? organicPulse + smoothedMic * 0.075
            : organicPulse;

      if (sphereRef.current) {
        sphereRef.current.style.transform = `scale(${(1 + scaleBoost).toFixed(4)})`;
      }

      if (innerRingRef.current) {
        const ringScale =
          state === "speaking"
            ? 1 + 0.04 * Math.sin(phase * 1.4) + smoothedAi * 0.12
            : state === "listening"
              ? 1 + 0.03 * Math.sin(phase * 0.8) + smoothedMic * 0.05
              : 1;
        innerRingRef.current.style.transform = `scale(${ringScale.toFixed(4)})`;
      }

      if (auraRef.current) {
        const auraEnergy =
          state === "speaking"
            ? Math.max(smoothedAi, 0.22 + 0.1 * Math.sin(phase))
            : state === "listening" && !muted
              ? smoothedMic * 0.65 + 0.08 * (0.5 + 0.5 * Math.sin(phase))
              : state === "thinking"
                ? 0.18 + 0.1 * Math.sin(phase)
                : 0.04;
        auraRef.current.style.transform = `scale(${(1 + auraEnergy * 0.45).toFixed(4)})`;
        auraRef.current.style.opacity =
          state === "speaking"
            ? (0.62 + smoothedAi * 0.38).toFixed(3)
            : state === "idle"
              ? "0.42"
              : (0.68 + auraEnergy * 0.28).toFixed(3);
      }

      for (let i = 0; i < PETAL_INDICES.length; i++) {
        const line = barRefs.current[i];
        if (!line) continue;
        const len = computeBarLength(state, i, phase, smoothedAi, smoothedMic, muted);
        line.setAttribute("y2", (100 - INNER_RADIUS - len).toFixed(2));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId != null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [reducedMotion]);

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
      {/* Ambient glow modulated by real-time audio envelope & gentle pulse */}
      <div
        ref={auraRef}
        aria-hidden="true"
        className={cn(
          "absolute inset-4 rounded-full blur-2xl transition-colors duration-300",
          orbState === "speaking" && "bg-brand-400/55",
          orbState === "listening" && "bg-emerald-400/35",
          orbState === "thinking" && "bg-brand-300/40",
          orbState === "idle" && "bg-brand-500/15",
        )}
        style={{
          transform: `scale(${1 + activeLevel * 0.42})`,
          opacity: orbState === "speaking" ? 0.62 + clampedAi * 0.38 : orbState === "idle" ? 0.42 : 0.72,
        }}
      />

      {/* Fluid sonar rings during active AI speech */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-3 rounded-full transition-opacity duration-300",
          orbState === "speaking" ? "opacity-100" : "opacity-0",
        )}
      >
        <span className="animate-orb-speak-ripple absolute inset-0 rounded-full border border-brand-300/60" />
        <span className="animate-orb-speak-ripple-delayed absolute inset-0 rounded-full border border-sky-200/45" />
      </div>

      {/* Attentive pulse ring while listening to candidate */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-4 rounded-full transition-opacity duration-300",
          orbState === "listening" && !isMuted ? "opacity-100" : "opacity-0",
        )}
      >
        <span className="animate-orb-listen-ring absolute inset-0 rounded-full border border-emerald-300/55" />
      </div>

      {/* Dual orbiting cognitive arcs during thinking / connecting */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-2.5 rounded-full transition-opacity duration-300",
          orbState === "thinking" ? "opacity-100" : "opacity-0",
        )}
      >
        <span className="animate-orb-orbit absolute inset-0 rounded-full border-2 border-transparent border-t-brand-300 border-r-sky-200/75" />
        <span className="animate-orb-orbit-reverse absolute inset-2 rounded-full border border-transparent border-b-sky-300/70 border-l-brand-400/50" />
      </div>

      {/* Radial 24-bar audio waveform ring */}
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {PETAL_INDICES.map((i) => {
          const angleDeg = i * 15;
          const harmonic = 0.45 + 0.55 * Math.abs(Math.sin(i * 0.9 + activeLevel * 4));
          const initialLen =
            orbState === "speaking"
              ? 8 + clampedAi * 24 * harmonic
              : orbState === "listening" && !isMuted
                ? 5 + clampedMic * 12 * harmonic
                : orbState === "thinking"
                  ? 6 + (i % 3) * 2
                  : 4;

          return (
            <line
              key={i}
              ref={(el) => {
                barRefs.current[i] = el;
              }}
              x1="100"
              y1={100 - INNER_RADIUS}
              x2="100"
              y2={100 - (INNER_RADIUS + initialLen)}
              transform={`rotate(${angleDeg} 100 100)`}
              stroke="currentColor"
              strokeWidth={orbState === "speaking" ? 2.8 : 2}
              strokeLinecap="round"
              className={cn(
                "transition-colors duration-300",
                orbState === "speaking" && "text-brand-300",
                orbState === "listening" && "text-emerald-300/85",
                orbState === "thinking" && "text-sky-200/80",
                orbState === "idle" && "text-white/25",
              )}
            />
          );
        })}
      </svg>

      {/* Main circular orb sphere */}
      <div
        ref={sphereRef}
        className={cn(
          "relative flex h-28 w-28 items-center justify-center rounded-full border transition-[background,border-color,box-shadow] duration-300 sm:h-32 sm:w-32",
          orbState === "idle" && "animate-orb-breathe",
          orbState === "thinking" && "animate-orb-thinking",
          orbState === "speaking" &&
            "border-sky-200/85 bg-gradient-to-br from-brand-400 via-brand-500 to-brand-700 shadow-glow",
          orbState === "listening" &&
            "border-emerald-300/75 bg-gradient-to-br from-emerald-500/85 via-teal-600/85 to-navy-900 shadow-[0_0_36px_-8px_rgba(16,185,129,0.55)]",
          orbState === "thinking" &&
            "border-sky-300/65 bg-gradient-to-br from-brand-500/85 via-navy-800 to-navy-950 shadow-[0_0_32px_-8px_rgba(59,163,245,0.48)]",
          orbState === "idle" &&
            "border-white/20 bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950",
        )}
        style={{
          transform: `scale(${
            orbState === "speaking"
              ? 1 + clampedAi * 0.14
              : orbState === "listening" && !isMuted
                ? 1 + clampedMic * 0.05
                : 1
          })`,
        }}
      >
        {/* Specular inner glass highlight */}
        <div
          aria-hidden="true"
          className="absolute inset-1.5 rounded-full bg-[radial-gradient(circle_at_32%_28%,rgba(255,255,255,0.48),transparent_58%)]"
        />

        {/* Inner dynamic acoustic ring */}
        <div
          ref={innerRingRef}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-2.5 rounded-full border transition-colors duration-300",
            orbState === "speaking" && "border-white/35",
            orbState === "listening" && "border-emerald-200/30",
            orbState === "thinking" && "border-sky-200/25",
            orbState === "idle" && "border-white/10",
          )}
        />

        {/* Crisp center indicator dot + state label */}
        <div className="relative flex flex-col items-center gap-1.5 text-center">
          <span
            className={cn(
              "h-2.5 w-2.5 rounded-full transition-colors duration-300",
              orbState === "speaking" && "bg-white shadow-[0_0_14px_#fff]",
              orbState === "listening" && "bg-emerald-200 shadow-[0_0_10px_#a7f3d0]",
              orbState === "thinking" && "bg-sky-200 animate-pulse",
              orbState === "idle" && (isMuted ? "bg-amber-300" : "bg-white/50"),
            )}
          />
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-white/95">
            {stateTitle}
          </span>
        </div>
      </div>
    </div>
  );
});
