import { useEffect, useMemo, useRef } from "react";
import { FileText, ImagePlus, Paperclip, SlidersHorizontal, X } from "lucide-react";

export const STUDIO_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,.pdf,.docx,.txt,.md,.csv,.json";

interface StudioAttachmentsProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  requirements: string;
  onRequirementsChange: (value: string) => void;
  requirementsOpen: boolean;
  onToggleRequirements: () => void;
  requirementsPlaceholder?: string;
  compact?: boolean;
  disabled?: boolean;
}

export function StudioAttachments({
  files,
  onFilesChange,
  requirements,
  onRequirementsChange,
  requirementsOpen,
  onToggleRequirements,
  requirementsPlaceholder = "Add exact requirements (e.g., match this photo's floors, terracotta brick walls, black glass frames, warm interior lights, balcony plants, carport, road base)...",
  compact = false,
  disabled = false,
}: StudioAttachmentsProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        isImage: file.type.startsWith("image/"),
        url: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      })),
    [files]
  );

  useEffect(() => {
    return () => {
      previews.forEach((p) => {
        if (p.url) URL.revokeObjectURL(p.url);
      });
    };
  }, [previews]);

  const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;
    const merged = [...files, ...picked].slice(0, 5);
    onFilesChange(merged);
    e.target.value = "";
  };

  const removeAt = (idx: number) => {
    onFilesChange(files.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={STUDIO_ACCEPT}
          onChange={handleSelect}
          className="hidden"
        />
        <button
          type="button"
          disabled={disabled || files.length >= 5}
          onClick={() => inputRef.current?.click()}
          className={`${compact ? "h-7 px-2 text-[11px]" : "h-8 px-2.5 text-xs"} rounded-lg border border-slate-200 dark:border-[#243252] bg-slate-50 dark:bg-[#111a2e] hover:border-cyan-500/60 hover:text-cyan-700 dark:hover:text-cyan-300 text-slate-700 dark:text-slate-200 font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-45`}
        >
          <ImagePlus className="w-3.5 h-3.5 text-cyan-500" />
          <span>Add Photo / Files</span>
          {files.length > 0 && (
            <span className="font-mono tabular-nums text-[10px] text-cyan-600 dark:text-cyan-300">
              ({files.length}/5)
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleRequirements}
          className={`${compact ? "h-7 px-2 text-[11px]" : "h-8 px-2.5 text-xs"} rounded-lg border font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
            requirementsOpen || requirements.trim()
              ? "border-violet-500/50 bg-violet-500/12 text-violet-700 dark:text-violet-300"
              : "border-slate-200 dark:border-[#243252] bg-slate-50 dark:bg-[#111a2e] text-slate-700 dark:text-slate-200 hover:border-violet-500/50"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Custom Requirements</span>
          {requirements.trim() && <span aria-hidden="true">·</span>}
          {requirements.trim() && <span className="text-[10px]">Added</span>}
        </button>

        {files.length === 0 && (
          <span className="text-[11px] text-slate-400 hidden sm:inline">
            JPG, PNG, WEBP, PDF, DOCX, TXT (max 5)
          </span>
        )}
      </div>

      {/* Attached thumbnails & document chips */}
      {previews.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {previews.map((item, idx) => (
            <div
              key={`${item.file.name}-${idx}`}
              className="group relative flex items-center gap-2 pr-1.5 pl-1 py-1 rounded-lg border border-slate-200 dark:border-[#243252] bg-white dark:bg-[#10182b] text-[11px] text-slate-700 dark:text-slate-200 max-w-[210px]"
            >
              {item.isImage && item.url ? (
                <img
                  src={item.url}
                  alt={item.file.name}
                  className="w-7 h-7 rounded object-cover shrink-0 border border-black/10 dark:border-white/10"
                />
              ) : (
                <span className="w-7 h-7 rounded bg-blue-500/12 text-blue-500 flex items-center justify-center shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                </span>
              )}
              <span className="truncate font-medium">{item.file.name}</span>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                title="Remove attachment"
                className="p-0.5 rounded text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Expandable Requirements Box */}
      {requirementsOpen && (
        <div className="pt-0.5">
          <div className="relative">
            <Paperclip className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <textarea
              value={requirements}
              onChange={(e) => onRequirementsChange(e.target.value)}
              rows={compact ? 2 : 3}
              maxLength={1200}
              placeholder={requirementsPlaceholder}
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-[#243252] bg-slate-50 dark:bg-[#111a2e] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-violet-500 resize-y"
            />
          </div>
          <div className="flex justify-between text-[10px] text-slate-400 mt-0.5 px-0.5">
            <span>AI follows these exact details along with any uploaded photos/files.</span>
            <span className="font-mono tabular-nums">{requirements.length}/1200</span>
          </div>
        </div>
      )}
    </div>
  );
}
