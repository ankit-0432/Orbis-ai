import type {
  AppMeta,
  ChatArtifact,
  ChatMessage,
  CollegeProjectSpec,
  ConversationSummary,
  CreationItem,
  CreationKind,
  DocumentItem,
  MemoryItem,
  Model3DSpec,
  RagChunkRef,
  SearchHistoryItem,
  SearchResultsPayload,
  SettingsUpdatePayload,
  SourceCitation,
  StudioEnvironmentId,
  ToolCallLog,
  UserProfile,
  UserSettings,
  Video2DSpec,
  Video3DSpec,
} from "../types";

export interface AgentStepResponse {
  id: number;
  title: string;
  tool: string;
  input: string;
  status: "done" | "recovered" | "error";
  output: string;
  creation?: CreationItem;
}

export interface AgentRunResponse {
  goal: string;
  summary: string;
  steps: AgentStepResponse[];
}

// Keep session token strictly in memory (never in localStorage/sessionStorage).
let sessionToken: string | null = null;

export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

export function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Requested-With": "AstraAI",
    ...extra,
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }
  return headers;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const res = await fetch(url, {
    ...options,
    credentials: "include",
    headers: getAuthHeaders(
      isFormData
        ? (options.headers as Record<string, string> | undefined)
        : {
            "Content-Type": "application/json",
            ...(options.headers as Record<string, string> | undefined),
          }
    ),
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export function mapServerMessage(row: Record<string, unknown>): ChatMessage {
  const parseArr = <T,>(raw: unknown): T[] => {
    if (typeof raw !== "string" || !raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  };
  return {
    id: String(row.id),
    conversation_id: String(row.conversation_id),
    role: row.role === "user" ? "user" : "assistant",
    content: String(row.content ?? ""),
    model: typeof row.model === "string" ? row.model : null,
    thinking_summary: typeof row.thinking_summary === "string" ? row.thinking_summary : null,
    sources: parseArr<SourceCitation>(row.sources_json),
    tool_calls: parseArr<ToolCallLog>(row.tool_calls_json),
    rag_chunks: parseArr<RagChunkRef>(row.rag_chunks_json),
    artifacts: parseArr<ChatArtifact>(row.artifacts_json),
    created_at: Number(row.created_at ?? Date.now()),
  };
}

export const api = {
  getMeta: () => apiFetch<AppMeta>("/api/meta"),

  getSearchStatus: () =>
    apiFetch<{
      configured: boolean;
      provider: "brave";
      capabilities?: { search: boolean; answers: boolean; suggest: boolean; spellcheck: boolean };
      setupInstructions?: string;
    }>("/api/search/status"),

  braveSearch: (payload: {
    query: string;
    vertical?: "web" | "images" | "news" | "products" | "local";
    page?: number;
    count?: number;
    country?: string;
  }) =>
    apiFetch<SearchResultsPayload>("/api/search", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  braveSuggest: (query: string, country = "IN", count = 6) =>
    apiFetch<{
      provider: "brave";
      configured: boolean;
      query: string;
      suggestions: string[];
      cached?: boolean;
    }>("/api/search/suggest", {
      method: "POST",
      body: JSON.stringify({ query, country, count }),
    }),

  braveSpellcheck: (query: string, country = "IN") =>
    apiFetch<{
      provider: "brave";
      configured: boolean;
      original: string;
      corrected: string | null;
      changed: boolean;
      cached?: boolean;
    }>("/api/search/spellcheck", {
      method: "POST",
      body: JSON.stringify({ query, country }),
    }),

  initSession: async () => {
    const data = await apiFetch<{ user: UserProfile; token: string }>("/api/auth/session", {
      method: "POST",
    });
    setSessionToken(data.token);
    return data.user;
  },

  register: async (name: string, email: string, password: string) => {
    const data = await apiFetch<{ user: UserProfile; token: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    setSessionToken(data.token);
    return data.user;
  },

  login: async (email: string, password: string) => {
    const data = await apiFetch<{ user: UserProfile; token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setSessionToken(data.token);
    return data.user;
  },

  logout: async () => {
    const data = await apiFetch<{ ok: boolean; user: UserProfile; token: string }>(
      "/api/auth/logout",
      { method: "POST" }
    );
    setSessionToken(data.token);
    return data.user;
  },

  getSettings: () => apiFetch<{ settings: UserSettings }>("/api/settings"),

  updateSettings: (updates: SettingsUpdatePayload) =>
    apiFetch<{ settings: UserSettings }>("/api/settings", {
      method: "PUT",
      body: JSON.stringify(updates),
    }),

  listConversations: (category?: string) => {
    const qs =
      category && category !== "all"
        ? `?category=${encodeURIComponent(category)}`
        : "";
    return apiFetch<{ conversations: ConversationSummary[] }>(`/api/conversations${qs}`);
  },

  getConversation: async (id: string) => {
    const data = await apiFetch<{
      conversation: ConversationSummary;
      messages: Array<Record<string, unknown>>;
    }>(`/api/conversations/${encodeURIComponent(id)}`);
    return {
      conversation: data.conversation,
      messages: data.messages.map(mapServerMessage),
    };
  },

  createConversation: (payload?: {
    title?: string;
    category?: string;
    model?: string;
    use_web_search?: boolean;
    use_rag?: boolean;
  }) =>
    apiFetch<{ conversation: ConversationSummary }>("/api/conversations", {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    }),

  updateConversation: (
    id: string,
    payload: {
      title?: string;
      category?: string;
      model?: string;
      use_web_search?: boolean;
      use_rag?: boolean;
      system_prompt?: string;
    }
  ) =>
    apiFetch<{ conversation: ConversationSummary }>(`/api/conversations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteConversation: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/conversations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  listCreations: (kind?: CreationKind | "all", category?: string) => {
    const params = new URLSearchParams();
    if (kind && kind !== "all") params.set("kind", kind);
    if (category && category !== "all") params.set("category", category);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiFetch<{ creations: CreationItem[] }>(`/api/creations${qs}`);
  },

  getCreation: (id: string) =>
    apiFetch<{ creation: CreationItem }>(`/api/creations/${encodeURIComponent(id)}`),

  generate3DModel: (
    prompt: string,
    category: string,
    options?: {
      sculptMode?: "auto" | "custom";
      requirements?: string;
      environment?: StudioEnvironmentId;
      files?: File[];
    }
  ) => {
    const files = options?.files ?? [];
    if (files.length > 0) {
      const form = new FormData();
      form.append("prompt", prompt);
      form.append("category", category);
      form.append("sculptMode", options?.sculptMode ?? "auto");
      if (options?.requirements) form.append("requirements", options.requirements);
      if (options?.environment) form.append("environment", options.environment);
      for (const f of files.slice(0, 5)) form.append("files", f);
      return apiFetch<{ creation: CreationItem; spec: Model3DSpec }>("/api/studio/3d", {
        method: "POST",
        body: form,
      });
    }
    return apiFetch<{ creation: CreationItem; spec: Model3DSpec }>("/api/studio/3d", {
      method: "POST",
      body: JSON.stringify({
        prompt,
        category,
        sculptMode: options?.sculptMode ?? "auto",
        requirements: options?.requirements ?? "",
        environment: options?.environment,
      }),
    });
  },

  generate3DVideo: (
    prompt: string,
    category: string,
    aspectRatio: "16:9" | "9:16" | "1:1",
    options?: {
      requirements?: string;
      environment?: StudioEnvironmentId;
      files?: File[];
    }
  ) => {
    const files = options?.files ?? [];
    if (files.length > 0) {
      const form = new FormData();
      form.append("prompt", prompt);
      form.append("category", category);
      form.append("aspectRatio", aspectRatio);
      if (options?.requirements) form.append("requirements", options.requirements);
      if (options?.environment) form.append("environment", options.environment);
      for (const f of files.slice(0, 5)) form.append("files", f);
      return apiFetch<{ creation: CreationItem; spec: Video3DSpec }>("/api/studio/3d-video", {
        method: "POST",
        body: form,
      });
    }
    return apiFetch<{ creation: CreationItem; spec: Video3DSpec }>("/api/studio/3d-video", {
      method: "POST",
      body: JSON.stringify({
        prompt,
        category,
        aspectRatio,
        requirements: options?.requirements ?? "",
        environment: options?.environment,
      }),
    });
  },

  listSearchHistory: (scope?: "3d_model" | "architecture" | "3d_video") => {
    const qs = scope ? `?scope=${encodeURIComponent(scope)}` : "";
    return apiFetch<{ history: SearchHistoryItem[] }>(`/api/search-history${qs}`);
  },

  deleteSearchHistoryItem: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/search-history/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  clearSearchHistory: (scope?: "3d_model" | "architecture" | "3d_video") => {
    const qs = scope ? `?scope=${encodeURIComponent(scope)}` : "";
    return apiFetch<{ ok: boolean }>(`/api/search-history${qs}`, {
      method: "DELETE",
    });
  },

  generate2DVideo: (prompt: string, category: string, aspectRatio: "16:9" | "9:16" | "1:1") =>
    apiFetch<{ creation: CreationItem; spec: Video2DSpec }>("/api/studio/2d-video", {
      method: "POST",
      body: JSON.stringify({ prompt, category, aspectRatio }),
    }),

  saveCreation: (payload: {
    kind: "3d_model" | "3d_image";
    category: string;
    title: string;
    prompt: string;
    spec: unknown;
  }) =>
    apiFetch<{ creation: CreationItem }>("/api/creations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  generateCollegeProject: (topic: string, track: string, level: string) =>
    apiFetch<{ creation: CreationItem; spec: CollegeProjectSpec }>("/api/studio/college-project", {
      method: "POST",
      body: JSON.stringify({ topic, track, level }),
    }),

  generateVectorConcept: (
    prompt: string,
    style: string,
    aspectRatio: "1:1" | "16:9" | "4:3" | "9:16"
  ) =>
    apiFetch<{ svg: string; title: string; brief: string; palette: string[] }>(
      "/api/studio/vector-concept",
      {
        method: "POST",
        body: JSON.stringify({ prompt, style, aspectRatio }),
      }
    ),

  runAgentTask: (goal: string) =>
    apiFetch<AgentRunResponse>("/api/agent/run", {
      method: "POST",
      body: JSON.stringify({ goal }),
    }),

  updateCreation: (id: string, updates: { title?: string; category?: string }) =>
    apiFetch<{ creation: CreationItem }>(`/api/creations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),

  deleteCreation: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/creations/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  listMemories: () => apiFetch<{ memories: MemoryItem[] }>("/api/memories"),

  createMemory: (category: string, content: string) =>
    apiFetch<{ memory: MemoryItem }>("/api/memories", {
      method: "POST",
      body: JSON.stringify({ category, content }),
    }),

  updateMemory: (
    id: string,
    updates: { content?: string; category?: string; is_active?: boolean }
  ) =>
    apiFetch<{ memory: MemoryItem }>(`/api/memories/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(updates),
    }),

  deleteMemory: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/memories/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  clearMemories: () =>
    apiFetch<{ ok: boolean }>("/api/memories", {
      method: "DELETE",
    }),

  listDocuments: () => apiFetch<{ documents: DocumentItem[] }>("/api/documents"),

  uploadDocument: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiFetch<{ document: DocumentItem; embeddingMode: string }>(
      "/api/documents/upload",
      { method: "POST", body: form }
    );
  },

  getDocumentChunks: (id: string) =>
    apiFetch<{ chunks: Array<{ id: string; chunk_index: number; content: string }> }>(
      `/api/documents/${encodeURIComponent(id)}/chunks`
    ),

  deleteDocument: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/documents/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  searchDocuments: (query: string, topK = 4) =>
    apiFetch<{ chunks: RagChunkRef[] }>("/api/documents/search", {
      method: "POST",
      body: JSON.stringify({ query, topK }),
    }),

  transcribeAudio: (blob: Blob, filename = "voice.webm") => {
    const form = new FormData();
    form.append("audio", blob, filename);
    return apiFetch<{ text: string }>("/api/voice/transcribe", {
      method: "POST",
      body: form,
    });
  },

  synthesizeSpeech: (text: string, voice: string) =>
    apiFetch<{ wavBase64: string; mimeType: string }>("/api/voice/tts", {
      method: "POST",
      body: JSON.stringify({ text, voice }),
    }),

  exportAllData: async () => {
    const res = await fetch("/api/export", {
      credentials: "include",
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error("Failed to export data.");
    return res.blob();
  },

  downloadGeneratedFile: async (downloadUrl: string, filename: string) => {
    const res = await fetch(downloadUrl, {
      credentials: "include",
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      let msg = "Failed to download file.";
      try {
        const data = await res.json();
        if (data?.error) msg = data.error;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
};

export interface StreamHandlers {
  onMeta?: (payload: { conversationId: string; userMessageId: string; model: string }) => void;
  onTitle?: (payload: { conversationId: string; title: string }) => void;
  onStatus?: (status: string) => void;
  onDelta?: (text: string) => void;
  onSources?: (sources: SourceCitation[]) => void;
  onTools?: (tools: ToolCallLog[]) => void;
  onRag?: (chunks: RagChunkRef[]) => void;
  onArtifact?: (artifact: ChatArtifact) => void;
  onThinking?: (summary: string) => void;
  onDone?: (payload: {
    conversationId: string;
    assistantMessageId: string;
    title: string;
    sources: SourceCitation[];
    toolCalls: ToolCallLog[];
    ragChunks: RagChunkRef[];
    artifacts?: ChatArtifact[];
    thinkingSummary: string;
    memoriesSaved?: MemoryItem[];
  }) => void;
  onError?: (message: string) => void;
}

export async function streamChat(
  payload: {
    conversationId?: string;
    message?: string;
    model?: string;
    thinkingLevel?: string;
    useWebSearch?: boolean;
    useRag?: boolean;
    editFromMessageId?: string;
    regenerate?: boolean;
    imageAttachment?: {
      mimeType: string;
      data: string;
      name?: string;
    };
  },
  handlers: StreamHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch("/api/chat/stream", {
    method: "POST",
    credentials: "include",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    let errMsg = `Stream request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore
    }
    throw new Error(errMsg);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error("Response stream unavailable.");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      if (!block.trim()) continue;
      let eventName = "message";
      const dataLines: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trim());
        }
      }
      if (dataLines.length === 0) continue;
      const raw = dataLines.join("\n");
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(raw);
      } catch {
        continue;
      }

      if (eventName === "meta") handlers.onMeta?.(parsed as never);
      else if (eventName === "title") handlers.onTitle?.(parsed as never);
      else if (eventName === "status") handlers.onStatus?.(String(parsed.status ?? ""));
      else if (eventName === "delta") handlers.onDelta?.(String(parsed.text ?? ""));
      else if (eventName === "sources")
        handlers.onSources?.((parsed.sources as SourceCitation[]) ?? []);
      else if (eventName === "tools") handlers.onTools?.((parsed.tools as ToolCallLog[]) ?? []);
      else if (eventName === "rag") handlers.onRag?.((parsed.chunks as RagChunkRef[]) ?? []);
      else if (eventName === "artifact") handlers.onArtifact?.(parsed.artifact as ChatArtifact);
      else if (eventName === "thinking") handlers.onThinking?.(String(parsed.summary ?? ""));
      else if (eventName === "done") handlers.onDone?.(parsed as never);
      else if (eventName === "error") handlers.onError?.(String(parsed.error ?? "AI error"));
    }
  }
}
