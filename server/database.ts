import fs from "fs";
import path from "path";
import initSqlJs, { type Database, type SqlValue } from "sql.js";

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "astra.sqlite");

let dbInstance: Database | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function persistDatabaseNow(): void {
  if (!dbInstance) return;
  ensureDataDir();
  const data = dbInstance.export();
  const tempPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tempPath, Buffer.from(data));
  fs.renameSync(tempPath, DB_PATH);
}

export function scheduleSave(): void {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      persistDatabaseNow();
    } catch (err) {
      console.error("Failed to persist SQLite database:", err);
    }
  }, 25);
}

export function flushDatabase(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  persistDatabaseNow();
}

let shutdownHooksAttached = false;
function attachShutdownHooks(): void {
  if (shutdownHooksAttached) return;
  shutdownHooksAttached = true;
  const safeFlush = () => {
    try {
      if (dbInstance) flushDatabase();
    } catch {
      // ignore shutdown flush errors
    }
  };
  process.on("beforeExit", safeFlush);
  process.on("SIGINT", () => {
    safeFlush();
    process.exit(0);
  });
  process.on("SIGTERM", () => {
    safeFlush();
    process.exit(0);
  });
}
attachShutdownHooks();

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;

  ensureDataDir();
  const SQL = await initSqlJs({
    locateFile: (file) =>
      path.resolve(process.cwd(), "node_modules", "sql.js", "dist", file),
  });

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    dbInstance = new SQL.Database(new Uint8Array(fileBuffer));
  } else {
    dbInstance = new SQL.Database();
  }

  dbInstance.run("PRAGMA foreign_keys = ON;");
  runMigrations(dbInstance);
  persistDatabaseNow();
  return dbInstance;
}

function runMigrations(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT,
      salt TEXT,
      is_guest INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      model TEXT NOT NULL,
      system_prompt TEXT NOT NULL DEFAULT '',
      use_web_search INTEGER NOT NULL DEFAULT 0,
      use_rag INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      model TEXT,
      thinking_summary TEXT,
      sources_json TEXT,
      tool_calls_json TEXT,
      rag_chunks_json TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS memories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'preference',
      content TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      char_count INTEGER NOT NULL,
      chunk_count INTEGER NOT NULL,
      embedding_model TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS document_chunks (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      embedding_json TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      user_id TEXT PRIMARY KEY,
      theme TEXT NOT NULL DEFAULT 'dark',
      personality TEXT NOT NULL DEFAULT 'balanced',
      custom_system_prompt TEXT NOT NULL DEFAULT '',
      default_model TEXT NOT NULL DEFAULT 'gemini-helium',
      thinking_level TEXT NOT NULL DEFAULT 'medium',
      voice_name TEXT NOT NULL DEFAULT 'Kore',
      auto_speak INTEGER NOT NULL DEFAULT 0,
      web_search_default INTEGER NOT NULL DEFAULT 0,
      rag_top_k INTEGER NOT NULL DEFAULT 4,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS creations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      title TEXT NOT NULL,
      prompt TEXT NOT NULL,
      spec_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS search_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      scope TEXT NOT NULL,
      query TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      environment TEXT NOT NULL DEFAULT 'studio',
      creation_id TEXT,
      has_attachments INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS generated_files (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      conversation_id TEXT,
      message_id TEXT,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      format TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      content_base64 TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS usage_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      model TEXT,
      status TEXT NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      conversation_id TEXT,
      kind TEXT NOT NULL,
      status TEXT NOT NULL,
      progress_label TEXT NOT NULL DEFAULT '',
      result_json TEXT,
      error_message TEXT,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_memories_user ON memories(user_id, is_active);
    CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_chunks_doc ON document_chunks(document_id, chunk_index ASC);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_creations_user ON creations(user_id, kind, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_search_history_user ON search_history(user_id, scope, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_generated_files_user ON generated_files(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_usage_events_user ON usage_events(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_jobs_user ON jobs(user_id, created_at DESC);
  `);

  // Safe migration for existing databases: add category column to conversations if missing
  const colsRes = db.exec("PRAGMA table_info(conversations);");
  const existingCols = new Set<string>(
    (colsRes[0]?.values ?? []).map((row) => String(row[1]))
  );
  if (!existingCols.has("category")) {
    db.run("ALTER TABLE conversations ADD COLUMN category TEXT NOT NULL DEFAULT 'general';");
  }

  // Safe migration for existing databases: add artifacts_json column to messages if missing
  const msgColsRes = db.exec("PRAGMA table_info(messages);");
  const existingMsgCols = new Set<string>(
    (msgColsRes[0]?.values ?? []).map((row) => String(row[1]))
  );
  if (!existingMsgCols.has("artifacts_json")) {
    db.run("ALTER TABLE messages ADD COLUMN artifacts_json TEXT;");
  }
}

export async function queryAll<T = Record<string, unknown>>(
  sql: string,
  params: SqlValue[] = []
): Promise<T[]> {
  const db = await getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: SqlValue[] = []
): Promise<T | null> {
  const rows = await queryAll<T>(sql, params);
  return rows[0] ?? null;
}

export async function execute(
  sql: string,
  params: SqlValue[] = []
): Promise<void> {
  const db = await getDb();
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    stmt.step();
  } finally {
    stmt.free();
  }
  scheduleSave();
}
