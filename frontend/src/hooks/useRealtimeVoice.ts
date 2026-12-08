import { useCallback, useEffect, useRef, useState } from "react";
import { apiSaveVoiceTranscripts } from "@/hooks/useAuth";
import { scrubInternalTechTerms } from "@/lib/voiceLabels";
import type { VoiceSessionResponse, VoiceTranscriptInput } from "@/types";

export type MicPermissionState = "prompt" | "granted" | "denied" | "unsupported";
export type VoiceConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "error";
export type VoiceTurnState = "idle" | "ai_speaking" | "listening" | "thinking" | "muted";

type BridgeServerEvent = {
  type: string;
  provider?: string;
  providerDisplayName?: string;
  model?: string;
  voice?: string;
  sampleRate?: number;
  data?: string;
  speaker?: "AI" | "CANDIDATE" | "SYSTEM";
  text?: string;
  sequenceIndex?: number;
  isFinal?: boolean;
  final?: boolean;
  itemId?: string;
  code?: string;
  message?: string;
  quotaExceeded?: boolean;
  reason?: string;
};

function downsampleTo16kPcm16(input: Float32Array, inputSampleRate: number): Int16Array {
  const targetRate = 16000;
  if (inputSampleRate <= targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i] ?? 0));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }
  const ratio = inputSampleRate / targetRate;
  const newLength = Math.round(input.length / ratio);
  const out = new Int16Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < out.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
      accum += input[i] ?? 0;
      count++;
    }
    const sample = count > 0 ? accum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return out;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToFloat32(b64: string): Float32Array {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = Math.floor(len / 2);
  const floats = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    floats[i] = view.getInt16(i * 2, true) / 32768;
  }
  return floats;
}

const DEFAULT_CONNECT_TIMEOUT_MS = 20000;

