import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useLocalCamera } from "@/hooks/useLocalCamera";

function createFakeVideoStream() {
  const track: {
    kind: string;
    label: string;
    readyState: string;
    stop: ReturnType<typeof vi.fn>;
    onended: (() => void) | null;
  } = {
    kind: "video",
    label: "Integrated Webcam",
    readyState: "live",
    stop: vi.fn(() => {
      track.readyState = "ended";
    }),
    onended: null,
  };
  return {
    stream: {
      getTracks: () => [track],
      getVideoTracks: () => [track],
    } as unknown as MediaStream,
    track,
  };
}

describe("useLocalCamera", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("acquires local video-only stream on startCamera and stops all tracks on unmount", async () => {
    const fake = createFakeVideoStream();
    const getUserMedia = vi.fn().mockResolvedValue(fake.stream);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    const { result, unmount } = renderHook(() => useLocalCamera({ autoStart: false }));

    expect(result.current.status).toBe("idle");
    let ok = false;
    await act(async () => {
      ok = await result.current.startCamera();
    });

    expect(ok).toBe(true);
    expect(getUserMedia).toHaveBeenCalledWith({
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false,
    });
    expect(result.current.status).toBe("active");
    expect(result.current.permission).toBe("granted");
    expect(result.current.deviceLabel).toBe("Integrated Webcam");

    unmount();
    expect(fake.track.stop).toHaveBeenCalledTimes(1);
  });

  it("handles permission denied gracefully without throwing", async () => {
    const err = Object.assign(new Error("Permission denied"), { name: "NotAllowedError" });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockRejectedValue(err) },
    });

    const { result } = renderHook(() => useLocalCamera({ autoStart: false }));

    await act(async () => {
      await result.current.startCamera();
    });

    expect(result.current.permission).toBe("denied");
    expect(result.current.status).toBe("error");
    expect(result.current.error).toContain("permission was denied");
    expect(result.current.stream).toBeNull();
  });

  it("detects disconnected camera when video track ends", async () => {
    const fake = createFakeVideoStream();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(fake.stream) },
    });

    const { result } = renderHook(() => useLocalCamera({ autoStart: false }));

    await act(async () => {
      await result.current.startCamera();
    });
    expect(result.current.status).toBe("active");

    act(() => {
      fake.track.onended?.();
    });

    expect(result.current.status).toBe("disconnected");
    expect(result.current.stream).toBeNull();
    expect(result.current.error).toContain("disconnected");
  });

  it("turns off camera cleanly without making any network/fetch/WebSocket transmissions", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const fake = createFakeVideoStream();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(fake.stream) },
    });

    const { result } = renderHook(() => useLocalCamera({ autoStart: false }));
    await act(async () => {
      await result.current.startCamera();
    });
    expect(result.current.status).toBe("active");

    act(() => {
      result.current.stopCamera();
    });

    expect(result.current.status).toBe("off");
    expect(result.current.stream).toBeNull();
    expect(fake.track.stop).toHaveBeenCalledTimes(1);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
