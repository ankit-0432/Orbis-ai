import crypto from "crypto";
import { execute, flushDatabase, queryAll, queryOne } from "./database.ts";
import { ai } from "./gemini_client.ts";

export interface MemoryRecord {
  id: string;
  user_id: string;
  category: string;
  content: string;
  is_active: number;
  created_at: number;
  updated_at: number;
}

const VALID_CATEGORIES = new Set(["preference", "fact", "goal", "style", "project"]);
const MAX_ACTIVE_MEMORIES = 150;

export async function listMemories(userId: string): Promise<MemoryRecord[]> {
  return queryAll<MemoryRecord>(
    "SELECT id, user_id, category, content, is_active, created_at, updated_at FROM memories WHERE user_id = ? ORDER BY updated_at DESC",
    [userId]
  );
}

export async function createMemory(
  userId: string,
  category: string,
  content: string
): Promise<MemoryRecord> {
  const cleanCategory = VALID_CATEGORIES.has(category) ? category : "preference";
  const cleanContent = sanitizeMemoryText(content);
  if (!cleanContent) {
    throw new Error("Memory content cannot be empty.");
  }
  const now = Date.now();
  const id = `mem_${crypto.randomUUID()}`;
  await execute(
    "INSERT INTO memories (id, user_id, category, content, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)",
    [id, userId, cleanCategory, cleanContent, now, now]
  );
  flushDatabase();
  return {
    id,
    user_id: userId,
    category: cleanCategory,
    content: cleanContent,
    is_active: 1,
    created_at: now,
    updated_at: now,
  };
}

export async function updateMemory(
  userId: string,
  id: string,
  updates: { content?: string; category?: string; is_active?: boolean }
): Promise<MemoryRecord | null> {
  const existing = await queryOne<MemoryRecord>(
    "SELECT * FROM memories WHERE id = ? AND user_id = ?",
    [id, userId]
  );
  if (!existing) return null;

  const content =
    typeof updates.content === "string"
      ? sanitizeMemoryText(updates.content) || existing.content
      : existing.content;
  const category =
    typeof updates.category === "string" && VALID_CATEGORIES.has(updates.category)
      ? updates.category
      : existing.category;
  const isActive =
    typeof updates.is_active === "boolean" ? (updates.is_active ? 1 : 0) : existing.is_active;
  const now = Date.now();

  await execute(
    "UPDATE memories SET category = ?, content = ?, is_active = ?, updated_at = ? WHERE id = ? AND user_id = ?",
    [category, content, isActive, now, id, userId]
  );
  flushDatabase();
  return {
    ...existing,
    category,
    content,
    is_active: isActive,
    updated_at: now,
  };
}

export async function deleteMemory(userId: string, id: string): Promise<boolean> {
  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM memories WHERE id = ? AND user_id = ?",
    [id, userId]
  );
  if (!existing) return false;
  await execute("DELETE FROM memories WHERE id = ? AND user_id = ?", [id, userId]);
  flushDatabase();
  return true;
}

export async function clearAllMemories(userId: string): Promise<void> {
  await execute("DELETE FROM memories WHERE user_id = ?", [userId]);
  flushDatabase();
}

function sanitizeMemoryText(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1000);
}

/**
 * Guardrail: never automatically persist passwords, OTPs, API keys, card numbers, or government IDs.
 */
function containsSensitiveData(text: string): boolean {
  const lower = text.toLowerCase();
  if (/\b(password|passwd|pwd|otp|cvv|cvc|pin code|atm pin|secret key|api key|private key|seed phrase)\b/i.test(lower)) {
    return true;
  }
  if (/(bsk_live_|bsk_|sk-[a-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|ghp_[A-Za-z0-9]{20,})/i.test(text)) {
    return true;
  }
  // Long card-like digit sequences (13–19 digits with optional spaces/dashes)
  const digitRuns = text.replace(/[\s-]/g, "");
  if (/\d{13,19}/.test(digitRuns)) {
    return true;
  }
  return false;
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );
}

/**
 * Detects if the user is asking about themselves or previously saved details.
 */
