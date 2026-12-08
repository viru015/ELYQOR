import { memo, useEffect, useRef } from "react";
import { Camera, CameraOff, Lock, RefreshCw, Video, VideoOff } from "lucide-react";
import { Button, cn } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Spinner } from "@/components/ui/Spinner";
import type { CameraPermissionState, CameraStatus } from "@/hooks/useLocalCamera";

export const LocalCameraPreview = memo(function LocalCameraPreview({
  stream,
  status,
  permission,
  deviceLabel,
  error,
  onStart,
  onStop,
  variant = "light",
  compact = false,
  className,
}: {
  stream: MediaStream | null;
  status: CameraStatus;
  permission: CameraPermissionState;
  deviceLabel?: string;
  error?: string;
  onStart: () => void;
  onStop: () => void;
  variant?: "light" | "studio";
  compact?: boolean;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if ("srcObject" in el) {
      el.srcObject = stream;
    }
    return () => {
      if ("srcObject" in el) {
        el.srcObject = null;
      }
    };
  }, [stream]);

  const isStudio = variant === "studio";
  const isActive = status === "active" && stream !== null;

  const statusMeta = (() => {
    if (isActive) return { label: "Camera on", badge: "success" as const };
    if (status === "requesting") return { label: "Requesting access...", badge: "primary" as const };
    if (status === "off") return { label: "Camera off", badge: "neutral" as const };
    if (status === "disconnected") return { label: "Disconnected", badge: "warning" as const };
    if (permission === "denied") return { label: "Access denied", badge: "danger" as const };
    if (permission === "unavailable" || permission === "unsupported") {
      return { label: "Unavailable", badge: "neutral" as const };
    }
    return { label: "Standby", badge: "neutral" as const };
  })();

  return (
    <section
      aria-label="Local camera preview"
      data-camera-status={status}
      data-camera-permission={permission}
      className={cn(
        "overflow-hidden rounded-2xl border transition-colors",
        isStudio
          ? "border-white/15 bg-navy-900/90 text-white shadow-elevated backdrop-blur-md"
          : "border-black/10 bg-white text-ink-900 shadow-card dark:border-white/10 dark:bg-navy-900 dark:text-paper-100",
        className,
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between gap-2 border-b px-3.5 py-2.5",
          isStudio ? "border-white/10" : "border-black/10 dark:border-white/10",
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "h-2 w-2 shrink-0 rounded-full",
              isActive
                ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.75)]"
                : status === "disconnected" || permission === "denied"
                  ? "bg-amber-400"
                  : isStudio
                    ? "bg-white/30"
                    : "bg-ink-400/50",
            )}
            aria-hidden="true"
          />
          <span className="truncate text-xs font-medium">
            {deviceLabel && isActive ? deviceLabel : "Candidate camera"}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <Badge variant={statusMeta.badge} className="text-[10px]">
            {statusMeta.label}
          </Badge>
        </div>
      </div>

      <div
        className={cn(
          "relative w-full overflow-hidden bg-navy-950",
          compact ? "aspect-[4/3]" : "aspect-video",
        )}
      >
        {isActive ? (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            aria-label="Local candidate webcam stream"
            className="h-full w-full -scale-x-100 object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 px-4 py-6 text-center text-slate-300">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200">
              {status === "requesting" ? (
                <Spinner size="md" className="text-brand-300" />
              ) : permission === "denied" || status === "disconnected" || status === "error" ? (
                <CameraOff className="h-5 w-5 text-amber-300" aria-hidden="true" />
              ) : (
                <Camera className="h-5 w-5 text-brand-300" aria-hidden="true" />
              )}
            </div>
            <div className="max-w-xs space-y-1">
              <p className="text-xs font-medium text-white">
                {status === "requesting"
                  ? "Waiting for browser camera permission..."
                  : status === "off"
                    ? "Camera preview paused"
                    : permission === "denied"
                      ? "Camera permission blocked"
                      : status === "disconnected"
                        ? "Camera disconnected"
                        : "Camera unavailable"}
              </p>
              <p className="text-[11px] leading-relaxed text-slate-400">
                {error || "Local video preview stays strictly in your browser and is never uploaded."}
              </p>
            </div>
          </div>
        )}

        <div className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md border border-white/15 bg-navy-950/75 px-2 py-0.5 text-[10px] font-medium text-slate-200 backdrop-blur-sm">
          <Lock className="h-2.5 w-2.5 text-emerald-400" aria-hidden="true" />
          Local only
        </div>
      </div>

      <div
        className={cn(
          "flex items-center justify-between gap-2 px-3.5 py-2.5",
          isStudio ? "bg-white/[0.03]" : "bg-paper-50 dark:bg-white/[0.02]",
        )}
      >
        <span
          className={cn(
            "text-[11px]",
            isStudio ? "text-slate-300" : "text-ink-500 dark:text-slate-400",
          )}
        >
          {isActive ? "Visible during interview" : "Audio / text unaffected"}
        </span>

        {isActive ? (
          <Button
            type="button"
            size="sm"
            variant={isStudio ? "outline" : "ghost"}
            onClick={onStop}
            className={
              isStudio
                ? "h-7 border-white/20 bg-white/10 px-2.5 text-xs text-white hover:bg-white/20"
                : "h-7 px-2.5 text-xs"
            }
          >
            <VideoOff className="h-3.5 w-3.5" aria-hidden="true" />
            Turn camera off
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant={isStudio ? "outline" : "secondary"}
            onClick={onStart}
            loading={status === "requesting"}
            className={
              isStudio
                ? "h-7 border-white/20 bg-white/10 px-2.5 text-xs text-white hover:bg-white/20"
                : "h-7 px-2.5 text-xs"
            }
          >
            {status !== "requesting" &&
              (status === "error" || status === "disconnected" ? (
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Video className="h-3.5 w-3.5" aria-hidden="true" />
              ))}
            {status === "requesting"
              ? "Enabling..."
              : status === "error" || status === "disconnected"
                ? "Retry camera"
                : status === "off"
                  ? "Turn camera on"
                  : "Enable camera"}
          </Button>
        )}
      </div>
    </section>
  );
});
