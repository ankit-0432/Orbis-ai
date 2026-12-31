export type AppView =
  | "chat"
  | "agent"
  | "history"
  | "studio3d"
  | "studio2d"
  | "image_studio"
  | "college"
  | "documents"
  | "memory"
  | "settings";

export const CHAT_CATEGORIES = [
  { id: "general", label: "General" },
  { id: "college", label: "College Projects" },
  { id: "coding", label: "Coding" },
  { id: "math", label: "Math" },
  { id: "documents", label: "Documents" },
  { id: "research", label: "Research" },
  { id: "creative", label: "Creative" },
] as const;

export const MODEL_3D_CATEGORIES = [
  { id: "architecture_builder", label: "3D Architecture Builder" },
  { id: "vehicles", label: "Vehicles" },
  { id: "architecture", label: "Architecture" },
  { id: "scifi", label: "Sci-Fi" },
  { id: "nature", label: "Nature" },
  { id: "characters", label: "Characters" },
  { id: "objects", label: "Objects" },
] as const;

export const VIDEO_2D_CATEGORIES = [
  { id: "explainer", label: "Explainer" },
  { id: "story", label: "Story" },
  { id: "nature", label: "Nature" },
  { id: "scifi", label: "Sci-Fi" },
  { id: "motion", label: "Motion" },
] as const;

export const VIDEO_3D_CATEGORIES = [
  { id: "showcase", label: "3D Showcase" },
  { id: "architecture", label: "Architecture Tour" },
  { id: "story", label: "Cinematic Story" },
  { id: "scifi", label: "Sci-Fi Flyby" },
  { id: "explainer", label: "3D Explainer" },
] as const;

export const STUDIO_ENVIRONMENTS = [
  { id: "studio", label: "Dark Studio", description: "Pedestal showroom with cool rim" },
  { id: "white_cyclorama", label: "White Showroom", description: "Clean architectural gallery white" },
  { id: "architect_desk", label: "Architect Plinth", description: "Warm drafting desk & scale model base" },
  { id: "city_street", label: "City Street", description: "Urban road, sidewalk & skyline blocks" },
  { id: "garden_day", label: "Garden Daylight", description: "Rolling green hills & bright sky" },
  { id: "sunset_ridge", label: "Sunset Ridge", description: "Golden dusk sky & mountain silhouettes" },
  { id: "ocean_horizon", label: "Ocean Horizon", description: "Reflective coastal water & sky dome" },
] as const;

export type StudioEnvironmentId = (typeof STUDIO_ENVIRONMENTS)[number]["id"];

export const COLLEGE_TRACKS = [
  { id: "cs_ai", label: "CS / AI & ML" },
  { id: "web_dev", label: "Web Dev" },
  { id: "data_science", label: "Data Science" },
  { id: "iot_embedded", label: "IoT & Embedded" },
  { id: "cybersecurity", label: "Cybersecurity" },
  { id: "mobile_app", label: "Mobile App" },
  { id: "civil_arch", label: "Civil / Arch" },
] as const;

export type CreationKind =
  | "3d_model"
  | "3d_video"
  | "2d_video"
  | "3d_image"
  | "college_project";

export interface SearchHistoryItem {
  id: string;
  scope: "3d_model" | "architecture" | "3d_video";
  query: string;
  category: string;
  environment: string;
  creation_id: string | null;
  has_attachments: number;
  created_at: number;
}

export interface CreationItem {
  id: string;
  user_id?: string;
  kind: CreationKind;
  category: string;
  title: string;
  prompt: string;
  spec_json: string;
  created_at: number;
}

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

