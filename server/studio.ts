import crypto from "crypto";
import { createInteractionSafe, formatGeminiError } from "./gemini_client.ts";
import { execute, flushDatabase, queryAll, queryOne } from "./database.ts";
import { extractTextFromUpload, sanitizeFilename } from "./rag.ts";
import {
  buildShowcaseModel,
  detectShowcaseArchetype,
  extractQuickColor,
  type ShowcaseCustomization,
} from "../src/lib/showcaseModels.ts";
import { HOUSE_PRESETS, buildHouseModelSpec } from "../src/lib/houseBuilder.ts";

export type CreationKind =
  | "3d_model"
  | "3d_video"
  | "2d_video"
  | "3d_image"
  | "college_project";

export interface StudioAttachment {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}

export interface SearchHistoryRecord {
  id: string;
  user_id: string;
  scope: "3d_model" | "architecture" | "3d_video";
  query: string;
  category: string;
  environment: string;
  creation_id: string | null;
  has_attachments: number;
  created_at: number;
}

export interface CreationRecord {
  id: string;
  user_id: string;
  kind: CreationKind;
  category: string;
  title: string;
  prompt: string;
  spec_json: string;
  created_at: number;
}

export const CHAT_CATEGORIES = [
  "general",
  "college",
  "coding",
  "math",
  "documents",
  "research",
  "creative",
] as const;

export const MODEL_3D_CATEGORIES = [
  "architecture_builder",
  "vehicles",
  "architecture",
  "scifi",
  "nature",
  "characters",
  "objects",
] as const;

export const VIDEO_2D_CATEGORIES = [
  "explainer",
  "story",
  "nature",
  "scifi",
  "motion",
] as const;

export const VIDEO_3D_CATEGORIES = [
  "showcase",
  "architecture",
  "story",
  "scifi",
  "explainer",
] as const;

export const VALID_ENVIRONMENTS = [
  "studio",
  "white_cyclorama",
  "architect_desk",
  "city_street",
  "garden_day",
  "sunset_ridge",
  "ocean_horizon",
] as const;

export type StudioEnvironmentId = (typeof VALID_ENVIRONMENTS)[number];

function safeEnv(val: unknown, fallback: StudioEnvironmentId = "studio"): StudioEnvironmentId {
  if (typeof val === "string" && (VALID_ENVIRONMENTS as readonly string[]).includes(val)) {
    return val as StudioEnvironmentId;
  }
  return fallback;
}

export const COLLEGE_TRACKS = [
  "cs_ai",
  "web_dev",
  "data_science",
  "iot_embedded",
  "cybersecurity",
  "mobile_app",
  "civil_arch",
] as const;

export function inferChatCategory(text: string): string {
  const lower = text.toLowerCase();
  if (/\b(college|university|semester|final year|major project|mini project|btech|b\.tech|bca|mca|msc|bsc|synopsis|viva|ppt|presentation|thesis|assignment|lab report|ieee|capstone)\b/.test(lower)) {
    return "college";
  }
  if (/\b(code|python|javascript|typescript|react|fastapi|api|bug|error|sql|database|algorithm|function|class|html|css|git|docker|linux)\b/.test(lower)) {
    return "coding";
  }
  if (/\b(math|calculate|equation|integral|matrix|probability|vram|gb|formula|algebra|calculus|geometry|sum|percent)\b/.test(lower)) {
    return "math";
  }
  if (/\b(pdf|docx|document|summarize this file|uploaded|excerpt|rag)\b/.test(lower)) {
    return "documents";
  }
  if (/\b(story|poem|script|design|logo|name|brand|creative|video|3d|model|animation|house|villa)\b/.test(lower)) {
    return "creative";
  }
  if (/\b(search|latest|news|compare|research|paper|explain|difference|history|benchmark)\b/.test(lower)) {
    return "research";
  }
  return "general";
}

function clamp(n: number, min: number, max: number, fallback = 0): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

