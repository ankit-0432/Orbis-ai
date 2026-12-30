import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { CreationItem, Video2DElement, Video2DSpec } from "../types";
import { VIDEO_2D_CATEGORIES } from "../types";
import { api } from "../lib/api";

const STARTER_VIDEO_SPEC: Video2DSpec = {
  title: "Orbital Launch Sequence",
  summary: "A stylized 3-scene launch from coastal pad to deep orbit.",
  aspectRatio: "16:9",
  scenes: [
    {
      title: "Launch Pad Ignition",
      caption: "Engines ignite beneath a twilight sky.",
      durationSec: 3.5,
      skyTop: "#0a1228",
      skyBottom: "#1e3a6e",
      groundColor: "#0f172a",
      hasGround: true,
      cameraZoomFrom: 1.0,
      cameraZoomTo: 1.06,
      elements: [
        { type: "star_field", x: 0.5, y: 0.25, scale: 1, color: "#e2e8f0", opacity: 0.75, toOpacity: 0.9 },
        { type: "moon", x: 0.8, y: 0.2, scale: 0.9, color: "#f8fafc", accentColor: "#cbd5e1" },
        { type: "cloud", x: 0.16, y: 0.34, toX: 0.26, scale: 1.0, color: "#334155", opacity: 0.65, toOpacity: 0.5 },
        { type: "cloud", x: 0.72, y: 0.42, toX: 0.6, scale: 0.9, color: "#334155", opacity: 0.55, toOpacity: 0.45 },
        { type: "mountain", x: 0.2, y: 0.74, scale: 1.5, color: "#172554" },
        { type: "mountain", x: 0.82, y: 0.74, scale: 1.35, color: "#1e293b" },
        { type: "building", x: 0.38, y: 0.73, scale: 0.85, color: "#334155", accentColor: "#60a5fa" },
        { type: "rocket", x: 0.5, y: 0.68, toY: 0.54, scale: 1.05, toScale: 1.0, color: "#f8fafc", accentColor: "#ef4444", easing: "easeInOut" },
        { type: "particles", x: 0.5, y: 0.76, toY: 0.72, scale: 1.1, toScale: 1.8, color: "#fb923c", accentColor: "#fde047", opacity: 0.6, toOpacity: 1 },
        { type: "text_badge", x: 0.5, y: 0.14, scale: 1, color: "#93c5fd", accentColor: "#0b1120", text: "IGNITION", opacity: 0.1, toOpacity: 1 },
      ],
    },
    {
      title: "Breaking Atmosphere",
      caption: "Ascending rapidly above the horizon clouds.",
      durationSec: 3.5,
      skyTop: "#050914",
      skyBottom: "#1d4ed8",
      groundColor: "#0f172a",
      hasGround: false,
      cameraZoomFrom: 1.0,
      cameraZoomTo: 1.08,
      elements: [
        { type: "star_field", x: 0.5, y: 0.35, scale: 1.1, color: "#f1f5f9", opacity: 0.5, toOpacity: 1 },
        { type: "planet", x: 0.5, y: 1.18, toY: 1.24, scale: 3.1, color: "#1e40af", accentColor: "#38bdf8" },
        { type: "cloud", x: 0.25, y: 0.62, toY: 0.92, scale: 1.25, color: "#bfdbfe", opacity: 0.65, toOpacity: 0.1 },
        { type: "cloud", x: 0.76, y: 0.55, toY: 0.88, scale: 1.15, color: "#dbeafe", opacity: 0.55, toOpacity: 0.1 },
        { type: "rocket", x: 0.34, y: 0.76, toX: 0.62, toY: 0.26, scale: 1.05, toScale: 0.78, rotation: 26, toRotation: 34, color: "#f8fafc", accentColor: "#3b82f6", easing: "easeOut" },
        { type: "particles", x: 0.29, y: 0.84, toX: 0.56, toY: 0.36, scale: 1.0, toScale: 1.4, color: "#60a5fa", accentColor: "#f8fafc" },
        { type: "text_badge", x: 0.5, y: 0.14, scale: 1, color: "#c4b5fd", accentColor: "#0b1120", text: "MAX-Q", opacity: 0.2, toOpacity: 1 },
      ],
    },
    {
      title: "Low Planet Orbit",
      caption: "Payload stabilized in a peaceful cosmic arc.",
      durationSec: 3.5,
      skyTop: "#030712",
      skyBottom: "#0f172a",
      groundColor: "#020617",
      hasGround: false,
      cameraZoomFrom: 1.04,
      cameraZoomTo: 1.0,
      elements: [
        { type: "star_field", x: 0.5, y: 0.5, scale: 1.2, color: "#f8fafc", opacity: 0.95 },
        { type: "sun", x: 0.16, y: 0.22, scale: 0.9, color: "#fde047", accentColor: "#f97316" },
        { type: "planet", x: 0.52, y: 0.54, scale: 1.65, color: "#3b82f6", accentColor: "#6366f1" },
        { type: "orbit_ring", x: 0.52, y: 0.54, scale: 1.85, rotation: -12, toRotation: 12, color: "#60a5fa", accentColor: "#a78bfa", opacity: 0.7 },
        { type: "rocket", x: 0.22, y: 0.42, toX: 0.82, toY: 0.62, scale: 0.55, toScale: 0.62, rotation: 102, toRotation: 112, color: "#e2e8f0", accentColor: "#8b5cf6", easing: "easeInOut" },
        { type: "text_badge", x: 0.5, y: 0.14, scale: 1, color: "#67e8f9", accentColor: "#0b1120", text: "ORBIT ACHIEVED", opacity: 0.2, toOpacity: 1 },
      ],
    },
  ],
};

