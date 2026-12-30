import { GoogleGenAI } from "@google/genai";

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Audio transcription and TTS require v1beta (SDK 3.0+ defaults to v1).
export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export function isRateLimitError(err: unknown): boolean {
  const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    raw.includes("resource_exhausted") ||
    raw.includes("429") ||
    raw.includes("rate limit") ||
    raw.includes("quota") ||
    raw.includes("too many requests")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Calls ai.interactions.create with automatic retry & graceful fallback from
 * gemini-helium -> gemini-3.5-flash-lite when a free-tier 429 rate limit occurs.
 */
export async function createInteractionSafe(
  params: Record<string, unknown> & { model: string }
): Promise<{ output_text?: string; steps?: Array<Record<string, unknown>> }> {
  const requestedModel = String(params.model || "gemini-helium");
  try {
    return (await ai.interactions.create({ ...params, stream: false } as never)) as unknown as {
      output_text?: string;
      steps?: Array<Record<string, unknown>>;
    };
  } catch (err) {
    if (!isRateLimitError(err)) throw err;

    // Try fast lighter model first if helium hit its per-minute quota
    if (requestedModel !== "gemini-3.5-flash-lite") {
      try {
        return (await ai.interactions.create({
          ...params,
          model: "gemini-3.5-flash-lite",
          stream: false,
        } as never)) as unknown as {
          output_text?: string;
          steps?: Array<Record<string, unknown>>;
        };
      } catch (fallbackErr) {
        if (!isRateLimitError(fallbackErr)) throw fallbackErr;
      }
    }

    // One brief backoff retry on the lighter model
    await sleep(1400);
    return (await ai.interactions.create({
      ...params,
      model: "gemini-3.5-flash-lite",
      stream: false,
    } as never)) as unknown as {
      output_text?: string;
      steps?: Array<Record<string, unknown>>;
    };
  }
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      message:
        "The server could not authenticate with the Gemini API. Please verify your API key in Settings > Secrets.",
    };
  }
  if (isRateLimitError(err)) {
    return {
      status: 429,
      message:
        "API rate limit reached (free-tier quota temporarily full). Please wait 20–30 seconds and try again — Orbis Lite uses much less quota.",
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      message: "The requested model endpoint was not found. Try switching to Orbis Lite.",
    };
  }
  return {
    status: 500,
    message: raw.length > 260 ? `${raw.slice(0, 260)}...` : raw || "Unexpected AI engine error.",
  };
}