function normalizeWebSocketOrigin(rawOrigin?: string): string {
  const trimmed = typeof rawOrigin === "string" ? rawOrigin.trim().replace(/\/+$/, "") : "";
  if (!trimmed) return "";

  let origin = trimmed.replace(/^http:\/\//i, "ws://").replace(/^https:\/\//i, "wss://");
  if (origin.endsWith("/ws")) {
    origin = origin.slice(0, -3).replace(/\/+$/, "");
  }
  return origin;
}

export function buildVoiceWebSocketUrl(
  wsPath: string,
  token: string,
  rawWsBase = import.meta.env.VITE_WS_BASE,
  rawApiBase = import.meta.env.VITE_API_BASE,
): string {
  const basePath = wsPath.startsWith("/") ? wsPath : `/${wsPath}`;
  const sep = basePath.includes("?") ? "&" : "?";
  const authQuery = `${sep}token=${encodeURIComponent(token)}`;

  const configuredWs = normalizeWebSocketOrigin(rawWsBase);
  if (configuredWs) {
    return `${configuredWs}${basePath}${authQuery}`;
  }

  const trimmedApi = typeof rawApiBase === "string" ? rawApiBase.trim().replace(/\/+$/, "") : "";
  if (/^https?:\/\//i.test(trimmedApi)) {
    const apiOrigin = normalizeWebSocketOrigin(
      trimmedApi.endsWith("/api") ? trimmedApi.slice(0, -4) : trimmedApi,
    );
    if (apiOrigin) {
      return `${apiOrigin}${basePath}${authQuery}`;
    }
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}${basePath}${authQuery}`;
}

export function useRealtimeVoice({
  interviewId,
  authToken,
  onServerError,
  initialEntries = [],
  connectTimeoutMs = DEFAULT_CONNECT_TIMEOUT_MS,
}: {
  interviewId: string;
  authToken?: string | null;
  onServerError?: (message: string, quotaExceeded?: boolean) => void;
  initialEntries?: VoiceTranscriptInput[];
  connectTimeoutMs?: number;
}) {
  const [micPermission, setMicPermission] = useState<MicPermissionState>(() =>
    typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function"
      ? "prompt"
      : "unsupported",
  );
  const [connectionState, setConnectionState] = useState<VoiceConnectionState>("idle");
  const [turnState, setTurnState] = useState<VoiceTurnState>("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [aiAudioLevel, setAiAudioLevel] = useState(0);
  const [micAudioLevel, setMicAudioLevel] = useState(0);
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState(false);
  const [transcript, setTranscript] = useState<VoiceTranscriptInput[]>(initialEntries);
  const [activeAiCaption, setActiveAiCaption] = useState("");
  const [activeCandidateCaption, setActiveCandidateCaption] = useState("");
  const [questionCount, setQuestionCount] = useState(0);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [error, setError] = useState("");

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const aiAnalyserRef = useRef<AnalyserNode | null>(null);
  const micEnvelopeRef = useRef(0);
  const aiEnvelopeRef = useRef(0);
  const lastPcmPeakRef = useRef<{ level: number; expiresAt: number }>({ level: 0, expiresAt: 0 });
  const liveLevelsRef = useRef<{ ai: number; mic: number }>({ ai: 0, mic: 0 });
  const rafRef = useRef<number | null>(null);
  const connectTimeoutRef = useRef<number | null>(null);
  const connectAttemptRef = useRef(0);
  const sessionReadyRef = useRef(false);
  const serverErrorReceivedRef = useRef(false);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const pendingTurnCompleteRef = useRef(false);
  const onServerErrorRef = useRef(onServerError);
  onServerErrorRef.current = onServerError;

  const sessionIdRef = useRef<string | null>(null);
  const seqRef = useRef<number>(
    initialEntries.length > 0
      ? Math.max(...initialEntries.map((e) => e.sequenceIndex)) + 1
      : 0,
  );
  const transcriptRef = useRef<VoiceTranscriptInput[]>(initialEntries);
  const syncedSeqsRef = useRef<Set<number>>(new Set(initialEntries.map((e) => e.sequenceIndex)));
  const activeAiRef = useRef("");
  const activeCandidateRef = useRef("");
  const isMutedRef = useRef(false);
  const unmountedRef = useRef(false);

  useEffect(() => {
    if (initialEntries.length > 0 && transcriptRef.current.length === 0) {
      transcriptRef.current = initialEntries;
      setTranscript(initialEntries);
      seqRef.current = Math.max(...initialEntries.map((e) => e.sequenceIndex)) + 1;
      syncedSeqsRef.current = new Set(initialEntries.map((e) => e.sequenceIndex));
      setQuestionCount(initialEntries.filter((e) => e.speaker === "AI").length);
    }
  }, [initialEntries]);

  const clearConnectTimeout = useCallback(() => {
    if (connectTimeoutRef.current != null) {
      window.clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }
  }, []);

  const stopScheduledAudio = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    });
    activeSourcesRef.current = [];
    if (audioCtxRef.current) {
      nextPlayTimeRef.current = audioCtxRef.current.currentTime;
    } else {
      nextPlayTimeRef.current = 0;
    }
  }, []);

  const cleanupMediaAndSocket = useCallback(
    (preserveAudioContext = false) => {
      clearConnectTimeout();
      sessionReadyRef.current = false;
      pendingTurnCompleteRef.current = false;

      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      stopScheduledAudio();
      if (processorRef.current) {
        try {
          processorRef.current.onaudioprocess = null;
          processorRef.current.disconnect();
        } catch {
          // ignore
        }
        processorRef.current = null;
      }
      if (micSourceRef.current) {
        try {
          micSourceRef.current.disconnect();
        } catch {
          // ignore
        }
        micSourceRef.current = null;
      }
      micAnalyserRef.current = null;
      micEnvelopeRef.current = 0;
      aiEnvelopeRef.current = 0;
      lastPcmPeakRef.current = { level: 0, expiresAt: 0 };
      liveLevelsRef.current = { ai: 0, mic: 0 };
      setAiAudioLevel(0);
      setMicAudioLevel(0);

      if (wsRef.current) {
        const ws = wsRef.current;
        wsRef.current = null;
        try {
          ws.onopen = null;
          ws.onmessage = null;
          ws.onerror = null;
          ws.onclose = null;
          ws.close();
        } catch {
          // ignore
        }
      }
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((track) => track.stop());
        micStreamRef.current = null;
      }
      if (!preserveAudioContext) {
        aiAnalyserRef.current = null;
        setAudioAutoplayBlocked(false);
        if (audioCtxRef.current) {
          audioCtxRef.current.close().catch(() => {});
          audioCtxRef.current = null;
        }
      }
    },
    [clearConnectTimeout, stopScheduledAudio],
  );

  const ensurePlaybackAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      if (audioCtxRef.current.state === "suspended") {
        void audioCtxRef.current
          .resume()
          .then(() => setAudioAutoplayBlocked(false))
          .catch(() => setAudioAutoplayBlocked(true));
      }
      return audioCtxRef.current;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;

    const aiAnalyser = ctx.createAnalyser();
    aiAnalyser.fftSize = 1024;
    aiAnalyser.smoothingTimeConstant = 0.72;
    aiAnalyser.connect(ctx.destination);
    aiAnalyserRef.current = aiAnalyser;

    if (ctx.state === "suspended") {
      void ctx
        .resume()
        .then(() => {
          setAudioAutoplayBlocked(ctx.state === "suspended");
        })
        .catch(() => setAudioAutoplayBlocked(true));
    } else {
      setAudioAutoplayBlocked(false);
    }
    return ctx;
  }, []);

  const preparePlaybackAudio = useCallback(() => {
    ensurePlaybackAudioContext();
  }, [ensurePlaybackAudioContext]);

  const resumePlaybackAudio = useCallback(async () => {
    const ctx = ensurePlaybackAudioContext();
    if (!ctx) return;
    try {
      await ctx.resume();
      setAudioAutoplayBlocked(ctx.state === "suspended");
    } catch {
      setAudioAutoplayBlocked(true);
    }
  }, [ensurePlaybackAudioContext]);

  const flushPendingTranscripts = useCallback(
    async (includeInProgress = false): Promise<VoiceTranscriptInput[]> => {
      const sid = sessionIdRef.current;
      const list = [...transcriptRef.current];

      if (includeInProgress) {
        if (activeAiRef.current.trim()) {
          list.push({
            speaker: "AI",
            transcriptText: activeAiRef.current.trim(),
            sequenceIndex: seqRef.current++,
            final: false,
            spokenAt: new Date().toISOString(),
          });
          activeAiRef.current = "";
          setActiveAiCaption("");
        }
        if (activeCandidateRef.current.trim()) {
          list.push({
            speaker: "CANDIDATE",
            transcriptText: activeCandidateRef.current.trim(),
            sequenceIndex: seqRef.current++,
            final: false,
            spokenAt: new Date().toISOString(),
          });
          activeCandidateRef.current = "";
          setActiveCandidateCaption("");
        }
        transcriptRef.current = list;
        setTranscript(list);
      }

      const unsynced = list.filter((item) => !syncedSeqsRef.current.has(item.sequenceIndex));
      if (sid && unsynced.length > 0) {
        try {
          await apiSaveVoiceTranscripts(interviewId, sid, unsynced);
          unsynced.forEach((item) => syncedSeqsRef.current.add(item.sequenceIndex));
        } catch {
          // Keep in memory so completion endpoint still saves them
        }
      }
      return list;
    },
    [interviewId],
  );

  const startLevelSampling = useCallback(() => {
    if (rafRef.current != null) return;
    let micBuf: Uint8Array | null = null;
    let aiBuf: Uint8Array | null = null;
    let lastReactEmitAt = 0;

    const quantizeForUi = (rms: number) => {
      if (rms < 0.015) return 0;
      return Math.round(rms * 25) / 25;
    };

    const computeRms = (analyser: AnalyserNode | null, isMic: boolean): number => {
      if (!analyser) return 0;
      const needed = analyser.frequencyBinCount;
      let data = isMic ? micBuf : aiBuf;
      if (!data || data.length !== needed) {
        data = new Uint8Array(needed);
        if (isMic) micBuf = data;
        else aiBuf = data;
      }
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i]! - 128) / 128;
        sum += v * v;
      }
      return Math.min(1, Math.sqrt(sum / data.length) * 3.8);
    };

    const smoothEnvelope = (prev: number, target: number) => {
      const rate = target > prev ? 0.42 : 0.14;
      const next = prev + (target - prev) * rate;
      return next < 0.012 ? 0 : next;
    };

    const tick = (now: number) => {
      if (unmountedRef.current) return;

      const rawMic = isMutedRef.current ? 0 : computeRms(micAnalyserRef.current, true);
      const rawAnalyserAi = computeRms(aiAnalyserRef.current, false);
      const fallbackAi =
        activeSourcesRef.current.length > 0 && performance.now() < lastPcmPeakRef.current.expiresAt
          ? lastPcmPeakRef.current.level
          : 0;
      const rawAi = Math.max(rawAnalyserAi, fallbackAi * 0.65);

      const nextMic = smoothEnvelope(micEnvelopeRef.current, rawMic);
      const nextAi = smoothEnvelope(aiEnvelopeRef.current, rawAi);
      micEnvelopeRef.current = nextMic;
      aiEnvelopeRef.current = nextAi;
      liveLevelsRef.current = { ai: nextAi, mic: nextMic };

      // Throttle React state updates (~12.5 Hz) to avoid 30-60fps parent tree re-renders
      if (now - lastReactEmitAt >= 80) {
        lastReactEmitAt = now;
        const uiMic = quantizeForUi(nextMic);
        const uiAi = quantizeForUi(nextAi);
        setMicAudioLevel((prev) => (prev === uiMic ? prev : uiMic));
        setAiAudioLevel((prev) => (prev === uiAi ? prev : uiAi));
      }

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const enqueueAiAudio = useCallback(
    (base64Pcm: string, sampleRate: number) => {
      const ctx = ensurePlaybackAudioContext();
      if (!ctx) return;
      startLevelSampling();
      if (ctx.state === "suspended") {
        setAudioAutoplayBlocked(true);
        void ctx
          .resume()
          .then(() => setAudioAutoplayBlocked(false))
          .catch(() => setAudioAutoplayBlocked(true));
      }
      const floats = base64ToFloat32(base64Pcm);
      if (floats.length === 0) return;

      let sum = 0;
      for (let i = 0; i < floats.length; i++) {
        const sample = floats[i] ?? 0;
        sum += sample * sample;
      }
      const chunkRms = Math.min(1, Math.sqrt(sum / floats.length) * 3.5);

      const buffer = ctx.createBuffer(1, floats.length, sampleRate);
      buffer.getChannelData(0).set(floats);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      if (aiAnalyserRef.current) {
        src.connect(aiAnalyserRef.current);
      } else {
        src.connect(ctx.destination);
      }

      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.02, nextPlayTimeRef.current);
      const endAt = startAt + buffer.duration;
      nextPlayTimeRef.current = endAt;
      const totalLeadMs = Math.max(250, (endAt - now) * 1000 + 80);
      lastPcmPeakRef.current = {
        level: Math.max(chunkRms, 0.14),
        expiresAt: performance.now() + totalLeadMs,
      };
      pendingTurnCompleteRef.current = false;
      activeSourcesRef.current.push(src);
      src.onended = () => {
        const remaining = activeSourcesRef.current.filter((s) => s !== src);
        activeSourcesRef.current = remaining;
        if (remaining.length === 0 && pendingTurnCompleteRef.current && sessionReadyRef.current) {
          pendingTurnCompleteRef.current = false;
          setTurnState(isMutedRef.current ? "muted" : "listening");
        }
      };
      src.start(startAt);
    },
    [ensurePlaybackAudioContext, startLevelSampling],
  );

  const startMicrophoneCapture = useCallback(
    async (attemptId: number): Promise<boolean> => {
      if (unmountedRef.current || attemptId !== connectAttemptRef.current) return false;
      if (micStreamRef.current) return true;

      if (typeof navigator === "undefined" || typeof navigator.mediaDevices?.getUserMedia !== "function") {
        setMicPermission("unsupported");
        setConnectionState("error");
        setError("Your browser does not support microphone capture for real-time voice interviews.");
        return false;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (err) {
        if (unmountedRef.current || attemptId !== connectAttemptRef.current) return false;
        const domErr = err as DOMException;
        if (domErr?.name === "NotAllowedError" || domErr?.name === "PermissionDeniedError") {
          setMicPermission("denied");
          setError(
            "Microphone access was denied. Allow microphone access in your browser settings and retry, or switch to Text Interview mode.",
          );
        } else {
          setError(domErr?.message || "Could not access microphone device.");
        }
        setConnectionState("error");
        cleanupMediaAndSocket();
        return false;
      }

      if (unmountedRef.current || attemptId !== connectAttemptRef.current || !sessionReadyRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      micStreamRef.current = stream;
      setMicPermission("granted");

      const ctx = ensurePlaybackAudioContext();
      if (ctx) {
        const micSource = ctx.createMediaStreamSource(stream);
        micSourceRef.current = micSource;

        const micAnalyser = ctx.createAnalyser();
        micAnalyser.fftSize = 1024;
        micAnalyser.smoothingTimeConstant = 0.72;
        micSource.connect(micAnalyser);
        micAnalyserRef.current = micAnalyser;

        const processor = ctx.createScriptProcessor(2048, 1, 1);
        processorRef.current = processor;
        processor.onaudioprocess = (audioEvent) => {
          if (isMutedRef.current || !sessionReadyRef.current) return;
          const socket = wsRef.current;
          if (!socket || socket.readyState !== WebSocket.OPEN) return;
          const channelData = audioEvent.inputBuffer.getChannelData(0);
          const pcm16 = downsampleTo16kPcm16(channelData, ctx.sampleRate);
          socket.send(
            JSON.stringify({
              type: "audio_chunk",
              data: int16ToBase64(pcm16),
            }),
          );
        };
        micSource.connect(processor);
        // Connect processor through a silent gain node so ScriptProcessor ticks without mic echo
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;
        processor.connect(silentGain);
        silentGain.connect(ctx.destination);
      }

      startLevelSampling();
      return true;
    },
    [cleanupMediaAndSocket, ensurePlaybackAudioContext, startLevelSampling],
  );

  const handleBridgeEvent = useCallback(
    (ev: BridgeServerEvent, attemptId: number) => {
      if (attemptId !== connectAttemptRef.current) return;
      switch (ev.type) {
        case "ready": {
          clearConnectTimeout();
          sessionReadyRef.current = true;
          startMicrophoneCapture(attemptId)
            .then((micOk) => {
              if (!micOk || unmountedRef.current || attemptId !== connectAttemptRef.current) return;
              setConnectionState("connected");
              setTurnState((prev) => {
                if (isMutedRef.current) return "muted";
                return prev === "ai_speaking" || prev === "listening" ? prev : "thinking";
              });
            })
            .catch(() => {});
          break;
        }

        case "ai_audio":
          pendingTurnCompleteRef.current = false;
          setTurnState("ai_speaking");
          if (ev.data) {
            enqueueAiAudio(ev.data, ev.sampleRate ?? 24000);
          }
          break;

        case "interrupted":
          pendingTurnCompleteRef.current = false;
          stopScheduledAudio();
          setTurnState(isMutedRef.current ? "muted" : "listening");
          break;

        case "transcript": {
          const speaker = ev.speaker === "AI" || ev.speaker === "SYSTEM" ? ev.speaker : "CANDIDATE";
          const text = ev.text ?? "";
          const eventIsFinal = Boolean(ev.final ?? ev.isFinal);
          if (!eventIsFinal) {
            if (speaker === "AI") {
              activeAiRef.current = text;
              setActiveAiCaption(text);
              setTurnState("ai_speaking");
            } else {
              activeCandidateRef.current = text;
              setActiveCandidateCaption(text);
              if (activeSourcesRef.current.length === 0) {
                setTurnState(isMutedRef.current ? "muted" : "listening");
              }
            }
          } else {
            if (speaker === "AI") {
              activeAiRef.current = "";
              setActiveAiCaption("");
            } else {
              activeCandidateRef.current = "";
              setActiveCandidateCaption("");
            }
            if (text.trim()) {
              const seq = typeof ev.sequenceIndex === "number" ? ev.sequenceIndex : seqRef.current++;
              seqRef.current = Math.max(seqRef.current, seq + 1);
              // Server bridge already persists final turns; mark synced
              syncedSeqsRef.current.add(seq);
              const entry: VoiceTranscriptInput = {
                speaker,
                transcriptText: text.trim(),
                realtimeItemId: ev.itemId,
                sequenceIndex: seq,
                final: true,
                spokenAt: new Date().toISOString(),
              };
              transcriptRef.current = [...transcriptRef.current, entry];
              setTranscript(transcriptRef.current);
              if (speaker === "AI") {
                setQuestionCount((c) => c + 1);
              }
            }
          }
          break;
        }

        case "turn_complete":
          if (activeSourcesRef.current.length > 0) {
            pendingTurnCompleteRef.current = true;
          } else {
            pendingTurnCompleteRef.current = false;
            setTurnState(isMutedRef.current ? "muted" : "listening");
          }
          break;

        case "error": {
          clearConnectTimeout();
          pendingTurnCompleteRef.current = false;
          serverErrorReceivedRef.current = true;
          const msg = ev.message ? scrubInternalTechTerms(ev.message) : "Voice session error.";
          setError(msg);
          if (ev.quotaExceeded) {
            setQuotaExceeded(true);
          }
          setConnectionState("error");
          setTurnState("idle");
          onServerErrorRef.current?.(msg, ev.quotaExceeded);
          if (!sessionReadyRef.current) {
            cleanupMediaAndSocket();
          }
          break;
        }

        case "provider_closed":
          clearConnectTimeout();
          pendingTurnCompleteRef.current = false;
          sessionReadyRef.current = false;
          setConnectionState((prev) => (prev === "error" ? prev : "disconnected"));
          setTurnState("idle");
          break;

        default:
          break;
      }
    },
    [
      clearConnectTimeout,
      cleanupMediaAndSocket,
      enqueueAiAudio,
      startMicrophoneCapture,
      stopScheduledAudio,
    ],
  );

  const connect = useCallback(
    async (session: VoiceSessionResponse, isReconnect = false) => {
      const attemptId = ++connectAttemptRef.current;
      // Preserve an existing gesture-unlocked AudioContext across preparePlaybackAudio() -> connect()
      cleanupMediaAndSocket(true);
      setError("");
      setQuotaExceeded(false);
      serverErrorReceivedRef.current = false;
      sessionIdRef.current = session.sessionId;
      setTurnState("idle");
      setConnectionState(isReconnect ? "reconnecting" : "connecting");

      if (typeof navigator === "undefined" || typeof navigator.mediaDevices?.getUserMedia !== "function") {
        setMicPermission("unsupported");
        setConnectionState("error");
        setError("Your browser does not support microphone capture for real-time voice interviews.");
        return false;
      }

      const token =
        authToken ?? (typeof localStorage !== "undefined" ? localStorage.getItem("mockmate_token") : null) ?? "";
      if (!token) {
        setConnectionState("error");
        setError("Missing authentication token. Please sign in again.");
        return false;
      }

      // Unlock playback AudioContext immediately during user gesture before WebSocket setup
      ensurePlaybackAudioContext();

      const wsUrl = buildVoiceWebSocketUrl(session.wsPath, token);

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        connectTimeoutRef.current = window.setTimeout(() => {
          if (unmountedRef.current || attemptId !== connectAttemptRef.current || sessionReadyRef.current) return;
          setError(
            "Timed out waiting for live voice session initialization. Please retry or switch to Text Mode.",
          );
          setConnectionState("error");
          setTurnState("idle");
          cleanupMediaAndSocket();
        }, connectTimeoutMs);

        ws.onmessage = (msgEvent) => {
          try {
            const parsed = JSON.parse(String(msgEvent.data)) as BridgeServerEvent;
            handleBridgeEvent(parsed, attemptId);
          } catch {
            // ignore malformed frames
          }
        };

        ws.onerror = () => {
          if (unmountedRef.current || attemptId !== connectAttemptRef.current) return;
          clearConnectTimeout();
          serverErrorReceivedRef.current = true;
          setError("Live voice connection failed. Please retry or switch to Text Mode.");
          setConnectionState("error");
          setTurnState("idle");
          cleanupMediaAndSocket();
        };

        ws.onclose = (closeEvent) => {
          if (unmountedRef.current || attemptId !== connectAttemptRef.current) return;
          clearConnectTimeout();
          void flushPendingTranscripts(true);
          if (!sessionReadyRef.current && !serverErrorReceivedRef.current) {
            const reason = closeEvent?.reason ? `: ${closeEvent.reason}` : "";
            const code = closeEvent?.code ? ` (code ${closeEvent.code})` : "";
            setError(`Voice connection closed before initialization completed${code}${reason}.`);
            setConnectionState("error");
          } else {
            setConnectionState((prev) => (prev === "error" ? prev : "disconnected"));
          }
          sessionReadyRef.current = false;
          setTurnState("idle");
        };

        return true;
      } catch (err) {
        clearConnectTimeout();
        const msg = err instanceof Error ? err.message : "Failed to initialize voice audio stream.";
        setError(msg);
        setConnectionState("error");
        cleanupMediaAndSocket();
        return false;
      }
    },
    [
      authToken,
      cleanupMediaAndSocket,
      clearConnectTimeout,
      connectTimeoutMs,
      ensurePlaybackAudioContext,
      flushPendingTranscripts,
      handleBridgeEvent,
    ],
  );

  const cancelConnect = useCallback(() => {
    connectAttemptRef.current += 1;
    cleanupMediaAndSocket();
    setError("");
    setConnectionState("idle");
    setTurnState("idle");
  }, [cleanupMediaAndSocket]);

  const toggleMute = useCallback(() => {
    const next = !isMutedRef.current;
    isMutedRef.current = next;
    setIsMuted(next);
    if (micStreamRef.current) {
      micStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
    if (next && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "end_of_turn" }));
    }
    setTurnState((prev) => {
      if (next) return "muted";
      return prev === "muted" ? "listening" : prev;
    });
  }, []);

  const disconnect = useCallback(async () => {
    connectAttemptRef.current += 1;
    let entries: VoiceTranscriptInput[] = transcriptRef.current;
    try {
      entries = await flushPendingTranscripts(true);
    } catch {
      entries = transcriptRef.current;
    }
    try {
      cleanupMediaAndSocket();
    } catch {
      // Ensure WebSocket/AudioContext cleanup errors never block interview completion
    }
    setConnectionState("disconnected");
    setTurnState("idle");
    return entries;
  }, [cleanupMediaAndSocket, flushPendingTranscripts]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      cleanupMediaAndSocket();
    };
  }, [cleanupMediaAndSocket]);

  return {
    micPermission,
    connectionState,
    turnState,
    isMuted,
    aiAudioLevel,
    micAudioLevel,
    audioAutoplayBlocked,
    transcript,
    activeAiCaption,
    activeCandidateCaption,
    questionCount,
    quotaExceeded,
    error,
    connect,
    cancelConnect,
    disconnect,
    toggleMute,
    preparePlaybackAudio,
    resumePlaybackAudio,
    flushPendingTranscripts,
    getLiveAudioLevels: () => liveLevelsRef.current,
    getUnsavedAndAllTranscripts: () => transcriptRef.current,
  };
}
