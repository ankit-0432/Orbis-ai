import { useMemo, useState } from "react";
import {
  Box,
  Check,
  Download,
  Film,
  GraduationCap,
  History,
  Image as ImageIcon,
  MessageSquare,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  ConversationSummary,
  CreationItem,
  Image3DSpec,
  SearchHistoryItem,
} from "../types";
import {
  CHAT_CATEGORIES,
  COLLEGE_TRACKS,
  MODEL_3D_CATEGORIES,
  STUDIO_ENVIRONMENTS,
  VIDEO_2D_CATEGORIES,
  VIDEO_3D_CATEGORIES,
} from "../types";

type TabKind =
  | "all"
  | "chat"
  | "3d_model"
  | "3d_image"
  | "3d_video"
  | "college_project"
  | "searches";

interface HistoryEntry {
  key: string;
  id: string;
  kind: "chat" | "3d_model" | "3d_image" | "3d_video" | "2d_video" | "college_project";
  title: string;
  category: string;
  timestamp: number;
  subtitle: string;
  imageUrl?: string;
  creation?: CreationItem;
}

const ALL_CATEGORY_OPTIONS = Array.from(
  new Map(
    [
      ...CHAT_CATEGORIES,
      ...MODEL_3D_CATEGORIES,
      ...VIDEO_3D_CATEGORIES,
      ...VIDEO_2D_CATEGORIES,
      ...COLLEGE_TRACKS,
    ].map((c) => [c.id, c.label])
  ).entries()
).map(([id, label]) => ({ id, label }));

function formatEnvironmentLabel(env?: string): string {
  if (!env) return "";
  return STUDIO_ENVIRONMENTS.find((e) => e.id === env)?.label || env.replace(/_/g, " ");
}

function formatCategoryLabel(cat: string): string {
  const match = ALL_CATEGORY_OPTIONS.find((c) => c.id === cat);
  return match ? match.label : cat.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
}

