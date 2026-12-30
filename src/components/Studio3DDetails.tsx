import { useMemo, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  Download,
} from "lucide-react";
import type { Model3DSpec } from "../types";
import { MATERIAL_DISPLAY_LABELS } from "../lib/pbrTextures";
import { SHAPE_DISPLAY_LABELS } from "../lib/studioGeometry";

export interface SceneMetrics {
  triangles: number;
  vertices: number;
  width: number;
  height: number;
  depth: number;
}

interface Studio3DDetailsProps {
  spec: Model3DSpec;
  metrics: SceneMetrics;
  lightingLabel: string;
  lightingDetails: string;
  categoryLabel: string;
  onExportGLB: () => void;
  onExportGLTF: () => void;
  onExportOBJ: () => void;
  onExportSTL: () => void;
  onRenderPNG: () => void;
}

const MATERIAL_TEXTURE_NOTES: Record<string, string> = {
  car_paint: "Metallic flake albedo + physical clearcoat",
  carbon_fiber: "2×2 twill weave albedo + bump map",
  rubber: "Molded grain albedo + tread bump map",
  chrome: "Mirror reflection via PMREM environment",
  anodized: "Brushed linear grain + micro-bump",
  leather: "Pebbled leather grain + bump map",
  fabric: "Cross-woven acoustic textile + bump",
  asphalt: "Aggregate asphalt + bump map",
  glass: "Physical transmission & optical clearcoat",
  water: "Refractive surface shader + clearcoat",
  wood: "Timber plank grain + bump map",
  wood_slats: "Fluted walnut architectural slats + deep bump",
  marble_dark: "Dark veined marble cladding + panel seams",
  tile_floor: "Large-format porcelain showroom floor tiles",
  brick: "Running-bond masonry + mortar bump",
  stucco: "Fine troweled stucco + bump map",
  concrete: "Formwork concrete panel + bump map",
  roof_tile: "Overlapping tile shingle + bump map",
  grass: "Organic turf blades + bump map",
  stone: "Cut ashlar stone + bump map",
  metal: "Brushed linear steel + micro-bump",
  emissive: "Self-lit LED cove luminance channel",
  default: "Calibrated scalar PBR roughness/metalness",
};

