import { createInteractionSafe, formatGeminiError, isGoogleSearchAvailable } from "./gemini_client.ts";
import { executeTool } from "./tools.ts";
import { retrieveRelevantChunks } from "./rag.ts";
import { generate3DModel, type CreationRecord } from "./studio.ts";

export interface AgentStepResult {
  id: number;
  title: string;
  tool: "reason" | "math" | "units" | "datetime" | "python_check" | "rag_search" | "web_search" | "3d_model" | "architecture";
  input: string;
  status: "done" | "recovered" | "error";
  output: string;
  creation?: CreationRecord;
}

export interface AgentRunResult {
  goal: string;
  summary: string;
  steps: AgentStepResult[];
}

interface PlannedStep {
  title: string;
  tool: AgentStepResult["tool"];
  input: string;
}

const VALID_TOOLS = new Set<AgentStepResult["tool"]>([
  "reason",
  "math",
  "units",
  "datetime",
  "python_check",
  "rag_search",
  "web_search",
  "3d_model",
  "architecture",
]);

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(cleaned.slice(start, end + 1));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function runAgentTask(userId: string, goal: string): Promise<AgentRunResult> {
  const cleanGoal = goal.trim().slice(0, 1200);
  if (!cleanGoal) {
    throw new Error("Please enter a goal for the AI agent.");
  }

  // Step 1: Ask Gemini Helium to decompose the goal into 2-5 actionable steps
  let plannedSteps: PlannedStep[] = [];
  try {
    const planPrompt = `You are Orbis AI's autonomous task planner. Break this user goal into 2 to 5 concrete, ordered steps using ONLY these tools:
- "reason": analyze, design, write code, or explain
- "math": evaluate a pure arithmetic expression (e.g., "(50*50)*10.76")
- "units": JSON object string with value, from_unit, to_unit (e.g., '{"value":50,"from_unit":"ft","to_unit":"m"}')
- "datetime": timezone string (e.g., "Asia/Kolkata" or "UTC")
- "python_check": Python code snippet to statically analyze
- "rag_search": search query against the user's uploaded documents
- "web_search": query for live web research via Google Search
- "3d_model": prompt to generate a real 3D CAD/product/vehicle model
- "architecture": prompt to generate a 3D house/showroom/building architectural model

Respond with STRICT JSON ONLY:
{"steps":[{"title":"short title","tool":"reason","input":"exact argument or prompt"}]}

User Goal: ${cleanGoal}`;

    const planRes = await createInteractionSafe({
      model: "gemini-3.5-flash-lite",
      input: planPrompt,
      generation_config: { thinking_level: "minimal" },
      store: false,
    });
    const parsed = extractJsonObject(planRes.output_text ?? "");
    const rawSteps = Array.isArray(parsed?.steps) ? parsed.steps : [];
    plannedSteps = rawSteps
      .slice(0, 4)
      .map((s) => {
        const obj = s as Record<string, unknown>;
        const toolRaw = String(obj.tool ?? "reason") as AgentStepResult["tool"];
        return {
          title: String(obj.title ?? "Execute step").slice(0, 80),
          tool: VALID_TOOLS.has(toolRaw) ? toolRaw : "reason",
          input: String(obj.input ?? cleanGoal).slice(0, 800),
        };
      })
      .filter((s) => s.input.trim().length > 0);
  } catch {
    plannedSteps = [];
  }

  if (plannedSteps.length === 0) {
    plannedSteps = [
      { title: "Analyze Goal & Deliver Solution", tool: "reason", input: cleanGoal },
    ];
  }

  // Step 2: Execute each real step sequentially with error recovery
  const steps: AgentStepResult[] = [];
  const transcriptParts: string[] = [];

  for (let i = 0; i < plannedSteps.length; i++) {
    const plan = plannedSteps[i];
    try {
      if (plan.tool === "math") {
        const out = executeTool("calculate_math", { expression: plan.input });
        const output =
          out.result !== undefined ? `Result: ${out.result}` : `Note: ${String(out.error ?? "Invalid expression")}`;
        steps.push({ id: i + 1, title: plan.title, tool: plan.tool, input: plan.input, status: out.error ? "recovered" : "done", output });
        transcriptParts.push(`${plan.title}: ${output}`);
      } else if (plan.tool === "units") {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(plan.input) as Record<string, unknown>;
        } catch {
          parsedArgs = {};
        }
        const out = executeTool("convert_units", parsedArgs);
        const output = out.error ? `Fallback note: ${String(out.error)}` : JSON.stringify(out);
        steps.push({ id: i + 1, title: plan.title, tool: plan.tool, input: plan.input, status: out.error ? "recovered" : "done", output });
        transcriptParts.push(`${plan.title}: ${output}`);
      } else if (plan.tool === "datetime") {
        const out = executeTool("get_current_datetime", { timezone: plan.input || "UTC" });
        const output = String(out.formatted ?? out.iso_utc ?? JSON.stringify(out));
        steps.push({ id: i + 1, title: plan.title, tool: plan.tool, input: plan.input, status: "done", output });
        transcriptParts.push(`${plan.title}: ${output}`);
      } else if (plan.tool === "python_check") {
        const out = executeTool("analyze_python_code", { code: plan.input });
        const output = JSON.stringify(out, null, 2);
        steps.push({ id: i + 1, title: plan.title, tool: plan.tool, input: plan.input, status: "done", output });
        transcriptParts.push(`${plan.title}: ${output}`);
      } else if (plan.tool === "rag_search") {
        const chunks = await retrieveRelevantChunks(userId, plan.input, 4);
        const output =
          chunks.length > 0
            ? chunks.map((c, idx) => `[${idx + 1}] ${c.filename}: ${c.content.slice(0, 260)}`).join("\n\n")
            : "No matching passages found in uploaded documents.";
        steps.push({ id: i + 1, title: plan.title, tool: plan.tool, input: plan.input, status: "done", output });
        transcriptParts.push(`${plan.title}: ${output.slice(0, 500)}`);
      } else if (plan.tool === "web_search") {
        const searchAvailable = isGoogleSearchAvailable();
        const searchRes = await createInteractionSafe({
          model: "gemini-3.5-flash-lite",
          input: searchAvailable
            ? `Search and summarize factual findings concisely for: ${plan.input}`
            : `Live Google Search grounding is temporarily unavailable on the free-tier API key. Answer directly and concisely from general knowledge, and note if live real-time data cannot be verified: ${plan.input}`,
          ...(searchAvailable ? { tools: [{ type: "google_search" }] } : {}),
          generation_config: { thinking_level: "minimal" },
          store: false,
        });
        const output = (searchRes.output_text ?? "").trim() || "No web results returned.";
        steps.push({
          id: i + 1,
          title: plan.title,
          tool: plan.tool,
          input: plan.input,
          status: searchAvailable ? "done" : "recovered",
          output,
        });
        transcriptParts.push(`${plan.title}: ${output.slice(0, 600)}`);
      } else if (plan.tool === "3d_model" || plan.tool === "architecture") {
        const category = plan.tool === "architecture" ? "architecture_builder" : "objects";
        const built = await generate3DModel(userId, plan.input, category, { sculptMode: "auto" });
        const output = `Generated interactive 3D asset "${built.creation.title}" (${built.spec.parts.length} elements) and saved to History.`;
        steps.push({
          id: i + 1,
          title: plan.title,
          tool: plan.tool,
          input: plan.input,
          status: "done",
          output,
          creation: built.creation,
        });
        transcriptParts.push(`${plan.title}: ${output}`);
      } else {
        const priorContext = transcriptParts.length > 0 ? `\nPrevious step outputs:\n${transcriptParts.join("\n").slice(0, 2400)}` : "";
        const res = await createInteractionSafe({
          model: "gemini-helium",
          input: `Complete this step clearly and concisely (code/Markdown allowed). Respond in the user's language (English/Hindi/Hinglish).\nOverall goal: ${cleanGoal}\nStep: ${plan.title}\nInstruction: ${plan.input}${priorContext}`,
          generation_config: { thinking_level: "low" },
          store: false,
        });
        const output = (res.output_text ?? "").trim() || "Completed step.";
        steps.push({ id: i + 1, title: plan.title, tool: plan.tool, input: plan.input, status: "done", output });
        transcriptParts.push(`${plan.title}: ${output.slice(0, 600)}`);
      }
    } catch (err) {
      const msg = formatGeminiError(err).message;
      // Graceful error recovery attempt via reasoning
      try {
        const recovery = await createInteractionSafe({
          model: "gemini-3.5-flash-lite",
          input: `The step "${plan.title}" (${plan.tool}) hit an error: ${msg}. Provide a helpful concise fallback answer for the user's request: ${plan.input}`,
          generation_config: { thinking_level: "minimal" },
          store: false,
        });
        steps.push({
          id: i + 1,
          title: plan.title,
          tool: plan.tool,
          input: plan.input,
          status: "recovered",
          output: `Recovered after tool error (${msg}):\n${(recovery.output_text ?? "").trim()}`,
        });
      } catch {
        steps.push({
          id: i + 1,
          title: plan.title,
          tool: plan.tool,
          input: plan.input,
          status: "error",
          output: msg,
        });
      }
    }
  }

  // Step 3: Crisp executive summary
  let summary = `Completed ${steps.length} step${steps.length === 1 ? "" : "s"} for your goal.`;
  try {
    const sumRes = await createInteractionSafe({
      model: "gemini-3.5-flash-lite",
      input: `Write a crisp 2-3 sentence executive summary of what was accomplished for the goal "${cleanGoal}". Match the user's language (English/Hindi/Hinglish).\nStep outputs:\n${transcriptParts.join("\n").slice(0, 2600)}`,
      generation_config: { thinking_level: "minimal" },
      store: false,
    });
    const sumText = (sumRes.output_text ?? "").trim();
    if (sumText) {
      summary = sumText;
    }
  } catch {
    // keep default summary
  }

  return { goal: cleanGoal, summary, steps };
}

