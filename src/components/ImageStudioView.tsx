import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Eraser,
  ImagePlus,
  Info,
  Loader2,
  Sliders,
  Sparkles,
  Upload,
} from "lucide-react";
import { api } from "../lib/api";

type ImageTab = "vector" | "bg_remove" | "editor";
type AspectRatio = "1:1" | "16:9" | "4:3" | "9:16";

const VECTOR_STYLES = [
  "Minimalist Geometric Logo",
  "Tech Startup Brand Icon",
  "Modern Architectural Blueprint Graphic",
  "Social Media Gradient Card",
  "Abstract Poster Art",
  "Clean Product Badge",
];

export function ImageStudioView() {
  const [tab, setTab] = useState<ImageTab>("vector");

  // AI Vector & Logo Generator state
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState(VECTOR_STYLES[0]);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("1:1");
  const [generating, setGenerating] = useState(false);
  const [vectorError, setVectorError] = useState<string | null>(null);
  const [vectorResult, setVectorResult] = useState<{
    svg: string;
    title: string;
    brief: string;
    palette: string[];
  } | null>(null);
  const [svgBlobUrl, setSvgBlobUrl] = useState<string | null>(null);

  // Client-side Canvas Image Editor / Background Removal state
  const [sourceImgUrl, setSourceImgUrl] = useState<string | null>(null);
  const [sourceFileName, setSourceFileName] = useState("edited-image");
  const [tolerance, setTolerance] = useState(42);
  const [bgTarget, setBgTarget] = useState<"auto" | "white" | "black" | "green">("auto");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [blur, setBlur] = useState(0);
  const [cropRatio, setCropRatio] = useState<"original" | "1:1" | "16:9" | "4:3" | "9:16">("original");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  // Safe SVG Blob URL rendering (NEVER dangerouslySetInnerHTML)
  useEffect(() => {
    if (!vectorResult?.svg) {
      setSvgBlobUrl(null);
      return;
    }
    const blob = new Blob([vectorResult.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    setSvgBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [vectorResult]);

  // Redraw canvas whenever image or filter/bg-removal parameters change
  useEffect(() => {
    const img = loadedImageRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas || !sourceImgUrl) return;
    if (tab !== "bg_remove" && tab !== "editor") return;

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) return;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    if (tab === "editor" && cropRatio !== "original") {
      const target =
        cropRatio === "1:1" ? 1 : cropRatio === "16:9" ? 16 / 9 : cropRatio === "4:3" ? 4 / 3 : 9 / 16;
      const current = srcW / srcH;
      if (current > target) {
        sw = Math.round(srcH * target);
        sx = Math.round((srcW - sw) / 2);
      } else {
        sh = Math.round(srcW / target);
        sy = Math.round((srcH - sh) / 2);
      }
    }

    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const outW = Math.max(1, Math.round(sw * scale));
    const outH = Math.max(1, Math.round(sh * scale));
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, outW, outH);

    if (tab === "editor") {
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) blur(${blur}px)`;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
      ctx.filter = "none";
    } else {
      ctx.drawImage(img, 0, 0, outW, outH);
      const imageData = ctx.getImageData(0, 0, outW, outH);
      const data = imageData.data;

      // Sample target background color
      let tr = 255;
      let tg = 255;
      let tb = 255;
      if (bgTarget === "auto") {
        // Average of four corners
        const corners = [
          0,
          (outW - 1) * 4,
          (outH - 1) * outW * 4,
          ((outH - 1) * outW + (outW - 1)) * 4,
        ];
        let sr = 0;
        let sg = 0;
        let sb = 0;
        for (const c of corners) {
          sr += data[c];
          sg += data[c + 1];
          sb += data[c + 2];
        }
        tr = sr / 4;
        tg = sg / 4;
        tb = sb / 4;
      } else if (bgTarget === "black") {
        tr = 0;
        tg = 0;
        tb = 0;
      } else if (bgTarget === "green") {
        tr = 0;
        tg = 220;
        tb = 0;
      }

      const thresh = tolerance * 2.2;
      for (let i = 0; i < data.length; i += 4) {
        const dr = data[i] - tr;
        const dg = data[i + 1] - tg;
        const db = data[i + 2] - tb;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db);
        if (dist < thresh) {
          data[i + 3] = 0;
        } else if (dist < thresh + 24) {
          // Soft feathered edge
          data[i + 3] = Math.round(((dist - thresh) / 24) * 255);
        }
      }
      ctx.putImageData(imageData, 0, 0);
    }
  }, [sourceImgUrl, tab, tolerance, bgTarget, brightness, contrast, saturate, blur, cropRatio]);

  const handleUploadImage = (file: File | null) => {
    if (!file || !file.type.startsWith("image/")) return;
    setSourceFileName(file.name.replace(/\.[^.]+$/, "") || "orbis-image");
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      loadedImageRef.current = img;
      setSourceImgUrl(url);
    };
    img.src = url;
  };

  const handleGenerateVector = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || generating) return;
    setGenerating(true);
    setVectorError(null);
    try {
      const res = await api.generateVectorConcept(prompt.trim(), style, aspectRatio);
      setVectorResult(res);
    } catch (err) {
      setVectorError(err instanceof Error ? err.message : "Failed to generate vector artwork.");
    } finally {
      setGenerating(false);
    }
  };

  const downloadSvg = () => {
    if (!vectorResult?.svg) return;
    const blob = new Blob([vectorResult.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${vectorResult.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "orbis-vector"}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const downloadVectorPng = () => {
    if (!svgBlobUrl || !vectorResult) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = aspectRatio === "9:16" ? 900 : 1200;
      canvas.height =
        aspectRatio === "16:9" ? 675 : aspectRatio === "4:3" ? 900 : aspectRatio === "9:16" ? 1600 : 1200;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = `${vectorResult.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "orbis-vector"}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    };
    img.src = svgBlobUrl;
  };

  const downloadCanvas = (format: "image/png" | "image/webp") => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ext = format === "image/webp" ? "webp" : "png";
    const a = document.createElement("a");
    a.href = canvas.toDataURL(format, 0.92);
    a.download = `${sourceFileName}-${tab}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="h-full overflow-y-auto bg-[#f7f9fc] dark:bg-[#060a14] p-4 sm:p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <ImagePlus className="w-5 h-5 text-cyan-500" />
              <span>Image Studio</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              AI vector logos &amp; concepts, real background removal, and fast image editing/resizing.
            </p>
          </div>
          <div className="inline-flex p-0.5 rounded-lg bg-slate-200/70 dark:bg-[#111a2e] border border-slate-200 dark:border-[#1d2842]">
            {(
              [
                { id: "vector", label: "AI Vector / Logo", icon: Sparkles },
                { id: "bg_remove", label: "Remove Background", icon: Eraser },
                { id: "editor", label: "Edit & Crop", icon: Sliders },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    tab === item.id
                      ? "bg-white dark:bg-[#1d2842] text-blue-600 dark:text-blue-300 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-blue-500/8 border border-blue-500/20 text-xs text-slate-600 dark:text-slate-300">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-500" />
          <span>
            Running on the free-tier workspace: <strong>AI SVG vector logos/concepts, real background removal, aspect-ratio cropping, filters, and live 3D Studio PNG renders</strong> run directly here. Photorealistic raster text-to-photo diffusion models require a paid image-generation API key.
          </span>
        </div>

        {tab === "vector" && (
          <div className="space-y-4">
            <form
              onSubmit={handleGenerateVector}
              className="p-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] space-y-3"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="text-[11px] font-medium text-slate-500 block mb-1">
                    Describe your logo, icon, poster, or graphic
                  </label>
                  <input
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g., Futuristic electric car brand emblem 'VoltX' with cyan lightning accent..."
                    className="w-full h-10 px-3.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-500 block mb-1">
                    Style &amp; Format
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={style}
                      onChange={(e) => setStyle(e.target.value)}
                      className="flex-1 min-w-0 h-10 px-2 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs text-slate-800 dark:text-slate-100"
                    >
                      {VECTOR_STYLES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <select
                      value={aspectRatio}
                      onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                      className="w-20 h-10 px-2 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-mono text-slate-800 dark:text-slate-100"
                    >
                      <option value="1:1">1:1</option>
                      <option value="16:9">16:9</option>
                      <option value="4:3">4:3</option>
                      <option value="9:16">9:16</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={generating || !prompt.trim()}
                  className="h-9 px-5 rounded-lg bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Designing Vector...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate Vector</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {vectorError && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{vectorError}</span>
              </div>
            )}

            {vectorResult && svgBlobUrl && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {vectorResult.title}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {vectorResult.brief}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={downloadSvg}
                      className="h-8 px-3 rounded-lg border border-slate-200 dark:border-[#243252] text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>SVG</span>
                    </button>
                    <button
                      type="button"
                      onClick={downloadVectorPng}
                      className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PNG</span>
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-center rounded-xl bg-slate-100 dark:bg-[#060a14] p-4 border border-slate-200 dark:border-[#1d2842]">
                  <img
                    src={svgBlobUrl}
                    alt={vectorResult.title}
                    className="max-h-[420px] w-auto rounded-lg shadow-lg"
                  />
                </div>
                {vectorResult.palette.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
                    <span>Palette:</span>
                    {vectorResult.palette.map((hex) => (
                      <span key={hex} className="inline-flex items-center gap-1">
                        <span
                          className="w-3.5 h-3.5 rounded border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                        {hex}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {(tab === "bg_remove" || tab === "editor") && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] space-y-4 text-xs">
              <label className="w-full h-11 rounded-lg border border-dashed border-blue-500/60 bg-blue-500/5 hover:bg-blue-500/10 flex items-center justify-center gap-2 font-semibold text-blue-600 dark:text-blue-300 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>{sourceImgUrl ? "Replace Photo" : "Upload Photo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadImage(e.target.files?.[0] ?? null)}
                />
              </label>

              {tab === "bg_remove" ? (
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 mb-1">Background Mode</div>
                    <select
                      value={bgTarget}
                      onChange={(e) => setBgTarget(e.target.value as typeof bgTarget)}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-[#243252] bg-slate-50 dark:bg-[#111a2e]"
                    >
                      <option value="auto">Auto (Sample Corners)</option>
                      <option value="white">White Backdrop</option>
                      <option value="black">Black Backdrop</option>
                      <option value="green">Green Screen</option>
                    </select>
                  </div>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Removal Tolerance</span>
                      <span className="font-mono">{tolerance}</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={110}
                      value={tolerance}
                      onChange={(e) => setTolerance(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-medium text-slate-500 mb-1">Aspect Ratio Crop</div>
                    <div className="grid grid-cols-5 gap-1">
                      {(["original", "1:1", "16:9", "4:3", "9:16"] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setCropRatio(r)}
                          className={`h-7 rounded text-[10px] font-semibold cursor-pointer border ${
                            cropRatio === r
                              ? "border-blue-500 bg-blue-600 text-white"
                              : "border-slate-200 dark:border-[#243252] text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {r === "original" ? "Orig" : r}
                        </button>
                      ))}
                    </div>
                  </div>
                  {(
                    [
                      ["Brightness", brightness, setBrightness, 30, 200, "%"],
                      ["Contrast", contrast, setContrast, 30, 200, "%"],
                      ["Saturation", saturate, setSaturate, 0, 250, "%"],
                      ["Soft Blur", blur, setBlur, 0, 12, "px"],
                    ] as const
                  ).map(([label, val, setter, min, max, unit]) => (
                    <label key={label} className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>{label}</span>
                        <span className="font-mono">{val}{unit}</span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={val}
                        onChange={(e) => setter(Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setBrightness(100);
                      setContrast(100);
                      setSaturate(100);
                      setBlur(0);
                      setCropRatio("original");
                    }}
                    className="w-full h-8 rounded-lg border border-slate-200 dark:border-[#243252] text-[11px] font-medium cursor-pointer"
                  >
                    Reset Adjustments
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-[#1d2842]">
                <button
                  type="button"
                  disabled={!sourceImgUrl}
                  onClick={() => downloadCanvas("image/png")}
                  className="h-9 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  disabled={!sourceImgUrl}
                  onClick={() => downloadCanvas("image/webp")}
                  className="h-9 rounded-lg border border-slate-300 dark:border-[#243252] disabled:opacity-40 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>WEBP</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 p-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] flex items-center justify-center min-h-[360px]">
              {sourceImgUrl ? (
                <div
                  className="rounded-lg overflow-hidden border border-slate-200 dark:border-[#243252]"
                  style={{
                    backgroundImage:
                      "linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)",
                    backgroundSize: "16px 16px",
                    backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
                  }}
                >
                  <canvas ref={canvasRef} className="max-h-[460px] w-auto block" />
                </div>
              ) : (
                <div className="text-center text-xs text-slate-400 space-y-2">
                  <ImagePlus className="w-10 h-10 mx-auto opacity-40" />
                  <div>Upload any image to remove its background or edit/crop it locally in your browser.</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
