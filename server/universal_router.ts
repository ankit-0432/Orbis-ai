import { generate3DModel, type CreationRecord, type Model3DSpec } from "./studio.ts";
import { editVectorConcept, generateVectorConcept } from "./agent.ts";
import {
  generateCollegeProjectZip,
  generateDownloadableFile,
  type GeneratedFileMeta,
  type SupportedFileFormat,
} from "./file_generator.ts";
import { generateCollegeProject } from "./studio.ts";
import { createJobRecord, finishJobRecord, recordUsageEvent } from "./rate_limit.ts";
import {
  formatBraveContextForModel,
  isReferencePlus3DPrompt,
  runBraveSearch,
  type BraveSearchResponse,
} from "./brave_search.ts";

export interface Model3DArtifact {
  type: "model3d";
  creation: CreationRecord;
  spec: Model3DSpec;
  isArchitecture: boolean;
}

export interface VectorImageArtifact {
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

export interface FileDownloadArtifact {
  type: "file_download";
  file: GeneratedFileMeta;
}

export interface CollegePackArtifact {
  type: "college_pack";
  creation: CreationRecord;
  title: string;
  tagline: string;
  track: string;
  level: string;
  file?: GeneratedFileMeta;
}

export interface SearchResultsArtifact {
  type: "search_results";
  results: BraveSearchResponse;
}

export type ChatArtifact =
  | Model3DArtifact
  | VectorImageArtifact
  | FileDownloadArtifact
  | CollegePackArtifact
  | SearchResultsArtifact;

export type UniversalIntent =
  | { kind: "chat" }
  | { kind: "model3d"; category: string; isFollowUpEdit: boolean; previousSpec?: Model3DSpec; previousTitle?: string }
  | { kind: "vector_image"; style: string; aspectRatio: "1:1" | "16:9" | "4:3" | "9:16"; isFollowUpEdit: boolean; previousArtifact?: VectorImageArtifact; rasterRequested: boolean }
  | { kind: "file_generate"; format: SupportedFileFormat }
  | { kind: "college_pack"; track: string; level: string };

const ACTION_VERB_RE =
  /\b(create|generate|build|make|design|draw|render|export|produce|give me|prepare|draft|show me a|construct|model a|banao|bana do|banakar do|bna do|bnaoo|dikhao|taiyar karo)\b/i;

const QUESTION_ONLY_RE =
  /^\s*(what is|what are|how do|how does|how to|why is|why does|explain|difference between|compare|can you explain|tell me about|list some|give me ideas|suggest|kya hota|kaise|kyu|samjhao)\b/i;

const FOLLOW_UP_EDIT_RE =
  /^\s*(add|remove|delete|change|switch|turn|update|modify|edit|make it|make the|set it|set the|paint it|recolor|replace|increase|decrease|put a|include a|keep|shift|convert|is(me|ko)|usme|colour|color|badlo|jodo|hatao|kar do|kardo)\b/i;

function detectFileFormat(text: string): SupportedFileFormat | null {
  const lower = text.toLowerCase();
  if (!ACTION_VERB_RE.test(lower) && !/\b(downloadable|as a pdf|as docx|as excel|as xlsx|as pptx|as csv|as zip|in pdf|in word|in excel|in ppt)\b/.test(lower)) {
    return null;
  }
  if (QUESTION_ONLY_RE.test(lower) && !/\b(downloadable|pdf file|docx file|xlsx file|pptx file|zip file)\b/.test(lower)) {
    return null;
  }
  if (/\b(pdf|pdf report|pdf document|pdf file)\b/.test(lower)) return "pdf";
  if (/\b(docx|word doc|word document|word file)\b/.test(lower)) return "docx";
  if (/\b(xlsx|excel|excel sheet|spreadsheet file|workbook)\b/.test(lower)) return "xlsx";
  if (/\b(pptx|powerpoint|ppt deck|presentation file|slide deck|slides file)\b/.test(lower)) return "pptx";
  if (/\b(csv|csv file|csv export)\b/.test(lower)) return "csv";
  if (/\b(zip|zip file|zip package|zip archive|project zip|downloadable project|bundle .* project)\b/.test(lower)) return "zip";
  if (/\b(txt file|text file|downloadable txt|readme file)\b/.test(lower)) return "txt";
  return null;
}

function detect3DCategory(text: string): string {
  const l = text.toLowerCase();
  if (/\b(house|villa|home|apartment|building|office|shop|store|showroom|restaurant|kitchen|bedroom|bathroom|living room|floor plan|bungalow|townhouse|duplex|cottage|architect|ghar|makaan|flat)\b/.test(l)) {
    return "architecture_builder";
  }
  if (/\b(car|supercar|suv|sedan|truck|bike|motorcycle|superbike|scooter|bus|van|ev|electric vehicle|jet|fighter|airplane|helicopter|drone|yacht|boat|gadi|gaadi)\b/.test(l)) {
    return "vehicles";
  }
  if (/\b(spaceship|rocket|mech|robot|portal|cyberpunk|sci-fi|scifi|spacesuit|turret|satellite)\b/.test(l)) {
    return "scifi";
  }
  if (/\b(tree|forest|mountain|island|waterfall|garden|animal|dog|cat|horse|lion|dragon|bird)\b/.test(l)) {
    return "nature";
  }
  if (/\b(human|person|character|warrior|avatar|astronaut|hero|man|woman|figure)\b/.test(l)) {
    return "characters";
  }
  return "objects";
}

function detectVectorStyle(text: string): string {
  const l = text.toLowerCase();
  if (/\b(logo|emblem|brand icon|monogram|badge)\b/.test(l)) return "Minimalist Geometric Logo";
  if (/\b(house|villa|building|architecture|elevation|floor|interior|kitchen|room)\b/.test(l)) {
    return "Modern Architectural Concept Illustration";
  }
  if (/\b(poster|flyer|banner|thumbnail|social media|card|instagram)\b/.test(l)) {
    return "Social Media Gradient Poster";
  }
  if (/\b(product|phone|laptop|car|watch|headphone|sneaker)\b/.test(l)) {
    return "Clean Product Showcase Graphic";
  }
  return "Detailed Vector Concept Artwork";
}

function detectAspectRatio(text: string): "1:1" | "16:9" | "4:3" | "9:16" {
  const l = text.toLowerCase();
  if (/\b(16:9|wallpaper|banner|youtube|landscape|wide)\b/.test(l)) return "16:9";
  if (/\b(9:16|story|reel|vertical|portrait|mobile wallpaper)\b/.test(l)) return "9:16";
  if (/\b(4:3|slide|presentation)\b/.test(l)) return "4:3";
  return "1:1";
}

function detectCollegeTrack(text: string): string {
  const l = text.toLowerCase();
  if (/\b(iot|arduino|esp32|raspberry|sensor|embedded)\b/.test(l)) return "iot_embedded";
  if (/\b(cyber|security|encryption|phishing|malware|ids)\b/.test(l)) return "cybersecurity";
  if (/\b(data science|analytics|dashboard|forecasting|eda)\b/.test(l)) return "data_science";
  if (/\b(android|ios|flutter|react native|mobile app)\b/.test(l)) return "mobile_app";
  if (/\b(civil|architecture|structural|concrete|bridge)\b/.test(l)) return "civil_arch";
  if (/\b(e-?commerce|website|portfolio|mern|next\.?js|web app)\b/.test(l)) return "web_dev";
  return "cs_ai";
}

export function detectUniversalIntent(
  userMessage: string,
  previousArtifacts: ChatArtifact[]
): UniversalIntent {
  const text = userMessage.trim();
  if (!text) return { kind: "chat" };
  const lower = text.toLowerCase();

  // 1. Explicit downloadable file generation (PDF, DOCX, XLSX, PPTX, CSV, ZIP, TXT)
  const fileFormat = detectFileFormat(text);
  if (fileFormat) {
    return { kind: "file_generate", format: fileFormat };
  }

  // 2. Follow-up edit against the latest generated 3D model or vector artwork in this conversation
  const latestArtifact = previousArtifacts.length > 0 ? previousArtifacts[previousArtifacts.length - 1] : null;
  const isShortEdit = text.length <= 220 && FOLLOW_UP_EDIT_RE.test(lower);
  const mentions3DMod =
    /\b(swimming pool|pool|balcony|terrace|garage|parking|garden|floor|floors|storey|roof|color|colour|paint|matte|gloss|metallic|carbon|red|blue|black|white|green|yellow|gold|silver|night|sunset|daylight|doors?|windows?|stairs?|staircase|lights?|wheels?|spoiler|camera|size|width|depth)\b/.test(lower);
  const mentionsVisualMod =
    /\b(swimming pool|pool|lighting|evening|night|sunset|morning|daylight|background|sky|trees?|garden|color|colour|brighter|darker|clouds?|water|car|person|people|text|logo|style|modern|minimal|glow|warm|cool)\b/.test(lower);

  if (latestArtifact && isShortEdit) {
    if (latestArtifact.type === "model3d" && mentions3DMod) {
      return {
        kind: "model3d",
        category: latestArtifact.creation.category || detect3DCategory(text),
        isFollowUpEdit: true,
        previousSpec: latestArtifact.spec,
        previousTitle: latestArtifact.creation.title,
      };
    }
    if (latestArtifact.type === "vector_image" && mentionsVisualMod) {
      return {
        kind: "vector_image",
        style: latestArtifact.style,
        aspectRatio: latestArtifact.aspectRatio,
        isFollowUpEdit: true,
        previousArtifact: latestArtifact,
        rasterRequested: false,
      };
    }
  }

  // 3. Explicit College Project Pack generation (not casual advice questions)
  if (
    ACTION_VERB_RE.test(lower) &&
    /\b(college project pack|final[- ]year project pack|complete college project|full college project|capstone project pack|major project pack|mini project pack)\b/.test(lower)
  ) {
    return {
      kind: "college_pack",
      track: detectCollegeTrack(text),
      level: /\bmini\b/.test(lower) ? "mini" : "major",
    };
  }

  // Avoid stealing informational questions ("what is a 3d model?", "explain...")
  if (QUESTION_ONLY_RE.test(lower)) {
    return { kind: "chat" };
  }

  // 4. Explicit 3D Model / Architecture / Vehicle / Product CAD requests
  const has3DExplicit = /\b(3d|3-d|glb|gltf|obj|stl|cad|3d model|3d house|3d villa|3d car|3d bike|3d phone|3d laptop|3d product|3d building|3d design|floor plan|floorplan)\b/.test(lower);
  const hasArchBuild =
    ACTION_VERB_RE.test(lower) &&
    /\b(house|villa|bungalow|duplex|townhouse|apartment|building|showroom|kitchen|office|retail shop|supermarket|cafe|restaurant|ghar|makaan)\b/.test(lower) &&
    /\b(3d|model|plan|ft|feet|sqm|sq\.?\s*ft|bhk|bedroom|floors?|storey|balcony|parking|garden|pool|design|elevation)\b/.test(lower);

  if ((has3DExplicit && ACTION_VERB_RE.test(lower)) || hasArchBuild || /\b(3d\s+(car|house|villa|bike|truck|phone|iphone|smartphone|laptop|tablet|watch|smartwatch|speaker|headphone|drone|jet|robot|mech|building|room|kitchen|sofa|chair|table|product|model|object|animal|character))\b/.test(lower)) {
    // Only route to 3D if not purely asking for a 2D image/poster of a 3D concept
    const wantsPure2DImage = /\b(image of|photo of|picture of|poster of|wallpaper of|logo of)\b/.test(lower) && !/\b(model|glb|gltf|obj|stl|interactive|rotate|360)\b/.test(lower);
    if (!wantsPure2DImage) {
      return {
        kind: "model3d",
        category: detect3DCategory(text),
        isFollowUpEdit: false,
      };
    }
  }

  // 5. Image / Logo / Artwork / Illustration generation requests
  // Do NOT hijack real photo/image search requests ("show me a photo of Lamborghini", "find real images of Burj Khalifa")
  const hasRealImageSearchIntent =
    /\b(search|find|fetch|look up|real\s+photo|real\s+image|real\s+picture|original\s+photo|brave)\b/.test(lower) ||
    (/\b(show|give|send|dikhao|bhejo|get)\b/.test(lower) &&
      /\b(photos?|pictures?|pics?|images?|photographs?)\b/.test(lower) &&
      !/\b(generate|create|draw|design|edit|logo|poster|banner|illustration|artwork|svg|vector|banao|bana do|bna do)\b/.test(
        lower
      ));

  const hasImageTarget =
    /\b(image|picture|photo|illustration|artwork|poster|logo|emblem|icon|banner|thumbnail|graphic|drawing|sketch|svg|vector|wallpaper|concept art|tasveer|chitra|photo banao|image banao)\b/.test(lower);
  if (
    !hasRealImageSearchIntent &&
    ACTION_VERB_RE.test(lower) &&
    hasImageTarget &&
    !/\b(code|html|css|component|prompt for|api|python script)\b/.test(lower)
  ) {
    const rasterRequested = /\b(photo|photograph|realistic photo|photorealistic|selfie|portrait photo|face|dsrl|dslr|camera shot|8k photo|4k photo)\b/.test(lower);
    return {
      kind: "vector_image",
      style: detectVectorStyle(text),
      aspectRatio: detectAspectRatio(text),
      isFollowUpEdit: false,
      rasterRequested,
    };
  }

  return { kind: "chat" };
}

export interface UniversalExecuteResult {
  handled: boolean;
  text: string;
  model: string;
  artifacts: ChatArtifact[];
  sources: Array<{ url: string; title?: string }>;
  toolCalls: Array<{ name: string; arguments: Record<string, unknown>; result: string }>;
}

export async function executeUniversalIntent(params: {
  intent: UniversalIntent;
  userId: string;
  conversationId: string;
  userMessage: string;
  historyText: string;
  onStatus: (status: string) => void;
  onDelta: (text: string) => void;
  onArtifact: (artifact: ChatArtifact) => void;
}): Promise<UniversalExecuteResult | null> {
  const { intent, userId, conversationId, userMessage, historyText, onStatus, onDelta, onArtifact } = params;
  if (intent.kind === "chat") return null;

  const t0 = Date.now();
  const jobId = await createJobRecord({
    userId,
    conversationId,
    kind: intent.kind,
    progressLabel: `Running ${intent.kind}...`,
  });

  try {
    if (intent.kind === "model3d") {
      const isArch = intent.category === "architecture_builder" || intent.category === "architecture";
      const emittedArtifacts: ChatArtifact[] = [];
      let referenceContext = "";

      // Multimodal Search -> 3D chaining (e.g., "Find a modern house design and create a 3D version")
      if (!intent.isFollowUpEdit && isReferencePlus3DPrompt(userMessage)) {
        onStatus("Searching real design references via Brave...");
        const searchRes = await runBraveSearch({
          userId,
          query: userMessage.replace(/\b(and\s+)?(create|build|make|generate)\s+a?\s*3d\s*(version|model)?\b/gi, "").trim() || userMessage,
          vertical: "web",
          count: 4,
        });
        const searchArtifact: SearchResultsArtifact = { type: "search_results", results: searchRes };
        emittedArtifacts.push(searchArtifact);
        onArtifact(searchArtifact);
        if (searchRes.configured && !searchRes.error && searchRes.web.length > 0) {
          referenceContext = `\n\nReal web architectural/design references retrieved:\n${formatBraveContextForModel(searchRes).contextText.slice(0, 1400)}`;
        }
      }

      onStatus(
        intent.isFollowUpEdit
          ? "Updating your 3D model..."
          : isArch
          ? "Building interactive 3D architecture..."
          : "Generating interactive 3D model..."
      );

      const prompt = intent.isFollowUpEdit && intent.previousTitle
        ? `${intent.previousTitle}. Modify it according to this follow-up instruction: ${userMessage}`
        : userMessage;

      const requirements = intent.isFollowUpEdit && intent.previousSpec
        ? `Previous 3D model title: ${intent.previousSpec.title}. Previous description: ${intent.previousSpec.description}. Preserve its overall proportions/style and apply ONLY these requested changes: ${userMessage}`
        : `${isArch ? userMessage : ""}${referenceContext}`.trim();

      const built = await generate3DModel(userId, prompt, intent.category, {
        sculptMode: intent.isFollowUpEdit ? "custom" : "auto",
        requirements,
      });

      const artifact: Model3DArtifact = {
        type: "model3d",
        creation: built.creation,
        spec: built.spec,
        isArchitecture: isArch || built.spec.engine === "architecture_builder",
      };

      emittedArtifacts.push(artifact);
      onArtifact(artifact);
      const partCount = built.spec.parts.length;
      const msg = intent.isFollowUpEdit
        ? `Updated your interactive 3D model to **${built.creation.title}** (${partCount} geometry elements).\n\nDrag to rotate 360°, scroll to zoom, switch lighting, export **GLB / OBJ / STL / PNG**, or type another follow-up like *"change color to matte black"* or *"add a swimming pool"*.${artifact.isArchitecture ? "\n\n*Note: Conceptual 3D/2D architectural visualization — verify dimensions and structure with a licensed architect/engineer before construction.*" : ""}`
        : `Created your interactive 3D model: **${built.creation.title}** (${partCount} geometry elements, saved to History).\n\nUse the viewer below to rotate 360°, zoom, pan, switch lighting, open the **2D Floor Plan** (for buildings), or export **GLB / OBJ / STL / PNG**. You can also edit it right here by typing follow-ups (e.g., *"change color to red"* or *"add a balcony"*).${artifact.isArchitecture ? "\n\n*Note: Conceptual architectural model — verify professionally before construction.*" : ""}`;

      onDelta(msg);
      await finishJobRecord({ id: jobId, status: "done", progressLabel: "3D model ready", result: { creationId: built.creation.id } });
      void recordUsageEvent({ userId, eventType: "chat_3d", model: "gemini-helium", status: "ok", durationMs: Date.now() - t0 });
      return { handled: true, text: msg, model: "gemini-helium", artifacts: emittedArtifacts, sources: [], toolCalls: [] };
    }

    if (intent.kind === "vector_image") {
      onStatus(intent.isFollowUpEdit ? "Editing previous artwork..." : "Designing artwork...");
      const result =
        intent.isFollowUpEdit && intent.previousArtifact
          ? await editVectorConcept(
              intent.previousArtifact.svg,
              userMessage,
              intent.style,
              intent.previousArtifact.title
            )
          : await generateVectorConcept(userMessage, intent.style, intent.aspectRatio);

      const honestNote = intent.rasterRequested
        ? "Created as an editable AI vector/concept artwork (free-tier workspace). Photorealistic raster photo diffusion/editing requires a billed image-generation API key."
        : undefined;

      const artifact: VectorImageArtifact = {
        type: "vector_image",
        title: result.title,
        brief: result.brief,
        svg: result.svg,
        palette: result.palette,
        style: intent.style,
        aspectRatio: intent.aspectRatio,
        isEdit: intent.isFollowUpEdit,
        note: honestNote,
      };
      onArtifact(artifact);

      const msg = intent.isFollowUpEdit
        ? `Updated **${result.title}** — ${result.brief}\n\nDownload as **SVG** or **PNG** below, or send another follow-up edit.`
        : `Created **${result.title}** — ${result.brief}\n\nDownload as **SVG** or **PNG** below, or refine it right in this chat (e.g., *"add a swimming pool"* or *"change lighting to evening"*).`;

      onDelta(msg);
      await finishJobRecord({ id: jobId, status: "done", progressLabel: "Artwork ready", result: { title: result.title } });
      void recordUsageEvent({ userId, eventType: "chat_visual", model: "gemini-3.5-flash-lite", status: "ok", durationMs: Date.now() - t0 });
      return { handled: true, text: msg, model: "gemini-3.5-flash-lite", artifacts: [artifact], sources: [], toolCalls: [] };
    }

    if (intent.kind === "file_generate") {
      onStatus(`Generating ${intent.format.toUpperCase()} file...`);
      const fileMeta = await generateDownloadableFile({
        userId,
        conversationId,
        prompt: userMessage,
        format: intent.format,
        contextHistory: historyText,
      });

      const artifact: FileDownloadArtifact = {
        type: "file_download",
        file: fileMeta,
      };
      onArtifact(artifact);

      const sizeKb = Math.max(1, Math.round(fileMeta.sizeBytes / 1024));
      const msg = `Generated **${fileMeta.title}** (\`${fileMeta.filename}\`, ~${sizeKb} KB).\n\n${fileMeta.summary} Click **Download ${intent.format.toUpperCase()}** on the card below.`;
      onDelta(msg);
      await finishJobRecord({ id: jobId, status: "done", progressLabel: "File ready", result: { fileId: fileMeta.id } });
      void recordUsageEvent({ userId, eventType: `chat_file_${intent.format}`, model: "gemini-3.5-flash-lite", status: "ok", durationMs: Date.now() - t0 });
      return { handled: true, text: msg, model: "gemini-3.5-flash-lite", artifacts: [artifact], sources: [], toolCalls: [] };
    }

    if (intent.kind === "college_pack") {
      onStatus("Building complete college project & ZIP pack...");
      const built = await generateCollegeProject(userId, userMessage, intent.track, intent.level);
      const readme = [
        `# ${built.spec.title}`,
        built.spec.tagline ? `\n> ${built.spec.tagline}\n` : "",
        `## Abstract\n${built.spec.abstract}\n`,
        `## Problem Statement\n${built.spec.problemStatement}\n`,
        `## Objectives\n${built.spec.objectives.map((o) => `- ${o}`).join("\n")}\n`,
        `## Architecture\n\`\`\`\n${built.spec.architectureDiagram}\n\`\`\`\n`,
        `## Folder Structure\n\`\`\`\n${built.spec.folderStructure}\n\`\`\`\n`,
        `## Viva Questions\n${built.spec.vivaQuestions.map((v, idx) => `${idx + 1}. **${v.question}**\n   ${v.answer}`).join("\n\n")}\n`,
      ].join("\n");

      const zipFile = await generateCollegeProjectZip({
        userId,
        conversationId,
        title: built.spec.title,
        readmeMarkdown: readme,
        codeFiles: built.spec.codeFiles.map((f) => ({ path: f.path, content: f.code })),
      });

      const artifact: CollegePackArtifact = {
        type: "college_pack",
        creation: built.creation,
        title: built.spec.title,
        tagline: built.spec.tagline,
        track: built.spec.track,
        level: built.spec.level,
        file: zipFile,
      };
      onArtifact(artifact);

      const msg = `Built complete college project pack: **${built.spec.title}**\n\n${built.spec.tagline}\n\nIncluded **${built.spec.codeFiles.length} code files**, **${built.spec.vivaQuestions.length} viva Q&As**, **${built.spec.pptSlides.length} PPT slide outlines**, and a real downloadable **ZIP archive** below. You can also open the full view inside **College Projects**.`;
      onDelta(msg);
      await finishJobRecord({ id: jobId, status: "done", progressLabel: "College pack ready", result: { creationId: built.creation.id, fileId: zipFile.id } });
      void recordUsageEvent({ userId, eventType: "chat_college_pack", model: "gemini-helium", status: "ok", durationMs: Date.now() - t0 });
      return { handled: true, text: msg, model: "gemini-helium", artifacts: [artifact], sources: [], toolCalls: [] };
    }

    return null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not complete request.";
    await finishJobRecord({ id: jobId, status: "error", progressLabel: "Failed", errorMessage: msg });
    void recordUsageEvent({ userId, eventType: `chat_${intent.kind}`, model: null, status: "error", durationMs: Date.now() - t0 });
    throw err;
  }
}
