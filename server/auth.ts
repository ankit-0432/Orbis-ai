import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";
import { execute, queryOne, flushDatabase } from "./database.ts";

export interface AuthUser {
  id: string;
  email: string | null;
  name: string;
  is_guest: number;
  created_at: number;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionToken?: string;
}

const SESSION_COOKIE_NAME = "astra_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

function hashPassword(password: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex || crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash: derived, salt };
}

function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length >= 32) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.length >= 32) return cookieToken;
  return null;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    req.headers["x-forwarded-proto"] === "https" ||
    process.env.NODE_ENV === "production";
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  if (isHttps) {
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`
    );
  }
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    req.headers["x-forwarded-proto"] === "https" ||
    process.env.NODE_ENV === "production";
  if (isHttps) {
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    res.setHeader(
      "Set-Cookie",
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    );
  }
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const now = Date.now();
  await execute(
    "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    [token, userId, now, now + SESSION_TTL_MS]
  );
  return token;
}

export async function ensureDefaultSettings(userId: string): Promise<void> {
  const existing = await queryOne<{ user_id: string }>(
    "SELECT user_id FROM user_settings WHERE user_id = ?",
    [userId]
  );
  if (!existing) {
    await execute(
      `INSERT INTO user_settings (
        user_id, theme, personality, custom_system_prompt, default_model,
        thinking_level, voice_name, auto_speak, web_search_default, rag_top_k, updated_at
      ) VALUES (?, 'dark', 'balanced', '', 'gemini-helium', 'low', 'Kore', 0, 0, 4, ?)`,
      [userId, Date.now()]
    );
  }
}

export async function getUserByToken(token: string | null): Promise<AuthUser | null> {
  if (!token) return null;
  const row = await queryOne<AuthUser & { expires_at: number }>(
    `SELECT u.id, u.email, u.name, u.is_guest, u.created_at, s.expires_at
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    [token]
  );
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    await execute("DELETE FROM sessions WHERE token = ?", [token]);
    return null;
  }
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    is_guest: row.is_guest,
    created_at: row.created_at,
  };
}

export function verifySameOriginForCookieAuth(req: Request): boolean {
  // Non-mutating methods don't require CSRF header checks
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return true;
  // Bearer token auth is not vulnerable to cookie CSRF
  if (req.headers.authorization?.startsWith("Bearer ")) return true;
  // Require custom header or matching Origin against forwarded host
  if (req.headers["x-requested-with"] === "AstraAI") return true;
  const origin = req.headers.origin;
  const host = (req.headers["x-forwarded-host"] as string | undefined) || req.headers.host;
  if (!origin || !host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host.split(",")[0].trim();
  } catch {
    return false;
  }
}

export async function attachSession(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    const user = await getUserByToken(token);
    if (user && token) {
      req.user = user;
      req.sessionToken = token;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!verifySameOriginForCookieAuth(req)) {
      res.status(403).json({ error: "Cross-origin state-changing request rejected." });
      return;
    }
    if (!req.user) {
      const token = extractToken(req);
      const user = await getUserByToken(token);
      if (user && token) {
        req.user = user;
        req.sessionToken = token;
      }
    }
    if (!req.user) {
      res.status(401).json({ error: "Authentication required. Initialize a workspace session first." });
      return;
    }
    next();
  } catch (err) {
    next(err);
  }
}

export async function createOrResumeWorkspaceSession(
  req: AuthedRequest,
  res: Response
): Promise<void> {
  const existingToken = extractToken(req);
  const existingUser = await getUserByToken(existingToken);
  if (existingUser && existingToken) {
    await ensureDefaultSettings(existingUser.id);
    setSessionCookie(req, res, existingToken);
    res.json({
      user: {
        id: existingUser.id,
        email: existingUser.email,
        name: existingUser.name,
        isGuest: Boolean(existingUser.is_guest),
      },
      token: existingToken,
    });
    return;
  }

  // Resume the latest existing guest workspace if cookies were dropped on refresh
  // (never exposes registered email/password accounts).
  const latestGuest = await queryOne<AuthUser>(
    `SELECT id, email, name, is_guest, created_at
     FROM users
     WHERE is_guest = 1
     ORDER BY created_at DESC
     LIMIT 1`
  );
  if (latestGuest) {
    await ensureDefaultSettings(latestGuest.id);
    const token = await createSession(latestGuest.id);
    flushDatabase();
    setSessionCookie(req, res, token);
    res.json({
      user: {
        id: latestGuest.id,
        email: null,
        name: latestGuest.name || "Workspace Guest",
        isGuest: true,
      },
      token,
    });
    return;
  }

  const userId = `usr_${crypto.randomUUID()}`;
  await execute(
    "INSERT INTO users (id, email, name, password_hash, salt, is_guest, created_at) VALUES (?, NULL, 'Workspace Guest', NULL, NULL, 1, ?)",
    [userId, Date.now()]
  );
  await ensureDefaultSettings(userId);
  const token = await createSession(userId);
  flushDatabase();
  setSessionCookie(req, res, token);
  res.json({
    user: {
      id: userId,
      email: null,
      name: "Workspace Guest",
      isGuest: true,
    },
    token,
  });
}

