import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { execute, queryAll } from "./database.ts";
import type { AuthedRequest } from "./auth.ts";

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

// Periodically prune stale in-memory rate-limit buckets to keep memory bounded
setInterval(() => {
  const cutoff = Date.now() - 10 * 60_000;
  for (const [key, bucket] of buckets.entries()) {
    const kept = bucket.timestamps.filter((t) => t > cutoff);
    if (kept.length === 0) buckets.delete(key);
    else bucket.timestamps = kept;
  }
}, 5 * 60_000).unref?.();

export function createUserRateLimiter(options: {
  name: string;
  maxRequests: number;
  windowMs: number;
}) {
  return (req: Request, res: Response, next: NextFunction) => {
    const authed = req as AuthedRequest;
    const identity = authed.user?.id ?? req.ip ?? "anon";
    const key = `${options.name}:${identity}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    const existing = buckets.get(key) ?? { timestamps: [] };
    const recent = existing.timestamps.filter((t) => t > cutoff);
    if (recent.length >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + options.windowMs - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      res.status(429).json({
        error: `Too many ${options.name} requests right now. Please wait ${retryAfterSec}s and try again.`,
      });
      return;
    }

    recent.push(now);
    buckets.set(key, { timestamps: recent });
    next();
  };
}

export async function recordUsageEvent(params: {
  userId: string;
  eventType: string;
  model?: string | null;
  status: "ok" | "error" | "aborted";
  durationMs: number;
}): Promise<void> {
  try {
    await execute(
      `INSERT INTO usage_events (id, user_id, event_type, model, status, duration_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        `use_${crypto.randomUUID()}`,
        params.userId,
        params.eventType.slice(0, 48),
        params.model ? params.model.slice(0, 64) : null,
        params.status,
        Math.max(0, Math.round(params.durationMs)),
        Date.now(),
      ]
    );
  } catch {
    // Usage telemetry must never break user-facing requests
  }
}

export async function getUserUsageSummary(userId: string): Promise<{
  last24h: number;
  byType: Array<{ event_type: string; count: number; avg_ms: number }>;
}> {
  const since = Date.now() - 24 * 60 * 60_000;
  const rows = await queryAll<{ event_type: string; count: number; avg_ms: number }>(
    `SELECT event_type, COUNT(*) AS count, ROUND(AVG(duration_ms)) AS avg_ms
     FROM usage_events
     WHERE user_id = ? AND created_at >= ?
     GROUP BY event_type
     ORDER BY count DESC`,
    [userId, since]
  );
  const last24h = rows.reduce((acc, r) => acc + Number(r.count || 0), 0);
  return { last24h, byType: rows };
}

export async function createJobRecord(params: {
  userId: string;
  conversationId?: string | null;
  kind: string;
  progressLabel: string;
}): Promise<string> {
  const id = `job_${crypto.randomUUID()}`;
  const now = Date.now();
  await execute(
    `INSERT INTO jobs (id, user_id, conversation_id, kind, status, progress_label, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'running', ?, ?, ?)`,
    [id, params.userId, params.conversationId ?? null, params.kind, params.progressLabel, now, now]
  );
  return id;
}

export async function finishJobRecord(params: {
  id: string;
  status: "done" | "error";
  progressLabel: string;
  result?: unknown;
  errorMessage?: string;
}): Promise<void> {
  try {
    await execute(
      `UPDATE jobs
       SET status = ?, progress_label = ?, result_json = ?, error_message = ?, updated_at = ?
       WHERE id = ?`,
      [
        params.status,
        params.progressLabel.slice(0, 120),
        params.result !== undefined ? JSON.stringify(params.result) : null,
        params.errorMessage ? params.errorMessage.slice(0, 400) : null,
        Date.now(),
        params.id,
      ]
    );
  } catch {
    // ignore job update failure
  }
}
