import { useState } from "react";
import { Check, Edit3, Plus, Search, Trash2, X } from "lucide-react";
import type { MemoryItem } from "../types";
import { api } from "../lib/api";

interface MemoryViewProps {
  memories: MemoryItem[];
  onRefreshMemories: () => Promise<void>;
}

const CATEGORIES: Array<{ id: MemoryItem["category"]; label: string }> = [
  { id: "preference", label: "Preference" },
  { id: "fact", label: "Fact" },
  { id: "goal", label: "Goal" },
  { id: "style", label: "Style" },
  { id: "project", label: "Project" },
];

export function MemoryView({ memories, onRefreshMemories }: MemoryViewProps) {
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<MemoryItem["category"]>("preference");
  const [filter, setFilter] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await api.createMemory(category, content.trim());
      setContent("");
      await onRefreshMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save memory.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: MemoryItem) => {
    await api.updateMemory(item.id, { is_active: item.is_active !== 1 });
    await onRefreshMemories();
  };

  const handleSaveEdit = async (id: string) => {
    if (!editText.trim()) return;
    await api.updateMemory(id, { content: editText.trim() });
    setEditingId(null);
    await onRefreshMemories();
  };

  const handleDelete = async (id: string) => {
    await api.deleteMemory(id);
    await onRefreshMemories();
  };

  const handleClearAll = async () => {
    await api.clearMemories();
    await onRefreshMemories();
  };

  const filtered = memories.filter(
    (m) =>
      m.content.toLowerCase().includes(filter.toLowerCase()) ||
      m.category.toLowerCase().includes(filter.toLowerCase())
  );

  const activeCount = memories.filter((m) => m.is_active === 1).length;

  return (
    <div className="h-full overflow-y-auto px-5 sm:px-8 py-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Memory
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Facts you share in chat (like your name, preferences, and goals) are saved automatically and recalled across all your chats and signed-in devices.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              {activeCount} active · {memories.length} total
            </span>
            {memories.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="text-red-600 dark:text-red-400 hover:underline cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>
        </div>

        {/* Add Memory Form */}
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat.id
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 dark:bg-[#111a2e] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#1d2842]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="e.g., I use an NVIDIA RTX 3050 4GB GPU and prefer Python 3.11 examples..."
              className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={saving || !content.trim()}
              className="h-10 px-4 rounded-xl inline-flex items-center justify-center gap-1.5 text-sm font-medium bg-gradient-to-r from-blue-600 to-violet-600 text-white hover:from-blue-500 hover:to-violet-500 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Save Memory</span>
            </button>
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </form>

        {/* Filter */}
        {memories.length > 0 && (
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter saved memories..."
              className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>
        )}

        {/* Memory List */}
        <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] divide-y divide-slate-200 dark:divide-[#1d2842]">
          {filtered.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                {memories.length === 0 ? "No memories saved yet" : "No matching memories"}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Store your tech stack, hardware specs, preferred response style, or ongoing projects.
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                className={`p-4 flex items-start justify-between gap-4 transition-opacity ${
                  item.is_active === 1 ? "opacity-100" : "opacity-50"
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400 capitalize mb-1">
                    {item.category} · {item.is_active === 1 ? "Active" : "Paused"}
                  </div>
                  {editingId === item.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="flex-1 h-9 px-3 rounded-lg border border-blue-500 bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(item.id)}
                        className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-2 rounded-lg text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                      {item.content}
                    </p>
                  )}
                </div>

                {editingId !== item.id && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggle(item)}
                      className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                    >
                      {item.is_active === 1 ? "Pause" : "Enable"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setEditText(item.content);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                      title="Edit memory"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                      title="Delete memory"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
