import { useEffect, useRef } from "react";

interface NewYearBackdropProps {
  enabled: boolean;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  hue: "gold" | "cyan" | "purple";
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const FIREWORK_PALETTES = [
  ["#f3d17a", "#fff3c4", "#d4af37"],
  ["#22d3ee", "#a5f3fc", "#f3d17a"],
  ["#a78bfa", "#7c3aed", "#f3d17a"],
  ["#f9e7a2", "#22d3ee", "#c084fc"],
];

export function NewYearBackdrop({ enabled }: NewYearBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Lightweight golden, cyan, and purple stardust particles
    const dustCount = width < 768 ? 28 : 48;
    const dust: DustParticle[] = Array.from({ length: dustCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -0.08 - Math.random() * 0.2,
      size: 1 + Math.random() * 1.9,
      alpha: 0.22 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      hue: i % 5 === 0 ? "cyan" : i % 7 === 0 ? "purple" : "gold",
    }));

    const sparks: FireworkSpark[] = [];
    let nextBurstAt = performance.now() + 900;

    const spawnFirework = () => {
      const cx = width * (0.14 + Math.random() * 0.72);
      const cy = height * (0.12 + Math.random() * 0.36);
      const palette =
        FIREWORK_PALETTES[Math.floor(Math.random() * FIREWORK_PALETTES.length)];
      const count = width < 768 ? 18 : 28;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 0.7 + Math.random() * 1.65;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 58 + Math.random() * 32,
          color: palette[i % palette.length],
          size: 1.2 + Math.random() * 1.3,
        });
      }
    };

    const draw = (now: number) => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Draw drifting golden / cyan / purple particles
      for (const p of dust) {
        p.x += p.vx;
        p.y += p.vy;
        p.phase += 0.022;
        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const twinkle = 0.55 + 0.45 * Math.sin(p.phase);
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.fillStyle =
          p.hue === "cyan" ? "#22d3ee" : p.hue === "purple" ? "#a78bfa" : "#f3d17a";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Spawn subtle celebratory firework bursts at calm intervals
      if (now >= nextBurstAt && sparks.length < 110) {
        spawnFirework();
        nextBurstAt = now + 2600 + Math.random() * 2400;
      }

      // Draw firework sparks with soft fading trails
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.985;
        s.vy = s.vy * 0.985 + 0.018;
        s.life += 1;

        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }

        const progress = s.life / s.maxLife;
        const opacity = (1 - progress) * 0.55;
        ctx.globalAlpha = opacity;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (1 - progress * 0.45), 0, Math.PI * 2);
        ctx.fill();

        // Short delicate tail
        ctx.globalAlpha = opacity * 0.35;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size * 0.65;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 3.5, s.y - s.vy * 3.5);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Midnight Blue + Royal Purple + Luxury Gold + Neon Cyan ambient washes */}
      <div className="absolute -top-36 -left-24 w-[480px] h-[480px] rounded-full bg-purple-600/[0.12] dark:bg-violet-600/[0.16] blur-3xl" />
      <div className="absolute -top-24 -right-24 w-[440px] h-[440px] rounded-full bg-cyan-400/[0.08] dark:bg-cyan-400/[0.10] blur-3xl" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[580px] h-[300px] rounded-full bg-amber-300/[0.07] dark:bg-[#d4af37]/[0.07] blur-3xl" />
      <div className="absolute -bottom-32 right-1/4 w-[520px] h-[360px] rounded-full bg-indigo-600/[0.08] dark:bg-purple-700/[0.14] blur-3xl" />

      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
