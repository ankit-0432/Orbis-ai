import { recordUsageEvent } from "./rate_limit.ts";

export type SearchVertical = "web" | "images" | "news" | "products" | "local";

export interface BraveWebResult {
  title: string;
  url: string;
  description: string;
  hostname: string;
  age?: string;
  thumbnail?: string;
  extraSnippets?: string[];
}

export interface BraveImageResult {
  title: string;
  url: string;
  thumbnailUrl: string;
  thumbnailWidth?: number;
  thumbnailHeight?: number;
  imageUrl?: string;
  source: string;
  width?: number;
  height?: number;
  confidence?: string;
}

export interface BraveNewsResult {
  title: string;
  url: string;
  description: string;
  publisher: string;
  age?: string;
  pageAge?: string;
  thumbnail?: string;
}

export interface BraveProductResult {
  title: string;
  url: string;
  description: string;
  merchant: string;
  price?: string;
  thumbnail?: string;
  availability?: string;
  rating?: number;
}

export interface BraveLocalResult {
  name: string;
  url?: string;
  address?: string;
  phone?: string;
  rating?: number;
  ratingCount?: number;
  priceRange?: string;
  hours?: string;
  categories?: string[];
  description?: string;
}

export interface BraveSearchResponse {
  provider: "brave";
  configured: boolean;
  vertical: SearchVertical;
  query: string;
  page: number;
  count: number;
  cached?: boolean;
  error?: string;
  setupInstructions?: string;
  web: BraveWebResult[];
  images: BraveImageResult[];
  news: BraveNewsResult[];
  products: BraveProductResult[];
  local: BraveLocalResult[];
}

const BRAVE_ENDPOINTS = {
  web: "https://api.search.brave.com/res/v1/web/search",
  images: "https://api.search.brave.com/res/v1/images/search",
  news: "https://api.search.brave.com/res/v1/news/search",
  localPois: "https://api.search.brave.com/res/v1/local/pois",
} as const;

const CACHE_TTL_MS = 5 * 60_000;
const CACHE_MAX = 80;
const searchCache = new Map<string, { data: BraveSearchResponse; expiresAt: number }>();

function getBraveApiKey(): string {
  return (process.env.BRAVE_API_KEY ?? "").trim();
}

export function isBraveSearchConfigured(): boolean {
  return getBraveApiKey().length > 0;
}

export function safeExternalUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function getCached(key: string): BraveSearchResponse | null {
  const hit = searchCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    searchCache.delete(key);
    return null;
  }
  return { ...hit.data, cached: true };
}

