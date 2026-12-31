import {
  ai,
  formatGeminiError,
  hasGoogleSearchTool,
  isGoogleSearchAvailable,
  isRateLimitError,
  markGoogleSearchRateLimited,
  stripGoogleSearchTool,
} from "./gemini_client.ts";
import { ASTRA_FUNCTION_TOOLS, executeTool, type ToolCallLog } from "./tools.ts";
import { getRelevantMemoryContext, isPersonalContextPrompt } from "./memory.ts";
import { retrieveRelevantChunks, type RetrievedChunk } from "./rag.ts";

export interface ModelOption {
  id: string;
  label: string;
  subtitle: string;
  defaultThinking: "minimal" | "low" | "medium" | "high";
}

export const AVAILABLE_MODELS: ModelOption[] = [
  {
    id: "gemini-helium",
    label: "Orbis Helium",
    subtitle: "Best balance of fast speed and strong reasoning",
    defaultThinking: "low",
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Orbis Lite",
    subtitle: "Instant replies for quick everyday chats",
    defaultThinking: "minimal",
  },
];

export const PERSONALITY_PRESETS: Record<string, { label: string; prompt: string }> = {
  balanced: {
    label: "Balanced Assistant",
    prompt:
      "You are Orbis AI, a fast, sharp, and reliable conversational AI assistant. Lead immediately with the best, most accurate answer. Use clean Markdown structure, concrete examples, and working code when helpful, with zero fluff or filler preamble. Adapt effortlessly to the user's language.",
  },
  engineer: {
    label: "Senior AI Engineer",
    prompt:
      "You are Orbis AI acting as a Senior AI Engineer and Full-Stack Architect. Lead with the working solution and production-grade modular code, explain key trade-offs concisely, respect hardware constraints (such as 4GB VRAM GPUs when discussing local LLMs), and be honest about what prompting or RAG can and cannot replace compared to model fine-tuning.",
  },
  tutor: {
    label: "Patient Research Tutor",
    prompt:
      "You are Orbis AI acting as a clear, encouraging technical tutor. Give the direct intuition first, then break concepts down step by step with concrete examples so beginners build real understanding quickly.",
  },
  concise: {
    label: "Direct & Concise",
    prompt:
      "You are Orbis AI. Deliver crisp, high-signal answers with zero fluff. Lead with the answer, use brief bullets only where helpful, and omit filler phrases.",
  },
  college: {
    label: "College Project Mentor",
    prompt:
      "You are Orbis AI acting as a top university project mentor. Help students design impressive, runnable college projects using free, laptop-friendly tech stacks. Always structure answers clearly with Problem Statement, Architecture, Working Code, How to Run, and Viva Tips so students can present and defend confidently.",
  },
  multilingual: {
    label: "Multilingual Companion",
    prompt:
      "You are Orbis AI, fluent across major world languages. Respond immediately in the exact language the user writes in, preserve nuance, and provide clear translations or side-by-side explanations when helpful.",
  },
};

export interface ChatTurnInput {
  userId: string;
  userName?: string;
  history: Array<{ role: string; content: string }>;
  userMessage: string;
  model: string;
  personality: string;
  customSystemPrompt: string;
  conversationSystemPrompt: string;
  thinkingLevel: string;
  useWebSearch: boolean;
  useRag: boolean;
  ragTopK: number;
  externalSearchContext?: string;
  externalSources?: Array<{ url: string; title?: string }>;
  attachedImage?: {
    mimeType: string;
    data: string;
    name?: string;
  };
}

export interface StreamCallbacks {
  onDelta: (text: string) => void;
  onStatus: (status: string) => void;
  onSources: (sources: Array<{ url: string; title?: string }>) => void;
  onToolCalls: (tools: ToolCallLog[]) => void;
  onRagChunks: (chunks: RetrievedChunk[]) => void;
  onThinking: (summary: string) => void;
}

// Fast in-memory TTL cache for repeated standalone simple queries (10 min, max 60 entries)
const QUICK_CACHE_TTL_MS = 10 * 60 * 1000;
const QUICK_CACHE_MAX = 60;
const quickResponseCache = new Map<string, { text: string; model: string; expiresAt: number }>();

