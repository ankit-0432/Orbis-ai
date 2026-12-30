import { useEffect, useState } from "react";
import { Download, LogOut, Moon, Sun, User, Volume2 } from "lucide-react";
import type { AppMeta, SettingsUpdatePayload, UserProfile, UserSettings } from "../types";
import { api } from "../lib/api";

interface SettingsViewProps {
  meta: AppMeta | null;
  settings: UserSettings | null;
  user: UserProfile | null;
  theme: "dark" | "light";
  onToggleTheme: (next: "dark" | "light") => void;
  onSaveSettings: (updates: SettingsUpdatePayload) => Promise<void>;
  onOpenAuth: () => void;
  onLogout: () => Promise<void>;
}

export function SettingsView({
  meta,
  settings,
  user,
  theme,
  onToggleTheme,
  onSaveSettings,
  onOpenAuth,
  onLogout,
}: SettingsViewProps) {
  const [personality, setPersonality] = useState(settings?.personality ?? "balanced");
  const [customPrompt, setCustomPrompt] = useState(settings?.custom_system_prompt ?? "");
  const [defaultModel, setDefaultModel] = useState(settings?.default_model ?? "gemini-helium");
  const [thinkingLevel, setThinkingLevel] = useState<UserSettings["thinking_level"]>(
    settings?.thinking_level ?? "medium"
  );
  const [voiceName, setVoiceName] = useState(settings?.voice_name ?? "Kore");
  const [webSearchDefault, setWebSearchDefault] = useState(Boolean(settings?.web_search_default));
  const [ragTopK, setRagTopK] = useState(settings?.rag_top_k ?? 4);

  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [testingVoice, setTestingVoice] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setPersonality(settings.personality);
    setCustomPrompt(settings.custom_system_prompt);
    setDefaultModel(settings.default_model);
    setThinkingLevel(settings.thinking_level);
    setVoiceName(settings.voice_name);
    setWebSearchDefault(Boolean(settings.web_search_default));
    setRagTopK(settings.rag_top_k);
  }, [settings]);

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    try {
      await onSaveSettings({
        theme,
        personality,
        custom_system_prompt: customPrompt,
        default_model: defaultModel,
        thinking_level: thinkingLevel,
        voice_name: voiceName,
        web_search_default: webSearchDefault,
        rag_top_k: ragTopK,
      });
      setStatus("Settings saved.");
      setTimeout(() => setStatus(null), 2500);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleTestVoice = async () => {
    setTestingVoice(true);
    try {
      const tts = await api.synthesizeSpeech(
        `Hello, I am Orbis AI speaking with the ${voiceName} voice.`,
        voiceName
      );
      const audio = new Audio(`data:${tts.mimeType};base64,${tts.wavBase64}`);
      await audio.play();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Voice preview failed.");
    } finally {
      setTestingVoice(false);
    }
  };

  const handleExport = async () => {
    try {
      const blob = await api.exportAllData();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "orbis-ai-export.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Export failed.");
    }
  };

  return (
    <div className="h-full overflow-y-auto px-5 sm:px-8 py-8">
      <div className="max-w-3xl mx-auto space-y-8 pb-12">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Customize appearance, AI personality, reasoning depth, voice output, and your account.
          </p>
        </div>

        {/* Account Section */}
        <section className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600/20 to-violet-600/20 border border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400">
                <User className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {user?.name || "Workspace Guest"}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {user?.isGuest
                    ? "Guest workspace · Create an account to save a private login"
                    : user?.email}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {user?.isGuest ? (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-gradient-to-r from-blue-600 to-violet-600 text-white hover:from-blue-500 hover:to-violet-500 whitespace-nowrap cursor-pointer"
                >
                  Sign In / Register
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-[#1d2842] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Appearance */}
        <section className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Appearance</h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onToggleTheme("dark")}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                theme === "dark"
                  ? "border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-300"
                  : "border-slate-200 dark:border-[#1d2842] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#111a2e]"
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Dark Navy</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleTheme("light")}
              className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                theme === "light"
                  ? "border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-300"
                  : "border-slate-200 dark:border-[#1d2842] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#111a2e]"
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Light</span>
            </button>
          </div>
        </section>

        {/* AI Behavior */}
        <section className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Model &amp; Personality
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Default Model
              </label>
              <select
                value={defaultModel}
                onChange={(e) => setDefaultModel(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              >
                {(meta?.models ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Reasoning Depth
              </label>
              <select
                value={thinkingLevel}
                onChange={(e) => setThinkingLevel(e.target.value as UserSettings["thinking_level"])}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="minimal">Minimal (Fastest)</option>
                <option value="low">Low (Fast &amp; Balanced — Recommended)</option>
                <option value="medium">Medium (More Thinking)</option>
                <option value="high">High (Deepest Reasoning)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              System Personality Preset
            </label>
            <select
              value={personality}
              onChange={(e) => setPersonality(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            >
              {(meta?.personalities ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Custom Global Instructions (optional)
            </label>
            <textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              rows={3}
              placeholder="Always include time complexity for algorithms, or explain code assuming Python 3.11..."
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-[#1d2842] cursor-pointer">
              <span className="text-sm text-slate-800 dark:text-slate-200">
                Enable Web Search by default
              </span>
              <input
                type="checkbox"
                checked={webSearchDefault}
                onChange={(e) => setWebSearchDefault(e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
            </label>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1d2842]">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span>RAG excerpts per query</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {ragTopK}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                value={ragTopK}
                onChange={(e) => setRagTopK(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>
          </div>
        </section>

        {/* Voice */}
        <section className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Voice</h2>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Text-to-Speech Voice
              </label>
              <select
                value={voiceName}
                onChange={(e) => setVoiceName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              >
                {(meta?.voices ?? ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleTestVoice}
              disabled={testingVoice}
              className="h-10 px-4 rounded-xl inline-flex items-center gap-2 text-xs font-medium border border-slate-200 dark:border-[#1d2842] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-50 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>{testingVoice ? "Synthesizing..." : "Preview Voice"}</span>
            </button>
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#111a2e] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Chats &amp; Memory</span>
          </button>

          <div className="flex items-center gap-3">
            {status && (
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                {status}
              </span>
            )}
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl text-sm font-medium bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 text-white disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