function setCached(key: string, data: BraveSearchResponse): void {
  if (searchCache.size >= CACHE_MAX) {
    const oldest = searchCache.keys().next().value;
    if (oldest) searchCache.delete(oldest);
  }
  searchCache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function buildBraveUnconfiguredResponse(
  vertical: SearchVertical,
  query: string
): BraveSearchResponse {
  return {
    provider: "brave",
    configured: false,
    vertical,
    query,
    page: 1,
    count: 0,
    error: "BRAVE_API_KEY is not configured on the server yet.",
    setupInstructions:
      "Add BRAVE_API_KEY in Settings > Secrets with your Brave Search API subscription token to enable live web, image, news, product, and local search.",
    web: [],
    images: [],
    news: [],
    products: [],
    local: [],
  };
}

/**
 * Classifies whether a user query needs real-world internet search and which vertical fits best.
 * Returns null for timeless conceptual/coding/creative prompts so normal chat stays blazing fast.
 */
export function classifySearchIntent(
  userMessage: string,
  forceWebSearch = false
): SearchVertical | null {
  const text = userMessage.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // Explicit AI image generation/editing (not real image search)
  const isImageGeneration =
    /\b(generate|create|draw|design|edit|paint|sketch|render|illustrate|remove background|make a logo|create a poster|make a poster|svg|vector)\b/.test(
      lower
    ) && !/\b(real\s+photo|real\s+image|real\s+picture|search\s+.*(photo|image|pic)|find\s+.*(photo|image|pic))\b/.test(lower);

  const isExplicit3DRequest =
    /\b(3d\s*model|3d\s+house|3d\s+villa|3d\s+car|3d\s+version|glb|gltf|obj|stl|floor\s*plan)\b/.test(lower) &&
    /\b(create|build|make|generate|design|banao|bana do)\b/.test(lower);

  // Real Image Search (English, Hindi & Hinglish — distinct from AI generation and 3D model building)
  const hasImageWord =
    /\b(real\s+)?(images?|photos?|pictures?|pics?|photographs?|thumbnails?|reference photos?|tasveer|tasvir|chitra)\b/.test(
      lower
    ) || /फोटो|तस्वीर|इमेज|चित्र/.test(text);
  const hasSearchOrShowVerb =
    /\b(find|search|show|get|fetch|look up|send|give|share|bring|open|display|dikhao|dikha do|bhejo|bhej do|dhundo|dhundh|chahiye|de do|dedo|laao)\b/.test(
      lower
    ) || /दिखाओ|भेजो|ढूंढो|चाहिए|दो/.test(text);
  const isShortImagePhrase =
    hasImageWord &&
    text.split(/\s+/).length <= 8 &&
    !/\b(what is|how to|why |explain|difference|compress|resize|convert|format|camera setting|kya hota|kaise)\b/.test(
      lower
    );

  if (hasImageWord && !isImageGeneration && !isExplicit3DRequest && (hasSearchOrShowVerb || isShortImagePhrase)) {
    return "images";
  }

  // News search
  if (
    /\b(latest news|today'?s news|breaking news|current news|recent news|headlines|ai news|tech news|sports news|business news|national news|international news|government announcement|sarkari|recruitment news|exam date|aaj ki khabar|taaza khabar|taza khabar)\b/.test(
      lower
    ) ||
    /ताज़ा खबर|ताजा खबर|आज की खबर|समाचार/.test(text)
  ) {
    return "news";
  }

  // Product / price / shopping search
  if (
    /\b(price|prices|cost in|under\s+\d+|buy\s+|best\s+.*\s+(laptop|phone|mobile|smartphone|monitor|tv|headphones|earbuds|tablet|appliance|fridge|ac|camera|gpu|cpu)|compare\s+.*(price|laptop|phone)|amazon|flipkart|keemat|daam|bhav)\b/.test(
      lower
    ) &&
    !/\b(explain|write code|calculate|formula|3d model)\b/.test(lower)
  ) {
    return "products";
  }

  // Local / business search
  if (
    /\b(near me|nearby|in\s+(delhi|faridabad|noida|gurgaon|gurugram|mumbai|bangalore|bengaluru|hyderabad|chennai|kolkata|pune|jaipur|lucknow|ahmedabad|chandigarh|[a-z]+)\s*(shops?|restaurants?|hospitals?|clinics?|hotels?|cafes?|stores?|repair|dealers?|colleges?|gyms?|pharmacies?)|(restaurants?|shops?|hospitals?|hotels?|repair shops?)\s+(near|in)\s+)/.test(
      lower
    ) ||
    /\b(aas paas|mere paas|paas me)\b/.test(lower)
  ) {
    return "local";
  }

  // Explicit general live web search trigger
  if (
    /\b(search the web|search online|look up|google|brave search|latest version|current version|newest version|release date|what is the latest|who is the current|who won|current ceo|current prime minister|current president|today'?s match|live score|weather in|temperature in|stock price|bitcoin price|dollar rate|gold rate|rupee rate|exchange rate|government scheme|yojana|job notification|recruitment|vacancy|official website|documentation for|compare latest)\b/.test(
      lower
    )
  ) {
    return "web";
  }

  if (forceWebSearch) {
    return "web";
  }

  return null;
}

/**
 * Detects combined prompts like "Find a modern house design and create a 3D version".
 */
export function isReferencePlus3DPrompt(userMessage: string): boolean {
  const lower = userMessage.toLowerCase();
  const hasSearch = /\b(find|search|look up|reference|inspired by|real)\b/.test(lower);
  const has3D = /\b(3d|3-d|model|version|house|villa|car|building|product)\b/.test(lower);
  const hasCreate = /\b(create|build|make|generate|design|banao|bana do)\b/.test(lower);
  return hasSearch && has3D && hasCreate;
}

/**
 * Strips conversational command words from image search prompts so Brave receives a clean keyword query.
 * Example: "Search a real photo of Lamborghini" -> "Lamborghini"
 */
export function cleanSearchQuery(userMessage: string, vertical: SearchVertical): string {
  const original = userMessage.trim();
  if (vertical !== "images") return original.slice(0, 320);

  let q = original
    .replace(
      /^(please|pls|plz|can you|could you|hey orbis|orbis|yaar|bhai|mujh[ey]?|mujhe|mere ko)\s+/gi,
      ""
    )
    .replace(
      /^(find|search(?:\s+for)?|show(?:\s+me)?|get(?:\s+me)?|fetch(?:\s+me)?|look\s+up|send(?:\s+me)?|give(?:\s+me)?|share|display)\s+/i,
      ""
    )
    .replace(/\b(a|an|the|some|me|ek)\s+/gi, " ")
    .replace(
      /\b(real|actual|original|high\s+resolution|hd|4k|latest)?\s*(images?|photos?|pictures?|pics?|photographs?|thumbnails?|reference\s+photos?|tasveer|tasvir|chitra)\s*(of|for|about|ki|ka|ke)?\b/gi,
      " "
    )
    .replace(/\b(dikhao|dikha\s+do|bhejo|bhej\s+do|dhundo|dhundh\s+kar\s+do|chahiye|de\s+do|dedo|please|pls|in\s+chat|right\s+here)\b/gi, " ")
    .replace(/फोटो|तस्वीर|इमेज|चित्र|दिखाओ|भेजो|ढूंढो|चाहिए/g, " ")
    .replace(/[?.!,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return (q.length >= 2 ? q : original).slice(0, 200);
}

async function fetchBraveJson(
  endpointUrl: string,
  params: URLSearchParams,
  apiKey: string
): Promise<Record<string, unknown>> {
  const fullUrl = `${endpointUrl}?${params.toString()}`;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(fullUrl, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip",
          "X-Subscription-Token": apiKey,
        },
        signal: AbortSignal.timeout(8000),
      });

      if (res.ok) {
        return (await res.json()) as Record<string, unknown>;
      }

      const status = res.status;
      let errCode = "";
      let detail = "";
      try {
        const body = (await res.json()) as Record<string, unknown>;
        const errObj = (body?.error ?? {}) as Record<string, unknown>;
        errCode = typeof errObj.code === "string" ? errObj.code : "";
        detail =
          typeof errObj.detail === "string"
            ? errObj.detail
            : typeof body?.message === "string"
            ? body.message
            : "";
      } catch {
        // ignore non-json error body
      }

      if (status === 400 && errCode === "OPTION_NOT_IN_PLAN") {
        throw new Error(
          "Brave Search API returned 400 OPTION_NOT_IN_PLAN: this search option (such as Image Search or a requested parameter) is not included in your current Brave plan."
        );
      }
      if (status === 403 && errCode === "API_KEY_NOT_GRANTED") {
        throw new Error(
          "Brave Search API returned 403 API_KEY_NOT_GRANTED: this API key does not have permission for this Brave Search endpoint."
        );
      }
      if (status === 401) {
        throw new Error(
          "Brave Search API rejected BRAVE_API_KEY (401 Invalid API key). Please verify your subscription token in Settings > Secrets."
        );
      }
      if (status === 403) {
        throw new Error(
          `Brave Search API forbidden (403${errCode ? ` ${errCode}` : ""})${detail ? `: ${detail}` : ". Check your key permissions in the Brave Search dashboard."}`
        );
      }
      if (status === 429) {
        throw new Error("Brave Search API rate limit reached (429). Please wait a moment and try again.");
      }
      if (status >= 500 && attempt === 0) {
        lastError = new Error(`Brave Search API temporary server error (${status}).`);
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      throw new Error(
        `Brave Search API failed (${status}${errCode ? ` ${errCode}` : ""})${detail ? `: ${detail}` : ""}`
      );
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      const msg = lastError.message.toLowerCase();
      if (attempt === 0 && (msg.includes("fetch failed") || msg.includes("network") || msg.includes("econnreset"))) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      throw lastError;
    }
  }
  throw lastError ?? new Error("Brave Search API request failed.");
}