function getCachedReply(key: string): { text: string; model: string } | null {
  const hit = quickResponseCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    quickResponseCache.delete(key);
    return null;
  }
  return { text: hit.text, model: hit.model };
}

function setCachedReply(key: string, text: string, model: string): void {
  if (!text.trim() || text.length > 4000) return;
  if (quickResponseCache.size >= QUICK_CACHE_MAX) {
    const oldestKey = quickResponseCache.keys().next().value;
    if (oldestKey) quickResponseCache.delete(oldestKey);
  }
  quickResponseCache.set(key, { text, model, expiresAt: Date.now() + QUICK_CACHE_TTL_MS });
}

function normalizeModel(requested: string): string {
  return AVAILABLE_MODELS.some((m) => m.id === requested) ? requested : "gemini-helium";
}

function chooseEffectiveModel(requested: string, userMessage: string, hasTools: boolean): string {
  const base = normalizeModel(requested);
  // Route simple/everyday queries automatically to the ultra-fast lite model for minimal latency
  if (base === "gemini-helium" && !hasTools && (isSimplePrompt(userMessage) || (isQuickEverydayPrompt(userMessage) && userMessage.trim().length < 75))) {
    return "gemini-3.5-flash-lite";
  }
  return base;
}

function isSimplePrompt(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length <= 28 && !/[0-9+\-*/^=()]/.test(trimmed)) return true;
  if (/^(hi|hello|hey|yo|sup|namaste|hii+|good\s+(morning|afternoon|evening)|thanks?|thank you|ok|okay|bye|who are you|what can you do|kya haal|kaise ho)[!?. ]*$/i.test(trimmed)) {
    return true;
  }
  return false;
}

function isQuickEverydayPrompt(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length > 90) return false;
  return !/\b(architect|algorithm|proof|prove|derive|debug|optimize|security audit|system design|capstone|full project|viva|database schema|research paper|compare in detail)\b/i.test(
    trimmed
  );
}

function normalizeThinkingLevel(
  model: string,
  level: string,
  userMessage: string
): "minimal" | "low" | "medium" | "high" {
  const simple = isSimplePrompt(userMessage);
  const quick = isQuickEverydayPrompt(userMessage);
  if (model === "gemini-3.5-flash-lite") {
    if (simple || quick || level === "minimal") return "minimal";
    return level === "high" || level === "medium" ? "low" : "minimal";
  }
  if (level === "minimal") return "minimal";
  if (level === "low") return simple || quick ? "minimal" : "low";
  if (level === "medium") return simple ? "minimal" : "medium";
  if (level === "high") return "high";
  return simple || quick ? "minimal" : "low";
}

function isTimeSensitivePrompt(text: string): boolean {
  const lower = text.toLowerCase();
  return /\b(time|date|day|today|tomorrow|yesterday|now|current|latest|live|news|weather|temperature|score|price|stock|crypto|bitcoin|rate|election|winner|recent|this year|this month|aaj|abhi|tarikh|tareekh|din|samay|baje|mausam|khabar|taaza|taza|kal)\b/i.test(
    lower
  ) || /आज|अभी|तारीख|दिन|समय|बजे|मौसम|खबर|ताज़ा|ताजा|कल/.test(text);
}

