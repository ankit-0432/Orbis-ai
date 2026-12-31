import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  AudioLines,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Mic,
  Paperclip,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
import type { ChatMessage, CreationItem, DocumentItem } from "../types";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { ChatArtifacts } from "./ChatArtifacts";
import { NewYearCountdownBanner } from "./NewYearCountdownBanner";
import { EloChatAd } from "./EloChatAd";
import { api } from "../lib/api";

interface ChatImageAttachment {
  mimeType: string;
  data: string;
  name?: string;
}

interface ChatViewProps {
  messages: ChatMessage[];
  conversationId?: string | null;
  isStreaming: boolean;
  newYearTheme?: boolean;
  onSendMessage: (text: string, imageAttachment?: ChatImageAttachment) => void;
  onStopStreaming: () => void;
  onEditMessage: (messageId: string, newText: string) => void;
  onRegenerate: () => void;
  useWebSearch: boolean;
  onToggleWebSearch: () => void;
  useRag: boolean;
  onToggleRag: () => void;
  voiceName: string;
  documents: DocumentItem[];
  onDocumentUploaded: (doc: DocumentItem) => void;
  onOpenVoiceMode: () => void;
  errorBanner: string | null;
  onDismissError: () => void;
  onOpenCreation?: (creation: CreationItem) => void;
}

const STARTER_PROMPTS = [
  {
    icon: GraduationCap,
    title: "Plan a college project",
    prompt: "Help me design a final-year college project with problem statement, free tech stack, system architecture, database schema, starter code, and 8 viva questions.",
  },
  {
    icon: Code2,
    title: "Architect a FastAPI service",
    prompt: "Design a clean modular FastAPI backend architecture for a local LLM assistant with streaming, SQLite history, and RAG.",
  },
  {
    icon: Globe,
    title: "Search recent developments",
    prompt: "Summarize the latest open-weight small language models suited for 4GB consumer GPUs and compare their strengths.",
    enableSearch: true,
  },
  {
    icon: BookOpen,
    title: "Explain LoRA vs QLoRA",
    prompt: "Explain LoRA vs QLoRA fine-tuning like a patient mentor, including a tiny JSONL training example and why prompting is not model training.",
  },
];

