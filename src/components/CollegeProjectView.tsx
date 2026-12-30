import { useEffect, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  GraduationCap,
  Layers,
  Loader2,
  MessageSquare,
  Presentation,
  Sparkles,
} from "lucide-react";
import type { CollegeProjectSpec, CreationItem } from "../types";
import { COLLEGE_TRACKS } from "../types";
import { api } from "../lib/api";

type ProjectTab = "blueprint" | "code" | "viva" | "ppt";

const TOPIC_PRESETS = [
  {
    label: "Smart Attendance (Face AI)",
    track: "cs_ai",
    level: "major",
    topic: "Smart Classroom Attendance System using Face Recognition, SQLite, and FastAPI Dashboard",
  },
  {
    label: "Campus Study Hub",
    track: "web_dev",
    level: "mini",
    topic: "Collaborative College Notes, Previous Year Papers, and AI Doubt Solver Portal",
  },
  {
    label: "IoT Smart Parking",
    track: "iot_embedded",
    level: "major",
    topic: "IoT Smart Campus Parking Slot Detection with Ultrasonic Sensors, MQTT, and Live Web Map",
  },
  {
    label: "Phishing URL Detector",
    track: "cybersecurity",
    level: "major",
    topic: "Machine Learning Phishing URL & Email Scanner Browser Extension with Explainable Alerts",
  },
];

function buildMarkdownExport(spec: CollegeProjectSpec): string {
  const lines: string[] = [
    `# ${spec.title}`,
    `> ${spec.tagline}`,
    "",
    `## Abstract`,
    spec.abstract,
    "",
    `## Problem Statement`,
    spec.problemStatement,
    "",
    `## Objectives`,
    ...spec.objectives.map((o) => `- ${o}`),
    "",
    `## Tech Stack`,
    ...spec.techStack.map((t) => `- **${t.layer}:** ${t.choice} — ${t.why}`),
    "",
    `## System Architecture`,
    "```text",
    spec.architectureDiagram,
    "```",
    "",
    `## Folder Structure`,
    "```text",
    spec.folderStructure,
    "```",
    "",
    `## Database Schema`,
    "```sql",
    spec.databaseSchema,
    "```",
    "",
    `## Starter Code`,
    ...spec.codeFiles.flatMap((f) => [`### ${f.path}`, "```" + f.language, f.code, "```", ""]),
    `## Viva Q&A`,
    ...spec.vivaQuestions.flatMap((q, i) => [`**Q${i + 1}: ${q.question}**`, `A: ${q.answer}`, ""]),
    `## PPT Outline`,
    ...spec.pptSlides.flatMap((s) => [`### Slide ${s.slide}: ${s.title}`, ...s.bullets.map((b) => `- ${b}`), ""]),
    `## Report Outline`,
    ...spec.reportOutline.map((r, i) => `${i + 1}. ${r}`),
    "",
    `## References`,
    ...spec.references.map((r) => `- ${r}`),
  ];
  return lines.join("\n");
}

interface CollegeProjectViewProps {
  initialCreation: CreationItem | null;
  onCreationSaved: (creation: CreationItem) => void;
  onAskInChat: (prompt: string) => void;
}