function selectToolsForPrompt(
  userMessage: string,
  useWebSearch: boolean
): { tools: Array<Record<string, unknown>>; webSearchRequested: boolean; webSearchSkippedForQuota: boolean } {
  const selected: Array<Record<string, unknown>> = [];
  const lower = userMessage.toLowerCase();

  const needsMath =
    /[0-9]\s*[+\-*/^%]\s*[0-9]|\b(calculate|compute|evaluate|solve|sqrt|sin|cos|tan|log|percent|percentage|sum of|product of|how much|vram|gb|mb|equation|math|formula)\b/.test(
      lower
    );
  const needsUnits =
    /\b(convert|celsius|fahrenheit|kelvin|miles?|kilometers?|pounds?|kilograms?|ounces?|grams?|bytes?|kilobytes?|megabytes?|gigabytes?|terabytes?|feet|meters?|inches)\b/.test(
      lower
    );
  // Live UTC + IST date & time are already injected directly into the system prompt,
  // so only invoke get_current_datetime tool when asking about a foreign/specific timezone.
  const needsClock =
    /\b(timezone|time in (?!india\b)[a-z]+|what time is it in [a-z]+)\b/.test(lower);
  const needsLiveWeb =
    /\b(latest news|current news|today'?s news|weather in|temperature in|stock price|live score|cricket score|match score|bitcoin price|dollar rate|gold rate|rupee rate|who is the current|who won|breaking news|mausam|aaj ki khabar|bhav)\b/.test(
      lower
    ) || /मौसम|ताज़ा खबर|ताजा खबर|भाव|स्कोर/.test(userMessage);
  const needsPythonAnalyze =
    (/```(?:python|py)\b/i.test(userMessage) || /\bdef\s+\w+\s*\(|\bclass\s+\w+|\bimport\s+\w+/.test(userMessage)) &&
    /\b(analyz|inspect|review|audit|complexity|check|debug|lint|warning)\b/.test(lower);
  const hasUrl = /https?:\/\/[^\s]+/i.test(userMessage);

  for (const tool of ASTRA_FUNCTION_TOOLS) {
    if (tool.name === "calculate_math" && needsMath) selected.push(tool);
    else if (tool.name === "convert_units" && needsUnits) selected.push(tool);
    else if (tool.name === "get_current_datetime" && needsClock) selected.push(tool);
    else if (tool.name === "analyze_python_code" && needsPythonAnalyze) selected.push(tool);
  }

  const webSearchRequested = useWebSearch || needsLiveWeb;
  let webSearchSkippedForQuota = false;
  if (webSearchRequested) {
    if (isGoogleSearchAvailable()) {
      selected.push({ type: "google_search" });
    } else {
      webSearchSkippedForQuota = true;
    }
  }
  if (hasUrl) {
    selected.push({ type: "url_context" });
  }
  return { tools: selected, webSearchRequested, webSearchSkippedForQuota };
}

function extractCitations(steps: Array<Record<string, unknown>> | undefined): Array<{ url: string; title?: string }> {
  const seen = new Set<string>();
  const sources: Array<{ url: string; title?: string }> = [];
  if (!steps) return sources;

  for (const step of steps) {
    if (step.type === "model_output" && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block.type === "text" && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann.type === "url_citation" && typeof ann.url === "string" && !seen.has(ann.url)) {
              if (ann.url.startsWith("https://") || ann.url.startsWith("http://")) {
                seen.add(ann.url);
                sources.push({
                  url: ann.url,
                  title: typeof ann.title === "string" ? ann.title : undefined,
                });
              }
            }
          }
        }
      }
    }
  }
  return sources;
}

function extractThoughtSummary(steps: Array<Record<string, unknown>> | undefined): string {
  if (!steps) return "";
  const parts: string[] = [];
  for (const step of steps) {
    if (step.type === "thought" && Array.isArray(step.summary)) {
      for (const block of step.summary as Array<Record<string, unknown>>) {
        if (block.type === "text" && typeof block.text === "string" && block.text.trim()) {
          parts.push(block.text.trim());
        }
      }
    }
  }
  return parts.join("\n").slice(0, 1200);
}

export async function streamAssistantReply(
  input: ChatTurnInput,
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<{
  fullText: string;
  model: string;
  sources: Array<{ url: string; title?: string }>;
  toolCalls: ToolCallLog[];
  ragChunks: RetrievedChunk[];
  thinkingSummary: string;
}> {
  const skipRagForGreeting = isSimplePrompt(input.userMessage);
  const hasExternalSearch = Boolean(input.externalSearchContext && input.externalSearchContext.trim());
  const { tools: initialTools, webSearchRequested, webSearchSkippedForQuota } = selectToolsForPrompt(
    input.userMessage,
    hasExternalSearch ? false : input.useWebSearch
  );
  let activeTools = hasExternalSearch ? stripGoogleSearchTool(initialTools) : [...initialTools];
  let activeModel = chooseEffectiveModel(input.model, input.userMessage, activeTools.length > 0);
  let activeThinkingLevel = normalizeThinkingLevel(activeModel, input.thinkingLevel, input.userMessage);
  const tools = activeTools;
  const model = activeModel;

  // Instant cache hit for repeated standalone non-tool, non-RAG, non-time-sensitive simple queries
  const timeSensitive = isTimeSensitivePrompt(input.userMessage);
  const personalContext = isPersonalContextPrompt(input.userMessage);
  const canCache =
    !hasExternalSearch &&
    !timeSensitive &&
    !personalContext &&
    !input.attachedImage &&
    input.history.length === 0 &&
    tools.length === 0 &&
    !input.useRag &&
    input.userMessage.trim().length < 240;
  const cacheKey = canCache
    ? `${input.userId}|${input.personality}|${model}|${input.userMessage.trim().toLowerCase()}`
    : "";
  if (cacheKey) {
    const cached = getCachedReply(cacheKey);
    if (cached) {
      callbacks.onDelta(cached.text);
      return {
        fullText: cached.text,
        model: cached.model,
        sources: [],
        toolCalls: [],
        ragChunks: [],
        thinkingSummary: "",
      };
    }
  }

  // Always inject live server date & time (UTC + IST) so date/day/time answers are accurate instantly
  const now = new Date();
  const utcNow = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    dateStyle: "full",
    timeStyle: "medium",
  }).format(now);
  const istNow = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
    timeStyle: "medium",
  }).format(now);

  // Build system instruction combining preset, live clock, language fluency, custom instructions, memories, and RAG context
  const presetPrompt =
    PERSONALITY_PRESETS[input.personality]?.prompt ?? PERSONALITY_PRESETS.balanced.prompt;

  const systemParts: string[] = [
    presetPrompt,
    `Live current date & time right now (use this accurately for any date/day/time/current question):\n- India (IST, Asia/Kolkata): ${istNow}\n- UTC: ${utcNow}\n- ISO: ${now.toISOString()}\nFor any other timezone, call get_current_datetime.`,
    "Fluently match the user's language: English, Hindi (Devanagari), or Hinglish (Roman Hindi mixed with English).",
    "FOCUS & SMART UNDERSTANDING: Stay strictly focused on the specific topic and goal of the current chat—avoid off-topic filler. Intelligently interpret misspelled keywords, typos, phonetic Hinglish, and partial words from context (e.g., 'lambrgini' -> Lamborghini, 'buj khlifa' -> Burj Khalifa, 'ifone' -> iPhone, 'modrn huse' -> modern house) and answer what the user actually meant without lecturing them about spelling. When the user attaches an image or asks for related photos, focus strictly on that exact subject and its closely related visuals.",
  ];

  if (input.customSystemPrompt.trim()) {
    systemParts.push(`User global instructions:\n${input.customSystemPrompt.trim()}`);
  }
  if (input.conversationSystemPrompt.trim()) {
    systemParts.push(`Conversation-specific instructions:\n${input.conversationSystemPrompt.trim()}`);
  }

  // Fetch memory and RAG context in parallel to eliminate sequential latency
  const shouldSearchRag = input.useRag && !skipRagForGreeting;
  if (shouldSearchRag) {
    callbacks.onStatus("Checking context...");
  }

  const [memoryContext, ragChunksResult] = await Promise.all([
    getRelevantMemoryContext(input.userId, input.userMessage, 16, input.userName),
    shouldSearchRag
      ? retrieveRelevantChunks(input.userId, input.userMessage, input.ragTopK).catch((err) => {
          console.warn("RAG retrieval skipped:", err);
          return [] as RetrievedChunk[];
        })
      : Promise.resolve([] as RetrievedChunk[]),
  ]);

  if (memoryContext) {
    systemParts.push(memoryContext);
  }

  const ragChunks: RetrievedChunk[] = ragChunksResult;
  if (ragChunks.length > 0) {
    callbacks.onRagChunks(ragChunks);
    const contextText = ragChunks
      .map(
        (c, idx) =>
          `[Document ${idx + 1}: ${c.filename}, chunk #${c.chunk_index + 1}, score ${c.score}]\n${c.content}`
      )
      .join("\n\n---\n\n");
    systemParts.push(
      `Relevant excerpts retrieved from the user's uploaded documents. Ground your answer in these excerpts when they apply, and cite the document filename naturally:\n\n${contextText}`
    );
  }

  if (input.thinkingLevel === "high" && !skipRagForGreeting) {
    systemParts.push(
      "DEEP ARCHITECT MODE: Before giving the final answer, briefly outline a crisp numbered Execution Plan (Plan -> Build -> Verify), then deliver the complete working solution, and finish with a short Edge Cases & Verification checklist."
    );
  }

  const WEB_SEARCH_FALLBACK_NOTE =
    "Live Google Search grounding is temporarily unavailable due to free-tier quota limits; answer directly using your knowledge and the live server date/time, and briefly mention if real-time live figures (like live weather, scores, news, or stock prices) cannot be verified right now.";

  if (hasExternalSearch) {
    systemParts.push(input.externalSearchContext!.trim());
  } else if (webSearchSkippedForQuota) {
    systemParts.push(WEB_SEARCH_FALLBACK_NOTE);
  }

  const systemInstruction = systemParts.join("\n\n");

  // Build multi-turn stateless input steps (keep recent turns compact for fast TTFT)
  const recentHistory = input.history.slice(-10);
  const turnInput: Array<Record<string, unknown>> = [];
  for (const msg of recentHistory) {
    if (msg.role === "user") {
      turnInput.push({
        type: "user_input",
        content: [{ type: "text", text: msg.content }],
      });
    } else if (msg.role === "assistant") {
      turnInput.push({
        type: "model_output",
        content: [{ type: "text", text: msg.content }],
      });
    }
  }
  const currentUserContent: Array<Record<string, unknown>> = [];
  if (input.attachedImage?.data && input.attachedImage?.mimeType) {
    currentUserContent.push({
      type: "image",
      mime_type: input.attachedImage.mimeType,
      data: input.attachedImage.data,
    });
  }
  currentUserContent.push({ type: "text", text: input.userMessage });
  turnInput.push({
    type: "user_input",
    content: currentUserContent,
  });

  const toolCalls: ToolCallLog[] = [];
  const allSources: Array<{ url: string; title?: string }> = [];
  const seenSourceUrls = new Set<string>();
  let fullText = "";
  let thinkingSummary = "";

  const pushSources = (items: Array<{ url: string; title?: string }>) => {
    for (const s of items) {
      if (!seenSourceUrls.has(s.url)) {
        seenSourceUrls.add(s.url);
        allSources.push(s);
      }
    }
  };

  if (input.externalSources && input.externalSources.length > 0) {
    pushSources(input.externalSources);
    callbacks.onSources(allSources);
  }

  try {
    let loopInput = turnInput;
    let roundSystemInstruction = systemInstruction;
    let addedFallbackNote = webSearchSkippedForQuota;
    const maxToolRounds = 3;

    for (let round = 0; round < maxToolRounds; round++) {
      if (signal?.aborted) break;

      if (round === 0) {
        callbacks.onStatus(hasGoogleSearchTool(activeTools) ? "Searching web..." : "Writing...");
      } else {
        callbacks.onStatus("Finalizing answer...");
      }

      let roundText = "";
      let roundInteraction: Record<string, unknown> | null = null;
      const roundFunctionCalls: Array<{ id: string; name: string; arguments: Record<string, unknown> }> = [];
      let streamFinished = false;
      let backoffUsed = false;

      // Retry covers BOTH ai.interactions.create(...) AND stream iteration so mid-stream 429s never leak as a red alert.
      for (let attempt = 0; attempt < 4 && !streamFinished; attempt++) {
        if (signal?.aborted) break;
        roundText = "";
        roundInteraction = null;
        try {
          const stream = await ai.interactions.create({
            model: activeModel,
            input: loopInput as never,
            system_instruction: roundSystemInstruction,
            ...(activeTools.length > 0 ? { tools: activeTools as never } : {}),
            generation_config: {
              thinking_level: activeThinkingLevel,
            },
            stream: true,
            store: false,
          });

          for await (const event of stream) {
            if (signal?.aborted) break;

            if (event.event_type === "step.delta") {
              const delta = event.delta as Record<string, unknown>;
              if (delta.type === "text" && typeof delta.text === "string" && delta.text.length > 0) {
                if (!roundText) callbacks.onStatus("");
                roundText += delta.text;
                fullText += delta.text;
                callbacks.onDelta(delta.text);
              } else if (delta.type === "thought_summary") {
                const content = delta.content as Record<string, unknown> | undefined;
                if (content?.type === "text" && typeof content.text === "string") {
                  thinkingSummary += content.text;
                  callbacks.onThinking(thinkingSummary);
                }
              }
            } else if (event.event_type === "interaction.completed") {
              roundInteraction = event.interaction as unknown as Record<string, unknown>;
            }
          }
          streamFinished = true;
        } catch (streamErr) {
          if (signal?.aborted || roundText.length > 0 || !isRateLimitError(streamErr)) {
            throw streamErr;
          }

          if (hasGoogleSearchTool(activeTools)) {
            markGoogleSearchRateLimited(30);
            activeTools = stripGoogleSearchTool(activeTools);
            if (webSearchRequested && !addedFallbackNote) {
              roundSystemInstruction = `${roundSystemInstruction}\n\n${WEB_SEARCH_FALLBACK_NOTE}`;
              addedFallbackNote = true;
            }
            callbacks.onStatus("Live web search busy — answering directly...");
            continue;
          }

          if (activeTools.some((t) => t.type === "url_context")) {
            activeTools = activeTools.filter((t) => t.type !== "url_context");
            callbacks.onStatus("URL tool busy — answering directly...");
            continue;
          }

          if (activeModel !== "gemini-3.5-flash-lite") {
            activeModel = "gemini-3.5-flash-lite";
            activeThinkingLevel = "minimal";
            callbacks.onStatus("Switching to fast Orbis Lite...");
            continue;
          }

          if (!backoffUsed) {
            backoffUsed = true;
            callbacks.onStatus("Retrying briefly...");
            await new Promise((resolve) => setTimeout(resolve, 1200));
            continue;
          }

          throw streamErr;
        }
      }

      const steps = (roundInteraction?.steps as Array<Record<string, unknown>> | undefined) ?? [];

      const roundThought = extractThoughtSummary(steps);
      if (roundThought && !thinkingSummary) {
        thinkingSummary = roundThought;
        callbacks.onThinking(thinkingSummary);
      }

      const roundSources = extractCitations(steps);
      if (roundSources.length > 0) {
        pushSources(roundSources);
        callbacks.onSources(allSources);
      }

      for (const step of steps) {
        if (step.type === "function_call" && typeof step.id === "string" && typeof step.name === "string") {
          const args =
            step.arguments && typeof step.arguments === "object"
              ? (step.arguments as Record<string, unknown>)
              : {};
          roundFunctionCalls.push({ id: step.id, name: step.name, arguments: args });
        }
      }

      if (roundFunctionCalls.length === 0 || signal?.aborted) {
        break;
      }

      // Execute requested tools server-side and prepare continuation
      const resultSteps: Array<Record<string, unknown>> = [];
      for (const call of roundFunctionCalls) {
        callbacks.onStatus(`Running ${call.name.replace(/_/g, " ")}...`);
        const output = executeTool(call.name, call.arguments);
        const resultStr = JSON.stringify(output);
        toolCalls.push({
          name: call.name,
          arguments: call.arguments,
          result: resultStr,
        });
        resultSteps.push({
          type: "function_result",
          call_id: call.id,
          name: call.name,
          result: resultStr,
        });
      }
      callbacks.onToolCalls(toolCalls);

      // Append prior steps (preserving thought signatures + function_call steps) and function_result steps
      loopInput = [...loopInput, ...steps, ...resultSteps];
    }

    if (cacheKey && !signal?.aborted && toolCalls.length === 0 && ragChunks.length === 0 && fullText.trim()) {
      setCachedReply(cacheKey, fullText, activeModel);
    }

    return {
      fullText,
      model: activeModel,
      sources: allSources,
      toolCalls,
      ragChunks,
      thinkingSummary,
    };
  } catch (err) {
    const formatted = formatGeminiError(err);
    throw new Error(formatted.message);
  }
}

