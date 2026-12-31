import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Brain,
  ChevronDown,
  FileText,
  Film,
  GraduationCap,
  History,
  ImagePlus,
  Menu,
  MessageSquarePlus,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  User,
  Workflow,
  X,
} from "lucide-react";
import type {
  AppMeta,
  AppView,
  ChatMessage,
  ConversationSummary,
  CreationItem,
  DocumentItem,
  MemoryItem,
  SearchHistoryItem,
  SettingsUpdatePayload,
  UserProfile,
  UserSettings,
} from "./types";
import { CHAT_CATEGORIES } from "./types";
import { api, streamChat } from "./lib/api";
import { initEloSdk, setEloUser } from "./lib/elo";
import { ChatView } from "./components/ChatView";
import { HistoryView } from "./components/HistoryView";
import { Studio3DView } from "./components/Studio3DView";
import { Studio3DVideoView } from "./components/Studio3DVideoView";
import { CollegeProjectView } from "./components/CollegeProjectView";
import { DocumentsView } from "./components/DocumentsView";
import { MemoryView } from "./components/MemoryView";
import { SettingsView } from "./components/SettingsView";
import { VoiceModeModal } from "./components/VoiceModeModal";
import { AuthModal } from "./components/AuthModal";
import { ImageStudioView } from "./components/ImageStudioView";
import { AgentView } from "./components/AgentView";
import { NewYearBackdrop } from "./components/NewYearBackdrop";
import { NewYearSidebarCountdown } from "./components/NewYearCountdownBanner";