function safeHex(val: unknown, fallback = "#3b82f6"): string {
  if (typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

const VALID_SHAPES = new Set([
  "box",
  "rounded_box",
  "extrude",
  "lathe",
  "tube",
  "wedge",
  "dome",
  "arch",
  "sphere",
  "cylinder",
  "cone",
  "torus",
  "icosahedron",
  "dodecahedron",
  "octahedron",
  "capsule",
  "ring",
  "plane",
]);

const VALID_ANIMS = new Set(["none", "spin_y", "spin_x", "bob", "pulse"]);

const VALID_MATERIALS = new Set([
  "default",
  "wood",
  "brick",
  "stucco",
  "concrete",
  "roof_tile",
  "glass",
  "metal",
  "grass",
  "stone",
  "water",
  "car_paint",
  "carbon_fiber",
  "rubber",
  "chrome",
  "anodized",
  "leather",
  "fabric",
  "asphalt",
  "emissive",
  "wood_slats",
  "marble_dark",
  "tile_floor",
]);

export interface Model3DPart {
  name: string;
  shape: string;
  group?: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  color: string;
  metalness: number;
  roughness: number;
  material?: string;
  clearcoat?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  animation?: string;
  profilePoints?: [number, number][];
  pathPoints?: [number, number, number][];
  depth?: number;
  bevel?: number;
  tubeRadius?: number;
  signText?: string;
  signSubtext?: string;
  signIcon?: "kitchen" | "dining" | "house" | "store";
  cutawayHide?: boolean;
}

export interface Model3DSpec {
  title: string;
  description: string;
  background: string;
  keyLightColor: string;
  rimLightColor: string;
  engine?: "procedural_cad" | "ai_sculpt" | "architecture_builder";
  archetype?: string;
  environment?: StudioEnvironmentId;
  requirements?: string;
  referenceImageCount?: number;
  sourceFiles?: string[];
  specs?: Array<{ label: string; value: string }>;
  buildNotes?: string[];
  parts: Model3DPart[];
}

export interface Video3DScene {
  title: string;
  caption: string;
  durationSec: number;
  environment: StudioEnvironmentId;
  lighting: "showroom" | "studio" | "daylight" | "sunset" | "night";
  motion: "orbit" | "dolly" | "flythrough" | "reveal" | "turntable";
  camFrom: [number, number, number];
  camTo: [number, number, number];
  targetFrom: [number, number, number];
  targetTo: [number, number, number];
  fov?: number;
  explodeFrom?: number;
  explodeTo?: number;
}

export interface Video3DSpec {
  title: string;
  summary: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  environment: StudioEnvironmentId;
  requirements?: string;
  referenceImageCount?: number;
  sourceFiles?: string[];
  model: Model3DSpec;
  scenes: Video3DScene[];
}

export interface Video2DElement {
  type: string;
  x: number;
  y: number;
  toX?: number;
  toY?: number;
  scale: number;
  toScale?: number;
  rotation?: number;
  toRotation?: number;
  opacity?: number;
  toOpacity?: number;
  color: string;
  accentColor?: string;
  text?: string;
  easing?: string;
}

export interface Video2DScene {
  title: string;
  caption: string;
  durationSec: number;
  skyTop: string;
  skyBottom: string;
  groundColor: string;
  hasGround: boolean;
  cameraZoomFrom: number;
  cameraZoomTo: number;
  elements: Video2DElement[];
}

export interface Video2DSpec {
  title: string;
  summary: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  scenes: Video2DScene[];
}

function sanitizeProfilePoints(raw: unknown): [number, number][] | undefined {
  if (!Array.isArray(raw) || raw.length < 2) return undefined;
  const out: [number, number][] = [];
  for (const pt of raw.slice(0, 32)) {
    if (Array.isArray(pt) && pt.length >= 2) {
      out.push([clamp(pt[0] as number, -12, 12, 0), clamp(pt[1] as number, -12, 12, 0)]);
    }
  }
  return out.length >= 2 ? out : undefined;
}

function sanitizePathPoints(raw: unknown): [number, number, number][] | undefined {
  if (!Array.isArray(raw) || raw.length < 2) return undefined;
  const out: [number, number, number][] = [];
  for (const pt of raw.slice(0, 24)) {
    if (Array.isArray(pt) && pt.length >= 3) {
      out.push([
        clamp(pt[0] as number, -14, 14, 0),
        clamp(pt[1] as number, -6, 16, 0),
        clamp(pt[2] as number, -14, 14, 0),
      ]);
    }
  }
  return out.length >= 2 ? out : undefined;
}

function sanitize3DSpec(raw: Record<string, unknown>, fallbackTitle: string): Model3DSpec {
  const partsRaw = Array.isArray(raw.parts) ? raw.parts : [];
  const parts: Model3DPart[] = partsRaw.slice(0, 260).map((item, idx) => {
    const p = (item ?? {}) as Record<string, unknown>;
    const pos = Array.isArray(p.position) ? p.position : [0, 0, 0];
    const rot = Array.isArray(p.rotation) ? p.rotation : [0, 0, 0];
    const scl = Array.isArray(p.scale) ? p.scale : [1, 1, 1];
    const shape =
      typeof p.shape === "string" && VALID_SHAPES.has(p.shape) ? p.shape : "rounded_box";
    const animation =
      typeof p.animation === "string" && VALID_ANIMS.has(p.animation) ? p.animation : "none";
    const material =
      typeof p.material === "string" && VALID_MATERIALS.has(p.material) ? p.material : "default";
    const profilePoints = sanitizeProfilePoints(p.profilePoints);
    const pathPoints = sanitizePathPoints(p.pathPoints);
    return {
      name: typeof p.name === "string" ? p.name.slice(0, 48) : `part_${idx + 1}`,
      shape,
      group: typeof p.group === "string" ? p.group.trim().slice(0, 32) : undefined,
      position: [
        clamp(pos[0] as number, -16, 16, 0),
        clamp(pos[1] as number, -6, 18, 0.5),
        clamp(pos[2] as number, -16, 16, 0),
      ],
      rotation: [
        clamp(rot[0] as number, -Math.PI * 2, Math.PI * 2, 0),
        clamp(rot[1] as number, -Math.PI * 2, Math.PI * 2, 0),
        clamp(rot[2] as number, -Math.PI * 2, Math.PI * 2, 0),
      ],
      scale: [
        clamp(scl[0] as number, 0.02, 24, 1),
        clamp(scl[1] as number, 0.02, 24, 1),
        clamp(scl[2] as number, 0.02, 24, 1),
      ],
      color: safeHex(p.color, "#64748b"),
      metalness: clamp(p.metalness as number, 0, 1, 0.35),
      roughness: clamp(p.roughness as number, 0.04, 1, 0.45),
      material,
      clearcoat: p.clearcoat !== undefined ? clamp(p.clearcoat as number, 0, 1, 0) : undefined,
      emissive: p.emissive ? safeHex(p.emissive, "#000000") : undefined,
      emissiveIntensity: p.emissiveIntensity ? clamp(p.emissiveIntensity as number, 0, 3.5, 0) : 0,
      opacity: p.opacity !== undefined ? clamp(p.opacity as number, 0.1, 1, 1) : 1,
      animation,
      profilePoints,
      pathPoints,
      depth: p.depth !== undefined ? clamp(p.depth as number, 0.02, 20, 1) : undefined,
      bevel: p.bevel !== undefined ? clamp(p.bevel as number, 0, 0.32, 0.06) : undefined,
      tubeRadius: p.tubeRadius !== undefined ? clamp(p.tubeRadius as number, 0.005, 0.8, 0.05) : undefined,
      signText: typeof p.signText === "string" && p.signText.trim() ? p.signText.trim().slice(0, 48) : undefined,
      signSubtext: typeof p.signSubtext === "string" && p.signSubtext.trim() ? p.signSubtext.trim().slice(0, 48) : undefined,
      signIcon:
        p.signIcon === "kitchen" || p.signIcon === "dining" || p.signIcon === "house" || p.signIcon === "store"
          ? p.signIcon
          : undefined,
      cutawayHide: Boolean(p.cutawayHide),
    };
  });

  if (parts.length === 0) {
    throw new Error("The 3D generator returned an empty scene. Please try a more descriptive prompt.");
  }

  const engine =
    raw.engine === "procedural_cad" || raw.engine === "ai_sculpt" || raw.engine === "architecture_builder"
      ? raw.engine
      : "ai_sculpt";

  const specs = Array.isArray(raw.specs)
    ? raw.specs
        .slice(0, 10)
        .map((s) => {
          const obj = (s ?? {}) as Record<string, unknown>;
          return {
            label: String(obj.label ?? "").slice(0, 32),
            value: String(obj.value ?? "").slice(0, 64),
          };
        })
        .filter((s) => s.label && s.value)
    : undefined;

  const buildNotes = Array.isArray(raw.buildNotes)
    ? raw.buildNotes.slice(0, 8).map((n) => String(n).slice(0, 200)).filter(Boolean)
    : undefined;

  return {
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 72) : fallbackTitle,
    description: typeof raw.description === "string" ? raw.description.slice(0, 360) : "",
    background: safeHex(raw.background, "#0d1322"),
    keyLightColor: safeHex(raw.keyLightColor, "#fff4e2"),
    rimLightColor: safeHex(raw.rimLightColor, "#60a5fa"),
    engine,
    archetype: typeof raw.archetype === "string" ? raw.archetype.slice(0, 32) : undefined,
    environment: raw.environment ? safeEnv(raw.environment) : undefined,
    requirements: typeof raw.requirements === "string" && raw.requirements.trim() ? raw.requirements.trim().slice(0, 800) : undefined,
    referenceImageCount: typeof raw.referenceImageCount === "number" ? raw.referenceImageCount : undefined,
    sourceFiles: Array.isArray(raw.sourceFiles)
      ? raw.sourceFiles.map((s) => String(s).slice(0, 80)).slice(0, 6)
      : undefined,
    specs,
    buildNotes,
    parts,
  };
}

const VALID_2D_TYPES = new Set([
  "sun",
  "moon",
  "cloud",
  "mountain",
  "building",
  "tree",
  "car",
  "rocket",
  "planet",
  "star_field",
  "bird",
  "wave",
  "character",
  "circle",
  "rect",
  "triangle",
  "particles",
  "orbit_ring",
  "text_badge",
]);

const VALID_EASINGS = new Set(["linear", "easeInOut", "easeOut", "bounce"]);

function sanitize2DSpec(
  raw: Record<string, unknown>,
  fallbackTitle: string,
  aspectRatio: "16:9" | "9:16" | "1:1"
): Video2DSpec {
  const scenesRaw = Array.isArray(raw.scenes) ? raw.scenes : [];
  const scenes: Video2DScene[] = scenesRaw.slice(0, 6).map((item, sIdx) => {
    const sc = (item ?? {}) as Record<string, unknown>;
    const elsRaw = Array.isArray(sc.elements) ? sc.elements : [];
    const elements: Video2DElement[] = elsRaw.slice(0, 18).map((elItem) => {
      const el = (elItem ?? {}) as Record<string, unknown>;
      const type =
        typeof el.type === "string" && VALID_2D_TYPES.has(el.type) ? el.type : "circle";
      const x = clamp(el.x as number, -0.3, 1.3, 0.5);
      const y = clamp(el.y as number, -0.3, 1.3, 0.5);
      const scale = clamp(el.scale as number, 0.2, 4, 1);
      return {
        type,
        x,
        y,
        toX: el.toX !== undefined ? clamp(el.toX as number, -0.3, 1.3, x) : x,
        toY: el.toY !== undefined ? clamp(el.toY as number, -0.3, 1.3, y) : y,
        scale,
        toScale: el.toScale !== undefined ? clamp(el.toScale as number, 0.2, 4, scale) : scale,
        rotation: el.rotation !== undefined ? clamp(el.rotation as number, -360, 360, 0) : 0,
        toRotation: el.toRotation !== undefined ? clamp(el.toRotation as number, -360, 360, 0) : 0,
        opacity: el.opacity !== undefined ? clamp(el.opacity as number, 0, 1, 1) : 1,
        toOpacity: el.toOpacity !== undefined ? clamp(el.toOpacity as number, 0, 1, 1) : 1,
        color: safeHex(el.color, "#60a5fa"),
        accentColor: el.accentColor ? safeHex(el.accentColor, "#a78bfa") : undefined,
        text: typeof el.text === "string" ? el.text.slice(0, 48) : undefined,
        easing:
          typeof el.easing === "string" && VALID_EASINGS.has(el.easing) ? el.easing : "easeInOut",
      };
    });

    return {
      title: typeof sc.title === "string" ? sc.title.slice(0, 60) : `Scene ${sIdx + 1}`,
      caption: typeof sc.caption === "string" ? sc.caption.slice(0, 160) : "",
      durationSec: clamp(sc.durationSec as number, 2, 6, 3.5),
      skyTop: safeHex(sc.skyTop, "#0b1430"),
      skyBottom: safeHex(sc.skyBottom, "#1e2e5c"),
      groundColor: safeHex(sc.groundColor, "#0f172a"),
      hasGround: Boolean(sc.hasGround ?? true),
      cameraZoomFrom: clamp(sc.cameraZoomFrom as number, 0.9, 1.4, 1),
      cameraZoomTo: clamp(sc.cameraZoomTo as number, 0.9, 1.4, 1.06),
      elements,
    };
  });

  if (scenes.length === 0) {
    throw new Error("The 2D video generator returned no scenes. Please try a clearer description.");
  }

  return {
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 70) : fallbackTitle,
    summary: typeof raw.summary === "string" ? raw.summary.slice(0, 260) : "",
    aspectRatio,
    scenes,
  };
}

