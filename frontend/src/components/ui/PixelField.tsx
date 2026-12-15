import { useEffect, useRef } from "react";

interface PixelFieldProps {
  className?: string;
  height?: number;
}

const PALETTE = ["#111111", "#2563EB", "#FACC15", "#EF4444"] as const;
const DARK_BASE = "#2A3142";
const LIGHT_BASE = "#E8E8E4";

/**
 * Interactive pixel-matrix band inspired by Wild's dot-grid canvas.
 * Reacts to pointer movement and respects prefers-reduced-motion.
 */
export function PixelField({ className = "", height = 72 }: PixelFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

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

    let rafId = 0;
    let time = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      const width = parent ? parent.clientWidth : 960;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const width = canvas.clientWidth || 960;
      const isDark = document.documentElement.classList.contains("dark");
      ctx.clearRect(0, 0, width, height);

      const step = 8;
      const size = 5;
      const cols = Math.floor(width / step);
      const rows = Math.floor(height / step);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * step + 1;
          const y = r * step + 1;

          const wave =
            Math.sin(c * 0.16 + time * 1.4) * 0.5 +
            Math.cos(r * 0.55 - time * 1.1) * 0.5;

          let distBoost = 0;
          if (pointerRef.current.active) {
            const dx = x - pointerRef.current.x;
            const dy = y - pointerRef.current.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 76) {
              distBoost = (1 - dist / 76) * 1.35;
            }
          }

          const energy = wave + distBoost;
          // Deterministic scatter so pattern feels crisp and structured
          const hash = ((c * 37 + r * 17) % 19) / 19;

          let color = isDark ? DARK_BASE : LIGHT_BASE;
          let alpha = isDark ? 0.45 : 0.65;

          if (energy > 1.15) {
            color = PALETTE[3]; // red-orange core
            alpha = 0.95;
          } else if (energy > 0.72) {
            color = PALETTE[2]; // warm yellow
            alpha = 0.92;
          } else if (energy > 0.35 || (hash > 0.86 && r >= rows - 3)) {
            color = PALETTE[1]; // cobalt blue
            alpha = 0.88;
          } else if (energy > 0.08 && hash > 0.55) {
            color = isDark ? "#F5F5F3" : PALETTE[0];
            alpha = 0.8;
          }

          ctx.globalAlpha = alpha;
          ctx.fillStyle = color;
          ctx.fillRect(x, y, size, size);
        }
      }

      ctx.globalAlpha = 1;
      if (!reducedMotion) {
        time += 0.028;
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      window.removeEventListener("resize", resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [height]);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-xl border border-black/10 bg-[#fafaf8] dark:border-white/10 dark:bg-navy-950 ${className}`}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        };
      }}
      onMouseLeave={() => {
        pointerRef.current.active = false;
      }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="block w-full" style={{ height }} />
    </div>
  );
}
