import "dotenv/config";
import crypto from "crypto";
import path from "path";
import express from "express";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import { execute, flushDatabase, getDb, queryAll, queryOne } from "./server/database.ts";
import {
  attachSession,
  createOrResumeWorkspaceSession,
  ensureDefaultSettings,
  loginUser,
  logoutUser,
  registerUser,
  requireAuth,
  type AuthedRequest,
} from "./server/auth.ts";
import {
  AVAILABLE_MODELS,
  PERSONALITY_PRESETS,
  identifyImageForSearch,
  smartCorrectSearchQuery,
  streamAssistantReply,
} from "./server/ai_engine.ts";
import {
  clearAllMemories,
  createMemory,
  deleteMemory,
  extractQuickMemoriesFromText,
  extractSmartMemoriesWithAI,
  listMemories,
  updateMemory,
  upsertExtractedMemory,
  type MemoryRecord,
} from "./server/memory.ts";
import {
  deleteDocument,
  getDocumentChunks,
  ingestDocument,
  listDocuments,
  retrieveRelevantChunks,
} from "./server/rag.ts";
import { formatGeminiError, synthesizeSpeech, transcribeAudioBuffer } from "./server/voice.ts";
import {
  CHAT_CATEGORIES,
  clearSearchHistory,
  deleteCreation,
  deleteSearchHistoryItem,
  generate2DVideo,
  generate3DModel,
  generate3DVideo,
  generateCollegeProject,
  getCreation,
  inferChatCategory,
  listCreations,
  listSearchHistory,
  recordSearchHistory,
  saveCustomCreation,
  updateCreation,
  type StudioAttachment,
} from "./server/studio.ts";
import { generateVectorConcept, runAgentTask } from "./server/agent.ts";
import { getGeneratedFileForUser } from "./server/file_generator.ts";
import {
  createUserRateLimiter,
  getUserUsageSummary,
  recordUsageEvent,
} from "./server/rate_limit.ts";
import {
  detectUniversalIntent,
  executeUniversalIntent,
  type ChatArtifact,
} from "./server/universal_router.ts";
import {
  classifySearchIntent,
  formatBraveContextForModel,
  getBraveCapabilities,
  isBraveSearchConfigured,
  runBraveSearch,
  runBraveSpellcheck,
  runBraveSuggest,
  type SearchVertical,
} from "./server/brave_search.ts";

const studioRateLimit = createUserRateLimiter({
  name: "studio",
  maxRequests: 15,
  windowMs: 60_000,
});
const agentRateLimit = createUserRateLimiter({
  name: "agent",
  maxRequests: 10,
  windowMs: 60_000,
});
const searchRateLimit = createUserRateLimiter({
  name: "search",
  maxRequests: 30,
  windowMs: 60_000,
});
const suggestRateLimit = createUserRateLimiter({
  name: "suggest",
  maxRequests: 60,
  windowMs: 60_000,
});

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.set("trust proxy", 1);

app.use(express.json({ limit: "6mb" }));
app.use(attachSession);

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 }, // 12 MB
});

const ALLOWED_STUDIO_MIME = /^(image\/(jpeg|jpg|png|webp|gif)|application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|text\/[a-z0-9.+-]+|application\/json)$/i;
const ALLOWED_STUDIO_EXT = /\.(jpe?g|png|webp|gif|pdf|docx|txt|md|csv|json|py|ts|js|html|css|yml|yaml)$/i;

const studioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_STUDIO_MIME.test(file.mimetype) || ALLOWED_STUDIO_EXT.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported attachment. Upload images (JPG/PNG/WEBP/GIF), PDF, DOCX, TXT, MD, or JSON."));
    }
  },
});

// ---------------------------------------------------------------------------
// Health & Meta
// ---------------------------------------------------------------------------
app.get("/api/meta", (_req, res) => {
  res.json({
    name: "Orbis AI",
    models: AVAILABLE_MODELS,
    personalities: Object.entries(PERSONALITY_PRESETS).map(([id, p]) => ({
      id,
      label: p.label,
      prompt: p.prompt,
    })),
    voices: ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"],
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    braveSearchConfigured: isBraveSearchConfigured(),
    braveCapabilities: getBraveCapabilities(),
  });
});

// ---------------------------------------------------------------------------
// Authentication Routes
// ---------------------------------------------------------------------------
app.post("/api/auth/session", (req, res, next) => {
  createOrResumeWorkspaceSession(req as AuthedRequest, res).catch(next);
});