async function prepareMultimodalAttachments(attachments: StudioAttachment[] = []): Promise<{
  imageBlocks: Array<{ type: "image"; mime_type: string; data: string }>;
  fileTexts: string[];
  sourceFiles: string[];
}> {
  const imageBlocks: Array<{ type: "image"; mime_type: string; data: string }> = [];
  const fileTexts: string[] = [];
  const sourceFiles: string[] = [];

  for (const att of attachments.slice(0, 5)) {
    const cleanName = sanitizeFilename(att.originalname);
    sourceFiles.push(cleanName);
    if (/^image\/(jpeg|jpg|png|webp|gif)$/i.test(att.mimetype)) {
      const normalizedMime = att.mimetype.toLowerCase() === "image/jpg" ? "image/jpeg" : att.mimetype.toLowerCase();
      imageBlocks.push({
        type: "image",
        mime_type: normalizedMime,
        data: att.buffer.toString("base64"),
      });
    } else {
      try {
        const text = await extractTextFromUpload(att.buffer, cleanName, att.mimetype);
        if (text) {
          fileTexts.push(`--- File: ${cleanName} ---\n${text.slice(0, 6000)}`);
        }
      } catch {
        // Ignore unreadable binary files gracefully while keeping other attachments
      }
    }
  }
  return { imageBlocks, fileTexts, sourceFiles };
}

function build3DInputContent(
  textPrompt: string,
  imageBlocks: Array<{ type: "image"; mime_type: string; data: string }>
): string | Array<{ type: "image"; mime_type: string; data: string } | { type: "text"; text: string }> {
  if (imageBlocks.length === 0) return textPrompt;
  return [...imageBlocks, { type: "text", text: textPrompt }];
}

function detectArchPresetFromPrompt(prompt: string): (typeof HOUSE_PRESETS)[number] | null {
  const l = prompt.toLowerCase();
  const find = (style: string) => HOUSE_PRESETS.find((p) => p.config.style === style) || null;
  if (/\b(modular kitchen|kitchen showroom|kitchen store|kitchen display)\b/.test(l)) {
    return find("kitchen_showroom");
  }
  if (/\b(kitchen.*dining|dining studio|open concept kitchen|cafe|restaurant)\b/.test(l)) {
    return find("kitchen_dining");
  }
  if (/\b(retail|supermarket|grocery|shop|store layout|gondola|boutique|showroom)\b/.test(l)) {
    return find("retail_shop");
  }
  if (/\b(50\s*[x×]\s*50|2500|2,500|luxury house|luxury villa|modern house)\b/.test(l)) {
    return find("luxury_house_50");
  }
  if (/\b(brick townhouse|cantilever|terracotta|narrow lot|h2|townhouse)\b/.test(l)) {
    return find("cantilever_brick");
  }
  if (/\b(glass villa|cutaway|corner glass|furnished villa|glass house)\b/.test(l)) {
    return find("glass_villa");
  }
  if (/\b(cottage|cabin|timber house|chalet)\b/.test(l)) {
    return find("cottage");
  }
  if (/\b(duplex|3-floor|3 floor|skyline house)\b/.test(l)) {
    return find("duplex");
  }
  if (/\b(heritage|classic brick|brick home|gable house)\b/.test(l)) {
    return find("heritage");
  }
  if (/\b(modern villa|sunset villa|pool villa)\b/.test(l)) {
    return find("modern");
  }
  return null;
}

export async function recordSearchHistory(
  userId: string,
  entry: {
    scope: "3d_model" | "architecture" | "3d_video";
    query: string;
    category?: string;
    environment?: string;
    creationId?: string | null;
    hasAttachments?: boolean;
  }
): Promise<SearchHistoryRecord> {
  const cleanQuery = entry.query.trim().slice(0, 280);
  const record: SearchHistoryRecord = {
    id: `sh_${crypto.randomUUID()}`,
    user_id: userId,
    scope: entry.scope,
    query: cleanQuery || "(Reference upload)",
    category: (entry.category || "general").slice(0, 40),
    environment: safeEnv(entry.environment, "studio"),
    creation_id: entry.creationId ?? null,
    has_attachments: entry.hasAttachments ? 1 : 0,
    created_at: Date.now(),
  };

  await execute(
    `INSERT INTO search_history (id, user_id, scope, query, category, environment, creation_id, has_attachments, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      record.id,
      record.user_id,
      record.scope,
      record.query,
      record.category,
      record.environment,
      record.creation_id,
      record.has_attachments,
      record.created_at,
    ]
  );
  flushDatabase();
  return record;
}

export async function listSearchHistory(
  userId: string,
  scope?: string,
  limit = 40
): Promise<SearchHistoryRecord[]> {
  const safeLimit = Math.max(1, Math.min(100, limit));
  if (scope === "3d_model" || scope === "architecture" || scope === "3d_video") {
    return queryAll<SearchHistoryRecord>(
      `SELECT * FROM search_history WHERE user_id = ? AND scope = ? ORDER BY created_at DESC LIMIT ?`,
      [userId, scope, safeLimit]
    );
  }
  return queryAll<SearchHistoryRecord>(
    `SELECT * FROM search_history WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
    [userId, safeLimit]
  );
}

export async function deleteSearchHistoryItem(userId: string, id: string): Promise<boolean> {
  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM search_history WHERE id = ? AND user_id = ?",
    [id, userId]
  );
  if (!existing) return false;
  await execute("DELETE FROM search_history WHERE id = ? AND user_id = ?", [id, userId]);
  flushDatabase();
  return true;
}

export async function clearSearchHistory(userId: string, scope?: string): Promise<void> {
  if (scope === "3d_model" || scope === "architecture" || scope === "3d_video") {
    await execute("DELETE FROM search_history WHERE user_id = ? AND scope = ?", [userId, scope]);
  } else {
    await execute("DELETE FROM search_history WHERE user_id = ?", [userId]);
  }
  flushDatabase();
}

export interface Generate3DOptions {
  sculptMode?: "auto" | "custom";
  requirements?: string;
  environment?: string;
  attachments?: StudioAttachment[];
}