export function CollegeProjectView({
  initialCreation,
  onCreationSaved,
  onAskInChat,
}: CollegeProjectViewProps) {
  const [topic, setTopic] = useState("");
  const [track, setTrack] = useState<string>("cs_ai");
  const [level, setLevel] = useState<string>("major");
  const [spec, setSpec] = useState<CollegeProjectSpec | null>(null);
  const [tab, setTab] = useState<ProjectTab>("blueprint");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!initialCreation || initialCreation.kind !== "college_project") return;
    try {
      const parsed = JSON.parse(initialCreation.spec_json) as CollegeProjectSpec;
      if (parsed && parsed.title) {
        setSpec(parsed);
        setTopic(initialCreation.prompt || parsed.title);
        setTrack(parsed.track || "cs_ai");
        setLevel(parsed.level || "major");
        setTab("blueprint");
        setError(null);
      }
    } catch {
      setError("Could not load saved college project pack.");
    }
  }, [initialCreation]);

  const handleGenerate = async (
    overrideTopic?: string,
    overrideTrack?: string,
    overrideLevel?: string
  ) => {
    const finalTopic = (overrideTopic ?? topic).trim();
    if (finalTopic.length < 3 || generating) return;
    setGenerating(true);
    setError(null);
    try {
      const res = await api.generateCollegeProject(
        finalTopic,
        overrideTrack ?? track,
        overrideLevel ?? level
      );
      setSpec(res.spec);
      setTab("blueprint");
      onCreationSaved(res.creation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate project pack.");
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadMarkdown = () => {
    if (!spec) return;
    const blob = new Blob([buildMarkdownExport(spec)], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safe = spec.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    link.href = url;
    link.download = `${safe || "college-project"}-pack.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 py-5">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Builder Header */}
        <section className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-emerald-500" />
                <span>College Project Studio</span>
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Build complete, defense-ready mini &amp; final-year projects with blueprint, starter code, viva Q&amp;A, and PPT slides.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value)}
                aria-label="Project branch"
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {COLLEGE_TRACKS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                aria-label="Project level"
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <option value="mini">Mini Project</option>
                <option value="major">Final Year Major</option>
                <option value="hackathon">Hackathon</option>
                <option value="assignment">Lab / Assignment</option>
              </select>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleGenerate();
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter your college project topic (e.g., AI Resume Screener with FastAPI & React)..."
              className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={generating || topic.trim().length < 3}
              className="h-10 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-blue-600 hover:from-emerald-500 hover:to-blue-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Architecting...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Build Project Pack</span>
                </>
              )}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-400 mr-1">Popular:</span>
            {TOPIC_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={generating}
                onClick={() => {
                  setTopic(p.topic);
                  setTrack(p.track);
                  setLevel(p.level);
                  void handleGenerate(p.topic, p.track, p.level);
                }}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] hover:border-emerald-500/50 text-xs text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
              >
                {p.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </section>

        {/* Generated Project Pack */}
        {spec ? (
          <div className="space-y-4">
            {/* Title + Actions */}
            <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {spec.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{spec.tagline}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onAskInChat(
                        `Help me implement and debug my college project "${spec.title}". Tech stack: ${spec.techStack.map((t) => t.choice).join(", ")}. Let's start with Step 1: setting up the folder structure and running the first module.`
                      )
                    }
                    className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Continue in Chat</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="h-8 px-3 rounded-lg border border-slate-200 dark:border-[#1d2842] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#111a2e] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export .MD</span>
                  </button>
                </div>
              </div>

              {/* Execution Step Timeline (Plan -> Build -> Verify) */}
              {spec.steps.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-200 dark:border-[#1d2842]">
                  {spec.steps.map((st, idx) => (
                    <div
                      key={`${st.phase}-${idx}`}
                      className="rounded-xl bg-slate-50 dark:bg-[#111a2e] p-2.5 border border-slate-200/70 dark:border-[#1d2842]"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{st.phase}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                        {st.summary}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {(
                  [
                    { id: "blueprint", label: "Blueprint & Architecture", icon: Layers },
                    { id: "code", label: `Starter Code (${spec.codeFiles.length})`, icon: Code2 },
                    { id: "viva", label: `Viva Q&A (${spec.vivaQuestions.length})`, icon: BookOpen },
                    { id: "ppt", label: `PPT & Report (${spec.pptSlides.length})`, icon: Presentation },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
                          : "border border-slate-200 dark:border-[#1d2842] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#111a2e]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Content */}
            {tab === "blueprint" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-3">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Abstract</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">{spec.abstract}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Problem Statement</h3>
                    <p className="text-sm text-slate-700 dark:text-slate-200 mt-1 leading-relaxed">{spec.problemStatement}</p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Objectives</h3>
                    <ul className="mt-1 space-y-1 text-sm text-slate-700 dark:text-slate-200 list-disc pl-5">
                      {spec.objectives.map((o, i) => (
                        <li key={i}>{o}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Tech Stack</h3>
                  <div className="divide-y divide-slate-200 dark:divide-[#1d2842]">
                    {spec.techStack.map((t, i) => (
                      <div key={i} className="py-2 first:pt-0 last:pb-0 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{t.layer}</span>
                          <span className="font-mono text-blue-600 dark:text-blue-300">{t.choice}</span>
                        </div>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5">{t.why}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">System Architecture</h3>
                  <pre className="p-3 rounded-xl bg-slate-950 text-cyan-300 text-xs font-mono overflow-x-auto leading-relaxed">
                    {spec.architectureDiagram}
                  </pre>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Folder Structure</h3>
                  <pre className="p-3 rounded-xl bg-slate-950 text-slate-200 text-xs font-mono overflow-x-auto leading-relaxed">
                    {spec.folderStructure}
                  </pre>
                </div>

                <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Database Schema</h3>
                  <pre className="p-3 rounded-xl bg-slate-950 text-violet-200 text-xs font-mono overflow-x-auto leading-relaxed">
                    {spec.databaseSchema}
                  </pre>
                </div>
              </div>
            )}

            {tab === "code" && (
              <div className="space-y-3">
                {spec.codeFiles.map((file) => (
                  <div
                    key={file.path}
                    className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] overflow-hidden"
                  >
                    <div className="px-4 py-2.5 border-b border-slate-200 dark:border-[#1d2842] flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#111a2e]">
                      <span className="text-xs font-mono font-semibold text-slate-800 dark:text-slate-100">
                        {file.path}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(file.path, file.code)}
                        className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-[#1d2842] text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === file.path ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-500" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                      {file.code}
                    </pre>
                  </div>
                ))}
              </div>
            )}

            {tab === "viva" && (
              <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] divide-y divide-slate-200 dark:divide-[#1d2842]">
                {spec.vivaQuestions.map((qa, idx) => (
                  <div key={idx} className="p-4 space-y-1.5">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Q{idx + 1}. {qa.question}
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {qa.answer}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {tab === "ppt" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {spec.pptSlides.map((slide) => (
                    <div
                      key={slide.slide}
                      className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-2"
                    >
                      <div className="text-[11px] font-mono text-blue-500">
                        Slide {slide.slide}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {slide.title}
                      </div>
                      <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                        {slide.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Report Chapters
                    </h3>
                    <ol className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-decimal pl-5">
                      {spec.reportOutline.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ol>
                  </div>
                  <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] p-4 space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      References
                    </h3>
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5">
                      {spec.references.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] py-14 px-6 text-center space-y-2">
            <GraduationCap className="w-8 h-8 text-emerald-500/80 mx-auto" />
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Ready to build your college project
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Enter your topic or click a preset above to generate the full abstract, architecture diagram, starter code, viva questions, and PPT slides in one place.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