/**
 * Strictly sanitize AI-generated SVG so it contains zero scripts, event handlers,
 * foreignObject, or external/javascript URLs.
 */
export function sanitizeSvg(rawSvg: string): string {
  let svg = rawSvg.trim();
  const match = svg.match(/<svg[\s\S]*?<\/svg>/i);
  if (match) svg = match[0];
  if (!/^<svg[\s>]/i.test(svg)) return "";

  // Strip dangerous elements
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed|meta|link|style)[^>]*>[\s\S]*?<\/\1>/gi, "");
  svg = svg.replace(/<(script|foreignObject|iframe|object|embed|meta|link)[^>]*\/?>/gi, "");
  // Strip inline event handlers
  svg = svg.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  // Strip javascript: / data:text/html URIs in href or xlink:href
  svg = svg.replace(/(?:xlink:)?href\s*=\s*("[^"]*"|'[^']*')/gi, (full, val: string) => {
    const inner = val.slice(1, -1).trim();
    if (/^#[a-zA-Z0-9_-]+$/.test(inner)) return full;
    return 'href=""';
  });
  return svg;
}

export async function generateVectorConcept(
  prompt: string,
  style: string,
  aspectRatio: "1:1" | "16:9" | "4:3" | "9:16"
): Promise<{ svg: string; title: string; brief: string; palette: string[] }> {
  const cleanPrompt = prompt.trim().slice(0, 600);
  const viewBox =
    aspectRatio === "16:9"
      ? "0 0 800 450"
      : aspectRatio === "4:3"
      ? "0 0 800 600"
      : aspectRatio === "9:16"
      ? "0 0 450 800"
      : "0 0 600 600";

  const instruction = `You are a senior vector brand & illustration designer.
Create a crisp, modern, geometric SVG artwork for this prompt.
Rules:
- Output STRICT JSON ONLY: {"title":"short title","brief":"2 sentence creative direction","palette":["#hex1","#hex2","#hex3","#hex4"],"svg":"<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"${viewBox}\\">...</svg>"}
- SVG must be visually striking, clean, layered with gradients/shapes/paths/typography, zero scripts, zero external URLs, zero foreignObject.
- Style: ${style}
- Prompt: ${cleanPrompt}`;

  const res = await createInteractionSafe({
    model: "gemini-3.5-flash-lite",
    input: instruction,
    generation_config: { thinking_level: "low" },
    store: false,
  });

  const parsed = extractJsonObject(res.output_text ?? "");
  const rawSvg = typeof parsed?.svg === "string" ? parsed.svg : "";
  let safeSvg = sanitizeSvg(rawSvg);

  if (!safeSvg) {
    // Honest fallback geometric emblem if model did not return parseable SVG
    const [w, h] = viewBox.split(" ").slice(2).map(Number);
    const label = cleanPrompt.slice(0, 22).replace(/[<>&"']/g, "");
    safeSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">
      <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1e3a8a"/></linearGradient></defs>
      <rect width="${w}" height="${h}" fill="url(#bg)"/>
      <circle cx="${w / 2}" cy="${h / 2 - 18}" r="${Math.min(w, h) * 0.22}" fill="none" stroke="#38bdf8" stroke-width="10"/>
      <polygon points="${w / 2},${h / 2 - 76} ${w / 2 + 52},${h / 2 + 24} ${w / 2 - 52},${h / 2 + 24}" fill="#60a5fa" opacity="0.88"/>
      <text x="${w / 2}" y="${h / 2 + Math.min(w, h) * 0.3}" font-family="sans-serif" font-size="24" font-weight="700" fill="#f8fafc" text-anchor="middle">${label}</text>
    </svg>`;
  }

  return {
    svg: safeSvg,
    title: typeof parsed?.title === "string" && parsed.title.trim() ? parsed.title.trim().slice(0, 80) : cleanPrompt.slice(0, 50),
    brief: typeof parsed?.brief === "string" ? parsed.brief.trim().slice(0, 400) : `Vector concept artwork in ${style} style.`,
    palette: Array.isArray(parsed?.palette)
      ? parsed.palette.filter((c): c is string => typeof c === "string" && /^#[0-9a-fA-F]{3,8}$/.test(c)).slice(0, 6)
      : ["#0f172a", "#2563eb", "#38bdf8", "#f8fafc"],
  };
}

export async function editVectorConcept(
  previousSvg: string,
  instruction: string,
  style: string,
  previousTitle?: string
): Promise<{ svg: string; title: string; brief: string; palette: string[] }> {
  const cleanInstruction = instruction.trim().slice(0, 600);
  const res = await createInteractionSafe({
    model: "gemini-3.5-flash-lite",
    input: `You are a senior vector designer performing a targeted edit on an existing SVG artwork.
Preserve the overall composition, layout, architecture/subject proportions, and style while applying the requested edit cleanly!
Rules:
- Output STRICT JSON ONLY: {"title":"updated title","brief":"1-2 sentences describing what changed","palette":["#hex1","#hex2","#hex3","#hex4"],"svg":"<svg ...>...</svg>"}
- SVG must contain zero scripts, zero external URLs, zero foreignObject, zero inline event handlers.
- Requested Edit: ${cleanInstruction}
- Style: ${style}
- Existing SVG:
${previousSvg.slice(0, 12000)}`,
    generation_config: { thinking_level: "low" },
    store: false,
  });

  const parsed = extractJsonObject(res.output_text ?? "");
  const rawSvg = typeof parsed?.svg === "string" ? parsed.svg : "";
  const safeSvg = sanitizeSvg(rawSvg) || sanitizeSvg(previousSvg);

  return {
    svg: safeSvg,
    title:
      typeof parsed?.title === "string" && parsed.title.trim()
        ? parsed.title.trim().slice(0, 80)
        : previousTitle || cleanInstruction.slice(0, 50),
    brief:
      typeof parsed?.brief === "string" && parsed.brief.trim()
        ? parsed.brief.trim().slice(0, 400)
        : `Updated artwork: ${cleanInstruction}`,
    palette: Array.isArray(parsed?.palette)
      ? parsed.palette.filter((c): c is string => typeof c === "string" && /^#[0-9a-fA-F]{3,8}$/.test(c)).slice(0, 6)
      : ["#0f172a", "#2563eb", "#38bdf8", "#f8fafc"],
  };
}