export async function generate3DModel(
  userId: string,
  prompt: string,
  requestedCategory: string,
  optionsOrMode: "auto" | "custom" | Generate3DOptions = "auto"
): Promise<{ creation: CreationRecord; spec: Model3DSpec }> {
  const opts: Generate3DOptions =
    typeof optionsOrMode === "string" ? { sculptMode: optionsOrMode } : optionsOrMode;
  const sculptMode = opts.sculptMode === "custom" ? "custom" : "auto";
  const requirements = typeof opts.requirements === "string" ? opts.requirements.trim().slice(0, 1200) : "";
  const requestedEnv = opts.environment ? safeEnv(opts.environment, "studio") : undefined;
  const attachments = opts.attachments ?? [];
  const { imageBlocks, fileTexts, sourceFiles } = await prepareMultimodalAttachments(attachments);
  const hasAttachments = imageBlocks.length > 0 || fileTexts.length > 0;

  const category = (MODEL_3D_CATEGORIES as readonly string[]).includes(requestedCategory)
    ? requestedCategory
    : "objects";

  // When no reference images/custom requirements override geometry, use precision showcase CAD or architecture presets
  const archetype =
    sculptMode === "auto" && imageBlocks.length === 0 && !requirements
      ? detectShowcaseArchetype(prompt, category)
      : null;

  // High-craft showroom CAD blueprint path for vehicles/jets/gadgets/mechs/instruments
  if (archetype) {
    const quick = extractQuickColor(prompt);
    let custom: ShowcaseCustomization = {
      primaryColor: quick.primary,
      finish: quick.finish,
    };

    if (process.env.GEMINI_API_KEY) {
      try {
        const metaRes = await createInteractionSafe({
          model: "gemini-3.5-flash-lite",
          system_instruction:
            "You are an automotive & industrial design director. Given a user prompt for a 3D showcase model, return exact authentic styling metadata: a crisp model title, short 1-sentence description, realistic primaryColor hex matching the prompt (if unspecified pick an iconic showroom color), secondaryColor hex for rims/trim, accentColor hex for calipers/lights, finish ('gloss'|'matte'|'metallic'|'carbon'), and 5 to 6 crisp real-world engineering specs. Output only JSON.",
          input: `Model prompt: ${prompt}\nBlueprint type: ${archetype}`,
          generation_config: { thinking_level: "minimal" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                title: { type: "string" },
                description: { type: "string" },
                primaryColor: { type: "string" },
                secondaryColor: { type: "string" },
                accentColor: { type: "string" },
                finish: { type: "string", enum: ["gloss", "matte", "metallic", "carbon"] },
                specs: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      label: { type: "string" },
                      value: { type: "string" },
                    },
                    required: ["label", "value"],
                  },
                },
              },
              required: ["title", "description", "primaryColor", "secondaryColor", "accentColor", "finish", "specs"],
            },
          },
          store: false,
        });
        const parsed = JSON.parse((metaRes.output_text ?? "{}").trim()) as Record<string, unknown>;
        custom = {
          title: typeof parsed.title === "string" ? parsed.title.slice(0, 72) : undefined,
          description: typeof parsed.description === "string" ? parsed.description.slice(0, 280) : undefined,
          primaryColor: quick.primary || safeHex(parsed.primaryColor, "#b91c1c"),
          secondaryColor: safeHex(parsed.secondaryColor, "#cbd5e1"),
          accentColor: safeHex(parsed.accentColor, "#ef4444"),
          finish:
            quick.finish ||
            (parsed.finish === "matte" || parsed.finish === "metallic" || parsed.finish === "carbon" || parsed.finish === "gloss"
              ? parsed.finish
              : "gloss"),
          specs: Array.isArray(parsed.specs)
            ? parsed.specs.slice(0, 8).map((s) => {
                const o = (s ?? {}) as Record<string, unknown>;
                return { label: String(o.label ?? "").slice(0, 32), value: String(o.value ?? "").slice(0, 64) };
              })
            : undefined,
        };
      } catch {
        // Fallback cleanly to deterministic color extraction without failing the build
      }
    }

    const spec = sanitize3DSpec(
      {
        ...(buildShowcaseModel(archetype, custom) as unknown as Record<string, unknown>),
        environment: requestedEnv || "studio",
        sourceFiles: sourceFiles.length > 0 ? sourceFiles : undefined,
      },
      prompt.slice(0, 56)
    );

    const creation: CreationRecord = {
      id: `cr_${crypto.randomUUID()}`,
      user_id: userId,
      kind: "3d_model",
      category,
      title: spec.title,
      prompt: prompt.slice(0, 500),
      spec_json: JSON.stringify(spec),
      created_at: Date.now(),
    };

    await execute(
      `INSERT INTO creations (id, user_id, kind, category, title, prompt, spec_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        creation.id,
        creation.user_id,
        creation.kind,
        creation.category,
        creation.title,
        creation.prompt,
        creation.spec_json,
        creation.created_at,
      ]
    );
    await recordSearchHistory(userId, {
      scope: "3d_model",
      query: prompt,
      category,
      environment: spec.environment,
      creationId: creation.id,
      hasAttachments,
    });
    flushDatabase();
    return { creation, spec };
  }

  // Flagship Architecture Builder preset path when prompt clearly matches a named style with no photo/custom overrides
  const matchedArch =
    sculptMode === "auto" && imageBlocks.length === 0 && !requirements && fileTexts.length === 0
      ? detectArchPresetFromPrompt(prompt)
      : null;
  if (matchedArch) {
    const spec = sanitize3DSpec(
      {
        ...(buildHouseModelSpec({
          ...matchedArch.config,
          environment: requestedEnv || matchedArch.config.environment,
        }) as unknown as Record<string, unknown>),
        environment: requestedEnv || matchedArch.config.environment,
      },
      matchedArch.config.name
    );
    const creation: CreationRecord = {
      id: `cr_${crypto.randomUUID()}`,
      user_id: userId,
      kind: "3d_model",
      category: "architecture_builder",
      title: spec.title,
      prompt: prompt.slice(0, 500),
      spec_json: JSON.stringify(spec),
      created_at: Date.now(),
    };
    await execute(
      `INSERT INTO creations (id, user_id, kind, category, title, prompt, spec_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        creation.id,
        creation.user_id,
        creation.kind,
        creation.category,
        creation.title,
        creation.prompt,
        creation.spec_json,
        creation.created_at,
      ]
    );
    await recordSearchHistory(userId, {
      scope: "architecture",
      query: prompt,
      category: "architecture_builder",
      environment: spec.environment,
      creationId: creation.id,
      hasAttachments: false,
    });
    flushDatabase();
    return { creation, spec };
  }

  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Gemini API key is not configured on the server. Please check Settings > Secrets.");
  }

  try {
    const isArch = category === "architecture" || category === "architecture_builder";
    const archHint = isArch
      ? ` For buildings/houses/townhouses/villas, craft a STUNNING architectural scale model with 45 to 85 parts!
- Ground it on a clean architectural presentation plinth ("white plinth", concrete sidewalk, asphalt street corner, or trimmed lawn border).
- Use realistic alternating cantilevered massing, slab overhangs, brick/stucco/concrete walls, and dark aluminum curtain-wall mullions.
- Make glass low-opacity (opacity 0.16-0.28) so ACTUAL FURNISHED WARM-LIT INTERIORS are visible inside every floor (hardwood floors, rugs, sofas, coffee table, dining table, kitchen island, wood slatted accent wall, framed wall art, warm glowing ceiling strips/pendants).
- Add lush landscaping: concrete/brick planter troughs, trimmed boxwood hedges, and multi-cluster dodecahedron leafy trees (never a single bare sphere).
- If cars/carport/gate/streetlamps appear in the prompt or reference photo, model them cleanly with rounded_box/cylinder/metal details.`
      : "";

    const attachedContext =
      fileTexts.length > 0 ? `\n\nAttached Reference Files / Blueprints:\n${fileTexts.join("\n\n")}` : "";
    const reqBlock = requirements ? `\n\nUser Custom Requirements (FOLLOW EXACTLY):\n${requirements}` : "";
    const imgInstruction =
      imageBlocks.length > 0
        ? `\n\nCRITICAL: ${imageBlocks.length} reference image(s) are attached. Study every detail carefully: exact floor count, roof geometry, cantilevered volumes, color palette, brick/concrete/stucco/wood materials, window/mullion placement, interior lighting warmth, furniture visible through glass, greenery/balconies/trees, vehicles, and base plinth. Match the attached reference faithfully!`
        : "";

    const userTextPrompt = `Create a richly detailed, realistic, sculpted multi-part 3D model matching: ${prompt || "the attached reference design"}\nCategory: ${category}${requestedEnv ? `\nPreferred 3D Environment Background: ${requestedEnv}` : ""}${reqBlock}${attachedContext}${imgInstruction}`;

    const interaction = await createInteractionSafe({
      model: "gemini-helium",
      system_instruction:
        `You are a senior architectural & industrial 3D visualization artist working in Three.js. NEVER build blocky toy boxes! Assemble realistic, richly detailed, multi-part 3D models using ${isArch ? "40 to 90" : "24 to 55"} parts in right-handed Y-up coordinates (1 unit = 1 meter, centered near x=0, z=0, bottom resting flush on y=0).
Use the RIGHT curved geometry for each part:
- "extrude" with "profilePoints": [[x,y],...] (closed 2D silhouette), "depth", and "bevel" (0.03-0.09) for hulls, wings, blades, chair frames, roofs, and custom outlines.
- "lathe" with "profilePoints": [[radius, y],...] (radius > 0) for round sculpted objects: wheels/tires, rims, rockets, fuselages, bottles, vases, domes, chess pieces, lamp shades, turbine engines.
- "tube" with "pathPoints": [[x,y,z],...] and "tubeRadius" (0.015-0.12) for curved exhausts, pipes, cables, handles, frames, handlebars, arches, branches, rails.
- "rounded_box" with "bevel" (0.04-0.25) for plinths, sofas, cushions, cars, planters, bodies, housings, desks, electronics.
- "dome", "arch", "wedge", "capsule", "cylinder", "torus", "dodecahedron", "sphere", "box" as needed.
Assign logical "group" names (e.g. "Base", "Structure", "Facade", "Interior", "Glass", "Frame", "Landscaping", "Lighting", "Vehicles", "Body") so users can explode/inspect assemblies!
Always pick accurate procedural PBR material tags: "car_paint", "carbon_fiber", "rubber", "chrome", "anodized", "leather", "fabric", "asphalt", "wood", "brick", "stucco", "concrete", "roof_tile", "glass", "metal", "grass", "stone", "water", "emissive". Use clearcoat (0.6-1.0) on painted/glossy surfaces, contrast matte roughness (0.72-0.96) against crisp metallic highlights (0.12-0.30). Include 5-6 realistic "specs" ({label, value}) and 2-4 concise "buildNotes" explaining the geometry/materials used.${archHint} Output only valid JSON matching the schema.`,
      input: build3DInputContent(userTextPrompt, imageBlocks),
      generation_config: { thinking_level: imageBlocks.length > 0 || isArch ? "high" : "medium" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            description: { type: "string" },
            background: { type: "string" },
            keyLightColor: { type: "string" },
            rimLightColor: { type: "string" },
            specs: {
              type: "array",
              items: {
                type: "object",
                properties: { label: { type: "string" }, value: { type: "string" } },
                required: ["label", "value"],
              },
            },
            buildNotes: { type: "array", items: { type: "string" } },
            parts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  group: { type: "string" },
                  shape: {
                    type: "string",
                    enum: [
                      "rounded_box",
                      "extrude",
                      "lathe",
                      "tube",
                      "wedge",
                      "dome",
                      "arch",
                      "box",
                      "sphere",
                      "cylinder",
                      "cone",
                      "torus",
                      "capsule",
                      "ring",
                      "plane",
                    ],
                  },
                  position: { type: "array", items: { type: "number" } },
                  rotation: { type: "array", items: { type: "number" } },
                  scale: { type: "array", items: { type: "number" } },
                  profilePoints: {
                    type: "array",
                    items: { type: "array", items: { type: "number" } },
                  },
                  pathPoints: {
                    type: "array",
                    items: { type: "array", items: { type: "number" } },
                  },
                  depth: { type: "number" },
                  bevel: { type: "number" },
                  tubeRadius: { type: "number" },
                  color: { type: "string" },
                  metalness: { type: "number" },
                  roughness: { type: "number" },
                  clearcoat: { type: "number" },
                  material: {
                    type: "string",
                    enum: [
                      "default",
                      "car_paint",
                      "carbon_fiber",
                      "rubber",
                      "chrome",
                      "anodized",
                      "leather",
                      "fabric",
                      "asphalt",
                      "wood",
                      "brick",
                      "stucco",
                      "concrete",
                      "roof_tile",
                      "glass",
                      "metal",
                      "grass",
                      "stone",
                      "water",
                      "emissive",
                    ],
                  },
                  emissive: { type: "string" },
                  emissiveIntensity: { type: "number" },
                  opacity: { type: "number" },
                  animation: {
                    type: "string",
                    enum: ["none", "spin_y", "spin_x", "bob", "pulse"],
                  },
                },
                required: ["name", "shape", "position", "rotation", "scale", "color", "metalness", "roughness"],
              },
            },
          },
          required: ["title", "description", "background", "parts"],
        },
      },
      store: false,
    });

    const rawText = (interaction.output_text ?? "{}").trim();
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    parsed.engine = isArch ? "architecture_builder" : "ai_sculpt";
    parsed.environment =
      requestedEnv || (isArch ? "architect_desk" : "studio");
    if (requirements) parsed.requirements = requirements;
    if (imageBlocks.length > 0) parsed.referenceImageCount = imageBlocks.length;
    if (sourceFiles.length > 0) parsed.sourceFiles = sourceFiles;
    const spec = sanitize3DSpec(parsed, (prompt || "Custom 3D Build").slice(0, 56));

    const creation: CreationRecord = {
      id: `cr_${crypto.randomUUID()}`,
      user_id: userId,
      kind: "3d_model",
      category,
      title: spec.title,
      prompt: (prompt || requirements || "Reference-guided 3D build").slice(0, 500),
      spec_json: JSON.stringify(spec),
      created_at: Date.now(),
    };

    await execute(
      `INSERT INTO creations (id, user_id, kind, category, title, prompt, spec_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        creation.id,
        creation.user_id,
        creation.kind,
        creation.category,
        creation.title,
        creation.prompt,
        creation.spec_json,
        creation.created_at,
      ]
    );
    await recordSearchHistory(userId, {
      scope: isArch ? "architecture" : "3d_model",
      query: prompt || requirements || "Reference image build",
      category,
      environment: spec.environment,
      creationId: creation.id,
      hasAttachments,
    });
    flushDatabase();

    return { creation, spec };
  } catch (err) {
    const formatted = formatGeminiError(err);
    throw new Error(formatted.message);
  }
}

function sanitize3DVideoScene(raw: Record<string, unknown>, idx: number, defaultEnv: StudioEnvironmentId): Video3DScene {
  const numArr3 = (val: unknown, fallback: [number, number, number]): [number, number, number] => {
    if (!Array.isArray(val) || val.length < 3) return fallback;
    return [
      clamp(val[0] as number, -45, 45, fallback[0]),
      clamp(val[1] as number, -6, 38, fallback[1]),
      clamp(val[2] as number, -45, 45, fallback[2]),
    ];
  };
  const validMotions = new Set(["orbit", "dolly", "flythrough", "reveal", "turntable"]);
  const validLights = new Set(["showroom", "studio", "daylight", "sunset", "night"]);
  const motion =
    typeof raw.motion === "string" && validMotions.has(raw.motion)
      ? (raw.motion as Video3DScene["motion"])
      : "orbit";
  const lighting =
    typeof raw.lighting === "string" && validLights.has(raw.lighting)
      ? (raw.lighting as Video3DScene["lighting"])
      : defaultEnv === "white_cyclorama" || defaultEnv === "architect_desk" || defaultEnv === "garden_day" || defaultEnv === "city_street"
      ? "daylight"
      : defaultEnv === "sunset_ridge"
      ? "sunset"
      : "showroom";

  return {
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 54) : `Shot ${idx + 1}`,
    caption: typeof raw.caption === "string" ? raw.caption.trim().slice(0, 140) : "",
    durationSec: clamp(raw.durationSec as number, 2, 7, 3.8),
    environment: safeEnv(raw.environment, defaultEnv),
    lighting,
    motion,
    camFrom: numArr3(raw.camFrom, [10, 4.5, 11]),
    camTo: numArr3(raw.camTo, [-8, 3.2, 10]),
    targetFrom: numArr3(raw.targetFrom, [0, 1.8, 0]),
    targetTo: numArr3(raw.targetTo, [0, 2.0, 0]),
    fov: clamp(raw.fov as number, 28, 56, 38),
    explodeFrom: clamp(raw.explodeFrom as number, 0, 0.85, 0),
    explodeTo: clamp(raw.explodeTo as number, 0, 0.85, 0),
  };
}

function defaultCinematicShots(
  radius: number,
  centerY: number,
  env: StudioEnvironmentId,
  title: string
): Video3DScene[] {
  const d = Math.max(6, radius * 2.15);
  const light: Video3DScene["lighting"] =
    env === "white_cyclorama" || env === "architect_desk" || env === "garden_day" || env === "city_street" || env === "ocean_horizon"
      ? "daylight"
      : env === "sunset_ridge"
      ? "sunset"
      : "showroom";

  return [
    {
      title: "Hero Establishing Shot",
      caption: `${title} — dramatic low-angle arrival`,
      durationSec: 3.8,
      environment: env,
      lighting: light,
      motion: "orbit",
      camFrom: [d * 0.95, centerY + d * 0.28, d * 0.92],
      camTo: [d * 0.42, centerY + d * 0.2, d * 1.05],
      targetFrom: [0, centerY * 0.85, 0],
      targetTo: [0, centerY, 0],
      fov: 38,
      explodeFrom: 0,
      explodeTo: 0,
    },
    {
      title: "Close Detail Sweep",
      caption: "Materials, glazing & precision silhouettes",
      durationSec: 3.6,
      environment: env,
      lighting: light,
      motion: "dolly",
      camFrom: [-d * 0.62, centerY + d * 0.14, d * 0.82],
      camTo: [-d * 0.95, centerY + d * 0.34, d * 0.45],
      targetFrom: [0, centerY * 0.95, 0],
      targetTo: [0, centerY * 1.05, 0],
      fov: 34,
      explodeFrom: 0,
      explodeTo: 0,
    },
    {
      title: "Exploded Engineering Reveal",
      caption: "Inspect every structural layer in 3D space",
      durationSec: 4.0,
      environment: env === "white_cyclorama" ? "studio" : env,
      lighting: "showroom",
      motion: "reveal",
      camFrom: [d * 0.8, centerY + d * 0.65, -d * 0.78],
      camTo: [-d * 0.72, centerY + d * 0.55, -d * 0.82],
      targetFrom: [0, centerY, 0],
      targetTo: [0, centerY, 0],
      fov: 40,
      explodeFrom: 0,
      explodeTo: 0.42,
    },
    {
      title: "Golden Finale Pullback",
      caption: "Reassembled hero view in twilight ambiance",
      durationSec: 3.8,
      environment: env === "white_cyclorama" ? "white_cyclorama" : "sunset_ridge",
      lighting: env === "white_cyclorama" ? "daylight" : "sunset",
      motion: "turntable",
      camFrom: [-d * 0.75, centerY + d * 0.42, d * 0.85],
      camTo: [d * 0.92, centerY + d * 0.52, d * 1.08],
      targetFrom: [0, centerY, 0],
      targetTo: [0, centerY * 0.9, 0],
      fov: 38,
      explodeFrom: 0.25,
      explodeTo: 0,
    },
  ];
}

export async function generate3DVideo(
  userId: string,
  prompt: string,
  requestedCategory: string,
  aspectRatio: "16:9" | "9:16" | "1:1",
  options?: {
    requirements?: string;
    environment?: string;
    attachments?: StudioAttachment[];
  }
): Promise<{ creation: CreationRecord; spec: Video3DSpec }> {
  const category = (VIDEO_3D_CATEGORIES as readonly string[]).includes(requestedCategory)
    ? requestedCategory
    : "showcase";
  const safeAspect: "16:9" | "9:16" | "1:1" =
    aspectRatio === "9:16" || aspectRatio === "1:1" ? aspectRatio : "16:9";
  const requirements = typeof options?.requirements === "string" ? options.requirements.trim().slice(0, 1200) : "";
  const requestedEnv = options?.environment ? safeEnv(options.environment, "studio") : undefined;
  const attachments = options?.attachments ?? [];
  const { imageBlocks, fileTexts, sourceFiles } = await prepareMultimodalAttachments(attachments);
  const hasAttachments = imageBlocks.length > 0 || fileTexts.length > 0;

  // Step 1: Build or generate the rich hero 3D model for this 3D video
  let modelSpec: Model3DSpec;
  const modelCategory =
    category === "architecture" || /\b(house|villa|townhouse|building|apartment|tower|architect)\b/i.test(prompt)
      ? "architecture_builder"
      : category === "scifi"
      ? "scifi"
      : "vehicles";

  const matchedArch =
    imageBlocks.length === 0 && !requirements ? detectArchPresetFromPrompt(prompt) : null;
  const matchedShowcase =
    imageBlocks.length === 0 && !requirements ? detectShowcaseArchetype(prompt, modelCategory) : null;

  if (matchedArch) {
    modelSpec = buildHouseModelSpec({
      ...matchedArch.config,
      environment: requestedEnv || matchedArch.config.environment,
    });
  } else if (matchedShowcase) {
    const q = extractQuickColor(prompt);
    modelSpec = buildShowcaseModel(matchedShowcase, {
      primaryColor: q.primary,
      finish: q.finish,
    });
    modelSpec.environment = requestedEnv || "studio";
  } else {
    // Use multimodal Gemini 3D sculpt directly!
    const createdModel = await generate3DModel(userId, prompt, modelCategory, {
      sculptMode: "custom",
      requirements,
      environment: requestedEnv,
      attachments,
    });
    modelSpec = createdModel.spec;
  }

  // Approximate bounding box from model parts for camera framing
  let maxExtent = 3.5;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of modelSpec.parts) {
    const r = Math.max(Math.abs(p.position[0]) + p.scale[0] * 0.5, Math.abs(p.position[2]) + p.scale[2] * 0.5);
    if (r > maxExtent) maxExtent = r;
    minY = Math.min(minY, p.position[1] - p.scale[1] * 0.5);
    maxY = Math.max(maxY, p.position[1] + p.scale[1] * 0.5);
  }
  const centerY = isFinite(minY) && isFinite(maxY) ? (maxY - minY) * 0.45 : 1.6;
  const finalEnv = requestedEnv || modelSpec.environment || (modelSpec.engine === "architecture_builder" ? "architect_desk" : "studio");
  modelSpec.environment = finalEnv;

  let videoTitle = `${modelSpec.title} — 3D Film`;
  let videoSummary = `Cinematic 3D camera flythrough showcasing ${modelSpec.title} across 4 choreographed shots.`;
  let scenes: Video3DScene[] = defaultCinematicShots(maxExtent, centerY, finalEnv, modelSpec.title);

  // Step 2: Direct cinematic camera shots using Gemini (free-tier gemini-helium)
  if (process.env.GEMINI_API_KEY) {
    try {
      const directorRes = await createInteractionSafe({
        model: "gemini-3.5-flash-lite",
        system_instruction: `You are a cinematic 3D film director. Given a 3D model subject (radius ~${maxExtent.toFixed(1)}m, centerY ~${centerY.toFixed(1)}m) and environment "${finalEnv}", choreograph 4 smooth camera shots (each 3.2 to 4.5 sec). Keep camera distances roughly ${(maxExtent * 1.9).toFixed(1)}m to ${(maxExtent * 2.9).toFixed(1)}m from the origin so the whole hero model stays framed dramatically without clipping inside geometry! Give each shot a crisp title, short cinematic caption (under 12 words), motion type, environment, lighting, camFrom/camTo, targetFrom/targetTo, optional subtle explodeFrom/explodeTo (0 to 0.45 on reveal shot only). Output only valid JSON.`,
        input: build3DInputContent(
          `Direct a 3D video for: ${prompt || modelSpec.title}\nCategory: ${category}\nModel: ${modelSpec.title}\nRequirements: ${requirements || "Smooth cinematic showcase"}\n${fileTexts.join("\n").slice(0, 2000)}`,
          imageBlocks.slice(0, 2)
        ),
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              summary: { type: "string" },
              scenes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    caption: { type: "string" },
                    durationSec: { type: "number" },
                    environment: { type: "string", enum: [...VALID_ENVIRONMENTS] },
                    lighting: { type: "string", enum: ["showroom", "studio", "daylight", "sunset", "night"] },
                    motion: { type: "string", enum: ["orbit", "dolly", "flythrough", "reveal", "turntable"] },
                    camFrom: { type: "array", items: { type: "number" } },
                    camTo: { type: "array", items: { type: "number" } },
                    targetFrom: { type: "array", items: { type: "number" } },
                    targetTo: { type: "array", items: { type: "number" } },
                    fov: { type: "number" },
                    explodeFrom: { type: "number" },
                    explodeTo: { type: "number" },
                  },
                  required: ["title", "caption", "durationSec", "motion", "camFrom", "camTo"],
                },
              },
            },
            required: ["title", "summary", "scenes"],
          },
        },
        store: false,
      });

      const parsed = JSON.parse((directorRes.output_text ?? "{}").trim()) as Record<string, unknown>;
      if (typeof parsed.title === "string" && parsed.title.trim()) {
        videoTitle = parsed.title.trim().slice(0, 72);
      }
      if (typeof parsed.summary === "string" && parsed.summary.trim()) {
        videoSummary = parsed.summary.trim().slice(0, 240);
      }
      if (Array.isArray(parsed.scenes) && parsed.scenes.length >= 2) {
        scenes = parsed.scenes
          .slice(0, 5)
          .map((s, idx) => sanitize3DVideoScene((s ?? {}) as Record<string, unknown>, idx, finalEnv));
      }
    } catch {
      // Keep default choreographed camera shots cleanly if director LLM errors
    }
  }

  const spec: Video3DSpec = {
    title: videoTitle,
    summary: videoSummary,
    aspectRatio: safeAspect,
    environment: finalEnv,
    requirements: requirements || undefined,
    referenceImageCount: imageBlocks.length > 0 ? imageBlocks.length : undefined,
    sourceFiles: sourceFiles.length > 0 ? sourceFiles : undefined,
    model: modelSpec,
    scenes,
  };

  const creation: CreationRecord = {
    id: `cr_${crypto.randomUUID()}`,
    user_id: userId,
    kind: "3d_video",
    category,
    title: spec.title,
    prompt: (prompt || requirements || spec.title).slice(0, 500),
    spec_json: JSON.stringify(spec),
    created_at: Date.now(),
  };

  await execute(
    `INSERT INTO creations (id, user_id, kind, category, title, prompt, spec_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      creation.id,
      creation.user_id,
      creation.kind,
      creation.category,
      creation.title,
      creation.prompt,
      creation.spec_json,
      creation.created_at,
    ]
  );
  await recordSearchHistory(userId, {
    scope: "3d_video",
    query: prompt || requirements || spec.title,
    category,
    environment: finalEnv,
    creationId: creation.id,
    hasAttachments,
  });
  flushDatabase();

  return { creation, spec };
}