export async function registerUser(req: AuthedRequest, res: Response): Promise<void> {
  const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const rawName = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";

  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }
  if (!rawName || rawName.length < 2 || rawName.length > 60) {
    res.status(400).json({ error: "Name must be between 2 and 60 characters." });
    return;
  }
  if (rawPassword.length < 8 || rawPassword.length > 128) {
    res.status(400).json({ error: "Password must be at least 8 characters long." });
    return;
  }

  const existing = await queryOne<{ id: string }>("SELECT id FROM users WHERE email = ?", [
    rawEmail,
  ]);
  if (existing) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }

  const { hash, salt } = hashPassword(rawPassword);

  // If the current caller is a guest, upgrade their guest record in-place so chats/docs/memories stay attached!
  const currentUser = await getUserByToken(extractToken(req));
  let userId: string;
  if (currentUser && currentUser.is_guest === 1) {
    userId = currentUser.id;
    await execute(
      "UPDATE users SET email = ?, name = ?, password_hash = ?, salt = ?, is_guest = 0 WHERE id = ?",
      [rawEmail, rawName, hash, salt, userId]
    );
  } else {
    userId = `usr_${crypto.randomUUID()}`;
    await execute(
      "INSERT INTO users (id, email, name, password_hash, salt, is_guest, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
      [userId, rawEmail, rawName, hash, salt, Date.now()]
    );
    await ensureDefaultSettings(userId);
  }

  const token = await createSession(userId);
  flushDatabase();
  setSessionCookie(req, res, token);
  res.status(201).json({
    user: { id: userId, email: rawEmail, name: rawName, isGuest: false },
    token,
  });
}

export async function loginUser(req: AuthedRequest, res: Response): Promise<void> {
  const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";

  if (!rawEmail || !rawPassword) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }

  const user = await queryOne<{
    id: string;
    email: string;
    name: string;
    password_hash: string | null;
    salt: string | null;
  }>("SELECT id, email, name, password_hash, salt FROM users WHERE email = ? AND is_guest = 0", [
    rawEmail,
  ]);

  if (!user || !user.password_hash || !user.salt) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  const valid = verifyPassword(rawPassword, user.password_hash, user.salt);
  if (!valid) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  await ensureDefaultSettings(user.id);
  const token = await createSession(user.id);
  flushDatabase();
  setSessionCookie(req, res, token);
  res.json({
    user: { id: user.id, email: user.email, name: user.name, isGuest: false },
    token,
  });
}

export async function logoutUser(req: AuthedRequest, res: Response): Promise<void> {
  const token = extractToken(req);
  if (token) {
    await execute("DELETE FROM sessions WHERE token = ?", [token]);
  }
  clearSessionCookie(req, res);
  // Immediately provision a clean fresh guest workspace session so UI stays usable
  const userId = `usr_${crypto.randomUUID()}`;
  await execute(
    "INSERT INTO users (id, email, name, password_hash, salt, is_guest, created_at) VALUES (?, NULL, 'Workspace Guest', NULL, NULL, 1, ?)",
    [userId, Date.now()]
  );
  await ensureDefaultSettings(userId);
  const newToken = await createSession(userId);
  flushDatabase();
  setSessionCookie(req, res, newToken);
  res.json({
    ok: true,
    user: { id: userId, email: null, name: "Workspace Guest", isGuest: true },
    token: newToken,
  });
}