export function isMemoryRecallPrompt(text: string): boolean {
  const lower = text.toLowerCase();
  if (
    /\b(what is my|what's my|whats my|who am i|tell me about myself|do you remember|what do you remember|what do you know about me|did i tell you|what did i say|what did i tell|can you recall|mera naam kya|mera nam kya|mera name kya|kya hai mera naam|mere baare mein|mere bare me|kya yaad|tumhe yaad|tujhe yaad|main kaun|mai kaun|meri age kya|meri umar kya|main kaha rehta|main kahan rehta|pehle bataya|pahle bataya|saved memory|meri memory|batao mera|bata mera)\b/i.test(
      lower
    )
  ) {
    return true;
  }
  if (/मेरा नाम क्या|मेरे बारे|क्या याद|मैं कौन|तुम्हें याद|पहले बताया|मेरी उम्र क्या/.test(text)) {
    return true;
  }
  if (text.includes("?") && /\b(my name|my age|my city|my job|my favorite|my favourite|my birthday|mera naam|mera nam|meri age|meri umar)\b/i.test(lower)) {
    return true;
  }
  return false;
}

/**
 * Detects personal/first-person messages that should never be served from a generic reply cache.
 */
export function isPersonalContextPrompt(text: string): boolean {
  const lower = text.toLowerCase();
  if (isMemoryRecallPrompt(text)) return true;
  return (
    /\b(my|mine|i am|i'm|im|i live|i work|i study|i like|i love|i prefer|i hate|call me|remember|save this|note that|mera|meri|mere|main|mai|mujhe|yaad|yad|bulao|rehta|rehti|pasand)\b/i.test(
      lower
    ) || /मेरा|मेरी|मेरे|मैं|मुझे|याद/.test(text)
  );
}

export interface ExtractedMemoryCandidate {
  category: "preference" | "fact" | "goal" | "style" | "project";
  content: string;
  slotKey?: string;
}

const SLOT_PREFIX_MAP: Record<string, string> = {
  name: "user's name is",
  nickname: "user prefers to be called",
  city: "user lives in",
  hometown: "user is from",
  age: "user's age is",
  birthday: "user's birthday is",
  occupation: "user works as",
  study: "user studies",
  email: "user's contact email is",
  phone_model: "user's phone/device is",
};

/**
 * Upserts a memory fact for a user: updates in-place if the same slot already exists,
 * skips exact duplicates, and respects sensitive data filtering.
 */
export async function upsertExtractedMemory(
  userId: string,
  candidate: ExtractedMemoryCandidate
): Promise<MemoryRecord | null> {
  const cleanContent = sanitizeMemoryText(candidate.content);
  if (!cleanContent || cleanContent.length < 4 || containsSensitiveData(cleanContent)) {
    return null;
  }
  const cleanCategory = VALID_CATEGORIES.has(candidate.category) ? candidate.category : "fact";
  const normNew = cleanContent.toLowerCase().replace(/[.!?]+$/, "").trim();

  const existing = await queryAll<MemoryRecord>(
    "SELECT id, user_id, category, content, is_active, created_at, updated_at FROM memories WHERE user_id = ? ORDER BY updated_at DESC",
    [userId]
  );

  // 1. Exact duplicate check
  for (const row of existing) {
    const normOld = row.content.toLowerCase().replace(/[.!?]+$/, "").trim();
    if (normOld === normNew) {
      if (row.is_active !== 1) {
        return updateMemory(userId, row.id, { is_active: true });
      }
      return null;
    }
  }

  // 2. Slot-based replacement (e.g., updating name/city/age replaces the old row cleanly)
  const slotPrefix = candidate.slotKey ? SLOT_PREFIX_MAP[candidate.slotKey] : undefined;
  const inferredPrefix =
    slotPrefix ||
    (normNew.startsWith("user's name is ")
      ? "user's name is"
      : normNew.startsWith("user lives in ")
      ? "user lives in"
      : normNew.startsWith("user is from ")
      ? "user is from"
      : normNew.startsWith("user's age is ")
      ? "user's age is"
      : normNew.startsWith("user's birthday is ")
      ? "user's birthday is"
      : normNew.startsWith("user prefers to be called ")
      ? "user prefers to be called"
      : undefined);

  if (inferredPrefix) {
    const match = existing.find((r) => r.content.toLowerCase().startsWith(inferredPrefix));
    if (match) {
      return updateMemory(userId, match.id, {
        category: cleanCategory,
        content: cleanContent,
        is_active: true,
      });
    }
  }

  // 3. Respect maximum active memory cap to keep DB fast
  const activeCount = existing.filter((r) => r.is_active === 1).length;
  if (activeCount >= MAX_ACTIVE_MEMORIES) {
    return null;
  }

  return createMemory(userId, cleanCategory, cleanContent);
}