export async function generate2DVideo(
  userId: string,
  prompt: string,
  requestedCategory: string,
  aspectRatio: "16:9" | "9:16" | "1:1"
): Promise<{ creation: CreationRecord; spec: Video2DSpec }> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Gemini API key is not configured on the server. Please check Settings > Secrets.");
  }

  const category = (VIDEO_2D_CATEGORIES as readonly string[]).includes(requestedCategory)
    ? requestedCategory
    : "explainer";
  const safeAspect: "16:9" | "9:16" | "1:1" =
    aspectRatio === "9:16" || aspectRatio === "1:1" ? aspectRatio : "16:9";

  try {
    const interaction = await createInteractionSafe({
      model: "gemini-3.5-flash-lite",
      system_instruction:
        "You are an expert 2D motion graphics director. Create a vivid, cinematic 3-to-4-scene 2D animated vector video storyboard with normalized coordinates (x and y from 0.0 to 1.0, where y=0 is top and y=1 is bottom). Each scene lasts 3 to 4.5 seconds, has rich sky/ground gradient colors, smooth camera zoom, clear short caption (under 14 words), and 6 to 12 layered animated elements using the allowed element types. Make elements actually move cleanly across the frame using x/y -> toX/toY, scale -> toScale, rotation -> toRotation. Use text_badge sparingly for key scene labels (max 3 words). Output only valid JSON matching the schema.",
      input: `Create a smooth 2D animated video about: ${prompt}\nCategory: ${category}\nAspect ratio: ${safeAspect}`,
      generation_config: { thinking_level: "low" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            summary: { type: "string" },
            scenes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  caption: { type: "string" },
                  durationSec: { type: "number" },
                  skyTop: { type: "string" },
                  skyBottom: { type: "string" },
                  groundColor: { type: "string" },
                  hasGround: { type: "boolean" },
                  cameraZoomFrom: { type: "number" },
                  cameraZoomTo: { type: "number" },
                  elements: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        type: {
                          type: "string",
                          enum: [
                            "sun",
                            "moon",
                            "cloud",
                            "mountain",
                            "building",
                            "tree",
                            "car",
                            "rocket",
                            "planet",
                            "star_field",
                            "bird",
                            "wave",
                            "character",
                            "circle",
                            "rect",
                            "triangle",
                            "particles",
                            "orbit_ring",
                            "text_badge",
                          ],
                        },
                        x: { type: "number" },
                        y: { type: "number" },
                        toX: { type: "number" },
                        toY: { type: "number" },
                        scale: { type: "number" },
                        toScale: { type: "number" },
                        rotation: { type: "number" },
                        toRotation: { type: "number" },
                        opacity: { type: "number" },
                        toOpacity: { type: "number" },
                        color: { type: "string" },
                        accentColor: { type: "string" },
                        text: { type: "string" },
                        easing: {
                          type: "string",
                          enum: ["linear", "easeInOut", "easeOut", "bounce"],
                        },
                      },
                      required: ["type", "x", "y", "scale", "color"],
                    },
                  },
                },
                required: ["title", "caption", "durationSec", "skyTop", "skyBottom", "groundColor", "hasGround", "elements"],
              },
            },
          },
          required: ["title", "summary", "scenes"],
        },
      },
      store: false,
    });

    const rawText = (interaction.output_text ?? "{}").trim();
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const spec = sanitize2DSpec(parsed, prompt.slice(0, 48), safeAspect);

    const creation: CreationRecord = {
      id: `cr_${crypto.randomUUID()}`,
      user_id: userId,
      kind: "2d_video",
      category,
      title: spec.title,
      prompt: prompt.slice(0, 500),
      spec_json: JSON.stringify(spec),
      created_at: Date.now(),
    };

    await execute(
      `INSERT INTO creations (id, user_id, kind, category, title, prompt, spec_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        creation.id,
        creation.user_id,
        creation.kind,
        creation.category,
        creation.title,
        creation.prompt,
        creation.spec_json,
        creation.created_at,
      ]
    );

    return { creation, spec };
  } catch (err) {
    const formatted = formatGeminiError(err);
    throw new Error(formatted.message);
  }
}

export interface CollegeProjectSpec {
  title: string;
  tagline: string;
  track: string;
  level: string;
  steps: Array<{ phase: string; summary: string }>;
  abstract: string;
  problemStatement: string;
  objectives: string[];
  techStack: Array<{ layer: string; choice: string; why: string }>;
  architectureDiagram: string;
  folderStructure: string;
  modules: Array<{ name: string; description: string }>;
  databaseSchema: string;
  codeFiles: Array<{ path: string; language: string; code: string }>;
  vivaQuestions: Array<{ question: string; answer: string }>;
  pptSlides: Array<{ slide: number; title: string; bullets: string[] }>;
  reportOutline: string[];
  references: string[];
}

export async function generateCollegeProject(
  userId: string,
  topic: string,
  requestedTrack: string,
  level: string
): Promise<{ creation: CreationRecord; spec: CollegeProjectSpec }> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Gemini API key is not configured on the server. Please check Settings > Secrets.");
  }

  const track = (COLLEGE_TRACKS as readonly string[]).includes(requestedTrack)
    ? requestedTrack
    : "cs_ai";
  const safeLevel = ["mini", "major", "hackathon", "assignment"].includes(level) ? level : "major";

  try {
    const interaction = await createInteractionSafe({
      model: "gemini-3.5-flash-lite",
      system_instruction:
        "You are an expert academic mentor and senior software architect helping university students build impressive, practical, defense-ready college projects. Think step by step (Plan Architecture -> Design Modules & Schema -> Produce Working Starter Code -> Prepare Viva & PPT). Recommend free, student-laptop-friendly tools and open-source stacks. Provide concrete, runnable starter code files (3 to 4 compact files), 10 crisp examiner-style viva Q&As, 10 slide-by-slide PPT bullets, a clean ASCII architecture diagram, and realistic report chapters. Output only valid JSON matching the schema.",
      input: `Build a complete college project pack for:\nTopic: ${topic}\nTrack: ${track}\nProject Level: ${safeLevel}`,
      generation_config: { thinking_level: "medium" },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            tagline: { type: "string" },
            steps: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  phase: { type: "string" },
                  summary: { type: "string" },
                },
                required: ["phase", "summary"],
              },
            },
            abstract: { type: "string" },
            problemStatement: { type: "string" },
            objectives: { type: "array", items: { type: "string" } },
            techStack: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  layer: { type: "string" },
                  choice: { type: "string" },
                  why: { type: "string" },
                },
                required: ["layer", "choice", "why"],
              },
            },
            architectureDiagram: { type: "string" },
            folderStructure: { type: "string" },
            modules: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  description: { type: "string" },
                },
                required: ["name", "description"],
              },
            },
            databaseSchema: { type: "string" },
            codeFiles: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  path: { type: "string" },
                  language: { type: "string" },
                  code: { type: "string" },
                },
                required: ["path", "language", "code"],
              },
            },
            vivaQuestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  question: { type: "string" },
                  answer: { type: "string" },
                },
                required: ["question", "answer"],
              },
            },
            pptSlides: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  slide: { type: "number" },
                  title: { type: "string" },
                  bullets: { type: "array", items: { type: "string" } },
                },
                required: ["slide", "title", "bullets"],
              },
            },
            reportOutline: { type: "array", items: { type: "string" } },
            references: { type: "array", items: { type: "string" } },
          },
          required: [
            "title",
            "tagline",
            "steps",
            "abstract",
            "problemStatement",
            "objectives",
            "techStack",
            "architectureDiagram",
            "folderStructure",
            "modules",
            "databaseSchema",
            "codeFiles",
            "vivaQuestions",
            "pptSlides",
            "reportOutline",
            "references",
          ],
        },
      },
      store: false,
    });

    const parsed = JSON.parse((interaction.output_text ?? "{}").trim()) as Record<string, unknown>;
    const spec: CollegeProjectSpec = {
      title: String(parsed.title || topic).slice(0, 90),
      tagline: String(parsed.tagline || "").slice(0, 220),
      track,
      level: safeLevel,
      steps: Array.isArray(parsed.steps) ? (parsed.steps as CollegeProjectSpec["steps"]).slice(0, 6) : [],
      abstract: String(parsed.abstract || ""),
      problemStatement: String(parsed.problemStatement || ""),
      objectives: Array.isArray(parsed.objectives) ? parsed.objectives.map(String).slice(0, 8) : [],
      techStack: Array.isArray(parsed.techStack) ? (parsed.techStack as CollegeProjectSpec["techStack"]).slice(0, 10) : [],
      architectureDiagram: String(parsed.architectureDiagram || ""),
      folderStructure: String(parsed.folderStructure || ""),
      modules: Array.isArray(parsed.modules) ? (parsed.modules as CollegeProjectSpec["modules"]).slice(0, 10) : [],
      databaseSchema: String(parsed.databaseSchema || ""),
      codeFiles: Array.isArray(parsed.codeFiles) ? (parsed.codeFiles as CollegeProjectSpec["codeFiles"]).slice(0, 6) : [],
      vivaQuestions: Array.isArray(parsed.vivaQuestions) ? (parsed.vivaQuestions as CollegeProjectSpec["vivaQuestions"]).slice(0, 14) : [],
      pptSlides: Array.isArray(parsed.pptSlides) ? (parsed.pptSlides as CollegeProjectSpec["pptSlides"]).slice(0, 14) : [],
      reportOutline: Array.isArray(parsed.reportOutline) ? parsed.reportOutline.map(String).slice(0, 14) : [],
      references: Array.isArray(parsed.references) ? parsed.references.map(String).slice(0, 10) : [],
    };

    const creation: CreationRecord = {
      id: `cr_${crypto.randomUUID()}`,
      user_id: userId,
      kind: "college_project",
      category: track,
      title: spec.title,
      prompt: topic.slice(0, 500),
      spec_json: JSON.stringify(spec),
      created_at: Date.now(),
    };

    await execute(
      `INSERT INTO creations (id, user_id, kind, category, title, prompt, spec_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        creation.id,
        creation.user_id,
        creation.kind,
        creation.category,
        creation.title,
        creation.prompt,
        creation.spec_json,
        creation.created_at,
      ]
    );

    return { creation, spec };
  } catch (err) {
    const formatted = formatGeminiError(err);
    throw new Error(formatted.message);
  }
}

