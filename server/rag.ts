import crypto from "crypto";
import path from "path";
import mammoth from "mammoth";
import { extractText } from "unpdf";
import { ai } from "./gemini_client.ts";
import { execute, queryAll, queryOne } from "./database.ts";

export interface DocumentRecord {
  id: string;
  user_id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  char_count: number;
  chunk_count: number;
  embedding_model: string;
  created_at: number;
}

export interface RetrievedChunk {
  chunk_id: string;
  document_id: string;
  filename: string;
  chunk_index: number;
  content: string;
  score: number;
}

const EMBEDDING_MODEL = "gemini-embedding-2";
const CHUNK_SIZE = 850;
const CHUNK_OVERLAP = 150;
const MAX_CHUNKS_PER_DOC = 120;

export function sanitizeFilename(raw: string): string {
  const base = path.basename(raw || "document.txt");
  const clean = base.replace(/[^a-zA-Z0-9._\- ]+/g, "_").trim();
  return clean.slice(0, 120) || "document.txt";
}

export async function extractTextFromUpload(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<string> {
  const ext = path.extname(filename).toLowerCase();

  if (ext === ".pdf" || mimeType === "application/pdf") {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join("\n\n") : String(result.text ?? "");
    return text.trim();
  }

  if (
    ext === ".docx" ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value ?? "").trim();
  }

  if ([".txt", ".md", ".csv", ".json", ".py", ".ts", ".js", ".html", ".css", ".yml", ".yaml"].includes(ext) || mimeType.startsWith("text/")) {
    return buffer.toString("utf8").trim();
  }

  throw new Error("Unsupported file type. Upload a PDF, DOCX, TXT, MD, CSV, or code file.");
}

export function chunkText(text: string): string[] {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!normalized) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length && chunks.length < MAX_CHUNKS_PER_DOC) {
    let end = Math.min(start + CHUNK_SIZE, normalized.length);
    if (end < normalized.length) {
      // Try to split cleanly on paragraph or sentence boundary
      const window = normalized.slice(start, end);
      const paraBreak = window.lastIndexOf("\n\n");
      const lineBreak = window.lastIndexOf("\n");
      const sentBreak = Math.max(window.lastIndexOf(". "), window.lastIndexOf("? "), window.lastIndexOf("! "));
      const best =
        paraBreak > CHUNK_SIZE * 0.45
          ? paraBreak + 2
          : sentBreak > CHUNK_SIZE * 0.45
          ? sentBreak + 2
          : lineBreak > CHUNK_SIZE * 0.45
          ? lineBreak + 1
          : CHUNK_SIZE;
      end = start + best;
    }

    const slice = normalized.slice(start, end).trim();
    if (slice.length > 0) {
      chunks.push(slice);
    }

    if (end >= normalized.length) break;
    start = Math.max(end - CHUNK_OVERLAP, start + 1);
  }

  return chunks;
}

async function computeEmbeddings(texts: string[]): Promise<Array<number[] | null>> {
  const vectors: Array<number[] | null> = [];
  const batchSize = 16;

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const result = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: batch,
    });
    const embeddings = result.embeddings ?? [];
    for (let j = 0; j < batch.length; j++) {
      const vals = embeddings[j]?.values;
      vectors.push(Array.isArray(vals) && vals.length > 0 ? vals : null);
    }
  }

  return vectors;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

function lexicalScore(query: string, content: string): number {
  const terms = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (terms.length === 0) return 0;
  const lower = content.toLowerCase();
  let hits = 0;
  for (const term of new Set(terms)) {
    if (lower.includes(term)) hits += 1;
  }
  return hits / new Set(terms).size;
}

export async function ingestDocument(
  userId: string,
  buffer: Buffer,
  rawFilename: string,
  mimeType: string
): Promise<{ document: DocumentRecord; embeddingMode: string }> {
  const filename = sanitizeFilename(rawFilename);
  const text = await extractTextFromUpload(buffer, filename, mimeType);
  if (!text || text.length < 10) {
    throw new Error("Could not extract readable text from this document.");
  }

  const chunks = chunkText(text);
  if (chunks.length === 0) {
    throw new Error("Document did not produce any text chunks.");
  }

  let vectors: Array<number[] | null> = chunks.map(() => null);
  let embeddingModelLabel = "lexical-index";

  if (process.env.GEMINI_API_KEY) {
    try {
      vectors = await computeEmbeddings(chunks);
      if (vectors.some((v) => v !== null)) {
        embeddingModelLabel = EMBEDDING_MODEL;
      }
    } catch (err) {
      console.warn("Embedding generation unavailable, storing lexical index:", err);
      embeddingModelLabel = "lexical-index";
    }
  }

  const docId = `doc_${crypto.randomUUID()}`;
  const now = Date.now();

  await execute(
    `INSERT INTO documents (id, user_id, filename, mime_type, size_bytes, char_count, chunk_count, embedding_model, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [docId, userId, filename, mimeType || "application/octet-stream", buffer.length, text.length, chunks.length, embeddingModelLabel, now]
  );

  for (let i = 0; i < chunks.length; i++) {
    const chunkId = `chk_${crypto.randomUUID()}`;
    const embJson = vectors[i] ? JSON.stringify(vectors[i]) : null;
    await execute(
      `INSERT INTO document_chunks (id, document_id, user_id, chunk_index, content, embedding_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [chunkId, docId, userId, i, chunks[i], embJson, now]
    );
  }

  return {
    document: {
      id: docId,
      user_id: userId,
      filename,
      mime_type: mimeType || "application/octet-stream",
      size_bytes: buffer.length,
      char_count: text.length,
      chunk_count: chunks.length,
      embedding_model: embeddingModelLabel,
      created_at: now,
    },
    embeddingMode: embeddingModelLabel,
  };
}