const NOT_A_NAME = new Set([
  "a", "an", "the", "good", "fine", "great", "ok", "okay", "happy", "sad", "tired",
  "busy", "free", "here", "back", "ready", "sorry", "sure", "new", "from", "in",
  "going", "doing", "making", "trying", "working", "studying", "looking", "asking",
  "not", "so", "very", "just", "really", "also", "still", "always", "never",
  "student", "developer", "engineer", "doctor", "teacher", "indian", "boy", "girl",
  "what", "who", "kya", "kaun", "kon", "nahi", "nhi", "theek", "thik", "accha", "acha",
  "badiya", "badhiya", "khush", "mast", "sahi", "galat",
]);

function cleanCapturedValue(raw: string): string {
  return raw
    .replace(/\b(hai|hain|h|hu|hun|hoon|ji|please|plz|bro|bhai|yaar|dost|sir|mam)\s*$/i, "")
    .replace(/^[,:;\s-]+|[,.:;!?'"`]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Layer 1: Ultra-fast (<1ms) regex memory extractor for English, Hindi, and Hinglish.
 * Guarantees instant saving of names, nicknames, city, age, study/job, and explicit "remember" facts.
 */
export function extractQuickMemoriesFromText(rawText: string): ExtractedMemoryCandidate[] {
  const text = rawText.trim();
  if (!text || text.length < 4 || text.length > 1500 || containsSensitiveData(text)) {
    return [];
  }
  // Pure recall questions without a new fact or explicit remember command should not extract anything
  const hasExplicitRemember = /\b(remember that|always remember|please remember|don'?t forget|note that|save this|keep in mind|yaad rakhna|yad rakhna|yaad rakh|yad rakh|save kar lo)\b/i.test(text) || /याद रखना|याद रखो|सेव कर लो/.test(text);
  if (isMemoryRecallPrompt(text) && !hasExplicitRemember) {
    return [];
  }

  const results: ExtractedMemoryCandidate[] = [];
  const push = (item: ExtractedMemoryCandidate) => {
    if (!results.some((r) => r.content.toLowerCase() === item.content.toLowerCase())) {
      results.push(item);
    }
  };

  // --- NAME ---
  const namePatterns = [
    /\b(?:my name is|my name's|mera naam|mera nam|mera name)\s+([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s'-]{0,38}?)(?=\s+(?:hai|hain|h|hu|hun|hoon|and|aur|or|from|se|in|me|mein|i\b|am\b)|[.,!?\n]|$)/i,
    /मेरा\s+नाम\s+([\u0900-\u097FA-Za-z][\u0900-\u097FA-Za-z\s]{0,30}?)(?=\s+(?:है|हैं|और|से)|[.,!?।\n]|$)/,
    /\b(?:call me|mujhe)\s+([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F'-]{1,24})\s*(?:bulao|bolna|kehna|kaho)?(?=[.,!?\n]|$)/i,
    /\b(?:i am|i'm|main|mai)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20})?)(?=\s+(?:from|se|in|and|aur|hu|hun|hoon|speaking|here)|[.,!?\n]|$)/,
  ];

  for (let i = 0; i < namePatterns.length; i++) {
    const match = text.match(namePatterns[i]);
    if (!match?.[1]) continue;
    const candidate = cleanCapturedValue(match[1]);
    const firstWord = candidate.toLowerCase().split(/\s+/)[0] || "";
    if (
      candidate.length >= 2 &&
      candidate.length <= 40 &&
      !NOT_A_NAME.has(firstWord) &&
      !/\b(kya|kaun|kon|what|who|how|kaise|why|kyu|kaha|where)\b/i.test(candidate)
    ) {
      // "call me / mujhe ... bulao" -> nickname only if explicit
      if (i === 2 && !/\b(call me|bulao|bolna|kehna|kaho)\b/i.test(text)) continue;
      // Capitalize Latin first letters nicely
      const formatted = /^[a-z]/.test(candidate)
        ? candidate
            .split(" ")
            .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
            .join(" ")
        : candidate;
      push({
        category: "fact",
        content: `User's name is ${formatted}`,
        slotKey: "name",
      });
      break;
    }
  }

  // --- CITY / LOCATION ---
  const cityPatterns = [
    /\b(?:i live in|i stay in|i am living in|main|mai)\s+([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s-]{1,30}?)\s+(?:mein|me|m)?\s*(?:rehta|rehti|rahta|rahti)\s*(?:hu|hun|hoon|h)?(?=[.,!?\n]|$)/i,
    /\b(?:i live in|i stay in|i am living in|my city is|mera shehar|mera city)\s+([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s-]{1,30}?)(?=\s+(?:hai|hain|h|and|aur|in|me|mein)|[.,!?\n]|$)/i,
    /\b(?:i am from|i'm from|main|mai)\s+([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F\s-]{1,30}?)\s+(?:se)\s*(?:hu|hun|hoon|h)(?=[.,!?\n]|$)/i,
    /\b(?:i am from|i'm from)\s+([A-Za-z][A-Za-z\s-]{1,30}?)(?=\s+(?:and|but|so)|[.,!?\n]|$)/i,
  ];
  for (const pat of cityPatterns) {
    const m = text.match(pat);
    if (!m?.[1]) continue;
    const city = cleanCapturedValue(m[1]);
    if (city.length >= 2 && city.length <= 32 && !/\b(where|kaha|kahan|which)\b/i.test(city)) {
      push({ category: "fact", content: `User lives in ${city}`, slotKey: "city" });
      break;
    }
  }

  // --- AGE ---
  const ageMatch =
    text.match(/\b(?:i am|i'm|my age is|meri age|meri umar|meri umr)\s+(\d{1,2})\s*(?:years?\s*old|yrs?\s*old|saal|sal|hai|h)?\b/i);
  if (ageMatch?.[1]) {
    const age = Number(ageMatch[1]);
    if (age >= 5 && age <= 110) {
      push({ category: "fact", content: `User's age is ${age}`, slotKey: "age" });
    }
  }

  // --- EXPLICIT "REMEMBER THAT..." / "YAAD RAKHNA..." ---
  const rememberPatterns = [
    /\b(?:remember that|always remember|please remember|don'?t forget that|note that|save this|keep in mind that)\s*[:,-]?\s*(.{5,260})/i,
    /\b(?:yaad rakhna|yad rakhna|yaad rakh|yad rakh|dhyan rakhna|save kar lo|save kar lena|is baat ko yaad rakhna)\s*(?:ki|ke|that)?\s*[:,-]?\s*(.{5,260})/i,
    /(?:याद रखना|याद रखो|ध्यान रखना|सेव कर लो)\s*(?:कि)?\s*[:,-]?\s*(.{4,260})/,
  ];
  for (const pat of rememberPatterns) {
    const m = text.match(pat);
    if (!m?.[1]) continue;
    const fact = m[1].replace(/^[,:;\s-]+|[,.:;!?'"`]+$/g, "").replace(/\s+/g, " ").trim();
    if (fact.length >= 5 && !/\?$/.test(fact)) {
      push({ category: "fact", content: fact });
      break;
    }
  }

  return results;
}

/**
 * Layer 2: Heuristic check for whether a message is worth sending to Gemini Flash-Lite
 * for smart structured memory extraction (avoids wasting API calls on simple searches/greetings).
 */
export function shouldRunSmartMemoryExtraction(rawText: string): boolean {
  const text = rawText.trim();
  if (text.length < 8 || text.length > 1500) return false;
  if (containsSensitiveData(text)) return false;
  // Skip pure questions that aren't stating anything
  if (/^\s*(what|who|where|when|why|how|which|can you|could you|search|find|show|give|make|create|generate|write|explain|kya|kaun|kaise|batao|dikhao|search karo)\b/i.test(text) && text.endsWith("?")) {
    return false;
  }
  return (
    /\b(my|mine|i am|i'm|im|i live|i stay|i work|i study|i like|i love|i prefer|i hate|i have|i own|i use|my favorite|my favourite|birthday|born|college|school|university|exam|project|goal|dream|friend|brother|sister|mom|dad|family|call me|remember|save|note|mera|meri|mere|main|mai|mujhe|pasand|naam|nam|shehar|rehta|rehti|padhta|padhti|kaam|bhai|behen|yaad|yad|janamdin|college|exam|sapna)\b/i.test(
      text
    ) || /मेरा|मेरी|मेरे|मैं|मुझे|पसंद|नाम|रहता|रहती|पढ़ता|याद|जन्मदिन/.test(text)
  );
}

/**
 * Layer 2: Uses free-tier gemini-3.5-flash-lite to extract clean, atomic personal memories
 * from English, Hindi, or Hinglish chat messages.
 */
export async function extractSmartMemoriesWithAI(
  userId: string,
  userMessage: string,
  timeoutMs = 3500
): Promise<MemoryRecord[]> {
  if (!process.env.GEMINI_API_KEY || !shouldRunSmartMemoryExtraction(userMessage)) {
    return [];
  }

  const prompt =
    `You extract LONG-TERM personal memories about the user from a chat message (English, Hindi, or Hinglish).\n` +
    `Extract ONLY genuine, lasting personal facts, preferences, goals, styles, or ongoing projects that the user states about themselves (e.g., name, nickname, city, age, birthday, school/college/job, favorite things, dislikes, devices, language preference, family/pets, projects, or anything they ask to remember).\n` +
    `DO NOT extract: temporary questions, greetings, web search queries, trivia, passwords, OTPs, API keys, card numbers, or anything the user didn't clearly say about themselves.\n` +
    `Return ONLY a valid JSON array (empty [] if nothing worth remembering). Each item:\n` +
    `{"category":"fact|preference|goal|style|project","slotKey":"optional short key like name/city/age/birthday/occupation/study/nickname/phone_model","content":"short clear third-person sentence starting with 'User ...' or 'User's ...'"}\n\n` +
    `Message: ${userMessage.slice(0, 1200)}`;

  try {
    const extractionPromise = ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: prompt,
      generation_config: { thinking_level: "minimal" },
      store: false,
    });

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), timeoutMs)
    );

    const interaction = await Promise.race([extractionPromise, timeoutPromise]);
    if (!interaction) return [];

    const raw = (interaction.output_text ?? "").trim();
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];

    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) return [];

    const saved: MemoryRecord[] = [];
    for (const item of parsed.slice(0, 5)) {
      if (!item || typeof item !== "object") continue;
      const content = typeof item.content === "string" ? item.content.trim() : "";
      const category =
        typeof item.category === "string" && VALID_CATEGORIES.has(item.category)
          ? (item.category as ExtractedMemoryCandidate["category"])
          : "fact";
      const slotKey =
        typeof item.slotKey === "string" && item.slotKey.length <= 24
          ? item.slotKey.toLowerCase()
          : undefined;
      if (!content) continue;
      const rec = await upsertExtractedMemory(userId, { category, content, slotKey });
      if (rec) saved.push(rec);
    }
    return saved;
  } catch {
    return [];
  }
}

/**
 * Fallback recall across older user messages from ALL of this user's conversations.
 * Helpful when a user asks about something they mentioned in an earlier chat before memory extraction existed.
 */
async function searchPastUserMessagesForRecall(
  userId: string,
  query: string,
  limit = 6
): Promise<string[]> {
  try {
    const rows = await queryAll<{ content: string; created_at: number }>(
      `SELECT m.content, m.created_at
       FROM messages m
       INNER JOIN conversations c ON c.id = m.conversation_id
       WHERE c.user_id = ? AND m.role = 'user' AND length(m.content) BETWEEN 6 AND 400
       ORDER BY m.created_at DESC
       LIMIT 120`,
      [userId]
    );
    if (rows.length === 0) return [];

    const qTokens = tokenize(query);
    const factPattern =
      /\b(my name|mera naam|mera nam|call me|i am from|i live in|main.*se|meri age|my age|my birthday|favorite|favourite|i work|i study|remember|yaad|yad|college|project|phone|laptop|car)\b/i;

    const scored: Array<{ text: string; score: number; createdAt: number }> = [];
    for (const row of rows) {
      const text = row.content.replace(/\[Attached image:[^\]]*\]/g, "").trim();
      if (!text || containsSensitiveData(text)) continue;
      const tokens = tokenize(text);
      let overlap = 0;
      for (const t of qTokens) {
        if (tokens.has(t)) overlap += 1;
      }
      const isFact = factPattern.test(text) ? 2 : 0;
      const score = overlap * 3 + isFact;
      if (score >= 2) {
        scored.push({ text: text.slice(0, 200), score, createdAt: row.created_at });
      }
    }

    scored.sort((a, b) => b.score - a.score || b.createdAt - a.createdAt);
    const seen = new Set<string>();
    const out: string[] = [];
    for (const s of scored) {
      const key = s.text.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s.text);
      if (out.length >= limit) break;
    }
    return out;
  } catch {
    return [];
  }
}

export async function getRelevantMemoryContext(
  userId: string,
  query: string,
  limit = 16,
  userAccountName?: string
): Promise<string> {
  const recallMode = isMemoryRecallPrompt(query);
  const effectiveLimit = recallMode ? 32 : limit;

  const active = await queryAll<MemoryRecord>(
    "SELECT id, user_id, category, content, is_active, created_at, updated_at FROM memories WHERE user_id = ? AND is_active = 1 ORDER BY updated_at DESC",
    [userId]
  );

  const selected: MemoryRecord[] = [];
  const selectedIds = new Set<string>();

  if (active.length > 0) {
    // 1. Always keep core identity facts pinned (name, nickname, city, age, birthday, job/study)
    const coreIdentityPattern =
      /^(user's name is|user prefers to be called|user lives in|user is from|user's age is|user's birthday is|user works as|user studies)/i;
    for (const m of active) {
      if (coreIdentityPattern.test(m.content) && selected.length < 8) {
        selected.push(m);
        selectedIds.add(m.id);
      }
    }

    // 2. Score the remaining memories by Unicode token overlap + category boost + recency
    const qTokens = tokenize(query);
    const scored = active
      .filter((m) => !selectedIds.has(m.id))
      .map((m) => {
        const mTokens = tokenize(m.content);
        let overlap = 0;
        for (const tok of qTokens) {
          if (mTokens.has(tok)) overlap += 1;
        }
        const categoryBoost =
          m.category === "fact"
            ? 2
            : m.category === "preference" || m.category === "style"
            ? 1.5
            : 1;
        return { memory: m, score: overlap * 3 + categoryBoost };
      });

    scored.sort((a, b) => b.score - a.score || b.memory.updated_at - a.memory.updated_at);
    for (const item of scored) {
      if (selected.length >= effectiveLimit) break;
      selected.push(item.memory);
    }
  }

  const lines: string[] = [];
  if (selected.length > 0) {
    for (const m of selected) {
      lines.push(`- [${m.category}] ${m.content}`);
    }
  }

  // Fallback account name only if no explicit name memory is already saved
  const hasSavedName = selected.some((m) => /^user's name is\b/i.test(m.content));
  if (!hasSavedName && userAccountName && userAccountName.trim() && userAccountName !== "Workspace Guest") {
    lines.push(`- [account] Signed-in profile name is ${userAccountName.trim()}`);
  }

  // When the user asks to recall something, also scan previous chat messages for matching facts
  let pastSnippets: string[] = [];
  if (recallMode) {
    pastSnippets = await searchPastUserMessagesForRecall(userId, query, 6);
  }

  if (lines.length === 0 && pastSnippets.length === 0) return "";

  const sections: string[] = [];
  if (lines.length > 0) {
    sections.push(
      `Persistent user memory saved across chats and devices (ALWAYS use these facts accurately! When the user asks their name, details, preferences, or what you remember, answer directly and warmly from this list; otherwise apply naturally without reciting unrelated items):\n${lines.join("\n")}`
    );
  }
  if (pastSnippets.length > 0) {
    sections.push(
      `Additional relevant messages this user previously sent in earlier chats:\n${pastSnippets.map((s) => `- "${s}"`).join("\n")}`
    );
  }
  return sections.join("\n\n");
}