function groupConversationsByDate(list: ConversationSummary[]) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;

  const groups: Array<{ label: string; items: ConversationSummary[] }> = [
    { label: "Today", items: [] },
    { label: "Yesterday", items: [] },
    { label: "Earlier", items: [] },
  ];

  for (const conv of list) {
    if (conv.updated_at >= startOfToday) groups[0].items.push(conv);
    else if (conv.updated_at >= startOfYesterday) groups[1].items.push(conv);
    else groups[2].items.push(conv);
  }

  return groups.filter((g) => g.items.length > 0);
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [meta, setMeta] = useState<AppMeta | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [newYearTheme, setNewYearTheme] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem("orbis_ny_2027_theme");
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const handleToggleNewYearTheme = () => {
    setNewYearTheme((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("orbis_ny_2027_theme", String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  const VALID_APP_VIEWS = useMemo(
    () =>
      new Set<AppView>([
        "chat",
        "agent",
        "history",
        "studio3d",
        "studio2d",
        "image_studio",
        "college",
        "documents",
        "memory",
        "settings",
      ]),
    []
  );

  const [view, setView] = useState<AppView>(() => {
    try {
      const saved = window.localStorage.getItem("orbis_active_view") as AppView | null;
      if (
        saved &&
        [
          "chat",
          "agent",
          "history",
          "studio3d",
          "studio2d",
          "image_studio",
          "college",
          "documents",
          "memory",
          "settings",
        ].includes(saved)
      ) {
        return saved;
      }
    } catch {
      // ignore storage restrictions
    }
    return "chat";
  });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [creations, setCreations] = useState<CreationItem[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);
  const [historyQuery, setHistoryQuery] = useState("");
  const [sidebarCategoryFilter, setSidebarCategoryFilter] = useState<string>("all");
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [active3DCreation, setActive3DCreation] = useState<CreationItem | null>(null);
  const [active2DCreation, setActive2DCreation] = useState<CreationItem | null>(null);
  const [activeCollegeCreation, setActiveCollegeCreation] = useState<CreationItem | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [selectedModel, setSelectedModel] = useState("gemini-helium");
  const [selectedThinking, setSelectedThinking] = useState<UserSettings["thinking_level"]>("low");
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [useRag, setUseRag] = useState(true);

  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);

  const [isStreaming, setIsStreaming] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);

  // Apply Tailwind v4 `.dark` class cleanly to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
  }, [theme]);

  // Close model dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const refreshWorkspaceData = useCallback(async () => {
    const [settingsRes, convRes, creationRes, memRes, docRes, searchRes] = await Promise.all([
      api.getSettings(),
      api.listConversations(),
      api.listCreations(),
      api.listMemories(),
      api.listDocuments(),
      api.listSearchHistory().catch(() => ({ history: [] as SearchHistoryItem[] })),
    ]);
    setSettings(settingsRes.settings);
    if (settingsRes.settings.theme === "light" || settingsRes.settings.theme === "dark") {
      setTheme(settingsRes.settings.theme);
    }
    setSelectedModel(settingsRes.settings.default_model || "gemini-helium");
    setSelectedThinking(settingsRes.settings.thinking_level || "low");
    setUseWebSearch(Boolean(settingsRes.settings.web_search_default));
    setConversations(convRes.conversations);
    setCreations(creationRes.creations);
    setMemories(memRes.memories);
    setDocuments(docRes.documents);
    setSearchHistory(searchRes.history);
  }, []);

  // Persist active tab & active conversation ID (UI state only) so page refreshes stay right where you left off
  useEffect(() => {
    if (booting) return;
    try {
      if (VALID_APP_VIEWS.has(view)) {
        window.localStorage.setItem("orbis_active_view", view);
      }
    } catch {
      // ignore storage restrictions
    }
  }, [view, booting, VALID_APP_VIEWS]);

  useEffect(() => {
    if (booting) return;
    try {
      if (activeConvId) {
        window.localStorage.setItem("orbis_active_conv_id", activeConvId);
      } else {
        window.localStorage.removeItem("orbis_active_conv_id");
      }
    } catch {
      // ignore storage restrictions
    }
  }, [activeConvId, booting]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [metaRes, userRes] = await Promise.all([api.getMeta(), api.initSession()]);
        if (!active) return;
        setMeta(metaRes);
        setUser(userRes);
        setEloUser(userRes.id);
        void initEloSdk();
        await refreshWorkspaceData();

        // Restore last open conversation cleanly after refresh
        let savedConvId: string | null = null;
        try {
          savedConvId = window.localStorage.getItem("orbis_active_conv_id");
        } catch {
          savedConvId = null;
        }
        if (savedConvId && active) {
          try {
            const convData = await api.getConversation(savedConvId);
            if (!active) return;
            setActiveConvId(convData.conversation.id);
            setMessages(convData.messages);
            if (convData.conversation.model) {
              setSelectedModel(convData.conversation.model);
            }
            setUseWebSearch(Boolean(convData.conversation.use_web_search));
            setUseRag(Boolean(convData.conversation.use_rag));
          } catch {
            // Conversation was deleted or belongs to a different account; clear silently
            try {
              window.localStorage.removeItem("orbis_active_conv_id");
            } catch {
              // ignore
            }
          }
        }
      } catch (err) {
        if (!active) return;
        setErrorBanner(err instanceof Error ? err.message : "Failed to initialize workspace.");
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshWorkspaceData]);

  const loadConversation = useCallback(async (convId: string) => {
    setErrorBanner(null);
    const data = await api.getConversation(convId);
    setActiveConvId(convId);
    setMessages(data.messages);
    setSelectedModel(data.conversation.model || "gemini-helium");
    setUseWebSearch(Boolean(data.conversation.use_web_search));
    setUseRag(Boolean(data.conversation.use_rag));
    setView("chat");
    setMobileMenuOpen(false);
  }, []);

  const startNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveConvId(null);
    setMessages([]);
    setErrorBanner(null);
    setView("chat");
    setMobileMenuOpen(false);
  };

  const handleDeleteConversation = async (convId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    await api.deleteConversation(convId);
    setConversations((prev) => prev.filter((c) => c.id !== convId));
    if (activeConvId === convId) {
      setActiveConvId(null);
      setMessages([]);
    }
  };

  const handleUpdateConversation = async (
    convId: string,
    updates: { title?: string; category?: string }
  ) => {
    const res = await api.updateConversation(convId, updates);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, ...res.conversation } : c))
    );
  };

  const handleOpenCreation = (item: CreationItem) => {
    if (item.kind === "3d_model") {
      setActive3DCreation(item);
      setView("studio3d");
    } else if (item.kind === "3d_video" || item.kind === "2d_video") {
      setActive2DCreation(item);
      setView("studio2d");
    } else if (item.kind === "college_project") {
      setActiveCollegeCreation(item);
      setView("college");
    }
    setMobileMenuOpen(false);
  };

  const handleOpenSearchItem = (item: SearchHistoryItem) => {
    if (item.creation_id) {
      const matched = creations.find((c) => c.id === item.creation_id);
      if (matched) {
        handleOpenCreation(matched);
        return;
      }
    }
    if (item.scope === "3d_video") {
      setView("studio2d");
    } else {
      setView("studio3d");
    }
    setMobileMenuOpen(false);
  };

  const handleDeleteSearchItem = async (id: string) => {
    await api.deleteSearchHistoryItem(id);
    setSearchHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearSearchHistory = async () => {
    await api.clearSearchHistory();
    setSearchHistory([]);
  };

  const handleUpdateCreation = async (
    id: string,
    updates: { title?: string; category?: string }
  ) => {
    const res = await api.updateCreation(id, updates);
    setCreations((prev) =>
      prev.map((c) => (c.id === id ? res.creation : c))
    );
  };

  const handleDeleteCreation = async (id: string) => {
    await api.deleteCreation(id);
    setCreations((prev) => prev.filter((c) => c.id !== id));
    if (active3DCreation?.id === id) setActive3DCreation(null);
    if (active2DCreation?.id === id) setActive2DCreation(null);
    if (activeCollegeCreation?.id === id) setActiveCollegeCreation(null);
  };

  const runStreamTurn = async (options: {
    text?: string;
    editFromMessageId?: string;
    regenerate?: boolean;
    imageAttachment?: { mimeType: string; data: string; name?: string };
  }) => {
    setErrorBanner(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    const userDisplayText = options.imageAttachment
      ? `${options.text?.trim() || "Identify this image and show me closely related real photos."}\n\n[Attached image: ${options.imageAttachment.name || "photo"}]`
      : options.text ?? "";

    const tempAssistantId = `tmp_ast_${Date.now()}`;
    const baseMessages = (() => {
      if (options.regenerate) {
        const copy = [...messages];
        if (copy.length > 0 && copy[copy.length - 1].role === "assistant") {
          copy.pop();
        }
        return copy;
      }
      if (options.editFromMessageId) {
        const idx = messages.findIndex((m) => m.id === options.editFromMessageId);
        const kept = idx >= 0 ? messages.slice(0, idx) : messages;
        return [
          ...kept,
          {
            id: `tmp_usr_${Date.now()}`,
            conversation_id: activeConvId ?? "pending",
            role: "user" as const,
            content: userDisplayText,
            sources: [],
            tool_calls: [],
            rag_chunks: [],
            created_at: Date.now(),
          },
        ];
      }
      return [
        ...messages,
        {
          id: `tmp_usr_${Date.now()}`,
          conversation_id: activeConvId ?? "pending",
          role: "user" as const,
          content: userDisplayText,
          sources: [],
          tool_calls: [],
          rag_chunks: [],
          created_at: Date.now(),
        },
      ];
    })();

    const placeholderAssistant: ChatMessage = {
      id: tempAssistantId,
      conversation_id: activeConvId ?? "pending",
      role: "assistant",
      content: "",
      model: selectedModel,
      sources: [],
      tool_calls: [],
      rag_chunks: [],
      created_at: Date.now(),
      isStreaming: true,
      statusText: options.imageAttachment ? "Analyzing image..." : "Writing...",
    };

    setMessages([...baseMessages, placeholderAssistant]);

    let resolvedConvId = activeConvId;

    try {
      await streamChat(
        {
          conversationId: activeConvId ?? undefined,
          message: options.text,
          model: selectedModel,
          thinkingLevel: selectedThinking,
          useWebSearch,
          useRag,
          editFromMessageId: options.editFromMessageId,
          regenerate: options.regenerate,
          imageAttachment: options.imageAttachment,
        },
        {
          onMeta: ({ conversationId, userMessageId }) => {
            resolvedConvId = conversationId;
            setActiveConvId(conversationId);
            setMessages((prev) =>
              prev.map((m) =>
                m.id.startsWith("tmp_usr_")
                  ? { ...m, id: userMessageId, conversation_id: conversationId }
                  : m.id === tempAssistantId
                  ? { ...m, conversation_id: conversationId }
                  : m
              )
            );
            setConversations((prev) => {
              if (prev.some((c) => c.id === conversationId)) return prev;
              return [
                {
                  id: conversationId,
                  title: "New conversation",
                  model: selectedModel,
                  use_web_search: useWebSearch ? 1 : 0,
                  use_rag: useRag ? 1 : 0,
                  created_at: Date.now(),
                  updated_at: Date.now(),
                },
                ...prev,
              ];
            });
          },
          onTitle: ({ conversationId, title }) => {
            setConversations((prev) =>
              prev.map((c) => (c.id === conversationId ? { ...c, title } : c))
            );
          },
          onStatus: (status) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === tempAssistantId ? { ...m, statusText: status } : m))
            );
          },
          onDelta: (text) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? { ...m, content: m.content + text, statusText: "" }
                  : m
              )
            );
          },
          onSources: (sources) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === tempAssistantId ? { ...m, sources } : m))
            );
          },
          onTools: (tool_calls) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === tempAssistantId ? { ...m, tool_calls } : m))
            );
          },
          onRag: (rag_chunks) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === tempAssistantId ? { ...m, rag_chunks } : m))
            );
          },
          onArtifact: (artifact) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? { ...m, artifacts: [...(m.artifacts ?? []), artifact] }
                  : m
              )
            );
            if (artifact.type === "model3d" || artifact.type === "college_pack") {
              setCreations((prev) => [
                artifact.creation,
                ...prev.filter((c) => c.id !== artifact.creation.id),
              ]);
            }
          },
          onThinking: (summary) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId ? { ...m, thinking_summary: summary } : m
              )
            );
          },
          onDone: ({ assistantMessageId, sources, toolCalls, ragChunks, artifacts, thinkingSummary, title, memoriesSaved }) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? {
                      ...m,
                      id: assistantMessageId,
                      isStreaming: false,
                      statusText: "",
                      sources,
                      tool_calls: toolCalls,
                      rag_chunks: ragChunks,
                      artifacts: artifacts && artifacts.length > 0 ? artifacts : m.artifacts,
                      thinking_summary: thinkingSummary || m.thinking_summary,
                    }
                  : m
              )
            );
            if (memoriesSaved && memoriesSaved.length > 0) {
              void api
                .listMemories()
                .then((r) => setMemories(r.memories))
                .catch(() => {});
            }
            if (resolvedConvId) {
              setConversations((prev) =>
                prev
                  .map((c) =>
                    c.id === resolvedConvId
                      ? { ...c, title: title || c.title, updated_at: Date.now() }
                      : c
                  )
                  .sort((a, b) => b.updated_at - a.updated_at)
              );
              // Sync auto-inferred category from server after new chat turn
              if (!activeConvId) {
                void api
                  .listConversations()
                  .then((r) => setConversations(r.conversations))
                  .catch(() => {});
              }
            }
          },
          onError: (msg) => {
            setErrorBanner(msg);
          },
        },
        controller.signal
      );
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setErrorBanner(err instanceof Error ? err.message : "Failed to generate reply.");
      }
      setMessages((prev) =>
        prev
          .map((m) =>
            m.id === tempAssistantId ? { ...m, isStreaming: false, statusText: "" } : m
          )
          .filter((m) => m.id !== tempAssistantId || m.content.trim().length > 0)
      );
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleToggleTheme = async (next: "dark" | "light") => {
    setTheme(next);
    try {
      const res = await api.updateSettings({ theme: next });
      setSettings(res.settings);
    } catch {
      // theme still applies visually
    }
  };

  const handleSaveSettings = async (updates: SettingsUpdatePayload) => {
    const res = await api.updateSettings(updates);
    setSettings(res.settings);
    if (updates.default_model) setSelectedModel(updates.default_model);
    if (updates.thinking_level) setSelectedThinking(updates.thinking_level);
    if (typeof updates.web_search_default === "boolean") {
      setUseWebSearch(updates.web_search_default);
    }
  };

  const handleAuthenticated = async (nextUser: UserProfile) => {
    setUser(nextUser);
    setEloUser(nextUser.id);
    setActiveConvId(null);
    setMessages([]);
    try {
      window.localStorage.removeItem("orbis_active_conv_id");
    } catch {
      // ignore
    }
    await refreshWorkspaceData();
  };

  const handleLogout = async () => {
    const freshGuest = await api.logout();
    setUser(freshGuest);
    setEloUser(null);
    setActiveConvId(null);
    setMessages([]);
    try {
      window.localStorage.removeItem("orbis_active_conv_id");
      window.localStorage.removeItem("orbis_chat_draft");
      window.localStorage.removeItem("orbis_active_view");
    } catch {
      // ignore
    }
    await refreshWorkspaceData();
    setView("chat");
  };

  const filteredConversations = useMemo(
    () =>
      conversations.filter((c) => {
        const matchesQuery = c.title
          .toLowerCase()
          .includes(historyQuery.trim().toLowerCase());
        const matchesCategory =
          sidebarCategoryFilter === "all" ||
          (c.category || "general") === sidebarCategoryFilter;
        return matchesQuery && matchesCategory;
      }),
    [conversations, historyQuery, sidebarCategoryFilter]
  );

  const groupedConversations = useMemo(
    () => groupConversationsByDate(filteredConversations),
    [filteredConversations]
  );

  const activeModelObj =
    meta?.models.find((m) => m.id === selectedModel) ?? {
      id: "gemini-helium",
      label: "Orbis Helium",
      subtitle: "Balanced reasoning, coding, search, and tools",
    };

  const activeConvTitle =
    conversations.find((c) => c.id === activeConvId)?.title ?? "New conversation";

  const model3dCount = useMemo(
    () => creations.filter((c) => c.kind === "3d_model" || c.kind === "3d_image").length,
    [creations]
  );
  const video3dCount = useMemo(
    () => creations.filter((c) => c.kind === "3d_video" || c.kind === "2d_video").length,
    [creations]
  );
  const collegeCount = useMemo(
    () => creations.filter((c) => c.kind === "college_project").length,
    [creations]
  );

  const navItems: Array<{ id: AppView; label: string; icon: typeof FileText; count?: number }> = [
    { id: "agent", label: "AI Agent", icon: Workflow },
    { id: "studio3d", label: "3D Studio", icon: Box, count: model3dCount },
    { id: "image_studio", label: "Image Studio", icon: ImagePlus },
    { id: "studio2d", label: "3D Video", icon: Film, count: video3dCount },
    { id: "college", label: "College Projects", icon: GraduationCap, count: collegeCount },
    { id: "history", label: "History", icon: History, count: conversations.length + creations.length },
    { id: "documents", label: "Documents", icon: FileText, count: documents.length },
    { id: "memory", label: "Memory", icon: Brain, count: memories.filter((m) => m.is_active === 1).length },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const renderSidebarContent = () => (
    <div
      className={`flex flex-col h-full ${
        newYearTheme
          ? "ny-sidebar-surface"
          : "bg-white dark:bg-[#0b1120] border-r border-slate-200 dark:border-[#1d2842]"
      }`}
    >
      {/* Brand + New Chat */}
      <div className="p-3.5 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={startNewChat}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img
              src="/src/assets/images/astra_emblem_1798398407803.jpg"
              alt="Orbis AI"
              referrerPolicy="no-referrer"
              className={`w-7 h-7 rounded-lg object-cover border ${
                newYearTheme
                  ? "border-[#f3d17a]/60 shadow-[0_0_12px_-3px_rgba(34,211,238,0.5)]"
                  : "border-slate-200 dark:border-[#1d2842]"
              }`}
            />
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap inline-flex items-baseline gap-1.5">
              <span>Orbis</span>
              {newYearTheme && (
                <span className="ny-shimmer-text text-[11px] font-bold tracking-wider">
                  2027
                </span>
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={startNewChat}
          className={`w-full h-10 px-3.5 rounded-xl flex items-center justify-center gap-2 text-sm font-medium text-white transition-all whitespace-nowrap cursor-pointer ${
            newYearTheme
              ? "ny-btn-primary"
              : "bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-500 hover:to-violet-500"
          }`}
        >
          <MessageSquarePlus className="w-4 h-4 shrink-0" />
          <span>New Chat</span>
        </button>

        {newYearTheme && <NewYearSidebarCountdown />}

        {/* Quick Search + Category Filter */}
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              placeholder="Search chats..."
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>
          <select
            value={sidebarCategoryFilter}
            onChange={(e) => setSidebarCategoryFilter(e.target.value)}
            aria-label="Filter chats by category"
            className="w-full h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-[11px] font-medium text-slate-600 dark:text-slate-300 focus:outline-none focus:border-blue-500"
          >
            <option value="all">All categories</option>
            {CHAT_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Chat History */}
      <div className="flex-1 overflow-y-auto px-3 pb-3 min-h-0 space-y-4">
        {groupedConversations.length === 0 ? (
          <div className="px-2 py-6 text-xs text-slate-400 text-center">
            {historyQuery ? "No matching chats" : "Conversations you start appear here"}
          </div>
        ) : (
          groupedConversations.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((conv) => {
                  const active = view === "chat" && activeConvId === conv.id;
                  return (
                    <div
                      key={conv.id}
                      onClick={() => void loadConversation(conv.id)}
                      className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm transition-all cursor-pointer ${
                        active
                          ? newYearTheme
                            ? "bg-gradient-to-r from-violet-600/25 via-indigo-600/18 to-cyan-500/15 text-slate-900 dark:text-white font-medium border border-[#f3d17a]/25"
                            : "bg-slate-100 dark:bg-[#16213a] text-slate-900 dark:text-white font-medium"
                          : "text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-white/[0.06]"
                      }`}
                    >
                      <span className="truncate text-[13px]">{conv.title}</span>
                      <button
                        type="button"
                        onClick={(e) => void handleDeleteConversation(conv.id, e)}
                        title="Delete conversation"
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-slate-400 hover:text-red-500 transition-opacity shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Workspace Navigation */}
      <div
        className={`px-3 py-2.5 border-t space-y-0.5 shrink-0 ${
          newYearTheme
            ? "border-[#f3d17a]/20"
            : "border-slate-200 dark:border-[#1d2842]"
        }`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setView(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium transition-all cursor-pointer ${
                isActive
                  ? newYearTheme
                    ? "bg-gradient-to-r from-violet-600/25 via-purple-600/18 to-cyan-500/15 text-violet-700 dark:text-[#f3d17a] border border-[#f3d17a]/25"
                    : "bg-blue-600/12 text-blue-700 dark:text-blue-300"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {typeof item.count === "number" && item.count > 0 && (
                <span
                  className={`text-[11px] font-mono tabular-nums ${
                    isActive && newYearTheme
                      ? "text-cyan-600 dark:text-cyan-300"
                      : "text-slate-400"
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Account Footer */}
      <div
        className={`p-3 border-t shrink-0 ${
          newYearTheme
            ? "border-[#f3d17a]/20"
            : "border-slate-200 dark:border-[#1d2842]"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            if (user?.isGuest) setAuthModalOpen(true);
            else setView("settings");
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer text-left"
        >
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
              newYearTheme
                ? "bg-gradient-to-br from-violet-600/35 via-amber-400/25 to-cyan-400/30 border border-[#f3d17a]/35 text-[#f3d17a]"
                : "bg-gradient-to-br from-blue-600/25 to-violet-600/25 text-blue-600 dark:text-blue-300"
            }`}
          >
            <User className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user?.name || "Workspace Guest"}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user?.isGuest ? "Sign in or create account" : user?.email}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  if (booting) {
    return (
      <div className="h-full flex items-center justify-center bg-[#f7f9fc] dark:bg-[#060a14]">
        <div className="flex flex-col items-center gap-4">
          <img
            src="/src/assets/images/astra_emblem_1798398407803.jpg"
            alt="Orbis AI"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-2xl object-cover border border-[#1d2842]"
          />
          <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
            Starting Orbis...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full flex overflow-hidden bg-[#f7f9fc] dark:bg-[#060a14] text-slate-900 dark:text-slate-100">
      <NewYearBackdrop enabled={newYearTheme} />
      {/* Desktop Sidebar */}
      <aside
        className={`relative z-10 hidden md:block shrink-0 h-full transition-all duration-200 ${
          sidebarOpen ? "w-[268px]" : "w-0 overflow-hidden"
        }`}
      >
        <div className="w-[268px] h-full">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[280px] max-w-[85vw] h-full">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar */}
        <header
          className={`h-14 shrink-0 px-4 flex items-center justify-between gap-4 backdrop-blur-md transition-colors ${
            newYearTheme
              ? "ny-header-bar"
              : "border-b border-slate-200 dark:border-[#1d2842] bg-white/80 dark:bg-[#060a14]/85"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) setMobileMenuOpen(true);
                else setSidebarOpen((v) => !v);
              }}
              aria-label="Toggle sidebar"
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            {view === "chat" ? (
              <div ref={modelMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setModelMenuOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{activeModelObj.label}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {modelMenuOpen && (
                  <div className="absolute left-0 mt-2 w-72 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-1.5 shadow-xl z-30">
                    {(meta?.models ?? []).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedModel(m.id);
                          setModelMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                          selectedModel === m.id
                            ? "bg-blue-600/12 text-blue-700 dark:text-blue-300"
                            : "hover:bg-slate-100 dark:hover:bg-[#111a2e] text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        <div className="text-sm font-semibold">{m.label}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {m.subtitle}
                        </div>
                      </button>
                    ))}
                    <div className="mt-1.5 pt-2 px-2 pb-1.5 border-t border-slate-200 dark:border-[#1d2842]">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Reasoning mode
                      </div>
                      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-[#111a2e]">
                        {(
                          [
                            { id: "minimal", label: "Fast" },
                            { id: "low", label: "Balanced" },
                            { id: "high", label: "Architect" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setSelectedThinking(opt.id);
                              void handleSaveSettings({ thinking_level: opt.id });
                            }}
                            className={`py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              selectedThinking === opt.id ||
                              (opt.id === "low" && selectedThinking === "medium")
                                ? "bg-white dark:bg-[#1d2842] text-blue-600 dark:text-blue-300 shadow-xs"
                                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {view === "history"
                  ? "History & Library"
                  : view === "agent"
                  ? "AI Agent"
                  : view === "image_studio"
                  ? "Image Studio"
                  : view === "studio3d"
                  ? "3D Studio · Architecture · Vehicles · Electronics"
                  : view === "studio2d"
                  ? "3D Video Studio"
                  : view === "college"
                  ? "College Project Studio"
                  : view === "documents"
                  ? "Documents"
                  : view === "memory"
                  ? "Memory"
                  : "Settings"}
              </span>
            )}

            {view === "chat" && activeConvId && (
              <span className="hidden lg:inline text-xs text-slate-400 truncate max-w-[260px]">
                · {activeConvTitle}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {newYearTheme && (
              <span className="hidden sm:inline-flex items-center gap-1.5 mr-1 text-[11px] font-semibold ny-shimmer-text whitespace-nowrap select-none">
                <Sparkles className="w-3 h-3 text-amber-500 dark:text-[#f1d483] shrink-0" />
                <span>Happy New Year 2027</span>
              </span>
            )}
            <button
              type="button"
              onClick={handleToggleNewYearTheme}
              title={newYearTheme ? "Hide New Year 2027 theme" : "Show New Year 2027 theme"}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                newYearTheme
                  ? "text-amber-600 dark:text-[#f1d483] hover:bg-amber-500/10"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleToggleTheme(theme === "dark" ? "light" : "dark")}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark navy mode"}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {view === "chat" && (
            <ChatView
              messages={messages}
              conversationId={activeConvId}
              isStreaming={isStreaming}
              newYearTheme={newYearTheme}
              onSendMessage={(text, imageAttachment) =>
                void runStreamTurn({ text, imageAttachment })
              }
              onStopStreaming={() => abortRef.current?.abort()}
              onEditMessage={(id, text) =>
                void runStreamTurn({ text, editFromMessageId: id })
              }
              onRegenerate={() => void runStreamTurn({ regenerate: true })}
              useWebSearch={useWebSearch}
              onToggleWebSearch={() => setUseWebSearch((v) => !v)}
              useRag={useRag}
              onToggleRag={() => setUseRag((v) => !v)}
              voiceName={settings?.voice_name ?? "Kore"}
              documents={documents}
              onDocumentUploaded={(doc) =>
                setDocuments((prev) => [doc, ...prev])
              }
              onOpenVoiceMode={() => setVoiceModalOpen(true)}
              errorBanner={errorBanner}
              onDismissError={() => setErrorBanner(null)}
              onOpenCreation={handleOpenCreation}
            />
          )}

          {view === "history" && (
            <HistoryView
              conversations={conversations}
              creations={creations}
              searchHistory={searchHistory}
              onOpenConversation={(id) => void loadConversation(id)}
              onUpdateConversation={handleUpdateConversation}
              onDeleteConversation={async (id) => {
                await handleDeleteConversation(id);
              }}
              onOpenCreation={handleOpenCreation}
              onUpdateCreation={handleUpdateCreation}
              onDeleteCreation={handleDeleteCreation}
              onDeleteSearchItem={handleDeleteSearchItem}
              onClearSearchHistory={handleClearSearchHistory}
              onOpenSearchItem={handleOpenSearchItem}
            />
          )}

          {view === "agent" && (
            <AgentView
              onOpenCreation={handleOpenCreation}
              onCreationAdded={(creation) => {
                setCreations((prev) => [
                  creation,
                  ...prev.filter((c) => c.id !== creation.id),
                ]);
              }}
            />
          )}

          {view === "image_studio" && <ImageStudioView />}

          {view === "studio3d" && (
            <Studio3DView
              initialCreation={active3DCreation}
              onCreationSaved={(creation) => {
                setCreations((prev) => [
                  creation,
                  ...prev.filter((c) => c.id !== creation.id),
                ]);
                setActive3DCreation(creation);
                void api
                  .listSearchHistory()
                  .then((r) => setSearchHistory(r.history))
                  .catch(() => {});
              }}
            />
          )}

          {view === "studio2d" && (
            <Studio3DVideoView
              initialCreation={active2DCreation}
              onCreationSaved={(creation) => {
                setCreations((prev) => [
                  creation,
                  ...prev.filter((c) => c.id !== creation.id),
                ]);
                setActive2DCreation(creation);
                void api
                  .listSearchHistory()
                  .then((r) => setSearchHistory(r.history))
                  .catch(() => {});
              }}
            />
          )}

          {view === "college" && (
            <CollegeProjectView
              initialCreation={activeCollegeCreation}
              onCreationSaved={(creation) => {
                setCreations((prev) => [
                  creation,
                  ...prev.filter((c) => c.id !== creation.id),
                ]);
                setActiveCollegeCreation(creation);
              }}
              onAskInChat={(prompt) => {
                setView("chat");
                void runStreamTurn({ text: prompt });
              }}
            />
          )}

          {view === "documents" && (
            <DocumentsView
              documents={documents}
              onRefreshDocuments={async () => {
                const res = await api.listDocuments();
                setDocuments(res.documents);
              }}
              onAskAboutDocument={(filename) => {
                setUseRag(true);
                setView("chat");
                void runStreamTurn({
                  text: `Please summarize the key points from my uploaded document "${filename}".`,
                });
              }}
            />
          )}

          {view === "memory" && (
            <MemoryView
              memories={memories}
              onRefreshMemories={async () => {
                const res = await api.listMemories();
                setMemories(res.memories);
              }}
            />
          )}

          {view === "settings" && (
            <SettingsView
              meta={meta}
              settings={settings}
              user={user}
              theme={theme}
              onToggleTheme={(next) => void handleToggleTheme(next)}
              onSaveSettings={handleSaveSettings}
              onOpenAuth={() => setAuthModalOpen(true)}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <VoiceModeModal
        open={voiceModalOpen}
        onClose={() => setVoiceModalOpen(false)}
        conversationId={activeConvId}
        onConversationCreated={(id) => {
          setActiveConvId(id);
          void api.listConversations().then((r) => setConversations(r.conversations));
        }}
        model={selectedModel}
        voiceName={settings?.voice_name ?? "Kore"}
        useWebSearch={useWebSearch}
        useRag={useRag}
        onRefreshConversation={loadConversation}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  );
}
