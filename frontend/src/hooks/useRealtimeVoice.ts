import { useCallback, useEffect, useRef, useState } from "react";
import { apiSaveVoiceTranscripts } from "@/hooks/useAuth";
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

export function buildVoiceWebSocketUrl(wsPath: string, token: string): string {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const base = wsPath.startsWith("/") ? wsPath : `/${wsPath}`;
  return `${protocol}//${window.location.host}${base}?token=${encodeURIComponent(token)}`;
}

export function useRealtimeVoice({
  interviewId,
  authToken,
  onServerError,
  initialEntries = [],
}: {
  interviewId: string;
  authToken?: string | null;
  onServerError?: (message: string, quotaExceeded?: boolean) => void;
  initialEntries?: VoiceTranscriptInput[];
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
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const aiAnalyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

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

  const cleanupMediaAndSocket = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    stopScheduledAudio();
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    micAnalyserRef.current = null;
    aiAnalyserRef.current = null;
    setAiAudioLevel(0);
    setMicAudioLevel(0);

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, [stopScheduledAudio]);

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
            isFinal: false,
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
            isFinal: false,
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

  const enqueueAiAudio = useCallback((base64Pcm: string, sampleRate: number) => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const floats = base64ToFloat32(base64Pcm);
    if (floats.length === 0) return;

    const buffer = ctx.createBuffer(1, floats.length, sampleRate);
    buffer.getChannelData(0).set(floats);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (aiAnalyserRef.current) {
      src.connect(aiAnalyserRef.current);
      aiAnalyserRef.current.connect(ctx.destination);
    } else {
      src.connect(ctx.destination);
    }

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextPlayTimeRef.current);
    nextPlayTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(src);
    src.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== src);
    };
    src.start(startAt);
  }, []);

  const handleBridgeEvent = useCallback(
    (ev: BridgeServerEvent) => {
      switch (ev.type) {
        case "ready":
          setConnectionState("connected");
          setTurnState(isMutedRef.current ? "muted" : "thinking");
          break;

        case "ai_audio":
          setTurnState("ai_speaking");
          if (ev.data) {
            enqueueAiAudio(ev.data, ev.sampleRate ?? 24000);
          }
          break;

        case "interrupted":
          stopScheduledAudio();
          setTurnState(isMutedRef.current ? "muted" : "listening");
          break;

        case "transcript": {
          const speaker = ev.speaker === "AI" || ev.speaker === "SYSTEM" ? ev.speaker : "CANDIDATE";
          const text = ev.text ?? "";
          if (!ev.isFinal) {
            if (speaker === "AI") {
              activeAiRef.current = text;
              setActiveAiCaption(text);
              setTurnState("ai_speaking");
            } else {
              activeCandidateRef.current = text;
              setActiveCandidateCaption(text);
              setTurnState(isMutedRef.current ? "muted" : "listening");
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
                isFinal: true,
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
          setTurnState(isMutedRef.current ? "muted" : "listening");
          break;

        case "error": {
          const msg = ev.message || "Voice session error.";
          setError(msg);
          if (ev.quotaExceeded) {
            setQuotaExceeded(true);
          }
          setConnectionState("error");
          onServerError?.(msg, ev.quotaExceeded);
          break;
        }

        case "provider_closed":
          setConnectionState("disconnected");
          setTurnState("idle");
          break;

        default:
          break;
      }
    },
    [enqueueAiAudio, onServerError, stopScheduledAudio],
  );

  const startLevelSampling = useCallback(() => {
    const computeRms = (analyser: AnalyserNode | null): number => {
      if (!analyser) return 0;
      const data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i]! - 128) / 128;
        sum += v * v;
      }
      return Math.min(1, Math.sqrt(sum / data.length) * 3.2);
    };

    const tick = () => {
      if (unmountedRef.current) return;
      setMicAudioLevel(isMutedRef.current ? 0 : computeRms(micAnalyserRef.current));
      setAiAudioLevel(computeRms(aiAnalyserRef.current));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const connect = useCallback(
    async (session: VoiceSessionResponse, isReconnect = false) => {
      cleanupMediaAndSocket();
      setError("");
      setQuotaExceeded(false);
      sessionIdRef.current = session.sessionId;
      setConnectionState(isReconnect ? "reconnecting" : "connecting");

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
        setMicPermission("granted");
      } catch (err) {
        const domErr = err as DOMException;
        if (domErr?.name === "NotAllowedError" || domErr?.name === "PermissionDeniedError") {
          setMicPermission("denied");
          setError("Microphone access was denied. Allow microphone access in your browser settings and retry, or switch to Text Interview mode.");
        } else {
          setError(domErr?.message || "Could not access microphone device.");
        }
        setConnectionState("error");
        return false;
      }

      micStreamRef.current = stream;
      const token = authToken ?? (typeof localStorage !== "undefined" ? localStorage.getItem("mockmate_token") : null) ?? "";
      const wsUrl = buildVoiceWebSocketUrl(session.wsPath, token);

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;

          const micSource = ctx.createMediaStreamSource(stream);
          const micAnalyser = ctx.createAnalyser();
          micAnalyser.fftSize = 256;
          micSource.connect(micAnalyser);
          micAnalyserRef.current = micAnalyser;

          const aiAnalyser = ctx.createAnalyser();
          aiAnalyser.fftSize = 256;
          aiAnalyserRef.current = aiAnalyser;

          const processor = ctx.createScriptProcessor(2048, 1, 1);
          processorRef.current = processor;
          processor.onaudioprocess = (audioEvent) => {
            if (isMutedRef.current) return;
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
          // Connect processor through a silent gain node so scriptProcessor ticks without mic echo
          const silentGain = ctx.createGain();
          silentGain.gain.value = 0;
          processor.connect(silentGain);
          silentGain.connect(ctx.destination);
        }

        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onmessage = (msgEvent) => {
          try {
            const parsed = JSON.parse(String(msgEvent.data)) as BridgeServerEvent;
            handleBridgeEvent(parsed);
          } catch {
            // ignore malformed frames
          }
        };

        ws.onerror = () => {
          if (!unmountedRef.current) {
            setError("Voice WebSocket connection failed.");
            setConnectionState("error");
          }
        };

        ws.onclose = () => {
          if (!unmountedRef.current) {
            void flushPendingTranscripts(true);
            setConnectionState((prev) => (prev === "error" ? prev : "disconnected"));
            setTurnState("idle");
          }
        };

        startLevelSampling();
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to initialize voice audio stream.";
        setError(msg);
        setConnectionState("error");
        cleanupMediaAndSocket();
        return false;
      }
    },
    [authToken, cleanupMediaAndSocket, flushPendingTranscripts, handleBridgeEvent, startLevelSampling],
  );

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
    const entries = await flushPendingTranscripts(true);
    cleanupMediaAndSocket();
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
    transcript,
    activeAiCaption,
    activeCandidateCaption,
    questionCount,
    quotaExceeded,
    error,
    connect,
    disconnect,
    toggleMute,
    flushPendingTranscripts,
    getUnsavedAndAllTranscripts: () => transcriptRef.current,
  };
}