export async function saveCustomCreation(
  userId: string,
  payload: {
    kind: CreationKind;
    category: string;
    title: string;
    prompt: string;
    specJson: string;
  }
): Promise<CreationRecord> {
  if (payload.kind === "3d_model") {
    const parsed = JSON.parse(payload.specJson) as Record<string, unknown>;
    const sanitized = sanitize3DSpec(parsed, payload.title || "Custom 3D Model");
    const creation: CreationRecord = {
      id: `cr_${crypto.randomUUID()}`,
      user_id: userId,
      kind: "3d_model",
      category: (MODEL_3D_CATEGORIES as readonly string[]).includes(payload.category)
        ? payload.category
        : "architecture_builder",
      title: (payload.title || sanitized.title).trim().slice(0, 80),
      prompt: (payload.prompt || sanitized.description || "Custom 3D architecture build").slice(0, 500),
      spec_json: JSON.stringify(sanitized),
      created_at: Date.now(),
    };
    await execute(
      `INSERT INTO creations (id, user_id, kind, category, title, prompt, spec_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        creation.id,
        creation.user_id,
        creation.kind,
        creation.category,
        creation.title,
        creation.prompt,
        creation.spec_json,
        creation.created_at,
      ]
    );
    return creation;
  }

  if (payload.kind === "3d_image") {
    const parsed = JSON.parse(payload.specJson) as { dataUrl?: unknown; lighting?: unknown; description?: unknown };
    const dataUrl = typeof parsed.dataUrl === "string" ? parsed.dataUrl : "";
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) {
      throw new Error("Invalid 3D render image format.");
    }
    if (dataUrl.length > 3_200_000) {
      throw new Error("Rendered image is too large to save in library.");
    }
    const cleanSpec = {
      dataUrl,
      lighting: typeof parsed.lighting === "string" ? parsed.lighting.slice(0, 32) : "studio",
      description: typeof parsed.description === "string" ? parsed.description.slice(0, 260) : "",
    };
    const creation: CreationRecord = {
      id: `cr_${crypto.randomUUID()}`,
      user_id: userId,
      kind: "3d_image",
      category: (MODEL_3D_CATEGORIES as readonly string[]).includes(payload.category)
        ? payload.category
        : "architecture_builder",
      title: (payload.title || "3D Studio Render").trim().slice(0, 80),
      prompt: (payload.prompt || "High-resolution 3D studio render").slice(0, 500),
      spec_json: JSON.stringify(cleanSpec),
      created_at: Date.now(),
    };
    await execute(
      `INSERT INTO creations (id, user_id, kind, category, title, prompt, spec_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        creation.id,
        creation.user_id,
        creation.kind,
        creation.category,
        creation.title,
        creation.prompt,
        creation.spec_json,
        creation.created_at,
      ]
    );
    flushDatabase();
    return creation;
  }

  throw new Error("Unsupported creation type.");
}