function formatDateLabel(ms: number): string {
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

interface HistoryViewProps {
  conversations: ConversationSummary[];
  creations: CreationItem[];
  searchHistory: SearchHistoryItem[];
  onOpenConversation: (id: string) => void;
  onUpdateConversation: (id: string, updates: { title?: string; category?: string }) => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onOpenCreation: (item: CreationItem) => void;
  onUpdateCreation: (id: string, updates: { title?: string; category?: string }) => Promise<void>;
  onDeleteCreation: (id: string) => Promise<void>;
  onDeleteSearchItem: (id: string) => Promise<void>;
  onClearSearchHistory: () => Promise<void>;
  onOpenSearchItem: (item: SearchHistoryItem) => void;
}

export function HistoryView({
  conversations,
  creations,
  searchHistory,
  onOpenConversation,
  onUpdateConversation,
  onDeleteConversation,
  onOpenCreation,
  onUpdateCreation,
  onDeleteCreation,
  onDeleteSearchItem,
  onClearSearchHistory,
  onOpenSearchItem,
}: HistoryViewProps) {
  const [tab, setTab] = useState<TabKind>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ title: string; url: string } | null>(null);

  const counts = useMemo(() => {
    const model3d = creations.filter((c) => c.kind === "3d_model").length;
    const image3d = creations.filter((c) => c.kind === "3d_image").length;
    const video3d = creations.filter((c) => c.kind === "3d_video" || c.kind === "2d_video").length;
    const college = creations.filter((c) => c.kind === "college_project").length;
    return { model3d, image3d, video3d, college };
  }, [creations]);

  const allEntries = useMemo<HistoryEntry[]>(() => {
    const chatEntries: HistoryEntry[] = conversations.map((c) => ({
      key: `chat:${c.id}`,
      id: c.id,
      kind: "chat",
      title: c.title,
      category: c.category || "general",
      timestamp: c.updated_at || c.created_at,
      subtitle: c.model === "gemini-3.5-flash-lite" ? "Orbis Lite" : "Orbis Helium",
    }));

    const creationEntries: HistoryEntry[] = creations.map((cr) => {
      let imageUrl: string | undefined;
      if (cr.kind === "3d_image") {
        try {
          const parsed = JSON.parse(cr.spec_json) as Image3DSpec;
          if (parsed.dataUrl?.startsWith("data:image/")) imageUrl = parsed.dataUrl;
        } catch {
          imageUrl = undefined;
        }
      }
      return {
        key: `${cr.kind}:${cr.id}`,
        id: cr.id,
        kind: cr.kind,
        title: cr.title,
        category: cr.category || "objects",
        timestamp: cr.created_at,
        subtitle: cr.prompt,
        imageUrl,
        creation: cr,
      };
    });

    return [...chatEntries, ...creationEntries].sort((a, b) => b.timestamp - a.timestamp);
  }, [conversations, creations]);

  const categoryOptions = useMemo(() => {
    if (tab === "chat") return CHAT_CATEGORIES;
    if (tab === "3d_model" || tab === "3d_image") return MODEL_3D_CATEGORIES;
    if (tab === "3d_video") return VIDEO_3D_CATEGORIES;
    if (tab === "college_project") return COLLEGE_TRACKS;
    return ALL_CATEGORY_OPTIONS;
  }, [tab]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter((item) => {
      if (tab === "3d_video") {
        if (item.kind !== "3d_video" && item.kind !== "2d_video") return false;
      } else if (tab !== "all" && tab !== "searches" && item.kind !== tab) {
        return false;
      }
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.subtitle.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allEntries, tab, categoryFilter, query]);

  const filteredSearches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return searchHistory.filter((item) => {
      if (
        q &&
        !item.query.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q) &&
        !item.scope.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [searchHistory, query]);

  const handleSaveRename = async (entry: HistoryEntry) => {
    const next = draftTitle.trim();
    if (!next) {
      setEditingKey(null);
      return;
    }
    setBusyKey(entry.key);
    try {
      if (entry.kind === "chat") await onUpdateConversation(entry.id, { title: next });
      else await onUpdateCreation(entry.id, { title: next });
    } finally {
      setBusyKey(null);
      setEditingKey(null);
    }
  };

  const handleChangeCategory = async (entry: HistoryEntry, nextCategory: string) => {
    setBusyKey(entry.key);
    try {
      if (entry.kind === "chat") await onUpdateConversation(entry.id, { category: nextCategory });
      else await onUpdateCreation(entry.id, { category: nextCategory });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDelete = async (entry: HistoryEntry) => {
    setBusyKey(entry.key);
    try {
      if (entry.kind === "chat") await onDeleteConversation(entry.id);
      else await onDeleteCreation(entry.id);
    } finally {
      setBusyKey(null);
    }
  };

  const handleOpen = (entry: HistoryEntry) => {
    if (entry.kind === "chat") {
      onOpenConversation(entry.id);
    } else if (entry.kind === "3d_image" && entry.imageUrl) {
      setPreviewImage({ title: entry.title, url: entry.imageUrl });
    } else if (entry.creation) {
      onOpenCreation(entry.creation);
    }
  };

  const tabs: Array<{ id: TabKind; label: string; count: number }> = [
    { id: "all", label: "All", count: allEntries.length },
    { id: "chat", label: "Chats", count: conversations.length },
    { id: "3d_model", label: "3D Models", count: counts.model3d },
    { id: "3d_image", label: "3D Images", count: counts.image3d },
    { id: "3d_video", label: "3D Videos", count: counts.video3d },
    { id: "college_project", label: "College Projects", count: counts.college },
    { id: "searches", label: "Saved Searches", count: searchHistory.length },
  ];

  const getRowCategories = (kind: HistoryEntry["kind"]) => {
    if (kind === "chat") return CHAT_CATEGORIES;
    if (kind === "3d_model" || kind === "3d_image") return MODEL_3D_CATEGORIES;
    if (kind === "college_project") return COLLEGE_TRACKS;
    if (kind === "3d_video") return VIDEO_3D_CATEGORIES;
    return VIDEO_2D_CATEGORIES;
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-5">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-5 h-5 text-blue-500" />
              <span>History &amp; Library</span>
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Browse, categorize, rename, and reopen your chats, 3D houses, renders, videos, and college projects.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles or prompts..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-[#1d2842] pb-2.5">
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setCategoryFilter("all");
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#111a2e]"
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      active ? "text-blue-100" : "text-slate-400"
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          {tab !== "searches" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  categoryFilter === "all"
                    ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                    : "border border-slate-200 dark:border-[#1d2842] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#111a2e]"
                }`}
              >
                All categories
              </button>
              {categoryOptions.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategoryFilter(c.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    categoryFilter === c.id
                      ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                      : "border border-slate-200 dark:border-[#1d2842] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#111a2e]"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {tab === "searches" ? (
          <div className="space-y-3">
            {searchHistory.length > 0 && (
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your 3D model, architecture, and 3D video searches stay saved after refresh.
                </p>
                <button
                  type="button"
                  onClick={() => void onClearSearchHistory()}
                  className="h-8 px-3 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              </div>
            )}
            {filteredSearches.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] py-14 px-6 text-center space-y-2">
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No saved searches yet
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every 3D model, architecture build, and 3D video search you run is stored here automatically.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] divide-y divide-slate-200 dark:divide-[#1d2842] overflow-hidden">
                {filteredSearches.map((item) => {
                  const scopeLabel =
                    item.scope === "architecture"
                      ? "Architecture"
                      : item.scope === "3d_video"
                      ? "3D Video"
                      : "3D Model";
                  return (
                    <div
                      key={item.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#111a2e]/50 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => onOpenSearchItem(item)}
                          className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-300 truncate block w-full cursor-pointer"
                        >
                          {item.query}
                        </button>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span>{scopeLabel}</span>
                          <span>·</span>
                          <span>{formatCategoryLabel(item.category)}</span>
                          {item.environment && (
                            <>
                              <span>·</span>
                              <span>{formatEnvironmentLabel(item.environment)}</span>
                            </>
                          )}
                          {item.has_attachments === 1 && (
                            <>
                              <span>·</span>
                              <span>With attachments</span>
                            </>
                          )}
                          <span>·</span>
                          <span className="tabular-nums">{formatDateLabel(item.created_at)}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenSearchItem(item)}
                          className="h-8 px-3 rounded-lg bg-slate-100 dark:bg-[#16213a] hover:bg-blue-600 hover:text-white text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          title="Delete saved search"
                          onClick={() => void onDeleteSearchItem(item.id)}
                          className="h-8 w-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 inline-flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] py-14 px-6 text-center space-y-2">
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No saved items match this filter
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Start a chat, design a house in 3D Architecture Builder, render a 3D image, generate a 3D video, or build a college project.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] divide-y divide-slate-200 dark:divide-[#1d2842] overflow-hidden">
            {filteredEntries.map((entry) => {
              const isEditing = editingKey === entry.key;
              const isBusy = busyKey === entry.key;
              const kindLabel =
                entry.kind === "chat"
                  ? "Chat"
                  : entry.kind === "3d_model"
                  ? "3D Model"
                  : entry.kind === "3d_image"
                  ? "3D Image"
                  : entry.kind === "3d_video"
                  ? "3D Video"
                  : entry.kind === "college_project"
                  ? "College Project"
                  : "2D Video (Legacy)";
              const Icon =
                entry.kind === "chat"
                  ? MessageSquare
                  : entry.kind === "3d_model"
                  ? Box
                  : entry.kind === "3d_image"
                  ? ImageIcon
                  : entry.kind === "college_project"
                  ? GraduationCap
                  : Film;
              const iconTone =
                entry.kind === "chat"
                  ? "text-blue-500"
                  : entry.kind === "3d_model"
                  ? "text-cyan-500"
                  : entry.kind === "3d_image"
                  ? "text-sky-400"
                  : entry.kind === "college_project"
                  ? "text-emerald-500"
                  : "text-violet-500";

              return (
                <div
                  key={entry.key}
                  className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#111a2e]/50 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {entry.imageUrl ? (
                      <img
                        src={entry.imageUrl}
                        alt={entry.title}
                        onClick={() => handleOpen(entry)}
                        className="w-12 h-9 rounded-md object-cover border border-slate-200 dark:border-[#1d2842] shrink-0 cursor-pointer"
                      />
                    ) : (
                      <div className={`mt-0.5 shrink-0 ${iconTone}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveRename(entry);
                          }}
                          className="flex items-center gap-1.5"
                        >
                          <input
                            autoFocus
                            value={draftTitle}
                            onChange={(e) => setDraftTitle(e.target.value)}
                            className="h-7 px-2.5 rounded-lg border border-blue-500 bg-white dark:bg-[#060a14] text-sm text-slate-900 dark:text-white flex-1 min-w-0 focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={isBusy}
                            aria-label="Save title"
                            className="p-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-500 cursor-pointer shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingKey(null)}
                            aria-label="Cancel rename"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1d2842] text-slate-500 cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpen(entry)}
                          className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-300 truncate block w-full cursor-pointer"
                        >
                          {entry.title}
                        </button>
                      )}
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{kindLabel}</span>
                        <span>·</span>
                        <span>{formatCategoryLabel(entry.category)}</span>
                        <span>·</span>
                        <span className="tabular-nums">{formatDateLabel(entry.timestamp)}</span>
                      </div>
                      {entry.subtitle && entry.kind !== "chat" && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xl">
                          {entry.subtitle}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                    <select
                      value={entry.category}
                      disabled={isBusy}
                      aria-label={`Category for ${entry.title}`}
                      onChange={(e) => void handleChangeCategory(entry, e.target.value)}
                      className="h-8 px-2 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                    >
                      {getRowCategories(entry.kind).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleOpen(entry)}
                      className="h-8 px-3 rounded-lg bg-slate-100 dark:bg-[#16213a] hover:bg-blue-600 hover:text-white text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      {entry.kind === "3d_image" ? "View" : "Open"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      title="Rename"
                      onClick={() => {
                        setEditingKey(entry.key);
                        setDraftTitle(entry.title);
                      }}
                      className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#111a2e] inline-flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      title="Delete"
                      onClick={() => void handleDelete(entry)}
                      className="h-8 w-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 inline-flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Saved 3D Image Preview Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-3xl rounded-2xl border border-[#1d2842] bg-[#0b1120] overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-[#1d2842] flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-white truncate">{previewImage.title}</span>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#050812] flex items-center justify-center">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[65vh] w-auto rounded-xl border border-white/10"
              />
            </div>
            <div className="px-4 py-3 border-t border-[#1d2842] flex justify-end">
              <a
                href={previewImage.url}
                download={`${previewImage.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "orbis-render"}.png`}
                className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