export function Studio3DDetails({
  spec,
  metrics,
  lightingLabel,
  lightingDetails,
  categoryLabel,
  onExportGLB,
  onExportGLTF,
  onExportOBJ,
  onExportSTL,
  onRenderPNG,
}: Studio3DDetailsProps) {
  const [copiedJson, setCopiedJson] = useState(false);

  const groups = useMemo(() => {
    const set = new Set<string>();
    for (const p of spec.parts) {
      set.add(p.group || "Structure");
    }
    return Array.from(set);
  }, [spec.parts]);

  const materialSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        tag: string;
        color: string;
        metalness: number;
        roughness: number;
        clearcoat: number;
        count: number;
      }
    >();
    for (const p of spec.parts) {
      const tag = p.material || "default";
      const key = `${tag}:${p.color.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          tag,
          color: p.color,
          metalness: p.metalness ?? 0,
          roughness: p.roughness ?? 0.5,
          clearcoat: p.clearcoat ?? (tag === "glass" || tag === "car_paint" ? 0.9 : 0),
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [spec.parts]);

  const geometrySummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of spec.parts) {
      counts.set(p.shape, (counts.get(p.shape) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([shape, count]) => ({
        shape,
        label: SHAPE_DISPLAY_LABELS[shape] || shape,
        count,
        pct: Math.round((count / Math.max(1, spec.parts.length)) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [spec.parts]);

  const engineLabel =
    spec.engine === "procedural_cad"
      ? "Showroom CAD + PBR"
      : spec.engine === "architecture_builder"
      ? "Architectural Showcase Builder"
      : "AI Custom 3D Sculpt";

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(spec, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <section
      id="model-details-section"
      className="w-full bg-[#f7f9fc] dark:bg-[#060a14] border-t border-slate-200 dark:border-[#1d2842]"
    >
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12 space-y-12">
        {/* 01. Model Overview & Dimensions */}
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{engineLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{spec.parts.length} elements</span>
                <span aria-hidden="true">·</span>
                <span>{lightingLabel} lighting</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                {spec.title}
              </h2>
              {spec.description && (
                <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                  {spec.description}
                </p>
              )}
              {(spec.requirements || (spec.sourceFiles && spec.sourceFiles.length > 0)) && (
                <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  {spec.environment && (
                    <span>
                      Background:{" "}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {spec.environment.replace(/_/g, " ")}
                      </strong>
                    </span>
                  )}
                  {spec.sourceFiles && spec.sourceFiles.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Sources: {spec.sourceFiles.join(", ")}</span>
                    </>
                  )}
                  {spec.requirements && (
                    <div className="w-full text-[11px] text-slate-500 dark:text-slate-400 italic">
                      Requirements: &ldquo;{spec.requirements}&rdquo;
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onExportGLB}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-[#243252] bg-white dark:bg-[#0d1527] hover:bg-slate-50 dark:hover:bg-[#142038] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-cyan-500" />
                <span>GLB</span>
              </button>
              <button
                type="button"
                onClick={onExportGLTF}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-[#243252] bg-white dark:bg-[#0d1527] hover:bg-slate-50 dark:hover:bg-[#142038] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-500" />
                <span>GLTF</span>
              </button>
              <button
                type="button"
                onClick={onExportOBJ}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-[#243252] bg-white dark:bg-[#0d1527] hover:bg-slate-50 dark:hover:bg-[#142038] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-violet-500" />
                <span>OBJ</span>
              </button>
              <button
                type="button"
                onClick={onExportSTL}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-[#243252] bg-white dark:bg-[#0d1527] hover:bg-slate-50 dark:hover:bg-[#142038] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-amber-500" />
                <span>STL</span>
              </button>
              <button
                type="button"
                onClick={onRenderPNG}
                className="h-9 px-3 rounded-lg border border-slate-300 dark:border-[#243252] bg-white dark:bg-[#0d1527] hover:bg-slate-50 dark:hover:bg-[#142038] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-blue-500" />
                <span>PNG</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyJson()}
                className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-[#243252] bg-white dark:bg-[#0d1527] hover:bg-slate-50 dark:hover:bg-[#142038] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {copiedJson ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied JSON</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-400" />
                    <span>Copy Spec JSON</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Clean Full-Width Metric Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-slate-200 dark:border-[#1d2842] divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-[#1d2842]">
            <div className="py-4 pr-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Overall Dimensions (W × H × D)</div>
              <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {metrics.width.toFixed(1)} × {metrics.height.toFixed(1)} × {metrics.depth.toFixed(1)} m
              </div>
            </div>
            <div className="py-4 lg:px-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Mesh Geometry</div>
              <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {metrics.triangles.toLocaleString()} tris
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                {metrics.vertices.toLocaleString()} vertices
              </div>
            </div>
            <div className="py-4 pr-4 lg:px-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Surface Finishes</div>
              <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {materialSummary.length} materials
              </div>
              <div className="text-[11px] text-slate-400">
                Procedural PBR &amp; physical shaders
              </div>
            </div>
            <div className="py-4 lg:pl-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Scene Layers</div>
              <div className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                {groups.length} groups
              </div>
              <div className="text-[11px] text-slate-400">
                Supports Cutaway Plan &amp; Explode view
              </div>
            </div>
          </div>

          {/* Model Real-World Highlights */}
          {spec.specs && spec.specs.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4 pt-1">
              {spec.specs.map((item, i) => (
                <div
                  key={`${item.label}-${i}`}
                  className="pb-3 border-b border-slate-200/80 dark:border-[#1a243b]"
                >
                  <div className="text-xs text-slate-500 dark:text-slate-400">{item.label}</div>
                  <div className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 02. Materials & Surface Finishes Used */}
        <div className="space-y-5">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Materials &amp; Surface Finishes Used
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every PBR shader, architectural grain map, clearcoat layer, and color swatch applied to this scene.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {materialSummary.map((mat) => (
              <div
                key={`${mat.tag}-${mat.color}`}
                className="flex items-start gap-3.5 p-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120]"
              >
                <div
                  className="w-11 h-11 rounded-lg border border-black/10 dark:border-white/15 shrink-0"
                  style={{ backgroundColor: mat.color }}
                  title={mat.color}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {MATERIAL_DISPLAY_LABELS[mat.tag] || mat.tag}
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      {mat.count} {mat.count === 1 ? "part" : "parts"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {MATERIAL_TEXTURE_NOTES[mat.tag] || "Procedural PBR material"}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 pt-0.5">
                    <span>{mat.color.toUpperCase()}</span>
                    <span aria-hidden="true">·</span>
                    <span>Rough {mat.roughness.toFixed(2)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Metal {mat.metalness.toFixed(2)}</span>
                    {mat.clearcoat > 0.05 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Coat {mat.clearcoat.toFixed(2)}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 03. Geometry & Render Pipeline Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Geometry Construction Breakdown
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                3D CAD shape types assembled into the scene.
              </p>
            </div>
            <div className="space-y-3">
              {geometrySummary.map((row) => (
                <div key={row.shape} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {row.label}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {row.count} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200/80 dark:bg-[#141f36] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500"
                      style={{ width: `${Math.max(4, row.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Build Notes &amp; Render Pipeline
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Active techniques used to render reflections, shadows, and illumination.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] space-y-3 text-xs text-slate-600 dark:text-slate-300">
              {spec.buildNotes && spec.buildNotes.length > 0 && (
                <ul className="space-y-1.5 list-disc pl-4">
                  {spec.buildNotes.map((note, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {note}
                    </li>
                  ))}
                </ul>
              )}
              <div className="pt-3 border-t border-slate-200 dark:border-[#1d2842] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Lighting Rig</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {lightingDetails}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Reflections</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    PMREM RoomEnvironment (HDR)
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Color Pipeline</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    ACESFilmic Tone Mapping · sRGB
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Export Formats</span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    GLB · GLTF · OBJ · STL · PNG
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
