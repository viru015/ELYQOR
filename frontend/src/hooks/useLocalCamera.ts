import { useCallback, useEffect, useRef, useState } from "react";

export type CameraPermissionState =
  | "prompt"
  | "granted"
  | "denied"
  | "unavailable"
  | "unsupported";

export type CameraStatus =
  | "idle"
  | "requesting"
  | "active"
  | "off"
  | "disconnected"
  | "error";

function mapCameraError(err: unknown): {
  permission: CameraPermissionState;
  status: CameraStatus;
  message: string;
} {
  const name =
    typeof err === "object" && err !== null && "name" in err
      ? String((err as { name?: unknown }).name)
      : "";
  const msg =
    typeof err === "object" && err !== null && "message" in err
      ? String((err as { message?: unknown }).message)
      : "";

  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return {
      permission: "denied",
      status: "error",
      message: "Camera permission was denied. Enable browser camera access or continue without video.",
    };
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") {
    return {
      permission: "unavailable",
      status: "error",
      message: "No local webcam device was detected. You can continue your interview without video.",
    };
  }
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") {
    return {
      permission: "granted",
      status: "error",
      message: "Camera is currently in use by another application or could not start.",
    };
  }
  return {
    permission: "unavailable",
    status: "error",
    message: msg || "Unable to access local camera.",
  };
}

/**
 * Local-only webcam lifecycle hook for live interviews.
 * Video tracks stay strictly on the client (<video srcObject>) and are never sent over network/WebSockets.
 */
export function useLocalCamera({ autoStart = false }: { autoStart?: boolean } = {}) {
  const supported =
    typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function";

  const [permission, setPermission] = useState<CameraPermissionState>(
    supported ? "prompt" : "unsupported",
  );
  const [status, setStatus] = useState<CameraStatus>(supported ? "idle" : "error");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [deviceLabel, setDeviceLabel] = useState("");
  const [error, setError] = useState(
    supported ? "" : "Camera capture is not supported in this browser environment.",
  );

  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const requestingRef = useRef(false);

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.onended = null;
        try {
          track.stop();
        } catch {
          // Ignore track cleanup failures
        }
      }
      streamRef.current = null;
    }
    if (mountedRef.current) {
      setStream(null);
      setDeviceLabel("");
    }
  }, []);

  const stopCamera = useCallback(() => {
    releaseStream();
    if (mountedRef.current) {
      setStatus("off");
      setError("");
    }
  }, [releaseStream]);

  const startCamera = useCallback(async () => {
    if (!supported) {
      setPermission("unsupported");
      setStatus("error");
      setError("Camera capture is not supported in this browser environment.");
      return false;
    }
    if (requestingRef.current) return false;
    if (streamRef.current && streamRef.current.getVideoTracks().some((t) => t.readyState === "live")) {
      setStatus("active");
      setError("");
      return true;
    }

    requestingRef.current = true;
    setStatus("requesting");
    setError("");

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      if (!mountedRef.current) {
        mediaStream.getTracks().forEach((t) => t.stop());
        return false;
      }

      releaseStream();
      streamRef.current = mediaStream;
      const videoTrack = mediaStream.getVideoTracks()[0];
      if (videoTrack) {
        setDeviceLabel(videoTrack.label || "Built-in camera");
        videoTrack.onended = () => {
          if (!mountedRef.current) return;
          streamRef.current = null;
          setStream(null);
          setDeviceLabel("");
          setStatus("disconnected");
          setError("Camera disconnected. Reconnect your webcam or continue without video.");
        };
      }

      setPermission("granted");
      setStream(mediaStream);
      setStatus("active");
      return true;
    } catch (err) {
      if (!mountedRef.current) return false;
      const mapped = mapCameraError(err);
      setPermission(mapped.permission);
      setStatus(mapped.status);
      setError(mapped.message);
      return false;
    } finally {
      requestingRef.current = false;
    }
  }, [releaseStream, supported]);

  const toggleCamera = useCallback(() => {
    if (status === "active") {
      stopCamera();
    } else {
      void startCamera();
    }
  }, [startCamera, status, stopCamera]);

  useEffect(() => {
    mountedRef.current = true;
    if (autoStart && supported) {
      void startCamera();
    }
    return () => {
      mountedRef.current = false;
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.onended = null;
          try {
            track.stop();
          } catch {
            // Ignore cleanup failure
          }
        }
        streamRef.current = null;
      }
    };
    // Only manage mount/unmount lifecycle once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    supported,
    permission,
    status,
    stream,
    deviceLabel,
    error,
    isActive: status === "active" && stream !== null,
    startCamera,
    stopCamera,
    toggleCamera,
  };
}