export async function listCreations(
  userId: string,
  kind?: string,
  category?: string
): Promise<CreationRecord[]> {
  const clauses = ["user_id = ?"];
  const params: string[] = [userId];

  if (
    kind === "3d_model" ||
    kind === "3d_video" ||
    kind === "2d_video" ||
    kind === "3d_image" ||
    kind === "college_project"
  ) {
    clauses.push("kind = ?");
    params.push(kind);
  }
  if (category && category !== "all") {
    clauses.push("category = ?");
    params.push(category);
  }

  return queryAll<CreationRecord>(
    `SELECT id, user_id, kind, category, title, prompt, spec_json, created_at
     FROM creations
     WHERE ${clauses.join(" AND ")}
     ORDER BY created_at DESC`,
    params
  );
}

export async function getCreation(userId: string, id: string): Promise<CreationRecord | null> {
  return queryOne<CreationRecord>(
    "SELECT * FROM creations WHERE id = ? AND user_id = ?",
    [id, userId]
  );
}

export async function updateCreation(
  userId: string,
  id: string,
  updates: { title?: string; category?: string }
): Promise<CreationRecord | null> {
  const existing = await getCreation(userId, id);
  if (!existing) return null;

  const title =
    typeof updates.title === "string" && updates.title.trim()
      ? updates.title.trim().slice(0, 80)
      : existing.title;
  const category =
    typeof updates.category === "string" && updates.category.trim()
      ? updates.category.trim().toLowerCase().slice(0, 28)
      : existing.category;

  await execute(
    "UPDATE creations SET title = ?, category = ? WHERE id = ? AND user_id = ?",
    [title, category, id, userId]
  );
  return { ...existing, title, category };
}

export async function deleteCreation(userId: string, id: string): Promise<boolean> {
  const existing = await getCreation(userId, id);
  if (!existing) return false;
  await execute("DELETE FROM creations WHERE id = ? AND user_id = ?", [id, userId]);
  return true;
}
