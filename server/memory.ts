import crypto from "crypto";
import { execute, queryAll, queryOne } from "./database.ts";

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
  const cleanContent = content.trim().slice(0, 1000);
  if (!cleanContent) {
    throw new Error("Memory content cannot be empty.");
  }
  const now = Date.now();
  const id = `mem_${crypto.randomUUID()}`;
  await execute(
    "INSERT INTO memories (id, user_id, category, content, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)",
    [id, userId, cleanCategory, cleanContent, now, now]
  );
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
      ? updates.content.trim().slice(0, 1000) || existing.content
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
  return true;
}

export async function clearAllMemories(userId: string): Promise<void> {
  await execute("DELETE FROM memories WHERE user_id = ?", [userId]);
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3)
  );
}

export async function getRelevantMemoryContext(userId: string, query: string, limit = 12): Promise<string> {
  const active = await queryAll<MemoryRecord>(
    "SELECT id, user_id, category, content, is_active, created_at, updated_at FROM memories WHERE user_id = ? AND is_active = 1 ORDER BY updated_at DESC",
    [userId]
  );
  if (active.length === 0) return "";

  const qTokens = tokenize(query);
  const scored = active.map((m) => {
    const mTokens = tokenize(m.content);
    let overlap = 0;
    for (const tok of qTokens) {
      if (mTokens.has(tok)) overlap += 1;
    }
    // Always keep preferences/style high priority alongside lexical match
    const categoryBoost = m.category === "preference" || m.category === "style" ? 1 : 0;
    return { memory: m, score: overlap * 2 + categoryBoost };
  });

  scored.sort((a, b) => b.score - a.score || b.memory.updated_at - a.memory.updated_at);
  const selected = scored.slice(0, limit).map((s) => s.memory);

  const lines = selected.map((m) => `- [${m.category}] ${m.content}`);
  return `User memory and saved preferences (use naturally when relevant; do not announce them unless asked):\n${lines.join("\n")}`;
}