export interface Image3DSpec {
  dataUrl: string;
  lighting: string;
  description: string;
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

export type Video3DCameraMotion = "orbit" | "dolly" | "flythrough" | "reveal" | "turntable";

export interface Video3DScene {
  title: string;
  caption: string;
  durationSec: number;
  environment: StudioEnvironmentId;
  lighting: "showroom" | "studio" | "daylight" | "sunset" | "night";
  motion: Video3DCameraMotion;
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

export interface UserProfile {
  id: string;
  email: string | null;
  name: string;
  isGuest: boolean;
}

export interface ModelOption {
  id: string;
  label: string;
  subtitle: string;
  defaultThinking: "minimal" | "low" | "medium" | "high";
}

export interface PersonalityOption {
  id: string;
  label: string;
  prompt: string;
}

export interface AppMeta {
  name: string;
  models: ModelOption[];
  personalities: PersonalityOption[];
  voices: string[];
  aiConfigured: boolean;
  braveSearchConfigured?: boolean;
  braveCapabilities?: {
    search: boolean;
    answers: boolean;
    suggest: boolean;
    spellcheck: boolean;
  };
}

export interface UserSettings {
  user_id: string;
  theme: "dark" | "light";
  personality: string;
  custom_system_prompt: string;
  default_model: string;
  thinking_level: "minimal" | "low" | "medium" | "high";
  voice_name: string;
  auto_speak: number;
  web_search_default: number;
  rag_top_k: number;
  updated_at: number;
}

export interface SettingsUpdatePayload {
  theme?: "dark" | "light";
  personality?: string;
  custom_system_prompt?: string;
  default_model?: string;
  thinking_level?: "minimal" | "low" | "medium" | "high";
  voice_name?: string;
  auto_speak?: boolean;
  web_search_default?: boolean;
  rag_top_k?: number;
}

export interface ConversationSummary {
  id: string;
  title: string;
  category?: string;
  model: string;
  use_web_search: number;
  use_rag: number;
  system_prompt?: string;
  created_at: number;
  updated_at: number;
}

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface ToolCallLog {
  name: string;
  arguments: Record<string, unknown>;
  result: string;
}

export interface RagChunkRef {
  chunk_id: string;
  document_id: string;
  filename: string;
  chunk_index: number;
  content: string;
  score: number;
}

export interface GeneratedFileMeta {
  id: string;
  filename: string;
  mimeType: string;
  format: "pdf" | "docx" | "xlsx" | "pptx" | "csv" | "txt" | "zip" | "code";
  sizeBytes: number;
  title: string;
  summary: string;
  downloadUrl: string;
}

export interface SearchResultsPayload {
  provider: "brave";
  configured: boolean;
  vertical: "web" | "images" | "news" | "products" | "local";
  query: string;
  page: number;
  count: number;
  cached?: boolean;
  error?: string;
  setupInstructions?: string;
  spellcheck?: {
    original: string;
    corrected: string;
  };
  answerContext?: Array<{
    title: string;
    url: string;
    snippet: string;
  }>;
  web: Array<{
    title: string;
    url: string;
    description: string;
    hostname: string;
    age?: string;
    thumbnail?: string;
  }>;
  images: Array<{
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
  }>;
  news: Array<{
    title: string;
    url: string;
    description: string;
    publisher: string;
    age?: string;
    pageAge?: string;
    thumbnail?: string;
  }>;
  products: Array<{
    title: string;
    url: string;
    description: string;
    merchant: string;
    price?: string;
    thumbnail?: string;
    availability?: string;
    rating?: number;
  }>;
  local: Array<{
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
  }>;
}

export type ChatArtifact =
  | {
      type: "model3d";
      creation: CreationItem;
      spec: Model3DSpec;
      isArchitecture: boolean;
    }
  | {
      type: "vector_image";
      title: string;
      brief: string;
      svg: string;
      palette: string[];
      style: string;
      aspectRatio: "1:1" | "16:9" | "4:3" | "9:16";
      isEdit?: boolean;
      note?: string;
    }
  | {
      type: "file_download";
      file: GeneratedFileMeta;
    }
  | {
      type: "college_pack";
      creation: CreationItem;
      title: string;
      tagline: string;
      track: string;
      level: string;
      file?: GeneratedFileMeta;
    }
  | {
      type: "search_results";
      results: SearchResultsPayload;
    };

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  model?: string | null;
  thinking_summary?: string | null;
  sources: SourceCitation[];
  tool_calls: ToolCallLog[];
  rag_chunks: RagChunkRef[];
  artifacts?: ChatArtifact[];
  created_at: number;
  isStreaming?: boolean;
  statusText?: string;
}

export interface MemoryItem {
  id: string;
  category: "preference" | "fact" | "goal" | "style" | "project";
  content: string;
  is_active: number;
  created_at: number;
  updated_at: number;
}

export interface DocumentItem {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  char_count: number;
  chunk_count: number;
  embedding_model: string;
  created_at: number;
}
