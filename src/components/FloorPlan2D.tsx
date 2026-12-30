import { useMemo, useRef, useState } from "react";
import { AlertTriangle, Download, FileImage, Ruler } from "lucide-react";
import type { HouseConfig } from "../lib/houseBuilder";

interface FloorPlan2DProps {
  config: HouseConfig;
}

export interface FloorPlanOptions {
  bedrooms: number;
  bathrooms: number;
  kitchenSize: "compact" | "standard" | "large";
  parking: boolean;
  staircase: boolean;
  balcony: boolean;
  interiorStyle: string;
  budget: string;
}

interface RoomBox {
  label: string;
  sublabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  door?: "bottom" | "top" | "left" | "right";
  kind?: "living" | "kitchen" | "bedroom" | "bath" | "parking" | "stair" | "balcony" | "dining" | "shop";
}

const M_TO_FT = 3.28084;

export function FloorPlan2D({ config }: FloorPlan2DProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [opts, setOpts] = useState<FloorPlanOptions>({
    bedrooms: config.style === "retail_shop" || config.style === "kitchen_showroom" ? 0 : 3,
    bathrooms: 2,
    kitchenSize: "standard",
    parking: config.hasGarage,
    staircase: config.floors > 1,
    balcony: config.hasBalcony,
    interiorStyle: "Contemporary Warm Minimal",
    budget: "Standard / Mid-Premium",
  });
  const [unit, setUnit] = useState<"ft" | "m">("ft");

  const plan = useMemo(() => {
    const plotW = Math.max(6, config.width);
    const plotD = Math.max(6, config.depth);
    const margin = 90;
    const drawW = 540;
    const scale = drawW / plotW;
    const drawH = Math.round(plotD * scale);
    const viewW = drawW + margin * 2;
    const viewH = drawH + margin * 2 + 24;

    const fmt = (meters: number) =>
      unit === "ft"
        ? `${(meters * M_TO_FT).toFixed(1)} ft`
        : `${meters.toFixed(1)} m`;

    const rooms: RoomBox[] = [];

    if (config.style === "kitchen_showroom") {
      // Showroom floor plan layout (50×50 ft inspired)
      rooms.push(
        { label: "Display Kitchen A", sublabel: `${fmt(plotW * 0.28)} × ${fmt(plotD * 0.34)}`, x: 0, y: 0, w: 0.3, h: 0.34, fill: "#f3eee7", kind: "kitchen" },
        { label: "Main Island Bar", sublabel: `${fmt(plotW * 0.4)} × ${fmt(plotD * 0.34)}`, x: 0.3, y: 0, w: 0.4, h: 0.34, fill: "#e9eff6", kind: "living" },
        { label: "Modular Wall Display", sublabel: `${fmt(plotW * 0.3)} × ${fmt(plotD * 0.34)}`, x: 0.7, y: 0, w: 0.3, h: 0.34, fill: "#f3eee7", kind: "kitchen" },
        { label: "Mock Kitchen Pod 1", sublabel: `${fmt(plotW * 0.28)} × ${fmt(plotD * 0.34)}`, x: 0, y: 0.34, w: 0.28, h: 0.34, fill: "#f8f4ee", kind: "kitchen" },
        { label: "Client Lounge / Consult", sublabel: `${fmt(plotW * 0.44)} × ${fmt(plotD * 0.34)}`, x: 0.28, y: 0.34, w: 0.44, h: 0.34, fill: "#edf2f7", kind: "dining" },
        { label: "Finish Library", sublabel: `${fmt(plotW * 0.28)} × ${fmt(plotD * 0.34)}`, x: 0.72, y: 0.34, w: 0.28, h: 0.34, fill: "#f3f4f6", kind: "shop" },
        { label: "Reception & Entry Gallery", sublabel: `${fmt(plotW)} × ${fmt(plotD * 0.32)}`, x: 0, y: 0.68, w: 1, h: 0.32, fill: "#f1f5f9", door: "bottom", kind: "living" }
      );
    } else if (config.style === "kitchen_dining") {
      rooms.push(
        { label: "Show Kitchen Wall", sublabel: `${fmt(plotW * 0.56)} × ${fmt(plotD * 0.26)}`, x: 0, y: 0, w: 0.56, h: 0.26, fill: "#f4ede2", kind: "kitchen" },
        { label: "Prep & Wash Utility", sublabel: `${fmt(plotW * 0.22)} × ${fmt(plotD * 0.26)}`, x: 0.56, y: 0, w: 0.22, h: 0.26, fill: "#e8f1f5", kind: "bath" },
        { label: "Restroom", sublabel: `${fmt(plotW * 0.22)} × ${fmt(plotD * 0.26)}`, x: 0.78, y: 0, w: 0.22, h: 0.26, fill: "#e6eff5", kind: "bath" },
        { label: "Live Cooking Island", sublabel: `${fmt(plotW * 0.48)} × ${fmt(plotD * 0.5)}`, x: 0, y: 0.26, w: 0.48, h: 0.5, fill: "#f7f1e7", kind: "kitchen" },
        { label: "Dining Seating Hall", sublabel: `${fmt(plotW * 0.52)} × ${fmt(plotD * 0.5)}`, x: 0.48, y: 0.26, w: 0.52, h: 0.5, fill: "#eef2f6", kind: "dining" },
        { label: "Glass Entrance & Veranda", sublabel: `${fmt(plotW)} × ${fmt(plotD * 0.24)}`, x: 0, y: 0.76, w: 1, h: 0.24, fill: "#f1f5f9", door: "bottom", kind: "living" }
      );
    } else if (config.style === "retail_shop") {
      rooms.push(
        { label: "Back Storage & Office", sublabel: `${fmt(plotW * 0.65)} × ${fmt(plotD * 0.22)}`, x: 0, y: 0, w: 0.65, h: 0.22, fill: "#ebeff5", kind: "shop" },
        { label: "Checkout & POS Desk", sublabel: `${fmt(plotW * 0.35)} × ${fmt(plotD * 0.22)}`, x: 0.65, y: 0, w: 0.35, h: 0.22, fill: "#f5efe6", kind: "shop" },
        { label: "Merchandise Aisles — Left", sublabel: `${fmt(plotW * 0.33)} × ${fmt(plotD * 0.58)}`, x: 0, y: 0.22, w: 0.33, h: 0.58, fill: "#f4f6f9", kind: "shop" },
        { label: "Center Feature Display", sublabel: `${fmt(plotW * 0.34)} × ${fmt(plotD * 0.58)}`, x: 0.33, y: 0.22, w: 0.34, h: 0.58, fill: "#eef4fb", kind: "living" },
        { label: "Merchandise Aisles — Right", sublabel: `${fmt(plotW * 0.33)} × ${fmt(plotD * 0.58)}`, x: 0.67, y: 0.22, w: 0.33, h: 0.58, fill: "#f4f6f9", kind: "shop" },
        { label: "Storefront Entry Lobby", sublabel: `${fmt(plotW)} × ${fmt(plotD * 0.2)}`, x: 0, y: 0.8, w: 1, h: 0.2, fill: "#e9eff6", door: "bottom", kind: "balcony" }
      );
    } else {
      // Parametric residential house floor plan
      const kRatio = opts.kitchenSize === "large" ? 0.34 : opts.kitchenSize === "compact" ? 0.22 : 0.28;
      const bedCount = Math.max(1, Math.min(4, opts.bedrooms));
      const bathCount = Math.max(1, Math.min(3, opts.bathrooms));
      const topH = 0.42;
      const midH = opts.balcony ? 0.38 : 0.42;
      const botH = 1 - topH - midH;

      // Top row: bedrooms + attached bath
      const bedCols = Math.min(2, bedCount);
      const bedAreaW = bathCount > 0 ? 0.78 : 1;
      const eachBedW = bedAreaW / bedCols;
      for (let i = 0; i < bedCols; i++) {
        rooms.push({
          label: i === 0 ? "Master Bedroom" : `Bedroom ${i + 1}`,
          sublabel: `${fmt(plotW * eachBedW)} × ${fmt(plotD * topH)}`,
          x: i * eachBedW,
          y: 0,
          w: eachBedW,
          h: topH,
          fill: "#f0f4fa",
          door: "bottom",
          kind: "bedroom",
        });
      }
      if (bathCount > 0) {
        const bathH = topH / Math.min(2, bathCount);
        for (let b = 0; b < Math.min(2, bathCount); b++) {
          rooms.push({
            label: b === 0 ? "Bath 1" : "Bath 2",
            sublabel: `${fmt(plotW * 0.22)} × ${fmt(plotD * bathH)}`,
            x: 0.78,
            y: b * bathH,
            w: 0.22,
            h: bathH,
            fill: "#e5f1f6",
            door: "left",
            kind: "bath",
          });
        }
      }

      // Middle row: kitchen + dining/living + optional stair / extra bed
      rooms.push({
        label: "Kitchen",
        sublabel: `${fmt(plotW * kRatio)} × ${fmt(plotD * midH)}`,
        x: 0,
        y: topH,
        w: kRatio,
        h: midH,
        fill: "#f6efe4",
        door: "right",
        kind: "kitchen",
      });

      const rightSlotW = opts.staircase ? 0.2 : 0;
      const livingW = Math.max(0.28, 1 - kRatio - rightSlotW);
      rooms.push({
        label: "Living & Dining Hall",
        sublabel: `${fmt(plotW * livingW)} × ${fmt(plotD * midH)}`,
        x: kRatio,
        y: topH,
        w: livingW,
        h: midH,
        fill: "#f3f6fa",
        door: "bottom",
        kind: "living",
      });
      if (opts.staircase) {
        rooms.push({
          label: "Staircase",
          sublabel: `${fmt(plotW * rightSlotW)} × ${fmt(plotD * midH)}`,
          x: kRatio + livingW,
          y: topH,
          w: rightSlotW,
          h: midH,
          fill: "#eceff4",
          kind: "stair",
        });
      }

      // Bottom row: parking / balcony / extra bedroom
      const hasParking = opts.parking;
      const hasBalcony = opts.balcony;
      if (hasParking && hasBalcony) {
        rooms.push({
          label: "Covered Parking",
          sublabel: `${fmt(plotW * 0.42)} × ${fmt(plotD * botH)}`,
          x: 0,
          y: topH + midH,
          w: 0.42,
          h: botH,
          fill: "#e9edf2",
          door: "bottom",
          kind: "parking",
        });
        rooms.push({
          label: bedCount >= 3 ? "Bedroom 3 / Study" : "Front Veranda & Balcony",
          sublabel: `${fmt(plotW * 0.58)} × ${fmt(plotD * botH)}`,
          x: 0.42,
          y: topH + midH,
          w: 0.58,
          h: botH,
          fill: bedCount >= 3 ? "#f0f4fa" : "#e8f3ed",
          door: "bottom",
          kind: bedCount >= 3 ? "bedroom" : "balcony",
        });
      } else if (hasParking) {
        rooms.push({
          label: "Parking Bay",
          sublabel: `${fmt(plotW * 0.45)} × ${fmt(plotD * botH)}`,
          x: 0,
          y: topH + midH,
          w: 0.45,
          h: botH,
          fill: "#e9edf2",
          door: "bottom",
          kind: "parking",
        });
        rooms.push({
          label: bedCount >= 3 ? "Guest Bedroom" : "Entry Foyer",
          sublabel: `${fmt(plotW * 0.55)} × ${fmt(plotD * botH)}`,
          x: 0.45,
          y: topH + midH,
          w: 0.55,
          h: botH,
          fill: "#f0f4fa",
          door: "bottom",
          kind: "living",
        });
      } else {
        rooms.push({
          label: hasBalcony ? "Balcony & Sit-Out Deck" : "Front Porch & Entry",
          sublabel: `${fmt(plotW)} × ${fmt(plotD * botH)}`,
          x: 0,
          y: topH + midH,
          w: 1,
          h: botH,
          fill: "#e8f3ed",
          door: "bottom",
          kind: "balcony",
        });
      }
    }

    const totalAreaM2 = plotW * plotD * config.floors;
    const totalAreaSqFt = totalAreaM2 * 10.7639;

    return {
      plotW,
      plotD,
      margin,
      drawW,
      drawH,
      viewW,
      viewH,
      rooms,
      totalAreaLabel:
        unit === "ft"
          ? `${Math.round(totalAreaSqFt).toLocaleString()} sq ft (${config.floors} fl)`
          : `${totalAreaM2.toFixed(0)} m² (${config.floors} fl)`,
      widthLabel: fmt(plotW),
      depthLabel: fmt(plotD),
    };
  }, [config, opts, unit]);

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${config.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-floor-plan.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleDownloadPng = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const img = new Image();
    const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = plan.viewW * 2;
      canvas.height = plan.viewH * 2;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const link = document.createElement("a");
        link.href = canvas.toDataURL("image/png");
        link.download = `${config.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-floor-plan.png`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <section className="px-4 sm:px-6 py-5 border-t border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120]">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Ruler className="w-4 h-4 text-blue-500" />
              <span>2D Architectural Floor Plan (Dimensioned Blueprint)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Plot: <span className="font-mono">{plan.widthLabel} × {plan.depthLabel}</span> · Total Built-Up:{" "}
              <span className="font-mono">{plan.totalAreaLabel}</span> · {opts.interiorStyle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#243252] p-0.5">
              {(["ft", "m"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                    unit === u
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {u.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-[#243252] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#141f36] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>SVG Plan</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FileImage className="w-3.5 h-3.5" />
              <span>PNG Plan</span>
            </button>
          </div>
        </div>

        {/* Customization Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-[11px] text-slate-500">Bedrooms</span>
            <select
              value={opts.bedrooms}
              onChange={(e) => setOpts((p) => ({ ...p, bedrooms: Number(e.target.value) }))}
              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-[#243252] bg-slate-50 dark:bg-[#111a2e] text-slate-800 dark:text-slate-100"
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>{n} BHK</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-500">Bathrooms</span>
            <select
              value={opts.bathrooms}
              onChange={(e) => setOpts((p) => ({ ...p, bathrooms: Number(e.target.value) }))}
              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-[#243252] bg-slate-50 dark:bg-[#111a2e] text-slate-800 dark:text-slate-100"
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>{n} Bath</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-500">Kitchen Size</span>
            <select
              value={opts.kitchenSize}
              onChange={(e) =>
                setOpts((p) => ({ ...p, kitchenSize: e.target.value as FloorPlanOptions["kitchenSize"] }))
              }
              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-[#243252] bg-slate-50 dark:bg-[#111a2e] text-slate-800 dark:text-slate-100"
            >
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="large">Large Open</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-500">Parking</span>
            <button
              type="button"
              onClick={() => setOpts((p) => ({ ...p, parking: !p.parking }))}
              className={`w-full h-8 px-2 rounded-lg border text-xs font-medium cursor-pointer ${
                opts.parking
                  ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  : "border-slate-200 dark:border-[#243252] text-slate-500"
              }`}
            >
              {opts.parking ? "Included" : "Off"}
            </button>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-500">Staircase</span>
            <button
              type="button"
              onClick={() => setOpts((p) => ({ ...p, staircase: !p.staircase }))}
              className={`w-full h-8 px-2 rounded-lg border text-xs font-medium cursor-pointer ${
                opts.staircase
                  ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  : "border-slate-200 dark:border-[#243252] text-slate-500"
              }`}
            >
              {opts.staircase ? "Included" : "Off"}
            </button>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-500">Balcony</span>
            <button
              type="button"
              onClick={() => setOpts((p) => ({ ...p, balcony: !p.balcony }))}
              className={`w-full h-8 px-2 rounded-lg border text-xs font-medium cursor-pointer ${
                opts.balcony
                  ? "border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  : "border-slate-200 dark:border-[#243252] text-slate-500"
              }`}
            >
              {opts.balcony ? "Included" : "Off"}
            </button>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-500">Budget Tier</span>
            <input
              value={opts.budget}
              onChange={(e) => setOpts((p) => ({ ...p, budget: e.target.value }))}
              className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-[#243252] bg-slate-50 dark:bg-[#111a2e] text-slate-800 dark:text-slate-100"
            />
          </label>
        </div>

        {/* SVG Blueprint Canvas */}
        <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white p-3 overflow-x-auto">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${plan.viewW} ${plan.viewH}`}
            className="w-full max-w-[720px] mx-auto block"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0" y="0" width={plan.viewW} height={plan.viewH} fill="#ffffff" />

            {/* Subtle Blueprint Grid */}
            <g stroke="#e5edf5" strokeWidth="0.6">
              {Array.from({ length: Math.ceil(plan.viewW / 24) }).map((_, i) => (
                <line key={`vg${i}`} x1={i * 24} y1={0} x2={i * 24} y2={plan.viewH} />
              ))}
              {Array.from({ length: Math.ceil(plan.viewH / 24) }).map((_, i) => (
                <line key={`hg${i}`} x1={0} y1={i * 24} x2={plan.viewW} y2={i * 24} />
              ))}
            </g>

            {/* Title Block */}
            <text x={plan.margin} y={32} fontSize="14" fontWeight="700" fill="#0f172a">
              {config.name} — Conceptual 2D Floor Plan
            </text>
            <text x={plan.margin} y={48} fontSize="10" fill="#475569">
              Floors: {config.floors}  |  Walls: {config.wallMaterial.toUpperCase()}  |  Style: {opts.interiorStyle}  |  Budget: {opts.budget}
            </text>

            {/* North Arrow */}
            <g transform={`translate(${plan.viewW - 44}, 42)`}>
              <circle cx="0" cy="0" r="16" fill="#f8fafc" stroke="#334155" strokeWidth="1" />
              <polygon points="0,-12 4,3 0,0 -4,3" fill="#0f172a" />
              <text x="0" y="13" textAnchor="middle" fontSize="8" fontWeight="700" fill="#0f172a">N</text>
            </g>

            {/* Rooms */}
            <g transform={`translate(${plan.margin}, ${plan.margin})`}>
              {plan.rooms.map((r, idx) => {
                const rx = r.x * plan.drawW;
                const ry = r.y * plan.drawH;
                const rw = r.w * plan.drawW;
                const rh = r.h * plan.drawH;
                return (
                  <g key={idx}>
                    <rect
                      x={rx}
                      y={ry}
                      width={rw}
                      height={rh}
                      fill={r.fill}
                      stroke="#1e293b"
                      strokeWidth="2.5"
                    />
                    {/* Simple architectural fixture hints */}
                    {r.kind === "stair" && (
                      <g stroke="#64748b" strokeWidth="1.2">
                        {Array.from({ length: 8 }).map((_, s) => (
                          <line
                            key={s}
                            x1={rx + 10}
                            y1={ry + 12 + s * ((rh - 24) / 7)}
                            x2={rx + rw - 10}
                            y2={ry + 12 + s * ((rh - 24) / 7)}
                          />
                        ))}
                      </g>
                    )}
                    {r.kind === "kitchen" && (
                      <rect
                        x={rx + 8}
                        y={ry + 8}
                        width={rw - 16}
                        height={14}
                        fill="#cbd5e1"
                        stroke="#64748b"
                        strokeWidth="0.9"
                      />
                    )}
                    {r.kind === "bedroom" && rw > 80 && rh > 80 && (
                      <rect
                        x={rx + rw * 0.25}
                        y={ry + 14}
                        width={rw * 0.5}
                        height={Math.min(46, rh * 0.34)}
                        rx="3"
                        fill="#dbeafe"
                        stroke="#64748b"
                        strokeWidth="0.9"
                      />
                    )}
                    {r.door === "bottom" && (
                      <path
                        d={`M ${rx + rw * 0.5 - 14} ${ry + rh} A 20 20 0 0 1 ${rx + rw * 0.5 + 6} ${ry + rh - 20}`}
                        fill="none"
                        stroke="#2563eb"
                        strokeWidth="1.3"
                        strokeDasharray="3,2"
                      />
                    )}
                    <text
                      x={rx + rw / 2}
                      y={ry + rh / 2 - 2}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#0f172a"
                    >
                      {r.label}
                    </text>
                    <text
                      x={rx + rw / 2}
                      y={ry + rh / 2 + 13}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontFamily="monospace"
                      fill="#475569"
                    >
                      {r.sublabel}
                    </text>
                  </g>
                );
              })}

              {/* Thick Outer Boundary Wall */}
              <rect
                x="0"
                y="0"
                width={plan.drawW}
                height={plan.drawH}
                fill="none"
                stroke="#0f172a"
                strokeWidth="5"
              />

              {/* Top Width Dimension Line */}
              <g stroke="#2563eb" strokeWidth="1.2">
                <line x1="0" y1="-22" x2={plan.drawW} y2="-22" />
                <line x1="0" y1="-28" x2="0" y2="-16" />
                <line x1={plan.drawW} y1="-28" x2={plan.drawW} y2="-16" />
              </g>
              <text
                x={plan.drawW / 2}
                y="-28"
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#1d4ed8"
              >
                {plan.widthLabel}
              </text>

              {/* Left Depth Dimension Line */}
              <g stroke="#2563eb" strokeWidth="1.2">
                <line x1="-22" y1="0" x2="-22" y2={plan.drawH} />
                <line x1="-28" y1="0" x2="-16" y2="0" />
                <line x1="-28" y1={plan.drawH} x2="-16" y2={plan.drawH} />
              </g>
              <text
                x="-32"
                y={plan.drawH / 2}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="#1d4ed8"
                transform={`rotate(-90, -32, ${plan.drawH / 2})`}
              >
                {plan.depthLabel}
              </text>
            </g>

            {/* Footer Disclaimer */}
            <text x={plan.viewW / 2} y={plan.viewH - 12} textAnchor="middle" fontSize="9.5" fill="#b45309">
              CONCEPTUAL LAYOUT ONLY — Verify all dimensions, setbacks &amp; structure with a licensed architect/structural engineer before construction.
            </text>
          </svg>
        </div>

        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
          <span>
            <strong>Conceptual Design Notice:</strong> This 2D floor plan and 3D architectural model are generated for early visualization and space planning. Always consult a licensed architect and structural engineer before construction.
          </span>
        </div>
      </div>
    </section>
  );
}