export async function listDocuments(userId: string): Promise<DocumentRecord[]> {
  return queryAll<DocumentRecord>(
    "SELECT id, user_id, filename, mime_type, size_bytes, char_count, chunk_count, embedding_model, created_at FROM documents WHERE user_id = ? ORDER BY created_at DESC",
    [userId]
  );
}

export async function getDocumentChunks(userId: string, documentId: string): Promise<Array<{ id: string; chunk_index: number; content: string }>> {
  return queryAll(
    "SELECT id, chunk_index, content FROM document_chunks WHERE user_id = ? AND document_id = ? ORDER BY chunk_index ASC",
    [userId, documentId]
  );
}

export async function deleteDocument(userId: string, documentId: string): Promise<boolean> {
  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM documents WHERE id = ? AND user_id = ?",
    [documentId, userId]
  );
  if (!existing) return false;
  await execute("DELETE FROM document_chunks WHERE document_id = ? AND user_id = ?", [documentId, userId]);
  await execute("DELETE FROM documents WHERE id = ? AND user_id = ?", [documentId, userId]);
  return true;
}

const queryEmbeddingCache = new Map<string, number[]>();
const MAX_QUERY_CACHE = 50;

export async function retrieveRelevantChunks(
  userId: string,
  query: string,
  topK = 4
): Promise<RetrievedChunk[]> {
  const rows = await queryAll<{
    chunk_id: string;
    document_id: string;
    filename: string;
    chunk_index: number;
    content: string;
    embedding_json: string | null;
  }>(
    `SELECT c.id AS chunk_id, c.document_id, d.filename, c.chunk_index, c.content, c.embedding_json
     FROM document_chunks c
     INNER JOIN documents d ON d.id = c.document_id
     WHERE c.user_id = ?`,
    [userId]
  );

  if (rows.length === 0) return [];

  let queryVector: number[] | null = null;
  const hasAnyEmbeddings = rows.some((r) => r.embedding_json !== null);

  if (hasAnyEmbeddings && process.env.GEMINI_API_KEY) {
    const cacheKey = query.trim().toLowerCase();
    const cached = queryEmbeddingCache.get(cacheKey);
    if (cached) {
      queryVector = cached;
    } else {
      try {
        const embRes = await ai.models.embedContent({
          model: EMBEDDING_MODEL,
          contents: [query],
        });
        const vals = embRes.embeddings?.[0]?.values;
        if (Array.isArray(vals) && vals.length > 0) {
          queryVector = vals;
          if (queryEmbeddingCache.size >= MAX_QUERY_CACHE) {
            const oldestKey = queryEmbeddingCache.keys().next().value;
            if (oldestKey !== undefined) queryEmbeddingCache.delete(oldestKey);
          }
          queryEmbeddingCache.set(cacheKey, vals);
        }
      } catch (err) {
        console.warn("Query embedding failed, falling back to lexical scoring:", err);
      }
    }
  }

  const scored: RetrievedChunk[] = rows.map((row) => {
    const lex = lexicalScore(query, row.content);
    let sim = 0;
    if (queryVector && row.embedding_json) {
      try {
        const vec = JSON.parse(row.embedding_json) as number[];
        sim = Math.max(0, cosineSimilarity(queryVector, vec));
      } catch {
        sim = 0;
      }
    }
    const combined = queryVector && row.embedding_json ? sim * 0.78 + lex * 0.22 : lex;
    return {
      chunk_id: row.chunk_id,
      document_id: row.document_id,
      filename: row.filename,
      chunk_index: row.chunk_index,
      content: row.content,
      score: Number(combined.toFixed(4)),
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.filter((c) => c.score > 0.08).slice(0, Math.max(1, Math.min(topK, 10)));
}