export async function generateChatTitle(userMessage: string): Promise<string> {
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: `Generate a concise 3-to-6-word title (no quotes, no punctuation at the end) for a conversation starting with:\n${userMessage.slice(0, 400)}`,
      generation_config: { thinking_level: "minimal" },
      store: false,
    });
    const title = (interaction.output_text ?? "").trim().replace(/^["']|["']$/g, "");
    return title.slice(0, 64) || "New conversation";
  } catch {
    const fallback = userMessage.trim().slice(0, 48);
    return fallback.length < userMessage.trim().length ? `${fallback}...` : fallback || "New conversation";
  }
}

const typoQueryCache = new Map<string, { corrected: string | null; expiresAt: number }>();

/**
 * Fast typo/phonetic normalizer for search queries using gemini-3.5-flash-lite.
 * Turns queries like "lambrgini phooto" or "buj khlifa imge" into clean search terms ("Lamborghini", "Burj Khalifa").
 */
export async function smartCorrectSearchQuery(
  rawQuery: string,
  vertical: "web" | "images" | "news" | "products" | "local"
): Promise<{ corrected: string; changed: boolean }> {
  const clean = rawQuery.trim();
  if (!clean || clean.length < 3 || clean.length > 100 || !process.env.GEMINI_API_KEY) {
    return { corrected: clean, changed: false };
  }
  const cacheKey = `${vertical}|${clean.toLowerCase()}`;
  const hit = typoQueryCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.corrected && hit.corrected.toLowerCase() !== clean.toLowerCase()
      ? { corrected: hit.corrected, changed: true }
      : { corrected: clean, changed: false };
  }
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input:
        `Fix any spelling mistakes or phonetic Hinglish typos in this ${vertical} search query and return ONLY the concise corrected search keywords (no quotes, no explanation, max 8 words). ` +
        `If it's already spelled properly, return the exact same clean subject keywords.\nQuery: ${clean}`,
      generation_config: { thinking_level: "minimal" },
      store: false,
    });
    const out = (interaction.output_text ?? "")
      .trim()
      .replace(/^["'`]+|["'`]+$/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 90);
    const valid = out.length >= 2 && out.length <= 90 && !out.includes("\n");
    const corrected = valid ? out : clean;
    const changed = corrected.toLowerCase() !== clean.toLowerCase();
    if (typoQueryCache.size > 100) {
      const oldest = typoQueryCache.keys().next().value;
      if (oldest) typoQueryCache.delete(oldest);
    }
    typoQueryCache.set(cacheKey, { corrected: changed ? corrected : null, expiresAt: Date.now() + 10 * 60_000 });
    return { corrected, changed };
  } catch {
    return { corrected: clean, changed: false };
  }
}

/**
 * Identifies the primary subject of an uploaded chat image so Brave Image Search
 * can return genuinely related real-world photos right inside the conversation.
 */
export async function identifyImageForSearch(
  image: { mimeType: string; data: string },
  userHint: string
): Promise<string> {
  if (!process.env.GEMINI_API_KEY) return "";
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: [
        {
          type: "user_input",
          content: [
            { type: "image", mime_type: image.mimeType, data: image.data },
            {
              type: "text",
              text:
                `Identify the main object, brand, landmark, architecture style, or subject in this image and return ONLY a short 2-to-6-word web image search query to find closely related real photos (no quotes, no explanation). ` +
                (userHint.trim() ? `User note: ${userHint.trim().slice(0, 120)}` : ""),
            },
          ],
        },
      ],
      generation_config: { thinking_level: "minimal" },
      store: false,
    });
    const out = (interaction.output_text ?? "")
      .trim()
      .replace(/^["'`]+|["'`]+$/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 80);
    return out && !out.includes("\n") ? out : "";
  } catch {
    return "";
  }
}
