import { useEffect, useState } from "react";
import {
  Download,
  ExternalLink,
  FileArchive,
  FileCode2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Info,
  Presentation,
} from "lucide-react";
import type { ChatArtifact, CreationItem } from "../types";
import { api } from "../lib/api";
import { InlineModel3DViewer } from "./InlineModel3DViewer";
import { SearchResultsCard } from "./SearchResultsCard";

interface ChatArtifactsProps {
  artifacts?: ChatArtifact[];
  onOpenCreation?: (creation: CreationItem) => void;
}

function VectorArtworkCard({
  artifact,
}: {
  artifact: Extract<ChatArtifact, { type: "vector_image" }>;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    const blob = new Blob([artifact.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [artifact.svg]);

  const slug =
    artifact.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48) || "orbis-artwork";

  const downloadSvg = () => {
    const blob = new Blob([artifact.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const downloadPng = () => {
    if (!blobUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = artifact.aspectRatio === "9:16" ? 900 : 1200;
      canvas.height =
        artifact.aspectRatio === "16:9"
          ? 675
          : artifact.aspectRatio === "4:3"
          ? 900
          : artifact.aspectRatio === "9:16"
          ? 1600
          : 1200;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = `${slug}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    };
    img.src = blobUrl;
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-[#1d2842]">
        <div className="flex items-center gap-2 min-w-0">
          <ImageIcon className="w-4 h-4 text-cyan-500 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {artifact.title}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {artifact.isEdit ? "Edited visual concept" : artifact.style} · {artifact.aspectRatio}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={downloadSvg}
            className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-[#243252] text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer hover:border-blue-500/60"
          >
            <Download className="w-3 h-3" />
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={downloadPng}
            className="h-7 px-2.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {blobUrl && (
        <div className="p-4 flex items-center justify-center bg-slate-100 dark:bg-[#060a14]">
          <img
            src={blobUrl}
            alt={artifact.title}
            className="max-h-[380px] w-auto rounded-lg shadow-md"
          />
        </div>
      )}

      {(artifact.palette.length > 0 || artifact.note) && (
        <div className="px-3.5 py-2.5 border-t border-slate-200 dark:border-[#1d2842] space-y-2">
          {artifact.palette.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
              {artifact.palette.map((hex) => (
                <span key={hex} className="inline-flex items-center gap-1">
                  <span
                    className="w-3 h-3 rounded border border-black/15"
                    style={{ backgroundColor: hex }}
                  />
                  {hex}
                </span>
              ))}
            </div>
          )}
          {artifact.note && (
            <div className="flex items-start gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-blue-500" />
              <span>{artifact.note}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FileDownloadCard({
  file,
}: {
  file: Extract<ChatArtifact, { type: "file_download" }>["file"];
}) {
  const [downloading, setDownloading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const Icon =
    file.format === "xlsx" || file.format === "csv"
      ? FileSpreadsheet
      : file.format === "pptx"
      ? Presentation
      : file.format === "zip"
      ? FileArchive
      : file.format === "code"
      ? FileCode2
      : FileText;

  const sizeLabel =
    file.sizeBytes >= 1024 * 1024
      ? `${(file.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(file.sizeBytes / 1024))} KB`;

  const handleDownload = async () => {
    setDownloading(true);
    setErr(null);
    try {
      await api.downloadGeneratedFile(file.downloadUrl, file.filename);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Download failed.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-3.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-blue-600/12 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
            {file.title}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
            {file.filename} · {file.format.toUpperCase()} · {sizeLabel}
          </div>
          {err && <div className="text-[11px] text-red-500 mt-0.5">{err}</div>}
        </div>
      </div>

      <button
        type="button"
        disabled={downloading}
        onClick={() => void handleDownload()}
        className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span>{downloading ? "Downloading..." : `Download ${file.format.toUpperCase()}`}</span>
      </button>
    </div>
  );
}

export function ChatArtifacts({ artifacts, onOpenCreation }: ChatArtifactsProps) {
  if (!artifacts || artifacts.length === 0) return null;

  return (
    <div className="mt-3 space-y-3">
      {artifacts.map((art, idx) => {
        if (art.type === "model3d") {
          return (
            <InlineModel3DViewer
              key={`${art.creation.id}-${idx}`}
              spec={art.spec}
              creation={art.creation}
              isArchitecture={art.isArchitecture}
              onOpenInStudio={onOpenCreation}
            />
          );
        }

        if (art.type === "vector_image") {
          return <VectorArtworkCard key={`vec-${idx}-${art.title}`} artifact={art} />;
        }

        if (art.type === "file_download") {
          return <FileDownloadCard key={art.file.id} file={art.file} />;
        }

        if (art.type === "college_pack") {
          return (
            <div key={art.creation.id} className="space-y-2">
              <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-violet-600/12 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {art.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {art.tagline || `${art.track} · ${art.level}`}
                    </div>
                  </div>
                </div>
                {onOpenCreation && (
                  <button
                    type="button"
                    onClick={() => onOpenCreation(art.creation)}
                    className="h-8 px-3 rounded-lg bg-blue-600/12 text-blue-700 dark:text-blue-300 hover:bg-blue-600/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Project</span>
                  </button>
                )}
              </div>
              {art.file && <FileDownloadCard file={art.file} />}
            </div>
          );
        }

        if (art.type === "search_results") {
          return (
            <SearchResultsCard
              key={`sr-${idx}-${art.results.vertical}-${art.results.query}`}
              results={art.results}
            />
          );
        }

        return null;
      })}
    </div>
  );
}