function MessageMetaPanels({ message }: { message: ChatMessage }) {
  const [showThinking, setShowThinking] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [showRag, setShowRag] = useState(false);

  const hasAny =
    Boolean(message.thinking_summary) ||
    message.tool_calls.length > 0 ||
    message.rag_chunks.length > 0 ||
    message.sources.length > 0;

  if (!hasAny) return null;

  return (
    <div className="mt-3 space-y-2">
      {/* Compact unboxed toggles */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
        {message.thinking_summary && (
          <button
            type="button"
            onClick={() => setShowThinking((v) => !v)}
            className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Reasoning notes</span>
            {showThinking ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
        {message.tool_calls.length > 0 && (
          <button
            type="button"
            onClick={() => setShowTools((v) => !v)}
            className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>
              {message.tool_calls.length} {message.tool_calls.length === 1 ? "tool used" : "tools used"}
            </span>
            {showTools ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
        {message.rag_chunks.length > 0 && (
          <button
            type="button"
            onClick={() => setShowRag((v) => !v)}
            className="inline-flex items-center gap-1 hover:text-violet-600 dark:hover:text-violet-400 transition-colors whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>
              {message.rag_chunks.length} document {message.rag_chunks.length === 1 ? "excerpt" : "excerpts"}
            </span>
            {showRag ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {showThinking && message.thinking_summary && (
        <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#0d1527] p-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
          {message.thinking_summary}
        </div>
      )}

      {showTools && message.tool_calls.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#0d1527] divide-y divide-slate-200 dark:divide-[#1d2842]">
          {message.tool_calls.map((tool, idx) => (
            <div key={`${tool.name}-${idx}`} className="p-3 text-xs font-mono">
              <div className="text-blue-600 dark:text-blue-400 font-semibold mb-1">
                {tool.name}
              </div>
              <div className="text-slate-500 dark:text-slate-400 break-all">
                Input: {JSON.stringify(tool.arguments)}
              </div>
              <div className="text-slate-700 dark:text-slate-200 mt-1 break-all">
                Result: {tool.result}
              </div>
            </div>
          ))}
        </div>
      )}

      {showRag && message.rag_chunks.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#0d1527] divide-y divide-slate-200 dark:divide-[#1d2842]">
          {message.rag_chunks.map((chunk) => (
            <div key={chunk.chunk_id} className="p-3 text-xs">
              <div className="flex items-center justify-between gap-2 mb-1 text-slate-600 dark:text-slate-300 font-medium">
                <span className="truncate">{chunk.filename}</span>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  Chunk {chunk.chunk_index + 1} · {Math.round(chunk.score * 100)}%
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-400 line-clamp-3 leading-relaxed">
                {chunk.content}
              </p>
            </div>
          ))}
        </div>
      )}

      {message.sources.length > 0 && (
        <div className="pt-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Sources
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            {message.sources.map((src, idx) => {
              let host = src.url;
              try {
                host = new URL(src.url).hostname.replace(/^www\./, "");
              } catch {
                // keep raw url
              }
              return (
                <a
                  key={`${src.url}-${idx}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline max-w-[260px]"
                >
                  <ExternalLink className="w-3 h-3 shrink-0" />
                  <span className="truncate">{src.title || host}</span>
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function ChatView({
  messages,
  conversationId,
  isStreaming,
  newYearTheme = true,
  onSendMessage,
  onStopStreaming,
  onEditMessage,
  onRegenerate,
  useWebSearch,
  onToggleWebSearch,
  useRag,
  onToggleRag,
  voiceName,
  documents,
  onDocumentUploaded,
  onOpenVoiceMode,
  errorBanner,
  onDismissError,
  onOpenCreation,
}: ChatViewProps) {
  const [draft, setDraft] = useState<string>(() => {
    try {
      return window.localStorage.getItem("orbis_chat_draft") ?? "";
    } catch {
      return "";
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingTtsId, setLoadingTtsId] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: isStreaming ? "auto" : "smooth" });
  }, [messages, isStreaming]);

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [spellHint, setSpellHint] = useState<string | null>(null);
  const [hideSuggestFor, setHideSuggestFor] = useState<string | null>(null);
  const [attachedImg, setAttachedImg] = useState<{
    mimeType: string;
    data: string;
    name: string;
    previewUrl: string;
  } | null>(null);

  // Live date/day/clock for the front welcome screen
  const [nowTick, setNowTick] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const dateKey = `${nowTick.getFullYear()}-${String(nowTick.getMonth() + 1).padStart(2, "0")}-${String(nowTick.getDate()).padStart(2, "0")}`;
  const agendaStorageKey = `orbis_today_agenda_${dateKey}`;
  const [todayAgenda, setTodayAgenda] = useState<string>(() => {
    try {
      return window.localStorage.getItem(agendaStorageKey) ?? "";
    } catch {
      return "";
    }
  });
  const [agendaSaved, setAgendaSaved] = useState(false);

  const dayDateLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(nowTick);
  const timeLabel = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(nowTick);

  const isNewYearEve = nowTick.getMonth() === 11 && nowTick.getDate() === 31 && nowTick.getFullYear() === 2026;
  const isNewYearWeek = nowTick.getFullYear() === 2027 && nowTick.getMonth() === 0 && nowTick.getDate() <= 7;
  const occasionSubtitle = isNewYearEve
    ? "Tomorrow is New Year 2027"
    : isNewYearWeek
    ? "Welcome to a fresh start in 2027"
    : "Celebrating New Year 2027";

  const handleSaveAgenda = (val: string) => {
    setTodayAgenda(val);
    try {
      if (val.trim()) window.localStorage.setItem(agendaStorageKey, val.trim());
      else window.localStorage.removeItem(agendaStorageKey);
      setAgendaSaved(true);
      window.setTimeout(() => setAgendaSaved(false), 1600);
    } catch {
      // ignore storage restrictions
    }
  };

  useEffect(() => {
    return () => {
      if (attachedImg?.previewUrl) {
        URL.revokeObjectURL(attachedImg.previewUrl);
      }
    };
  }, [attachedImg]);

  useEffect(() => {
    try {
      if (draft) window.localStorage.setItem("orbis_chat_draft", draft);
      else window.localStorage.removeItem("orbis_chat_draft");
    } catch {
      // ignore storage restrictions
    }
    if (!textareaRef.current) return;
    textareaRef.current.style.height = "auto";
    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
  }, [draft]);

  // Live Brave Suggest autocomplete while typing short queries in composer
  useEffect(() => {
    const q = draft.trim();
    if (isStreaming || q.length < 3 || q.length > 72 || q.includes("\n") || hideSuggestFor === q) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.braveSuggest(q, "IN", 5);
        if (cancelled) return;
        const filtered = (res.suggestions ?? []).filter(
          (s) => s.toLowerCase() !== q.toLowerCase()
        );
        setSuggestions(filtered.slice(0, 5));
      } catch {
        if (!cancelled) setSuggestions([]);
      }
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft, isStreaming, hideSuggestFor]);

  // Live Brave Spellcheck suggestion for typos in concise drafts
  useEffect(() => {
    const q = draft.trim();
    if (isStreaming || q.length < 4 || q.length > 64 || q.split(/\s+/).length > 8 || q.includes("\n")) {
      setSpellHint(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.braveSpellcheck(q, "IN");
        if (cancelled) return;
        setSpellHint(res.changed && res.corrected ? res.corrected : null);
      } catch {
        if (!cancelled) setSpellHint(null);
      }
    }, 520);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft, isStreaming]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setSpeakingId(null);
  };

  useEffect(() => {
    return () => {
      stopAudio();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if ((!trimmed && !attachedImg) || isStreaming) return;
    const payloadImg = attachedImg
      ? { mimeType: attachedImg.mimeType, data: attachedImg.data, name: attachedImg.name }
      : undefined;
    if (attachedImg?.previewUrl) {
      URL.revokeObjectURL(attachedImg.previewUrl);
    }
    setAttachedImg(null);
    setDraft("");
    setSuggestions([]);
    setSpellHint(null);
    setHideSuggestFor(null);
    onSendMessage(trimmed, payloadImg);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // ignore
    }
  };

  const handleSpeak = async (msg: ChatMessage) => {
    if (speakingId === msg.id) {
      stopAudio();
      return;
    }
    stopAudio();
    setLoadingTtsId(msg.id);
    try {
      const tts = await api.synthesizeSpeech(msg.content, voiceName);
      const audio = new Audio(`data:${tts.mimeType};base64,${tts.wavBase64}`);
      audioRef.current = audio;
      setSpeakingId(msg.id);
      audio.onended = () => setSpeakingId(null);
      audio.onerror = () => setSpeakingId(null);
      await audio.play();
    } catch (err) {
      setUploadNotice(err instanceof Error ? err.message : "Could not synthesize speech.");
      setTimeout(() => setUploadNotice(null), 4000);
    } finally {
      setLoadingTtsId(null);
    }
  };

  const handleFileChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;

    // Image attachments: preview directly in composer & fetch closely related real photos when sent
    if (/^image\/(jpeg|jpg|png|webp|gif)$/i.test(file.type)) {
      if (file.size > 4 * 1024 * 1024) {
        setUploadNotice("Please choose an image smaller than 4 MB.");
        setTimeout(() => setUploadNotice(null), 4000);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const base64 = result.includes(",") ? result.split(",")[1] : "";
        if (!base64) return;
        const mime = file.type.toLowerCase() === "image/jpg" ? "image/jpeg" : file.type.toLowerCase();
        const previewUrl = URL.createObjectURL(file);
        setAttachedImg({
          mimeType: mime,
          data: base64,
          name: file.name,
          previewUrl,
        });
        textareaRef.current?.focus();
      };
      reader.readAsDataURL(file);
      return;
    }

    setUploadingFile(true);
    setUploadNotice(null);
    try {
      const res = await api.uploadDocument(file);
      onDocumentUploaded(res.document);
      if (!useRag) onToggleRag();
      setUploadNotice(`Added "${res.document.filename}" (${res.document.chunk_count} chunks) to your knowledge base.`);
      setTimeout(() => setUploadNotice(null), 4500);
    } catch (err) {
      setUploadNotice(err instanceof Error ? err.message : "Upload failed.");
      setTimeout(() => setUploadNotice(null), 5000);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDictateToggle = async () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        if (blob.size < 1000) return;
        setUploadNotice("Transcribing voice input...");
        try {
          const { text } = await api.transcribeAudio(blob, "dictation.webm");
          if (text) {
            setDraft((prev) => (prev ? `${prev} ${text}` : text));
          }
          setUploadNotice(null);
        } catch (err) {
          setUploadNotice(err instanceof Error ? err.message : "Transcription failed.");
          setTimeout(() => setUploadNotice(null), 4500);
        }
      };

      recorder.start();
      setIsRecording(true);
    } catch {
      setUploadNotice("Microphone permission denied.");
      setTimeout(() => setUploadNotice(null), 4000);
    }
  };

  const lastAssistantIdx = [...messages].reduce(
    (acc, m, idx) => (m.role === "assistant" ? idx : acc),
    -1
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Scrollable conversation viewport */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {messages.length === 0 ? (
          <div className="min-h-full flex flex-col items-center justify-center px-4 sm:px-6 py-7 max-w-3xl mx-auto">
            {newYearTheme ? (
              <NewYearCountdownBanner
                dayDateLabel={dayDateLabel}
                timeLabel={timeLabel}
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-300 mb-3">
                  <Calendar className="w-3.5 h-3.5 text-blue-500" />
                  <span>{dayDateLabel}</span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">{timeLabel}</span>
                </div>
                <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-lg mb-4 bg-[#060a14] border border-slate-200 dark:border-[#1d2842]">
                  <img
                    src="/src/assets/images/astra_emblem_1798398407803.jpg"
                    alt="Orbis AI emblem"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white text-center text-balance mb-2">
                  What should we build or solve today?
                </h1>
                <p className="text-sm sm:text-[0.95rem] text-slate-500 dark:text-slate-400 text-center max-w-xl mb-6 leading-relaxed">
                  Ask questions, write production code, analyze uploaded documents, search the live web, or switch to hands-free voice mode.
                </p>
              </>
            )}

            {/* Today's Agenda Quick Card (persists per date in localStorage) */}
            <div
              className={`w-full rounded-2xl border p-3.5 sm:p-4 mb-5 transition-colors backdrop-blur-sm ${
                newYearTheme
                  ? "border-[#f3d17a]/30 bg-white/90 dark:bg-gradient-to-r dark:from-[#09102a]/92 dark:via-[#140d33]/92 dark:to-[#07182d]/92 shadow-[0_10px_28px_-18px_rgba(34,211,238,0.4)]"
                  : "border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className={`w-3.5 h-3.5 ${newYearTheme ? "text-[#f3d17a]" : "text-blue-500"}`} />
                  <span>What is your agenda today?</span>
                </span>
                {agendaSaved && (
                  <span className="text-[11px] font-medium text-cyan-600 dark:text-cyan-300">
                    Saved
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={todayAgenda}
                  onChange={(e) => setTodayAgenda(e.target.value)}
                  onBlur={() => handleSaveAgenda(todayAgenda)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && todayAgenda.trim()) {
                      handleSaveAgenda(todayAgenda);
                      onSendMessage(`Here is my agenda for today (${dayDateLabel}): ${todayAgenda.trim()}. Help me plan it into clear, focused steps and get started.`);
                    }
                  }}
                  placeholder="Write your main goal, study plan, or tasks for today..."
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-[#2a3358] bg-slate-50 dark:bg-[#050918]/85 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-400/70"
                />
                <button
                  type="button"
                  onClick={() => {
                    const text = todayAgenda.trim();
                    if (!text) return;
                    handleSaveAgenda(text);
                    onSendMessage(`Here is my agenda for today (${dayDateLabel}): ${text}. Help me plan it into clear, focused steps and get started.`);
                  }}
                  disabled={!todayAgenda.trim()}
                  className={`h-9 px-4 rounded-lg text-xs font-semibold text-white disabled:opacity-40 transition-all whitespace-nowrap cursor-pointer shrink-0 ${
                    newYearTheme
                      ? "ny-btn-primary"
                      : "bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500"
                  }`}
                >
                  Plan Today
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              {STARTER_PROMPTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => {
                      if (item.enableSearch && !useWebSearch) onToggleWebSearch();
                      onSendMessage(item.prompt);
                    }}
                    className={`group text-left p-4 rounded-xl border transition-all cursor-pointer backdrop-blur-sm ${
                      newYearTheme
                        ? "border-slate-200 dark:border-[#2a3358]/80 bg-white/90 dark:bg-gradient-to-br dark:from-[#09102a]/90 dark:via-[#120d2e]/88 dark:to-[#07192d]/88 hover:border-cyan-400/55 dark:hover:border-[#f3d17a]/55 hover:shadow-[0_8px_24px_-12px_rgba(109,40,217,0.55)]"
                        : "border-slate-200 dark:border-[#1d2842] bg-white/90 dark:bg-[#0b1120]/90 hover:border-blue-400/60 dark:hover:border-blue-500/50 hover:bg-slate-50 dark:hover:bg-[#111a2e]"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 mb-1.5">
                      <Icon className={`w-4 h-4 shrink-0 ${newYearTheme ? "text-cyan-600 dark:text-[#22d3ee]" : "text-blue-600 dark:text-blue-400"}`} />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {item.prompt}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-8">
            {messages.map((msg, idx) => {
              const isUser = msg.role === "user";
              const isEditing = editingId === msg.id;

              if (isUser) {
                return (
                  <div key={msg.id} className="group flex justify-end">
                    <div className="max-w-[85%] sm:max-w-[78%]">
                      {isEditing ? (
                        <div className="rounded-2xl border border-blue-500/50 bg-white dark:bg-[#111a2e] p-3">
                          <textarea
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            rows={3}
                            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 focus:outline-none resize-y"
                            autoFocus
                          />
                          <div className="flex justify-end gap-2 mt-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingText.trim()) {
                                  onEditMessage(msg.id, editingText.trim());
                                }
                                setEditingId(null);
                              }}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
                            >
                              Save &amp; Resend
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="rounded-2xl px-4 py-3 bg-slate-900 text-white dark:bg-[#17233f] dark:text-slate-100 text-[0.95rem] leading-relaxed whitespace-pre-wrap break-words">
                            {msg.content}
                          </div>
                          <div className="flex justify-end gap-1 mt-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
                              title="Copy message"
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            {!isStreaming && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(msg.id);
                                  setEditingText(msg.content);
                                }}
                                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
                                title="Edit & resend"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex gap-3.5 items-start">
                  <div className="w-8 h-8 rounded-lg overflow-hidden border border-slate-200 dark:border-[#1d2842] shrink-0 mt-0.5 bg-[#060a14]">
                    <img
                      src="/src/assets/images/astra_emblem_1798398407803.jpg"
                      alt="Orbis"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        Orbis
                      </span>
                      {msg.model && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {msg.model === "gemini-3.5-flash-lite" ? "Lite" : "Helium"}
                          </span>
                        </>
                      )}
                    </div>

                    {msg.content ? (
                      <MarkdownRenderer content={msg.content} />
                    ) : msg.isStreaming ? (
                      <div className="flex items-center gap-2.5 py-2 text-sm text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 astra-typing-dot" style={{ animationDelay: "0ms" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 astra-typing-dot" style={{ animationDelay: "160ms" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-violet-500 astra-typing-dot" style={{ animationDelay: "320ms" }} />
                        </div>
                        <span>{msg.statusText || "Thinking..."}</span>
                      </div>
                    ) : null}

                    {msg.isStreaming && msg.content && msg.statusText && (
                      <div className="mt-2 text-xs text-blue-600 dark:text-blue-400">
                        {msg.statusText}
                      </div>
                    )}

                    <ChatArtifacts artifacts={msg.artifacts} onOpenCreation={onOpenCreation} />

                    <MessageMetaPanels message={msg} />

                    {!msg.isStreaming && msg.content && (
                      <div className="flex items-center gap-1 mt-2.5 text-slate-400">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          title="Copy response"
                        >
                          {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedId === msg.id ? "Copied" : "Copy"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSpeak(msg)}
                          disabled={loadingTtsId === msg.id}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors disabled:opacity-50 cursor-pointer"
                          title={speakingId === msg.id ? "Stop reading" : "Read aloud"}
                        >
                          {speakingId === msg.id ? (
                            <VolumeX className="w-3.5 h-3.5 text-blue-500" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {loadingTtsId === msg.id
                              ? "Loading..."
                              : speakingId === msg.id
                              ? "Stop"
                              : "Listen"}
                          </span>
                        </button>
                        {idx === lastAssistantIdx && !isStreaming && (
                          <button
                            type="button"
                            onClick={onRegenerate}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-white/10 transition-colors cursor-pointer"
                            title="Regenerate response"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Regenerate</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <EloChatAd
              messages={messages}
              conversationId={conversationId}
              isStreaming={isStreaming}
            />
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Notices & Errors */}
      <div className="max-w-3xl w-full mx-auto px-4 sm:px-6">
        {errorBanner && (
          <div className="mb-2 flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-200">
            <span>{errorBanner}</span>
            <button type="button" onClick={onDismissError} className="p-1 hover:opacity-75 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {uploadNotice && (
          <div className="mb-2 px-4 py-2 rounded-xl border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-950/40 text-xs text-blue-700 dark:text-blue-200">
            {uploadNotice}
          </div>
        )}
      </div>

      {/* Bottom composer dock */}
      <div className="shrink-0 px-4 sm:px-6 pb-4 pt-2 bg-gradient-to-t from-[#f7f9fc] via-[#f7f9fc] to-transparent dark:from-[#060a14] dark:via-[#060a14]">
        <div className="max-w-3xl mx-auto">
          {(spellHint || suggestions.length > 0) && !isStreaming && (
            <div className="mb-1.5 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] overflow-hidden shadow-sm">
              {spellHint && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-slate-200/80 dark:border-[#1d2842] text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(spellHint);
                      setSpellHint(null);
                      setHideSuggestFor(spellHint);
                      textareaRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer truncate"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span>Did you mean:</span>
                    <span className="font-semibold text-slate-900 dark:text-white underline decoration-blue-500/60 underline-offset-2">
                      {spellHint}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpellHint(null)}
                    aria-label="Dismiss spelling suggestion"
                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              {suggestions.length > 0 && (
                <div className="divide-y divide-slate-100 dark:divide-[#162038]">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setDraft(s);
                        setSuggestions([]);
                        setHideSuggestFor(s);
                        textareaRef.current?.focus();
                      }}
                      className="w-full px-3 py-1.5 flex items-center gap-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#10182b] transition-colors cursor-pointer"
                    >
                      <Search className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="truncate">{s}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div
            className={`rounded-2xl border bg-white/95 dark:bg-[#0b1120]/95 transition-colors shadow-sm ${
              newYearTheme
                ? "border-amber-400/30 dark:border-[#d4a638]/30 focus-within:border-amber-500/65 dark:focus-within:border-[#f1d483]/60"
                : "border-slate-200 dark:border-[#1d2842] focus-within:border-blue-500/60 dark:focus-within:border-blue-500/60"
            }`}
          >
            {attachedImg && (
              <div className="px-3.5 pt-3 flex items-center gap-2.5">
                <div className="relative w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-[#1d2842] shrink-0">
                  <img
                    src={attachedImg.previewUrl}
                    alt={attachedImg.name}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      URL.revokeObjectURL(attachedImg.previewUrl);
                      setAttachedImg(null);
                    }}
                    aria-label="Remove attached image"
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-slate-950/75 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
                <div className="min-w-0 text-[11px] text-slate-600 dark:text-slate-300">
                  <div className="font-medium truncate flex items-center gap-1">
                    <ImageIcon className="w-3 h-3 text-amber-500 shrink-0" />
                    <span className="truncate">{attachedImg.name}</span>
                  </div>
                  <div className="text-slate-400">Orbis will analyze it and find closely related real photos.</div>
                </div>
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (hideSuggestFor && e.target.value.trim() !== hideSuggestFor) {
                  setHideSuggestFor(null);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setSuggestions([]);
                  setSpellHint(null);
                  setHideSuggestFor(draft.trim());
                  return;
                }
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={attachedImg ? "Ask about this image or press Enter for related photos..." : "Message Orbis..."}
              rows={1}
              className="w-full px-4 pt-3.5 pb-2 bg-transparent text-[0.95rem] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-none max-h-[180px]"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,.pdf,.docx,.txt,.md,.csv,.json,.py,.ts,.js,.html,.css"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingFile}
                  title="Attach image (find related photos) or document (PDF, DOCX, TXT)"
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>{uploadingFile ? "Indexing..." : "Attach"}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleWebSearch}
                  title="Toggle live web search"
                  className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    useWebSearch
                      ? "bg-blue-600/15 text-blue-700 dark:text-blue-300"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Search</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleRag}
                  title={`Toggle Document RAG (${documents.length} uploaded)`}
                  className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    useRag && documents.length > 0
                      ? "bg-violet-600/15 text-violet-700 dark:text-violet-300"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    Docs{documents.length > 0 ? ` (${documents.length})` : ""}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleDictateToggle}
                  title={isRecording ? "Stop recording dictation" : "Dictate message"}
                  className={`h-8 w-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                    isRecording
                      ? "bg-red-600 text-white"
                      : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {isRecording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={onOpenVoiceMode}
                  title="Open voice conversation mode"
                  className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <AudioLines className="w-4 h-4" />
                </button>

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={onStopStreaming}
                    title="Stop generating"
                    className="h-8 w-8 rounded-lg inline-flex items-center justify-center bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={!draft.trim() && !attachedImg}
                    title="Send message"
                    className={`h-8 w-8 rounded-lg inline-flex items-center justify-center text-white disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer ${
                      newYearTheme
                        ? "ny-btn-primary"
                        : "bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500"
                    }`}
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] text-slate-400 dark:text-slate-500 mt-2">
            Orbis can make mistakes. Verify critical code, math, and citations.
          </p>
        </div>
      </div>
    </div>
  );
}
