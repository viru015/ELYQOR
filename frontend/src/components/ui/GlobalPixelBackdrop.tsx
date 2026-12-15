import { useEffect, useRef } from "react";

interface TrailPoint {
  x: number;
  y: number;
  age: number;
  strength: number;
}

interface RippleBurst {
  x: number;
  y: number;
  radius: number;
  age: number;
}

// Wild thermal pixel palette: black/slate, cobalt blue, warm yellow, red-orange
const HOT_COLORS = ["#111111", "#2563EB", "#FACC15", "#EF4444"] as const;

/**
 * Full-viewport interactive pixel-matrix canvas inspired by wild.as.
 * Renders behind the entire application (fixed inset-0 pointer-events-none),
 * reacting to global pointer movement, clicks, and scroll position.
 */
export function GlobalPixelBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const trail: TrailPoint[] = [];
    const ripples: RippleBurst[] = [];
    let lastPointer = { x: -999, y: -999 };
    let time = 0;
    let rafId = 0;

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) return;
      lastPointer = { x: e.clientX, y: e.clientY };
      trail.push({
        x: e.clientX,
        y: e.clientY,
        age: 0,
        strength: Math.min(1.8, 0.9 + dist / 45),
      });
      if (trail.length > 28) trail.shift();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (reducedMotion) return;
      ripples.push({ x: e.clientX, y: e.clientY, radius: 10, age: 0 });
      if (ripples.length > 5) ripples.shift();
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const scrollY = window.scrollY || 0;
      const isDark = document.documentElement.classList.contains("dark");

      ctx!.clearRect(0, 0, w, h);

      const step = 12;
      const size = 8;
      const cols = Math.ceil(w / step);
      const rows = Math.ceil(h / step);

      // Subtle ambient horizontal wave band near top/scroll positions + cursor trail + click rings
      const waveCenterY = ((h * 0.42 - scrollY * 0.25) % h + h) % h;

      for (let r = 0; r < rows; r++) {
        const py = r * step;
        for (let c = 0; c < cols; c++) {
          const px = c * step;

          // Organic wave interference
          const waveY =
            waveCenterY +
            Math.sin(c * 0.14 + time * 1.15) * 42 +
            Math.cos(c * 0.06 - time * 0.7) * 28;
          const distFromWave = Math.abs(py - waveY);
          const hash = ((c * 73 + r * 37 + Math.floor(scrollY * 0.05)) % 23) / 23;

          let heat = 0;

          if (distFromWave < 56 && hash > 0.38) {
            heat = Math.max(heat, (1 - distFromWave / 56) * (0.7 + hash * 0.55));
          }

          // Footer / bottom-edge scatter
          if (r >= rows - 2 && hash > 0.65) {
            heat = Math.max(heat, 0.35 + hash * 0.35);
          }

          // Pointer thermal comet trail
          for (let t = 0; t < trail.length; t++) {
            const pt = trail[t];
            if (!pt) continue;
            const dx = px - pt.x;
            const dy = py - pt.y;
            const d2 = dx * dx + dy * dy;
            const maxR = 92 * pt.strength;
            if (d2 < maxR * maxR) {
              const falloff = 1 - Math.sqrt(d2) / maxR;
              const life = 1 - pt.age;
              heat = Math.max(heat, falloff * life * 1.65);
            }
          }

          // Concentric click ripple rings
          for (let k = 0; k < ripples.length; k++) {
            const rp = ripples[k];
            if (!rp) continue;
            const dist = Math.hypot(px - rp.x, py - rp.y);
            const ringDist = Math.abs(dist - rp.radius);
            if (ringDist < 26) {
              const life = 1 - rp.age;
              heat = Math.max(heat, (1 - ringDist / 26) * life * 1.55);
            }
          }

          if (heat <= 0.14) continue;

          let color: string;
          let alpha: number;

          if (heat > 1.12) {
            color = HOT_COLORS[3]; // #EF4444 red-orange core
            alpha = 0.88;
          } else if (heat > 0.78) {
            color = HOT_COLORS[2]; // #FACC15 yellow
            alpha = 0.85;
          } else if (heat > 0.45) {
            color = HOT_COLORS[1]; // #2563EB cobalt blue
            alpha = 0.78;
          } else {
            color = isDark ? "#E5E7EB" : HOT_COLORS[0]; // #111111 black / light in dark mode
            alpha = isDark ? 0.32 : 0.62;
          }

          ctx!.globalAlpha = alpha;
          ctx!.fillStyle = color;
          ctx!.fillRect(px + 2, py + 2, size, size);
        }
      }

      ctx!.globalAlpha = 1;

      if (!reducedMotion) {
        time += 0.022;
        for (let i = trail.length - 1; i >= 0; i--) {
          const item = trail[i];
          if (!item) continue;
          item.age += 0.032;
          if (item.age >= 1) trail.splice(i, 1);
        }
        for (let i = ripples.length - 1; i >= 0; i--) {
          const item = ripples[i];
          if (!item) continue;
          item.radius += 9;
          item.age += 0.028;
          if (item.age >= 1) ripples.splice(i, 1);
        }
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 block h-full w-full"
    />
  );
}