function extractPriceHint(text: string): string | undefined {
  const m = text.match(
    /(?:₹|Rs\.?\s*|INR\s*|\$|€|£)\s?[0-9][0-9,]*(?:\.[0-9]{1,2})?(?:\s?(?:k|K|lakh|lakhs|L|cr|Cr)\b)?/
  );
  if (!m) return undefined;
  const candidate = m[0].trim();
  const digits = candidate.replace(/[^0-9]/g, "");
  // Avoid false-positive tiny numbers like "₹89" from broken marketing text when not paired with a suffix
  if (digits.length < 3 && !/(?:k|lakh|cr|L|\.[0-9])/i.test(candidate)) {
    return undefined;
  }
  return candidate;
}

export async function runBraveSearch(params: {
  userId?: string;
  query: string;
  vertical: SearchVertical;
  page?: number;
  count?: number;
  country?: string;
  searchLang?: string;
}): Promise<BraveSearchResponse> {
  const cleanQuery = cleanSearchQuery(params.query, params.vertical);
  const page = Math.max(1, Math.min(5, Math.floor(params.page ?? 1)));
  const maxCount = params.vertical === "images" ? 20 : 12;
  const defaultCount = params.vertical === "images" ? 20 : 6;
  const count = Math.max(1, Math.min(maxCount, Math.floor(params.count ?? defaultCount)));
  const country = (params.country ?? "IN").toUpperCase();
  const searchLang = params.searchLang ?? "en";
  const offset = (page - 1) * count;

  if (!cleanQuery) {
    return {
      provider: "brave",
      configured: isBraveSearchConfigured(),
      vertical: params.vertical,
      query: "",
      page,
      count: 0,
      error: "Please enter a search query.",
      web: [],
      images: [],
      news: [],
      products: [],
      local: [],
    };
  }

  const apiKey = getBraveApiKey();
  if (!apiKey) {
    return buildBraveUnconfiguredResponse(params.vertical, cleanQuery);
  }

  const cacheKey = `${params.vertical}|${page}|${count}|${params.country ?? "in"}|${cleanQuery.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const t0 = Date.now();
  try {
    const out: BraveSearchResponse = {
      provider: "brave",
      configured: true,
      vertical: params.vertical,
      query: cleanQuery,
      page,
      count: 0,
      web: [],
      images: [],
      news: [],
      products: [],
      local: [],
    };

    if (params.vertical === "images") {
      const qs = new URLSearchParams({
        q: cleanQuery,
        country,
        search_lang: searchLang,
        count: String(count),
        safesearch: "strict",
      });
      const data = await fetchBraveJson(BRAVE_ENDPOINTS.images, qs, apiKey);
      const rawResults = Array.isArray(data.results) ? (data.results as Array<Record<string, unknown>>) : [];
      for (const r of rawResults) {
        const pageUrl = safeExternalUrl(r.url);
        const thumbObj = (r.thumbnail ?? {}) as Record<string, unknown>;
        const propObj = (r.properties ?? {}) as Record<string, unknown>;
        const thumbnailUrl = safeExternalUrl(thumbObj.src);
        const originalUrl = safeExternalUrl(propObj.url);
        if (!pageUrl || (!thumbnailUrl && !originalUrl)) continue;
        out.images.push({
          title: String(r.title ?? cleanQuery).slice(0, 140),
          url: pageUrl,
          thumbnailUrl: thumbnailUrl ?? originalUrl!,
          thumbnailWidth: typeof thumbObj.width === "number" ? thumbObj.width : undefined,
          thumbnailHeight: typeof thumbObj.height === "number" ? thumbObj.height : undefined,
          imageUrl: originalUrl,
          source: typeof r.source === "string" && r.source ? r.source : getHostname(pageUrl),
          width: typeof propObj.width === "number" ? propObj.width : undefined,
          height: typeof propObj.height === "number" ? propObj.height : undefined,
          confidence: typeof r.confidence === "string" ? r.confidence : undefined,
        });
      }
      out.count = out.images.length;
    } else if (params.vertical === "news") {
      const qs = new URLSearchParams({
        q: cleanQuery,
        count: String(count),
        offset: String(offset),
        freshness: "pw",
        safesearch: "moderate",
      });
      if (params.country) qs.set("country", params.country);
      const data = await fetchBraveJson(BRAVE_ENDPOINTS.news, qs, apiKey);
      const rawResults = Array.isArray(data.results) ? (data.results as Array<Record<string, unknown>>) : [];
      for (const r of rawResults) {
        const url = safeExternalUrl(r.url);
        if (!url) continue;
        const metaUrl = (r.meta_url ?? {}) as Record<string, unknown>;
        const thumbObj = (r.thumbnail ?? {}) as Record<string, unknown>;
        out.news.push({
          title: String(r.title ?? "Article").slice(0, 180),
          url,
          description: String(r.description ?? "").slice(0, 320),
          publisher:
            typeof metaUrl.hostname === "string" && metaUrl.hostname
              ? metaUrl.hostname.replace(/^www\./, "")
              : getHostname(url),
          age: typeof r.age === "string" ? r.age : undefined,
          pageAge: typeof r.page_age === "string" ? r.page_age : undefined,
          thumbnail: safeExternalUrl(thumbObj.src),
        });
      }
      out.count = out.news.length;
    } else if (params.vertical === "local") {
      const qs = new URLSearchParams({
        q: cleanQuery,
        count: String(Math.min(10, count)),
        result_filter: "locations,web",
      });
      if (params.country) qs.set("country", params.country);
      const data = await fetchBraveJson(BRAVE_ENDPOINTS.web, qs, apiKey);
      const locs = ((data.locations ?? {}) as Record<string, unknown>).results;
      const locResults = Array.isArray(locs) ? (locs as Array<Record<string, unknown>>) : [];

      for (const l of locResults.slice(0, Math.min(10, count))) {
        const name = String(l.title ?? "").trim();
        if (!name) continue;
        const postal = (l.postal_address ?? {}) as Record<string, unknown>;
        const addressParts = [
          postal.streetAddress,
          postal.addressLocality,
          postal.addressRegion,
          postal.postalCode,
        ]
          .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
          .join(", ");
        const ratingObj = (l.rating ?? {}) as Record<string, unknown>;
        const contactObj = (l.contact ?? {}) as Record<string, unknown>;
        const opening = Array.isArray(l.opening_hours) ? String(l.opening_hours[0] ?? "") : undefined;
        out.local.push({
          name: name.slice(0, 120),
          url: safeExternalUrl(l.url),
          address: addressParts || undefined,
          phone: typeof contactObj.telephone === "string" ? contactObj.telephone : undefined,
          rating: typeof ratingObj.ratingValue === "number" ? ratingObj.ratingValue : undefined,
          ratingCount: typeof ratingObj.ratingCount === "number" ? ratingObj.ratingCount : undefined,
          priceRange: typeof l.price_range === "string" ? l.price_range : undefined,
          hours: opening || undefined,
          categories: Array.isArray(l.categories) ? l.categories.map(String).slice(0, 3) : undefined,
          description: typeof l.description === "string" ? l.description.slice(0, 220) : undefined,
        });
      }

      // Also include genuine web fallback results when Brave returns fewer structured places
      const webResults = ((data.web ?? {}) as Record<string, unknown>).results;
      if (Array.isArray(webResults)) {
        for (const r of (webResults as Array<Record<string, unknown>>).slice(0, 4)) {
          const url = safeExternalUrl(r.url);
          if (!url) continue;
          const thumbObj = (r.thumbnail ?? {}) as Record<string, unknown>;
          out.web.push({
            title: String(r.title ?? "").slice(0, 160),
            url,
            description: String(r.description ?? "").slice(0, 280),
            hostname: getHostname(url),
            thumbnail: safeExternalUrl(thumbObj.src),
          });
        }
      }
      out.count = out.local.length + out.web.length;
    } else if (params.vertical === "products") {
      const qs = new URLSearchParams({
        q: cleanQuery,
        count: String(count),
        extra_snippets: "true",
        safesearch: "moderate",
      });
      if (params.country) qs.set("country", params.country);
      const data = await fetchBraveJson(BRAVE_ENDPOINTS.web, qs, apiKey);
      const webResults = ((data.web ?? {}) as Record<string, unknown>).results;
      if (Array.isArray(webResults)) {
        for (const r of webResults as Array<Record<string, unknown>>) {
          const url = safeExternalUrl(r.url);
          if (!url) continue;
          const desc = String(r.description ?? "");
          const extras = Array.isArray(r.extra_snippets) ? r.extra_snippets.map(String) : [];
          const combined = `${String(r.title ?? "")} ${desc} ${extras.join(" ")}`;
          const thumbObj = (r.thumbnail ?? {}) as Record<string, unknown>;
          const ratingObj = (r.product_review ?? r.rating ?? {}) as Record<string, unknown>;
          const availMatch = combined.match(/\b(In stock|Out of stock|Currently unavailable)\b/i);
          out.products.push({
            title: String(r.title ?? "Product").slice(0, 160),
            url,
            description: desc.slice(0, 260),
            merchant: getHostname(url),
            price: extractPriceHint(combined),
            thumbnail: safeExternalUrl(thumbObj.src),
            availability: availMatch ? availMatch[1] : undefined,
            rating: typeof ratingObj.ratingValue === "number" ? ratingObj.ratingValue : undefined,
          });
        }
      }
      out.count = out.products.length;
    } else {
      const qs = new URLSearchParams({
        q: cleanQuery,
        count: String(count),
        offset: String(offset),
        extra_snippets: "true",
        safesearch: "moderate",
      });
      if (params.country) qs.set("country", params.country);
      const data = await fetchBraveJson(BRAVE_ENDPOINTS.web, qs, apiKey);
      const webResults = ((data.web ?? {}) as Record<string, unknown>).results;
      if (Array.isArray(webResults)) {
        for (const r of webResults as Array<Record<string, unknown>>) {
          const url = safeExternalUrl(r.url);
          if (!url) continue;
          const thumbObj = (r.thumbnail ?? {}) as Record<string, unknown>;
          out.web.push({
            title: String(r.title ?? "Result").slice(0, 160),
            url,
            description: String(r.description ?? "").slice(0, 320),
            hostname: getHostname(url),
            age: typeof r.age === "string" ? r.age : undefined,
            thumbnail: safeExternalUrl(thumbObj.src),
            extraSnippets: Array.isArray(r.extra_snippets)
              ? r.extra_snippets.map((s) => String(s).slice(0, 240)).slice(0, 3)
              : undefined,
          });
        }
      }
      out.count = out.web.length;
    }

    setCached(cacheKey, out);
    if (params.userId) {
      void recordUsageEvent({
        userId: params.userId,
        eventType: `brave_${params.vertical}`,
        model: "brave-search-api",
        status: "ok",
        durationMs: Date.now() - t0,
      });
    }
    return out;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Brave Search request failed.";
    if (params.userId) {
      void recordUsageEvent({
        userId: params.userId,
        eventType: `brave_${params.vertical}`,
        model: "brave-search-api",
        status: "error",
        durationMs: Date.now() - t0,
      });
    }
    return {
      provider: "brave",
      configured: true,
      vertical: params.vertical,
      query: cleanQuery,
      page,
      count: 0,
      error: message,
      web: [],
      images: [],
      news: [],
      products: [],
      local: [],
    };
  }
}

export function formatBraveContextForModel(res: BraveSearchResponse): {
  contextText: string;
  sources: Array<{ url: string; title?: string }>;
} {
  const sources: Array<{ url: string; title?: string }> = [];
  const seen = new Set<string>();
  const addSrc = (url: string | undefined, title?: string) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    sources.push({ url, title });
  };

  if (!res.configured) {
    return {
      contextText:
        "Brave Search API is NOT configured (BRAVE_API_KEY missing). Be honest: do NOT invent live news, prices, URLs, business addresses, ratings, or search results. Briefly mention that adding BRAVE_API_KEY in Settings > Secrets enables real-time Brave web/image/news/product/local search.",
      sources: [],
    };
  }

  if (res.error) {
    return {
      contextText: `Live Brave Search failed honestly with error: "${res.error}". Explain the failure clearly and DO NOT fabricate search results, URLs, prices, or dates.`,
      sources: [],
    };
  }

  const lines: string[] = [];
  if (res.vertical === "images" && res.images.length > 0) {
    lines.push(`LIVE BRAVE IMAGE SEARCH RESULTS FOR: "${res.query}" (${res.images.length} real web images)`);
    lines.push(
      "CRITICAL INSTRUCTION: Orbis AI IS ALREADY DISPLAYING the interactive real image gallery with thumbnails, original image links, and source page links directly below this reply inside the chat. " +
        "NEVER say 'I cannot send photos', 'Main direct photo send nahi kar sakta', or anything refusing to show images. " +
        "Instead, give a concise, friendly 1-3 line intro in the user's language (English, Hindi, or Hinglish) saying real photos are shown below, mention 1-3 verified source sites using Markdown links [Title](URL) only from the list below, and clearly note they are external web photos (not AI-generated)."
    );
  } else {
    lines.push(`LIVE BRAVE ${res.vertical.toUpperCase()} SEARCH RESULTS FOR: "${res.query}"`);
    lines.push("RULES: Ground your answer strictly in the verified results below. Include clickable Markdown citations [Title](URL) only from these URLs. Never invent prices, dates, availability, ratings, or claims not supported by these snippets.");
  }

  res.web.forEach((w, i) => {
    addSrc(w.url, w.title);
    const extra = w.extraSnippets?.length ? ` | Extra: ${w.extraSnippets.join(" ")}` : "";
    lines.push(`[W${i + 1}] ${w.title} (${w.hostname}${w.age ? `, ${w.age}` : ""})\nURL: ${w.url}\nSnippet: ${w.description}${extra}`);
  });

  res.news.forEach((n, i) => {
    addSrc(n.url, n.title);
    lines.push(`[N${i + 1}] ${n.title} — ${n.publisher}${n.age ? ` (${n.age})` : ""}\nURL: ${n.url}\nSnippet: ${n.description}`);
  });

  res.products.forEach((p, i) => {
    addSrc(p.url, p.title);
    const meta = [
      p.merchant,
      p.price ? `Price found in snippet: ${p.price}` : "Price not listed in snippet",
      p.availability ? `Availability: ${p.availability}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    lines.push(`[P${i + 1}] ${p.title} (${meta})\nURL: ${p.url}\nSnippet: ${p.description}`);
  });

  res.local.forEach((l, i) => {
    if (l.url) addSrc(l.url, l.name);
    const parts = [
      l.address ? `Address: ${l.address}` : "",
      l.rating !== undefined ? `Rating: ${l.rating}${l.ratingCount ? ` (${l.ratingCount} reviews)` : ""}` : "",
      l.phone ? `Phone: ${l.phone}` : "",
      l.hours ? `Hours: ${l.hours}` : "",
      l.priceRange ? `Price: ${l.priceRange}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    lines.push(`[L${i + 1}] ${l.name}${parts ? ` — ${parts}` : ""}${l.url ? `\nURL: ${l.url}` : ""}`);
  });

  res.images.slice(0, 8).forEach((img, i) => {
    addSrc(img.url, img.title);
    lines.push(`[IMG${i + 1}] ${img.title} (${img.source}) — Page URL: ${img.url}`);
  });

  if (sources.length === 0 && res.local.length === 0 && res.images.length === 0) {
    lines.push("No results returned by Brave Search for this query.");
  }

  return { contextText: lines.join("\n\n"), sources };
}