app.get("/api/auth/me", (req, res) => {
  const authed = req as AuthedRequest;
  if (!authed.user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  res.json({
    user: {
      id: authed.user.id,
      email: authed.user.email,
      name: authed.user.name,
      isGuest: Boolean(authed.user.is_guest),
    },
  });
});

app.post("/api/auth/register", (req, res, next) => {
  registerUser(req as AuthedRequest, res).catch(next);
});

app.post("/api/auth/login", (req, res, next) => {
  loginUser(req as AuthedRequest, res).catch(next);
});

app.post("/api/auth/logout", (req, res, next) => {
  logoutUser(req as AuthedRequest, res).catch(next);
});

// ---------------------------------------------------------------------------
// Settings Routes
// ---------------------------------------------------------------------------
app.get("/api/settings", requireAuth, async (req, res, next) => {
  try {
    const userId = (req as AuthedRequest).user!.id;
    await ensureDefaultSettings(userId);
    const settings = await queryOne<Record<string, unknown>>(
      "SELECT * FROM user_settings WHERE user_id = ?",
      [userId]
    );
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

app.put("/api/settings", requireAuth, async (req, res, next) => {
  try {
    const userId = (req as AuthedRequest).user!.id;
    await ensureDefaultSettings(userId);
    const current = await queryOne<Record<string, unknown>>(
      "SELECT * FROM user_settings WHERE user_id = ?",
      [userId]
    );

    const theme =
      req.body?.theme === "light" || req.body?.theme === "dark"
        ? req.body.theme
        : (current?.theme as string) ?? "dark";
    const personality =
      typeof req.body?.personality === "string" && req.body.personality in PERSONALITY_PRESETS
        ? req.body.personality
        : (current?.personality as string) ?? "balanced";
    const customSystemPrompt =
      typeof req.body?.custom_system_prompt === "string"
        ? req.body.custom_system_prompt.slice(0, 4000)
        : (current?.custom_system_prompt as string) ?? "";
    const defaultModel =
      typeof req.body?.default_model === "string" &&
      AVAILABLE_MODELS.some((m) => m.id === req.body.default_model)
        ? req.body.default_model
        : (current?.default_model as string) ?? "gemini-helium";
    const thinkingLevel =
      ["minimal", "low", "medium", "high"].includes(req.body?.thinking_level)
        ? req.body.thinking_level
        : (current?.thinking_level as string) ?? "medium";
    const voiceName =
      ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"].includes(req.body?.voice_name)
        ? req.body.voice_name
        : (current?.voice_name as string) ?? "Kore";
    const autoSpeak =
      typeof req.body?.auto_speak === "boolean"
        ? req.body.auto_speak
          ? 1
          : 0
        : Number(current?.auto_speak ?? 0);
    const webSearchDefault =
      typeof req.body?.web_search_default === "boolean"
        ? req.body.web_search_default
          ? 1
          : 0
        : Number(current?.web_search_default ?? 0);
    const rawTopK = Number(req.body?.rag_top_k);
    const ragTopK = Number.isFinite(rawTopK)
      ? Math.max(1, Math.min(10, Math.round(rawTopK)))
      : Number(current?.rag_top_k ?? 4);

    const now = Date.now();
    await execute(
      `UPDATE user_settings
       SET theme = ?, personality = ?, custom_system_prompt = ?, default_model = ?,
           thinking_level = ?, voice_name = ?, auto_speak = ?, web_search_default = ?,
           rag_top_k = ?, updated_at = ?
       WHERE user_id = ?`,
      [
        theme,
        personality,
        customSystemPrompt,
        defaultModel,
        thinkingLevel,
        voiceName,
        autoSpeak,
        webSearchDefault,
        ragTopK,
        now,
        userId,
      ]
    );

    const updated = await queryOne<Record<string, unknown>>(
      "SELECT * FROM user_settings WHERE user_id = ?",
      [userId]
    );
    res.json({ settings: updated });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Conversation & Message Routes
// ---------------------------------------------------------------------------
app.get("/api/conversations", requireAuth, async (req, res, next) => {
  try {
    const userId = (req as AuthedRequest).user!.id;
    const categoryFilter = typeof req.query?.category === "string" ? req.query.category.trim() : "";
    const rows =
      categoryFilter && categoryFilter !== "all"
        ? await queryAll(
            `SELECT id, title, category, model, use_web_search, use_rag, created_at, updated_at
             FROM conversations
             WHERE user_id = ? AND category = ?
             ORDER BY updated_at DESC`,
            [userId, categoryFilter]
          )
        : await queryAll(
            `SELECT id, title, category, model, use_web_search, use_rag, created_at, updated_at
             FROM conversations
             WHERE user_id = ?
             ORDER BY updated_at DESC`,
            [userId]
          );
    res.json({ conversations: rows });
  } catch (err) {
    next(err);
  }
});

app.post("/api/conversations", requireAuth, async (req, res, next) => {
  try {
    const userId = (req as AuthedRequest).user!.id;
    await ensureDefaultSettings(userId);
    const settings = await queryOne<{
      default_model: string;
      web_search_default: number;
    }>("SELECT default_model, web_search_default FROM user_settings WHERE user_id = ?", [userId]);

    const id = `cnv_${crypto.randomUUID()}`;
    const title =
      typeof req.body?.title === "string" && req.body.title.trim()
        ? req.body.title.trim().slice(0, 80)
        : "New conversation";
    const category =
      typeof req.body?.category === "string" &&
      (CHAT_CATEGORIES as readonly string[]).includes(req.body.category)
        ? req.body.category
        : "general";
    const model =
      typeof req.body?.model === "string" && AVAILABLE_MODELS.some((m) => m.id === req.body.model)
        ? req.body.model
        : settings?.default_model ?? "gemini-helium";
    const useWebSearch =
      typeof req.body?.use_web_search === "boolean"
        ? req.body.use_web_search
          ? 1
          : 0
        : settings?.web_search_default ?? 0;
    const useRag =
      typeof req.body?.use_rag === "boolean" ? (req.body.use_rag ? 1 : 0) : 1;
    const now = Date.now();

    await execute(
      `INSERT INTO conversations (id, user_id, title, category, model, system_prompt, use_web_search, use_rag, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?)`,
      [id, userId, title, category, model, useWebSearch, useRag, now, now]
    );

    const created = await queryOne("SELECT * FROM conversations WHERE id = ?", [id]);
    res.status(201).json({ conversation: created });
  } catch (err) {
    next(err);
  }
});

app.get("/api/conversations/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = (req as AuthedRequest).user!.id;
    const conv = await queryOne(
      "SELECT * FROM conversations WHERE id = ? AND user_id = ?",
      [String(req.params.id), userId]
    );
    if (!conv) {
      res.status(404).json({ error: "Conversation not found." });
      return;
    }
    const messages = await queryAll(
      `SELECT id, conversation_id, role, content, model, thinking_summary,
              sources_json, tool_calls_json, rag_chunks_json, artifacts_json, created_at
       FROM messages
       WHERE conversation_id = ?
       ORDER BY created_at ASC`,
      [String(req.params.id)]
    );
    res.json({ conversation: conv, messages });
  } catch (err) {
    next(err);
  }
});

app.patch("/api/conversations/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = (req as AuthedRequest).user!.id;
    const convId = String(req.params.id);
    const existing = await queryOne<{
      id: string;
      title: string;
      category: string;
      model: string;
      use_web_search: number;
      use_rag: number;
      system_prompt: string;
    }>("SELECT * FROM conversations WHERE id = ? AND user_id = ?", [convId, userId]);
    if (!existing) {
      res.status(404).json({ error: "Conversation not found." });
      return;
    }

    const title =
      typeof req.body?.title === "string" && req.body.title.trim()
        ? req.body.title.trim().slice(0, 80)
        : existing.title;
    const category =
      typeof req.body?.category === "string" &&
      (CHAT_CATEGORIES as readonly string[]).includes(req.body.category)
        ? req.body.category
        : existing.category || "general";
    const model =
      typeof req.body?.model === "string" && AVAILABLE_MODELS.some((m) => m.id === req.body.model)
        ? req.body.model
        : existing.model;
    const useWebSearch =
      typeof req.body?.use_web_search === "boolean"
        ? req.body.use_web_search
          ? 1
          : 0
        : existing.use_web_search;
    const useRag =
      typeof req.body?.use_rag === "boolean" ? (req.body.use_rag ? 1 : 0) : existing.use_rag;
    const systemPrompt =
      typeof req.body?.system_prompt === "string"
        ? req.body.system_prompt.slice(0, 2000)
        : existing.system_prompt;

    await execute(
      `UPDATE conversations
       SET title = ?, category = ?, model = ?, use_web_search = ?, use_rag = ?, system_prompt = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [title, category, model, useWebSearch, useRag, systemPrompt, Date.now(), convId, userId]
    );
    const updated = await queryOne("SELECT * FROM conversations WHERE id = ?", [convId]);
    res.json({ conversation: updated });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/conversations/:id", requireAuth, async (req, res, next) => {
  try {
    const userId = (req as AuthedRequest).user!.id;
    const convId = String(req.params.id);
    const existing = await queryOne("SELECT id FROM conversations WHERE id = ? AND user_id = ?", [
      convId,
      userId,
    ]);
    if (!existing) {
      res.status(404).json({ error: "Conversation not found." });
      return;
    }
    await execute("DELETE FROM messages WHERE conversation_id = ?", [convId]);
    await execute("DELETE FROM conversations WHERE id = ? AND user_id = ?", [convId, userId]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Streaming Chat Endpoint (SSE)
// ---------------------------------------------------------------------------
app.post("/api/chat/stream", requireAuth, async (req, res) => {
  const userId = (req as AuthedRequest).user!.id;
  const userName = (req as AuthedRequest).user?.name;
  const rawMessage = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  const convIdInput = typeof req.body?.conversationId === "string" ? req.body.conversationId : "";
  const editFromMessageId =
    typeof req.body?.editFromMessageId === "string" ? req.body.editFromMessageId : null;
  const regenerate = Boolean(req.body?.regenerate);

  const rawImg = req.body?.imageAttachment;
  let attachedImage: { mimeType: string; data: string; name?: string } | undefined;
  if (
    rawImg &&
    typeof rawImg === "object" &&
    typeof rawImg.mimeType === "string" &&
    /^image\/(jpeg|png|webp|gif)$/i.test(rawImg.mimeType) &&
    typeof rawImg.data === "string" &&
    rawImg.data.length > 0 &&
    rawImg.data.length <= 5_600_000
  ) {
    attachedImage = {
      mimeType: rawImg.mimeType.toLowerCase(),
      data: rawImg.data,
      name: typeof rawImg.name === "string" ? rawImg.name.slice(0, 120) : undefined,
    };
  }

  if (!rawMessage && !regenerate && !attachedImage) {
    res.status(400).json({ error: "Message text or image is required." });
    return;
  }
  const safeUserMessage = rawMessage || (attachedImage ? "Identify this image and show me closely related real photos." : "");
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: "Gemini API key is not configured on the server. Please check Settings > Secrets.",
    });
    return;
  }

  await ensureDefaultSettings(userId);
  const settings = await queryOne<{
    personality: string;
    custom_system_prompt: string;
    default_model: string;
    thinking_level: string;
    rag_top_k: number;
  }>("SELECT * FROM user_settings WHERE user_id = ?", [userId]);

  let convId = convIdInput;
  let conv = convId
    ? await queryOne<{
        id: string;
        title: string;
        model: string;
        system_prompt: string;
        use_web_search: number;
        use_rag: number;
      }>("SELECT * FROM conversations WHERE id = ? AND user_id = ?", [convId, userId])
    : null;

  const model =
    typeof req.body?.model === "string" && AVAILABLE_MODELS.some((m) => m.id === req.body.model)
      ? req.body.model
      : conv?.model ?? settings?.default_model ?? "gemini-helium";
  const useWebSearch =
    typeof req.body?.useWebSearch === "boolean"
      ? req.body.useWebSearch
      : Boolean(conv?.use_web_search);
  const useRag =
    typeof req.body?.useRag === "boolean" ? req.body.useRag : conv ? Boolean(conv.use_rag) : true;
  const thinkingLevel =
    typeof req.body?.thinkingLevel === "string"
      ? req.body.thinkingLevel
      : settings?.thinking_level ?? "low";

  const now = Date.now();
  let isNewConversation = false;

  if (!conv) {
    isNewConversation = true;
    convId = `cnv_${crypto.randomUUID()}`;
    const inferredCategory = inferChatCategory(rawMessage);
    await execute(
      `INSERT INTO conversations (id, user_id, title, category, model, system_prompt, use_web_search, use_rag, created_at, updated_at)
       VALUES (?, ?, 'New conversation', ?, ?, '', ?, ?, ?, ?)`,
      [convId, userId, inferredCategory, model, useWebSearch ? 1 : 0, useRag ? 1 : 0, now, now]
    );
    conv = {
      id: convId,
      title: "New conversation",
      model,
      system_prompt: "",
      use_web_search: useWebSearch ? 1 : 0,
      use_rag: useRag ? 1 : 0,
    };
  } else {
    await execute(
      "UPDATE conversations SET model = ?, use_web_search = ?, use_rag = ?, updated_at = ? WHERE id = ? AND user_id = ?",
      [model, useWebSearch ? 1 : 0, useRag ? 1 : 0, now, convId, userId]
    );
  }

  // Handle message edit (truncate from edited message forward) or regenerate (remove trailing assistant message)
  if (editFromMessageId) {
    const target = await queryOne<{ created_at: number }>(
      "SELECT created_at FROM messages WHERE id = ? AND conversation_id = ?",
      [editFromMessageId, convId]
    );
    if (target) {
      await execute("DELETE FROM messages WHERE conversation_id = ? AND created_at >= ?", [
        convId,
        target.created_at,
      ]);
    }
  } else if (regenerate) {
    const lastMsg = await queryOne<{ id: string; role: string }>(
      "SELECT id, role FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1",
      [convId]
    );
    if (lastMsg && lastMsg.role === "assistant") {
      await execute("DELETE FROM messages WHERE id = ?", [lastMsg.id]);
    }
  }

  let existingMessages = await queryAll<{
    id: string;
    role: string;
    content: string;
    artifacts_json: string | null;
    created_at: number;
  }>(
    "SELECT id, role, content, artifacts_json, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
    [convId]
  );

  let effectiveUserMessage = safeUserMessage;
  let userMessageId = `msg_${crypto.randomUUID()}`;

  if (regenerate) {
    const lastUser = [...existingMessages].reverse().find((m) => m.role === "user");
    if (!lastUser) {
      res.status(400).json({ error: "No previous prompt found to regenerate." });
      return;
    }
    effectiveUserMessage = lastUser.content;
    userMessageId = lastUser.id;
    existingMessages = existingMessages.slice(0, existingMessages.findIndex((m) => m.id === lastUser.id));
  } else {
    const storedUserText = attachedImage
      ? `${effectiveUserMessage}\n\n[Attached image: ${attachedImage.name || "photo"}]`
      : effectiveUserMessage;
    await execute(
      "INSERT INTO messages (id, conversation_id, role, content, model, created_at) VALUES (?, ?, 'user', ?, ?, ?)",
      [userMessageId, convId, storedUserText, model, now]
    );
    if (existingMessages.length === 0) {
      isNewConversation = true;
    }
  }

  // Configure Server-Sent Events
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const sendEvent = (event: string, data: unknown) => {
    if (!res.writableEnded) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };

  const controller = new AbortController();
  res.on("close", () => {
    controller.abort();
  });

  sendEvent("meta", {
    conversationId: convId,
    userMessageId,
    model,
  });

  // Instant local title generation (avoids firing a second duplicate Gemini API call on every new chat)
  let generatedTitle: string | null = null;
  if (isNewConversation) {
    const cleaned = effectiveUserMessage
      .replace(/```[\s\S]*?```/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const words = cleaned.split(" ").filter(Boolean).slice(0, 7).join(" ");
    const instantTitle = words.slice(0, 52) + (cleaned.length > 52 ? "..." : "") || "New conversation";
    generatedTitle = instantTitle;
    void execute("UPDATE conversations SET title = ? WHERE id = ?", [instantTitle, convId]);
    sendEvent("title", { conversationId: convId, title: instantTitle });
  }

  try {
    // Collect prior artifacts in this conversation so follow-up edits ("add a swimming pool", "change color to red") work naturally
    const previousArtifacts: ChatArtifact[] = [];
    for (const m of existingMessages) {
      if (m.artifacts_json) {
        try {
          const parsed = JSON.parse(m.artifacts_json);
          if (Array.isArray(parsed)) previousArtifacts.push(...(parsed as ChatArtifact[]));
        } catch {
          // ignore malformed artifact history
        }
      }
    }

    const intent = detectUniversalIntent(effectiveUserMessage, previousArtifacts);
    const turnStartedAt = Date.now();
    const collectedArtifacts: ChatArtifact[] = [];

    // Automatic persistent memory extraction (saves name, preferences, goals, facts across all chats & devices)
    const memoriesSaved: MemoryRecord[] = [];
    let smartMemoryPromise: Promise<MemoryRecord[]> = Promise.resolve([]);
    if (!regenerate && rawMessage) {
      const quickCandidates = extractQuickMemoriesFromText(rawMessage);
      for (const candidate of quickCandidates) {
        try {
          const rec = await upsertExtractedMemory(userId, candidate);
          if (rec) memoriesSaved.push(rec);
        } catch {
          // ignore non-critical memory upsert error
        }
      }
      // Run Gemini Flash-Lite extraction in parallel so chat latency stays fast
      smartMemoryPromise = extractSmartMemoriesWithAI(userId, rawMessage, 3500).catch(() => []);
    }

    if (intent.kind !== "chat") {
      const universal = await executeUniversalIntent({
        intent,
        userId,
        conversationId: convId,
        userMessage: effectiveUserMessage,
        historyText: existingMessages
          .slice(-6)
          .map((m) => `${m.role}: ${m.content.slice(0, 400)}`)
          .join("\n"),
        onStatus: (status) => sendEvent("status", { status }),
        onDelta: (text) => sendEvent("delta", { text }),
        onArtifact: (artifact) => {
          collectedArtifacts.push(artifact);
          sendEvent("artifact", { artifact });
        },
      });

      if (universal?.handled) {
        const assistantMsgId = `msg_${crypto.randomUUID()}`;
        const assistantCreatedAt = Date.now();
        await execute(
          `INSERT INTO messages (id, conversation_id, role, content, model, thinking_summary, sources_json, tool_calls_json, rag_chunks_json, artifacts_json, created_at)
           VALUES (?, ?, 'assistant', ?, ?, NULL, NULL, NULL, NULL, ?, ?)`,
          [
            assistantMsgId,
            convId,
            universal.text,
            universal.model,
            collectedArtifacts.length > 0 ? JSON.stringify(collectedArtifacts) : null,
            assistantCreatedAt,
          ]
        );
        await execute("UPDATE conversations SET updated_at = ? WHERE id = ?", [
          assistantCreatedAt,
          convId,
        ]);
        flushDatabase();

        const smartSaved = await smartMemoryPromise;
        for (const m of smartSaved) {
          if (!memoriesSaved.some((x) => x.id === m.id)) memoriesSaved.push(m);
        }

        sendEvent("done", {
          conversationId: convId,
          assistantMessageId: assistantMsgId,
          title: generatedTitle ?? conv.title,
          sources: [],
          toolCalls: [],
          ragChunks: [],
          artifacts: collectedArtifacts,
          thinkingSummary: "",
          memoriesSaved,
        });
        return;
      }
    }

    // Automatic Brave Search orchestration for real-world web/image/news/product/local queries
    // Also handles uploaded chat images by identifying the subject and fetching closely related real photos!
    let externalSearchContext: string | undefined;
    let externalSources: Array<{ url: string; title?: string }> = [];
    let searchVertical = classifySearchIntent(effectiveUserMessage, useWebSearch);
    let imageDerivedQuery = "";

    if (attachedImage) {
      sendEvent("status", { status: "Analyzing your image to find related photos..." });
      imageDerivedQuery = await identifyImageForSearch(attachedImage, effectiveUserMessage);
      if (imageDerivedQuery) {
        searchVertical = "images";
      }
    }

    if (searchVertical) {
      const verticalLabel =
        searchVertical === "images"
          ? "Searching real related images via Brave..."
          : searchVertical === "news"
          ? "Searching latest news via Brave..."
          : searchVertical === "products"
          ? "Searching live product listings via Brave..."
          : searchVertical === "local"
          ? "Searching nearby places via Brave..."
          : "Searching the live web via Brave...";
      sendEvent("status", { status: verticalLabel });

      let effectiveSearchQuery = imageDerivedQuery || effectiveUserMessage;
      let spellcheckCorrection: { original: string; corrected: string } | undefined;

      // Smart typo correction: Brave Spellcheck first, then fast Gemini Flash-Lite fallback if needed
      if (
        !imageDerivedQuery &&
        effectiveUserMessage.trim().split(/\s+/).length <= 12 &&
        effectiveUserMessage.trim().length >= 3
      ) {
        const sp = await runBraveSpellcheck({
          userId,
          query: effectiveUserMessage,
          country: "IN",
        });
        if (sp.changed && sp.corrected) {
          spellcheckCorrection = { original: sp.original, corrected: sp.corrected };
          effectiveSearchQuery = sp.corrected;
        } else {
          const smart = await smartCorrectSearchQuery(effectiveUserMessage, searchVertical);
          if (smart.changed && smart.corrected) {
            spellcheckCorrection = { original: effectiveUserMessage, corrected: smart.corrected };
            effectiveSearchQuery = smart.corrected;
          }
        }
      }

      const braveRes = await runBraveSearch({
        userId,
        query: effectiveSearchQuery,
        vertical: searchVertical,
        count: searchVertical === "images" ? 20 : 6,
        country: "IN",
        searchLang: "en",
      });
      if (spellcheckCorrection) {
        braveRes.spellcheck = spellcheckCorrection;
      }

      const searchArtifact: ChatArtifact = {
        type: "search_results",
        results: braveRes,
      };
      collectedArtifacts.push(searchArtifact);
      sendEvent("artifact", { artifact: searchArtifact });

      const formattedBrave = formatBraveContextForModel(braveRes);
      externalSearchContext = formattedBrave.contextText;
      externalSources = formattedBrave.sources;
    }

    const result = await streamAssistantReply(
      {
        userId,
        userName,
        history: existingMessages.map((m) => ({ role: m.role, content: m.content })),
        userMessage: effectiveUserMessage,
        model,
        personality: settings?.personality ?? "balanced",
        customSystemPrompt: settings?.custom_system_prompt ?? "",
        conversationSystemPrompt: conv.system_prompt ?? "",
        thinkingLevel,
        useWebSearch,
        useRag,
        ragTopK: settings?.rag_top_k ?? 4,
        externalSearchContext,
        externalSources,
        attachedImage,
      },
      {
        onDelta: (text) => sendEvent("delta", { text }),
        onStatus: (status) => sendEvent("status", { status }),
        onSources: (sources) => sendEvent("sources", { sources }),
        onToolCalls: (tools) => sendEvent("tools", { tools }),
        onRagChunks: (chunks) => sendEvent("rag", { chunks }),
        onThinking: (summary) => sendEvent("thinking", { summary }),
      },
      controller.signal
    );

    const assistantMsgId = `msg_${crypto.randomUUID()}`;
    const assistantCreatedAt = Date.now();
    await execute(
      `INSERT INTO messages (id, conversation_id, role, content, model, thinking_summary, sources_json, tool_calls_json, rag_chunks_json, artifacts_json, created_at)
       VALUES (?, ?, 'assistant', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        assistantMsgId,
        convId,
        result.fullText || "(Stopped before output was completed.)",
        result.model,
        result.thinkingSummary || null,
        result.sources.length > 0 ? JSON.stringify(result.sources) : null,
        result.toolCalls.length > 0 ? JSON.stringify(result.toolCalls) : null,
        result.ragChunks.length > 0 ? JSON.stringify(result.ragChunks) : null,
        collectedArtifacts.length > 0 ? JSON.stringify(collectedArtifacts) : null,
        assistantCreatedAt,
      ]
    );
    await execute("UPDATE conversations SET updated_at = ? WHERE id = ?", [
      assistantCreatedAt,
      convId,
    ]);
    flushDatabase();
    void recordUsageEvent({
      userId,
      eventType: "chat_stream",
      model: result.model,
      status: controller.signal.aborted ? "aborted" : "ok",
      durationMs: Date.now() - turnStartedAt,
    });

    const smartSaved = await smartMemoryPromise;
    for (const m of smartSaved) {
      if (!memoriesSaved.some((x) => x.id === m.id)) memoriesSaved.push(m);
    }

    sendEvent("done", {
      conversationId: convId,
      assistantMessageId: assistantMsgId,
      title: generatedTitle ?? conv.title,
      sources: result.sources,
      toolCalls: result.toolCalls,
      ragChunks: result.ragChunks,
      artifacts: collectedArtifacts,
      thinkingSummary: result.thinkingSummary,
      memoriesSaved,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    void recordUsageEvent({
      userId,
      eventType: "chat_stream",
      model,
      status: "error",
      durationMs: 0,
    });
    sendEvent("error", { error: formatted.message });
  } finally {
    res.end();
  }
});

// ---------------------------------------------------------------------------
// Memory Routes
// ---------------------------------------------------------------------------
app.get("/api/memories", requireAuth, async (req, res, next) => {
  try {
    const memories = await listMemories((req as AuthedRequest).user!.id);
    res.json({ memories });
  } catch (err) {
    next(err);
  }
});

app.post("/api/memories", requireAuth, async (req, res, next) => {
  try {
    const category = typeof req.body?.category === "string" ? req.body.category : "preference";
    const content = typeof req.body?.content === "string" ? req.body.content : "";
    const memory = await createMemory((req as AuthedRequest).user!.id, category, content);
    res.status(201).json({ memory });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Could not save memory." });
  }
});

app.patch("/api/memories/:id", requireAuth, async (req, res, next) => {
  try {
    const memory = await updateMemory((req as AuthedRequest).user!.id, String(req.params.id), {
      content: req.body?.content,
      category: req.body?.category,
      is_active: req.body?.is_active,
    });
    if (!memory) {
      res.status(404).json({ error: "Memory not found." });
      return;
    }
    res.json({ memory });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/memories/:id", requireAuth, async (req, res, next) => {
  try {
    const ok = await deleteMemory((req as AuthedRequest).user!.id, String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: "Memory not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/memories", requireAuth, async (req, res, next) => {
  try {
    await clearAllMemories((req as AuthedRequest).user!.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Documents & RAG Routes
// ---------------------------------------------------------------------------
app.get("/api/documents", requireAuth, async (req, res, next) => {
  try {
    const documents = await listDocuments((req as AuthedRequest).user!.id);
    res.json({ documents });
  } catch (err) {
    next(err);
  }
});

app.post("/api/documents/upload", requireAuth, docUpload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "Please attach a document file (PDF, DOCX, TXT, MD)." });
      return;
    }
    const result = await ingestDocument(
      (req as AuthedRequest).user!.id,
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Failed to process uploaded document.",
    });
  }
});

app.get("/api/documents/:id/chunks", requireAuth, async (req, res, next) => {
  try {
    const chunks = await getDocumentChunks((req as AuthedRequest).user!.id, String(req.params.id));
    res.json({ chunks });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/documents/:id", requireAuth, async (req, res, next) => {
  try {
    const ok = await deleteDocument((req as AuthedRequest).user!.id, String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: "Document not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.post("/api/documents/search", requireAuth, async (req, res, next) => {
  try {
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    const topK = Number(req.body?.topK) || 4;
    if (!query) {
      res.status(400).json({ error: "Search query is required." });
      return;
    }
    const chunks = await retrieveRelevantChunks((req as AuthedRequest).user!.id, query, topK);
    res.json({ chunks });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Voice Assistant Routes (STT + TTS)
// ---------------------------------------------------------------------------
app.post("/api/voice/transcribe", requireAuth, audioUpload.single("audio"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No audio recording uploaded." });
      return;
    }
    const result = await transcribeAudioBuffer(req.file.buffer, req.file.mimetype);
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post("/api/voice/tts", requireAuth, async (req, res) => {
  try {
    const text = typeof req.body?.text === "string" ? req.body.text : "";
    const voice = typeof req.body?.voice === "string" ? req.body.voice : "Kore";
    if (!text.trim()) {
      res.status(400).json({ error: "Text is required for speech synthesis." });
      return;
    }
    const result = await synthesizeSpeech(text, voice);
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// ---------------------------------------------------------------------------
// 3D Model Studio, 2D Video Studio & Creations History Routes
// ---------------------------------------------------------------------------
app.get("/api/creations", requireAuth, async (req, res, next) => {
  try {
    const userId = (req as AuthedRequest).user!.id;
    const kind = typeof req.query?.kind === "string" ? req.query.kind : undefined;
    const category = typeof req.query?.category === "string" ? req.query.category : undefined;
    const creations = await listCreations(userId, kind, category);
    res.json({ creations });
  } catch (err) {
    next(err);
  }
});

app.get("/api/creations/:id", requireAuth, async (req, res, next) => {
  try {
    const creation = await getCreation((req as AuthedRequest).user!.id, String(req.params.id));
    if (!creation) {
      res.status(404).json({ error: "Creation not found." });
      return;
    }
    res.json({ creation });
  } catch (err) {
    next(err);
  }
});

app.get("/api/search-history", requireAuth, async (req, res, next) => {
  try {
    const scope = typeof req.query?.scope === "string" ? req.query.scope : undefined;
    const history = await listSearchHistory((req as AuthedRequest).user!.id, scope, 50);
    res.json({ history });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/search-history/:id", requireAuth, async (req, res, next) => {
  try {
    const ok = await deleteSearchHistoryItem(
      (req as AuthedRequest).user!.id,
      String(req.params.id)
    );
    if (!ok) {
      res.status(404).json({ error: "Search entry not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/search-history", requireAuth, async (req, res, next) => {
  try {
    const scope = typeof req.query?.scope === "string" ? req.query.scope : undefined;
    await clearSearchHistory((req as AuthedRequest).user!.id, scope);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

const maybeStudioMultipart: express.RequestHandler = (req, res, next) => {
  const ct = String(req.headers["content-type"] ?? "");
  if (ct.includes("multipart/form-data")) {
    studioUpload.array("files", 5)(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : "Invalid file upload." });
        return;
      }
      next();
    });
    return;
  }
  next();
};

app.post("/api/studio/3d", requireAuth, studioRateLimit, maybeStudioMultipart, async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const requirements = typeof req.body?.requirements === "string" ? req.body.requirements.trim() : "";
    const category = typeof req.body?.category === "string" ? req.body.category : "objects";
    const environment = typeof req.body?.environment === "string" ? req.body.environment : undefined;
    const sculptMode = req.body?.sculptMode === "custom" ? "custom" : "auto";
    const uploaded = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
    const attachments: StudioAttachment[] = uploaded.map((f) => ({
      originalname: f.originalname,
      mimetype: f.mimetype,
      buffer: f.buffer,
    }));

    if (prompt.length < 2 && requirements.length < 2 && attachments.length === 0) {
      res.status(400).json({ error: "Please describe the 3D model, enter requirements, or attach a reference photo/file." });
      return;
    }
    const result = await generate3DModel((req as AuthedRequest).user!.id, prompt, category, {
      sculptMode,
      requirements,
      environment,
      attachments,
    });
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to generate 3D model.",
    });
  }
});

app.post("/api/studio/3d-video", requireAuth, studioRateLimit, maybeStudioMultipart, async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const requirements = typeof req.body?.requirements === "string" ? req.body.requirements.trim() : "";
    const category = typeof req.body?.category === "string" ? req.body.category : "showcase";
    const environment = typeof req.body?.environment === "string" ? req.body.environment : undefined;
    const aspectRatio =
      req.body?.aspectRatio === "9:16" || req.body?.aspectRatio === "1:1"
        ? req.body.aspectRatio
        : "16:9";
    const uploaded = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
    const attachments: StudioAttachment[] = uploaded.map((f) => ({
      originalname: f.originalname,
      mimetype: f.mimetype,
      buffer: f.buffer,
    }));

    if (prompt.length < 2 && requirements.length < 2 && attachments.length === 0) {
      res.status(400).json({ error: "Please describe the 3D video or attach a reference photo/file." });
      return;
    }
    const result = await generate3DVideo(
      (req as AuthedRequest).user!.id,
      prompt,
      category,
      aspectRatio,
      { requirements, environment, attachments }
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to generate 3D video.",
    });
  }
});

app.post("/api/studio/2d-video", requireAuth, async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const category = typeof req.body?.category === "string" ? req.body.category : "explainer";
    const aspectRatio =
      req.body?.aspectRatio === "9:16" || req.body?.aspectRatio === "1:1"
        ? req.body.aspectRatio
        : "16:9";
    if (prompt.length < 2) {
      res.status(400).json({ error: "Please describe the video you want to create." });
      return;
    }
    const result = await generate2DVideo(
      (req as AuthedRequest).user!.id,
      prompt,
      category,
      aspectRatio
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to generate video.",
    });
  }
});

app.post("/api/creations", requireAuth, async (req, res) => {
  try {
    const kind = req.body?.kind === "3d_image" ? "3d_image" : "3d_model";
    const category = typeof req.body?.category === "string" ? req.body.category : "architecture_builder";
    const title = typeof req.body?.title === "string" ? req.body.title : "Saved Creation";
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt : "";
    const specJson =
      typeof req.body?.spec_json === "string"
        ? req.body.spec_json
        : JSON.stringify(req.body?.spec ?? {});
    const creation = await saveCustomCreation((req as AuthedRequest).user!.id, {
      kind,
      category,
      title,
      prompt,
      specJson,
    });
    if (kind === "3d_model") {
      await recordSearchHistory((req as AuthedRequest).user!.id, {
        scope: category === "architecture_builder" ? "architecture" : "3d_model",
        query: title || prompt,
        category,
        creationId: creation.id,
      });
    }
    flushDatabase();
    res.status(201).json({ creation });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : "Could not save creation.",
    });
  }
});

app.post("/api/studio/college-project", requireAuth, async (req, res) => {
  try {
    const topic = typeof req.body?.topic === "string" ? req.body.topic.trim() : "";
    const track = typeof req.body?.track === "string" ? req.body.track : "cs_ai";
    const level = typeof req.body?.level === "string" ? req.body.level : "major";
    if (topic.length < 3) {
      res.status(400).json({ error: "Please enter a college project topic (at least 3 characters)." });
      return;
    }
    const result = await generateCollegeProject(
      (req as AuthedRequest).user!.id,
      topic,
      track,
      level
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to build college project pack.",
    });
  }
});

app.post("/api/studio/vector-concept", requireAuth, async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const style = typeof req.body?.style === "string" ? req.body.style.trim().slice(0, 80) : "Minimalist Geometric Logo";
    const aspectRatio =
      req.body?.aspectRatio === "16:9" ||
      req.body?.aspectRatio === "4:3" ||
      req.body?.aspectRatio === "9:16"
        ? req.body.aspectRatio
        : "1:1";
    if (prompt.length < 2) {
      res.status(400).json({ error: "Please enter a visual concept prompt." });
      return;
    }
    const result = await generateVectorConcept(prompt, style, aspectRatio);
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post("/api/agent/run", requireAuth, agentRateLimit, async (req, res) => {
  try {
    const goal = typeof req.body?.goal === "string" ? req.body.goal.trim() : "";
    if (goal.length < 3) {
      res.status(400).json({ error: "Please enter a goal for the AI agent (at least 3 characters)." });
      return;
    }
    const result = await runAgentTask((req as AuthedRequest).user!.id, goal);
    res.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.patch("/api/creations/:id", requireAuth, async (req, res, next) => {
  try {
    const updated = await updateCreation((req as AuthedRequest).user!.id, String(req.params.id), {
      title: req.body?.title,
      category: req.body?.category,
    });
    if (!updated) {
      res.status(404).json({ error: "Creation not found." });
      return;
    }
    res.json({ creation: updated });
  } catch (err) {
    next(err);
  }
});

app.delete("/api/creations/:id", requireAuth, async (req, res, next) => {
  try {
    const ok = await deleteCreation((req as AuthedRequest).user!.id, String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: "Creation not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Export all user chats cleanly as JSON
app.get("/api/export", requireAuth, async (req, res, next) => {
  try {
    const userId = (req as AuthedRequest).user!.id;
    const conversations = await queryAll(
      "SELECT * FROM conversations WHERE user_id = ? ORDER BY updated_at DESC",
      [userId]
    );
    const exportData = [];
    for (const c of conversations) {
      const convId = String((c as Record<string, unknown>).id);
      const messages = await queryAll(
        "SELECT role, content, model, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
        [convId]
      );
      exportData.push({ ...c, messages });
    }
    const memories = await listMemories(userId);
    res.setHeader("Content-Disposition", 'attachment; filename="orbis-ai-export.json"');
    res.json({ exported_at: new Date().toISOString(), conversations: exportData, memories });
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Authenticated Generated File Downloads, Async Jobs & Usage Summary
// ---------------------------------------------------------------------------
app.get("/api/files/:id/download", requireAuth, async (req, res, next) => {
  try {
    const file = await getGeneratedFileForUser(
      (req as AuthedRequest).user!.id,
      String(req.params.id)
    );
    if (!file) {
      res.status(404).json({ error: "Generated file not found." });
      return;
    }
    const safeHeaderName = file.filename.replace(/[\r\n"]/g, "_");
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${safeHeaderName}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(file.buffer);
  } catch (err) {
    next(err);
  }
});

app.get("/api/jobs/:id", requireAuth, async (req, res, next) => {
  try {
    const job = await queryOne(
      `SELECT id, kind, status, progress_label, result_json, error_message, created_at, updated_at
       FROM jobs WHERE id = ? AND user_id = ?`,
      [String(req.params.id), (req as AuthedRequest).user!.id]
    );
    if (!job) {
      res.status(404).json({ error: "Job not found." });
      return;
    }
    res.json({ job });
  } catch (err) {
    next(err);
  }
});

app.get("/api/usage/summary", requireAuth, async (req, res, next) => {
  try {
    const summary = await getUserUsageSummary((req as AuthedRequest).user!.id);
    res.json(summary);
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Brave Search API Routes (Web, Images, News, Products, Local, Answers, Suggest, Spellcheck)
// ---------------------------------------------------------------------------
app.get("/api/search/status", requireAuth, (_req, res) => {
  res.json({
    provider: "Brave Search API",
    configured: isBraveSearchConfigured(),
    capabilities: getBraveCapabilities(),
  });
});

app.post("/api/search", requireAuth, searchRateLimit, async (req, res) => {
  try {
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    const rawVertical = typeof req.body?.vertical === "string" ? req.body.vertical : "web";
    const allowed: SearchVertical[] = ["web", "images", "news", "products", "local"];
    const vertical: SearchVertical = allowed.includes(rawVertical as SearchVertical)
      ? (rawVertical as SearchVertical)
      : "web";
    const page = Number(req.body?.page) || 1;
    const count = Number(req.body?.count) || (vertical === "images" ? 20 : 6);
    const country = typeof req.body?.country === "string" ? req.body.country.slice(0, 4).toUpperCase() : "IN";
    const searchLang = typeof req.body?.searchLang === "string" ? req.body.searchLang.slice(0, 8) : "en";

    const results = await runBraveSearch({
      userId: (req as AuthedRequest).user!.id,
      query,
      vertical,
      page,
      count,
      country,
      searchLang,
    });
    res.json(results);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Brave Search request failed.",
    });
  }
});

app.post("/api/search/suggest", requireAuth, suggestRateLimit, async (req, res) => {
  try {
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    const country = typeof req.body?.country === "string" ? req.body.country.slice(0, 4).toUpperCase() : "IN";
    const count = Number(req.body?.count) || 6;
    const results = await runBraveSuggest({
      userId: (req as AuthedRequest).user!.id,
      query,
      country,
      count,
    });
    res.json(results);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Brave Suggest request failed.",
    });
  }
});

app.post("/api/search/spellcheck", requireAuth, searchRateLimit, async (req, res) => {
  try {
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    const country = typeof req.body?.country === "string" ? req.body.country.slice(0, 4).toUpperCase() : "IN";
    const results = await runBraveSpellcheck({
      userId: (req as AuthedRequest).user!.id,
      query,
      country,
    });
    res.json(results);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : "Brave Spellcheck request failed.",
    });
  }
});

// Centralized error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error("Server error:", err);
    if (res.headersSent) return;
    res.status(500).json({
      error: err instanceof Error ? err.message : "An internal server error occurred.",
    });
  }
);

async function startServer(): Promise<void> {
  await getDb();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Orbis AI server running on http://localhost:${PORT}`);
  });

  const gracefulShutdown = () => {
    try {
      flushDatabase();
    } catch {
      // ignore flush errors on exit
    }
    server.close(() => process.exit(0));
  };

  process.on("SIGTERM", gracefulShutdown);
  process.on("SIGINT", gracefulShutdown);
}

startServer().catch((err) => {
  console.error("Failed to start Orbis AI server:", err);
  process.exit(1);
});