const VIDEO_PRESETS = [
  {
    label: "Rocket to Mars",
    category: "scifi",
    prompt: "A futuristic rocket launching from Earth, soaring through deep space stars, and arriving near glowing red Mars.",
  },
  {
    label: "Mountain Sunrise",
    category: "nature",
    prompt: "A calm golden sunrise rising over layered blue mountains with drifting clouds, flying birds, and shimmering ocean waves.",
  },
  {
    label: "City Night Drive",
    category: "story",
    prompt: "A sleek glowing sports car driving past illuminated city skyscrapers under a crescent moon and falling light particles.",
  },
  {
    label: "Solar Energy",
    category: "explainer",
    prompt: "How solar energy powers a modern home: bright sunlight beams hit panels, travel as glowing energy pulses, and light up buildings.",
  },
];

function applyEasing(t: number, easing?: string): number {
  let x = Math.max(0, Math.min(1, t));
  if (easing === "linear") return x;
  if (easing === "easeOut") return 1 - Math.pow(1 - x, 3);
  if (easing === "bounce") {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (x < 1 / d1) return n1 * x * x;
    if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
    if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
    return n1 * (x -= 2.625 / d1) * x + 0.984375;
  }
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function seededRand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function getCanvasDimensions(aspect: "16:9" | "9:16" | "1:1"): { w: number; h: number } {
  if (aspect === "9:16") return { w: 540, h: 960 };
  if (aspect === "1:1") return { w: 760, h: 760 };
  return { w: 960, h: 540 };
}

function drawElement(
  ctx: CanvasRenderingContext2D,
  el: Video2DElement,
  w: number,
  h: number,
  rawProgress: number,
  globalTime: number
) {
  const p = applyEasing(rawProgress, el.easing);
  const cx = lerp(el.x, el.toX ?? el.x, p) * w;
  const cy = lerp(el.y, el.toY ?? el.y, p) * h;
  const sc = lerp(el.scale, el.toScale ?? el.scale, p);
  const rotDeg = lerp(el.rotation ?? 0, el.toRotation ?? el.rotation ?? 0, p);
  const alpha = Math.max(0, Math.min(1, lerp(el.opacity ?? 1, el.toOpacity ?? el.opacity ?? 1, p)));
  const unit = Math.min(w, h) * 0.08;
  const accent = el.accentColor ?? "#a78bfa";

  ctx.save();
  ctx.globalAlpha = alpha;

  if (el.type === "star_field") {
    for (let i = 0; i < 42; i++) {
      const sx = seededRand(i * 3.1) * w;
      const sy = seededRand(i * 7.7) * h * 0.85;
      const twinkle = 0.55 + 0.45 * Math.sin(globalTime * 2.5 + i * 1.9);
      const r = (1 + seededRand(i * 5.3) * 2.1) * sc;
      ctx.globalAlpha = alpha * twinkle;
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (el.type === "wave") {
    const waveY = cy;
    ctx.fillStyle = el.color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 24; x += 24) {
      const y =
        waveY +
        Math.sin(x * 0.015 + globalTime * 2.2) * (10 * sc) +
        Math.cos(x * 0.008 - globalTime * 1.4) * (6 * sc);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);

  switch (el.type) {
    case "sun": {
      const r = unit * 0.9 * sc;
      const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.4);
      glow.addColorStop(0, el.color);
      glow.addColorStop(0.45, `${accent}88`);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "moon": {
      const r = unit * 0.72 * sc;
      const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2);
      glow.addColorStop(0, `${el.color}66`);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(-r * 0.25, -r * 0.15, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.28, r * 0.22, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "cloud": {
      const r = unit * 0.52 * sc;
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.arc(-r * 0.9, 0, r * 0.65, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.3, r * 0.85, 0, Math.PI * 2);
      ctx.arc(r * 0.95, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "mountain": {
      const mw = unit * 2.8 * sc;
      const mh = unit * 2.2 * sc;
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.moveTo(-mw, mh * 0.55);
      ctx.lineTo(0, -mh * 0.85);
      ctx.lineTo(mw, mh * 0.55);
      ctx.closePath();
      ctx.fill();
      // Subtle snow/lit ridge
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.beginPath();
      ctx.moveTo(0, -mh * 0.85);
      ctx.lineTo(mw * 0.32, mh * 0.05);
      ctx.lineTo(0, -mh * 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "building": {
      const bw = unit * 1.15 * sc;
      const bh = unit * 2.4 * sc;
      ctx.fillStyle = el.color;
      ctx.fillRect(-bw / 2, -bh, bw, bh);
      ctx.fillStyle = accent;
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 3; col++) {
          const lit = seededRand(row * 11 + col * 5 + cx * 0.01) > 0.28;
          if (!lit) continue;
          const wx = -bw * 0.34 + col * (bw * 0.26);
          const wy = -bh + bh * 0.14 + row * (bh * 0.16);
          ctx.fillRect(wx, wy, bw * 0.16, bh * 0.09);
        }
      }
      break;
    }

    case "tree": {
      const s = unit * sc;
      ctx.fillStyle = "#5c3d2e";
      ctx.fillRect(-s * 0.12, -s * 0.2, s * 0.24, s * 0.85);
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.6);
      ctx.lineTo(-s * 0.65, -s * 0.15);
      ctx.lineTo(s * 0.65, -s * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.95);
      ctx.lineTo(-s * 0.45, -s * 0.85);
      ctx.lineTo(s * 0.45, -s * 0.85);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "car": {
      const s = unit * sc;
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.roundRect(-s * 1.25, -s * 0.4, s * 2.5, s * 0.65, s * 0.18);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.72, -s * 0.4);
      ctx.lineTo(-s * 0.36, -s * 0.92);
      ctx.lineTo(s * 0.42, -s * 0.92);
      ctx.lineTo(s * 0.82, -s * 0.4);
      ctx.closePath();
      ctx.fill();
      // Window glass
      ctx.fillStyle = "rgba(15,23,42,0.75)";
      ctx.beginPath();
      ctx.moveTo(-s * 0.56, -s * 0.44);
      ctx.lineTo(-s * 0.28, -s * 0.82);
      ctx.lineTo(s * 0.34, -s * 0.82);
      ctx.lineTo(s * 0.64, -s * 0.44);
      ctx.closePath();
      ctx.fill();
      // Headlight beam
      ctx.fillStyle = accent;
      ctx.fillRect(s * 1.12, -s * 0.22, s * 0.16, s * 0.16);
      // Wheels
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(-s * 0.72, s * 0.25, s * 0.3, 0, Math.PI * 2);
      ctx.arc(s * 0.72, s * 0.25, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.arc(-s * 0.72, s * 0.25, s * 0.13, 0, Math.PI * 2);
      ctx.arc(s * 0.72, s * 0.25, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "rocket": {
      const s = unit * sc;
      // Exhaust flame flicker
      const flick = 0.8 + 0.35 * Math.sin(globalTime * 28);
      ctx.fillStyle = "#fb923c";
      ctx.beginPath();
      ctx.moveTo(-s * 0.24, s * 0.92);
      ctx.lineTo(0, s * (1.7 + 0.45 * flick));
      ctx.lineTo(s * 0.24, s * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, s * 0.92);
      ctx.lineTo(0, s * (1.35 + 0.25 * flick));
      ctx.lineTo(s * 0.12, s * 0.92);
      ctx.closePath();
      ctx.fill();
      // Fins
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, s * 0.32);
      ctx.lineTo(-s * 0.68, s * 0.92);
      ctx.lineTo(-s * 0.28, s * 0.84);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(s * 0.34, s * 0.32);
      ctx.lineTo(s * 0.68, s * 0.92);
      ctx.lineTo(s * 0.28, s * 0.84);
      ctx.closePath();
      ctx.fill();
      // Fuselage
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.15);
      ctx.quadraticCurveTo(s * 0.45, -s * 0.4, s * 0.36, s * 0.92);
      ctx.lineTo(-s * 0.36, s * 0.92);
      ctx.quadraticCurveTo(-s * 0.45, -s * 0.4, 0, -s * 1.15);
      ctx.closePath();
      ctx.fill();
      // Nose accent
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.15);
      ctx.quadraticCurveTo(s * 0.22, -s * 0.72, s * 0.25, -s * 0.56);
      ctx.lineTo(-s * 0.25, -s * 0.56);
      ctx.quadraticCurveTo(-s * 0.22, -s * 0.72, 0, -s * 1.15);
      ctx.closePath();
      ctx.fill();
      // Porthole window
      ctx.fillStyle = "#0ea5e9";
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = Math.max(2, s * 0.06);
      ctx.beginPath();
      ctx.arc(0, -s * 0.12, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "planet": {
      const r = unit * 1.25 * sc;
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.15, 0, 0, r);
      grad.addColorStop(0, accent);
      grad.addColorStop(0.65, el.color);
      grad.addColorStop(1, "#020617");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "orbit_ring": {
      const rx = unit * 1.8 * sc;
      const ry = unit * 0.52 * sc;
      ctx.strokeStyle = el.color;
      ctx.lineWidth = Math.max(2, unit * 0.055);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      const angle = globalTime * 1.8;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * rx, Math.sin(angle) * ry, unit * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "bird": {
      const s = unit * 0.38 * sc;
      const flap = Math.sin(globalTime * 9 + cx * 0.03) * s * 0.55;
      ctx.strokeStyle = el.color;
      ctx.lineWidth = Math.max(2, s * 0.16);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-s * 1.2, flap);
      ctx.quadraticCurveTo(-s * 0.5, -s * 0.65, 0, 0);
      ctx.quadraticCurveTo(s * 0.5, -s * 0.65, s * 1.2, flap);
      ctx.stroke();
      break;
    }

    case "character": {
      const s = unit * sc;
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.arc(0, -s * 0.72, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(-s * 0.28, -s * 0.38, s * 0.56, s * 0.85, s * 0.2);
      ctx.fill();
      const stride = Math.sin(globalTime * 7) * s * 0.2;
      ctx.strokeStyle = el.color;
      ctx.lineWidth = s * 0.14;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, s * 0.45);
      ctx.lineTo(-s * 0.1 - stride, s * 0.95);
      ctx.moveTo(s * 0.1, s * 0.45);
      ctx.lineTo(s * 0.1 + stride, s * 0.95);
      ctx.stroke();
      break;
    }

    case "particles": {
      for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2 + globalTime * 0.9;
        const dist = (0.3 + seededRand(i * 4.2) * 0.95) * unit * sc * (0.6 + 0.5 * rawProgress);
        const r = (2.5 + seededRand(i * 8.1) * 4) * Math.min(sc, 1.5);
        ctx.fillStyle = i % 2 === 0 ? el.color : accent;
        ctx.globalAlpha = alpha * (0.45 + 0.55 * Math.sin(globalTime * 5 + i));
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "rect": {
      const s = unit * sc;
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.roundRect(-s * 0.7, -s * 0.45, s * 1.4, s * 0.9, s * 0.15);
      ctx.fill();
      break;
    }

    case "triangle": {
      const s = unit * sc;
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.85);
      ctx.lineTo(-s * 0.75, s * 0.65);
      ctx.lineTo(s * 0.75, s * 0.65);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "text_badge": {
      const label = (el.text ?? "").trim();
      if (!label) break;
      const fontSize = Math.max(13, Math.round(unit * 0.42 * sc));
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const metrics = ctx.measureText(label);
      const pw = metrics.width + fontSize * 1.4;
      const ph = fontSize * 1.8;
      ctx.fillStyle = "rgba(6, 10, 20, 0.72)";
      ctx.strokeStyle = `${el.color}99`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = el.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, 0, 1);
      break;
    }

    default: {
      const r = unit * 0.6 * sc;
      ctx.fillStyle = el.color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  spec: Video2DSpec,
  timeSec: number,
  w: number,
  h: number
) {
  const scenes = spec.scenes;
  if (!scenes.length) return;

  let elapsed = 0;
  let activeScene = scenes[scenes.length - 1];
  let sceneTime = activeScene.durationSec;

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    if (timeSec < elapsed + s.durationSec || i === scenes.length - 1) {
      activeScene = s;
      sceneTime = Math.max(0, Math.min(s.durationSec, timeSec - elapsed));
      break;
    }
    elapsed += s.durationSec;
  }

  const progress = activeScene.durationSec > 0 ? sceneTime / activeScene.durationSec : 0;
  const zoom = lerp(activeScene.cameraZoomFrom || 1, activeScene.cameraZoomTo || 1.05, progress);

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Camera zoom transform
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h / 2);

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, activeScene.skyTop);
  sky.addColorStop(1, activeScene.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(-w * 0.25, -h * 0.25, w * 1.5, h * 1.5);

  // Ground plane
  if (activeScene.hasGround) {
    ctx.fillStyle = activeScene.groundColor;
    ctx.fillRect(-w * 0.25, h * 0.72, w * 1.5, h * 0.6);
  }

  // Elements
  for (const el of activeScene.elements) {
    drawElement(ctx, el, w, h, progress, timeSec);
  }
  ctx.restore();

  // Subtle cross-fade at scene edges
  const fadeEdge = 0.28;
  let fadeAlpha = 0;
  if (sceneTime < fadeEdge) fadeAlpha = 1 - sceneTime / fadeEdge;
  else if (activeScene.durationSec - sceneTime < fadeEdge) {
    fadeAlpha = 1 - (activeScene.durationSec - sceneTime) / fadeEdge;
  }
  if (fadeAlpha > 0) {
    ctx.fillStyle = `rgba(3, 7, 18, ${fadeAlpha * 0.75})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Bottom caption overlay
  if (activeScene.caption) {
    const captionSize = Math.max(15, Math.round(Math.min(w, h) * 0.036));
    ctx.font = `600 ${captionSize}px "DM Sans", system-ui, sans-serif`;
    const barH = captionSize * 3.1;
    const shade = ctx.createLinearGradient(0, h - barH * 1.4, 0, h);
    shade.addColorStop(0, "rgba(3, 7, 18, 0)");
    shade.addColorStop(1, "rgba(3, 7, 18, 0.85)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, h - barH * 1.4, w, barH * 1.4);

    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(activeScene.caption, w / 2, h - captionSize * 1.25, w * 0.88);
  }
}

interface Studio2DVideoViewProps {
  initialCreation: CreationItem | null;
  onCreationSaved: (creation: CreationItem) => void;
}

export function Studio2DVideoView({
  initialCreation,
  onCreationSaved,
}: Studio2DVideoViewProps) {
  const [prompt, setPrompt] = useState("");
  const [category, setCategory] = useState<string>("scifi");
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16" | "1:1">("16:9");
  const [spec, setSpec] = useState<Video2DSpec>(STARTER_VIDEO_SPEC);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef(0);
  const playingRef = useRef(true);
  const loopRef = useRef(true);
  const recordingRef = useRef(false);

  useEffect(() => {
    if (!initialCreation) return;
    try {
      const parsed = JSON.parse(initialCreation.spec_json) as Video2DSpec;
      if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        setSpec(parsed);
        setCategory(initialCreation.category || "explainer");
        setAspectRatio(parsed.aspectRatio || "16:9");
        setPrompt(initialCreation.prompt || "");
        timeRef.current = 0;
        setCurrentTime(0);
        setIsPlaying(true);
        playingRef.current = true;
        setError(null);
      }
    } catch {
      setError("Could not load saved video storyboard.");
    }
  }, [initialCreation]);

  const totalDuration = useMemo(
    () => spec.scenes.reduce((sum, s) => sum + (s.durationSec || 3), 0),
    [spec]
  );

  const sceneBreaks = useMemo(() => {
    let acc = 0;
    return spec.scenes.map((s) => {
      const start = acc;
      acc += s.durationSec || 3;
      return { title: s.title, start, end: acc };
    });
  }, [spec]);

  const activeSceneIndex = useMemo(() => {
    const idx = sceneBreaks.findIndex((b) => currentTime < b.end);
    return idx >= 0 ? idx : Math.max(0, sceneBreaks.length - 1);
  }, [sceneBreaks, currentTime]);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = getCanvasDimensions(spec.aspectRatio);
    canvas.width = w;
    canvas.height = h;

    let lastTs = performance.now();
    let rafId = 0;
    let uiTick = 0;

    const frame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      if (playingRef.current && !recordingRef.current) {
        timeRef.current += dt;
        if (timeRef.current >= totalDuration) {
          if (loopRef.current) {
            timeRef.current = 0;
          } else {
            timeRef.current = totalDuration;
            playingRef.current = false;
            setIsPlaying(false);
          }
        }
        uiTick += dt;
        if (uiTick >= 0.06) {
          uiTick = 0;
          setCurrentTime(timeRef.current);
        }
      }

      renderVideoFrame(ctx, spec, timeRef.current, w, h);
      rafId = requestAnimationFrame(frame);
    };

    renderVideoFrame(ctx, spec, timeRef.current, w, h);
    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [spec, totalDuration]);

  const handleGenerate = useCallback(
    async (overridePrompt?: string, overrideCat?: string) => {
      const finalPrompt = (overridePrompt ?? prompt).trim();
      const finalCat = overrideCat ?? category;
      if (!finalPrompt || generating) return;

      setGenerating(true);
      setError(null);
      try {
        const res = await api.generate2DVideo(finalPrompt, finalCat, aspectRatio);
        setSpec(res.spec);
        timeRef.current = 0;
        setCurrentTime(0);
        setIsPlaying(true);
        playingRef.current = true;
        onCreationSaved(res.creation);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to generate 2D video.");
      } finally {
        setGenerating(false);
      }
    },
    [prompt, category, aspectRatio, generating, onCreationSaved]
  );

  const handleSeek = (val: number) => {
    const clamped = Math.max(0, Math.min(totalDuration, val));
    timeRef.current = clamped;
    setCurrentTime(clamped);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      renderVideoFrame(ctx, spec, clamped, canvas.width, canvas.height);
    }
  };

  const handleExportWebM = async () => {
    const canvas = canvasRef.current;
    if (!canvas || recording) return;
    if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") {
      setError("WebM video export is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    const mimeCandidates = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

    setError(null);
    setRecording(true);
    recordingRef.current = true;
    setIsPlaying(false);
    playingRef.current = false;
    setRecordProgress(0);

    try {
      const stream = canvas.captureStream(30);
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 })
        : new MediaRecorder(stream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const done = new Promise<void>((resolve, reject) => {
        recorder.onstop = () => resolve();
        recorder.onerror = () => reject(new Error("Video recording failed."));
      });

      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");

      const startMs = performance.now();
      const durationMs = totalDuration * 1000;
      recorder.start(120);

      await new Promise<void>((resolve) => {
        const step = () => {
          const elapsedSec = (performance.now() - startMs) / 1000;
          const t = Math.min(totalDuration, elapsedSec);
          timeRef.current = t;
          setCurrentTime(t);
          setRecordProgress(Math.round((t / totalDuration) * 100));
          renderVideoFrame(ctx, spec, t, canvas.width, canvas.height);

          if (performance.now() - startMs >= durationMs) {
            resolve();
          } else {
            requestAnimationFrame(step);
          }
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      await done;
      stream.getTracks().forEach((tr) => tr.stop());

      const blob = new Blob(chunks, { type: mimeType || "video/webm" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeName = spec.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      link.href = url;
      link.download = `${safeName || "orbis-video"}.webm`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export .webm video.");
    } finally {
      recordingRef.current = false;
      setRecording(false);
      setRecordProgress(0);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Prompt & Controls Bar */}
        <section className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Film className="w-5 h-5 text-violet-500" />
                <span>2D Video Studio</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Turn any story or idea into an animated vector video and export it as WebM.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#111a2e] border border-slate-200 dark:border-[#1d2842]">
                {(["16:9", "9:16", "1:1"] as const).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => {
                      setAspectRatio(ratio);
                      setSpec((prev) => ({ ...prev, aspectRatio: ratio }));
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      aspectRatio === ratio
                        ? "bg-white dark:bg-[#1d2842] text-blue-600 dark:text-blue-300 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Video category"
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
              >
                {VIDEO_2D_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGenerate();
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your 2D animated video (e.g., A rocket launching to Mars with stars)..."
              className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={generating || !prompt.trim()}
              className="h-10 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Directing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Video</span>
                </>
              )}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-400 mr-1">Try:</span>
            {VIDEO_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={generating}
                onClick={() => {
                  setPrompt(preset.prompt);
                  setCategory(preset.category);
                  void handleGenerate(preset.prompt, preset.category);
                }}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1d2842] hover:border-blue-500/50 bg-slate-50 dark:bg-[#111a2e] text-xs text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </section>

        {/* Video Stage */}
        <section className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] overflow-hidden">
          <div className="bg-[#050812] p-4 flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className={`rounded-xl shadow-2xl border border-white/10 ${
                spec.aspectRatio === "9:16"
                  ? "max-h-[460px] w-auto"
                  : spec.aspectRatio === "1:1"
                  ? "max-h-[440px] w-auto"
                  : "w-full max-w-[880px] h-auto"
              }`}
            />
          </div>

          {/* Playback & Export Controls */}
          <div className="p-4 border-t border-slate-200 dark:border-[#1d2842] space-y-3">
            {/* Scrubber */}
            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={totalDuration}
                step={0.05}
                value={currentTime}
                disabled={recording}
                onChange={(e) => handleSeek(Number(e.target.value))}
                aria-label="Video timeline"
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <span>
                  {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
                </span>
                <span>
                  Scene {activeSceneIndex + 1} of {spec.scenes.length} ·{" "}
                  {spec.scenes[activeSceneIndex]?.title}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={recording}
                  onClick={() => {
                    if (!isPlaying && currentTime >= totalDuration - 0.05) {
                      handleSeek(0);
                    }
                    setIsPlaying((v) => !v);
                  }}
                  className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? "Pause" : "Play"}</span>
                </button>
                <button
                  type="button"
                  disabled={recording}
                  onClick={() => {
                    handleSeek(0);
                    setIsPlaying(true);
                  }}
                  title="Restart video"
                  className="h-9 w-9 rounded-lg border border-slate-200 dark:border-[#1d2842] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#111a2e] inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setLoop((v) => !v)}
                  className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    loop
                      ? "border-blue-500/50 bg-blue-600/10 text-blue-600 dark:text-blue-300"
                      : "border-slate-200 dark:border-[#1d2842] text-slate-500 dark:text-slate-400"
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>Loop</span>
                </button>
              </div>

              <button
                type="button"
                disabled={recording || generating}
                onClick={() => void handleExportWebM()}
                className="h-9 px-4 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] hover:border-violet-500/50 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {recording ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-500" />
                    <span className="tabular-nums">Exporting {recordProgress}%</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 text-violet-500" />
                    <span>Export WebM Video</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Storyboard Scene List */}
        <section className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {spec.title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{spec.summary}</p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
              {spec.scenes.length} scenes · {totalDuration.toFixed(1)}s
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {sceneBreaks.map((sb, idx) => {
              const s = spec.scenes[idx];
              const isActive = idx === activeSceneIndex;
              return (
                <button
                  key={`${s.title}-${idx}`}
                  type="button"
                  onClick={() => handleSeek(sb.start + 0.05)}
                  className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    isActive
                      ? "border-blue-500/60 bg-blue-600/8"
                      : "border-slate-200 dark:border-[#1d2842] hover:bg-slate-50 dark:hover:bg-[#111a2e]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
                    <span>Scene {idx + 1}</span>
                    <span>
                      {sb.start.toFixed(1)}s–{sb.end.toFixed(1)}s
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-1 truncate">
                    {s.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {s.caption}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
