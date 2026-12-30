import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Box,
  CheckCircle2,
  Loader2,
  Play,
  Workflow,
} from "lucide-react";
import type { CreationItem } from "../types";
import { api, type AgentRunResponse } from "../lib/api";

interface AgentViewProps {
  onOpenCreation: (item: CreationItem) => void;
  onCreationAdded: (item: CreationItem) => void;
}

const EXAMPLE_GOALS = [
  "Calculate the square footage of a 50×50 ft house plot in square meters, check today's date in India, and generate a 3D modern villa concept.",
  "Design a 3D titanium smartphone concept, list key hardware specs, and write a clean Python dataclass to represent phone SKUs.",
  "Check what my uploaded documents say about AI or project topics, and summarize next steps.",
  "Search the web for the latest Tailwind CSS features and write a short quick-start summary in Hinglish.",
];

export function AgentView({ onOpenCreation, onCreationAdded }: AgentViewProps) {
  const [goal, setGoal] = useState("");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AgentRunResponse | null>(null);

  const handleRun = async (customGoal?: string) => {
    const finalGoal = (customGoal ?? goal).trim();
    if (!finalGoal || running) return;
    setGoal(finalGoal);
    setRunning(true);
    setError(null);
    try {
      const res = await api.runAgentTask(finalGoal);
      setResult(res);
      res.steps.forEach((step) => {
        if (step.creation) onCreationAdded(step.creation);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Agent run failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#f7f9fc] dark:bg-[#060a14] p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Workflow className="w-5 h-5 text-violet-500" />
            <span>Orbis AI Agent</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Give a multi-step goal — the agent plans steps, picks real tools (math, units, clock, code analysis, docs/RAG, web search, 3D &amp; architecture generation), executes them, and recovers from errors.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRun();
          }}
          className="p-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] space-y-3"
        >
          <textarea
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            rows={3}
            placeholder="Describe a complex multi-step task (English, Hindi, or Hinglish)..."
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-[#1d2842] bg-slate-50 dark:bg-[#111a2e] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-violet-500 resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              Executes up to 5 real tool-backed steps sequentially.
            </span>
            <button
              type="submit"
              disabled={running || !goal.trim()}
              className="h-9 px-5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {running ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Running Agent...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Run Agent</span>
                </>
              )}
            </button>
          </div>
        </form>

        {!result && !running && (
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-slate-500">Try a multi-step example:</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {EXAMPLE_GOALS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => void handleRun(ex)}
                  className="text-left p-3 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] hover:border-violet-500/60 text-xs text-slate-700 dark:text-slate-300 cursor-pointer transition-colors"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-violet-500/30 bg-violet-500/8 dark:bg-violet-500/10">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-300 mb-1">
                Executive Summary
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                {result.summary}
              </p>
            </div>

            <div className="space-y-3">
              {result.steps.map((step) => (
                <div
                  key={step.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-[#1d2842] bg-white dark:bg-[#0b1120] space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {step.status === "done" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : step.status === "recovered" ? (
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                      )}
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {step.id}. {step.title}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-[#111a2e] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#243252]">
                      {step.tool}
                    </span>
                  </div>
                  <pre className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap font-sans leading-relaxed bg-slate-50 dark:bg-[#080d1a] p-3 rounded-lg border border-slate-100 dark:border-[#162038]">
                    {step.output}
                  </pre>
                  {step.creation && (
                    <button
                      type="button"
                      onClick={() => onOpenCreation(step.creation!)}
                      className="h-8 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Box className="w-3.5 h-3.5" />
                      <span>Open in 3D Studio</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
