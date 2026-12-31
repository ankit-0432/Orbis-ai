import { useEffect, useState } from "react";
import { Calendar, Sparkles } from "lucide-react";

interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  arrived: boolean;
}

export function getNewYear2027Countdown(now: Date): CountdownState {
  const target = new Date(2027, 0, 1, 0, 0, 0).getTime();
  const diff = target - now.getTime();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, arrived: true };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds, arrived: false };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function NewYearSidebarCountdown() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const cd = getNewYear2027Countdown(now);

  return (
    <div className="ny-sidebar-card rounded-xl px-3 py-2.5 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold ny-shimmer-text whitespace-nowrap">
          <Sparkles className="w-3 h-3 text-[#f3d17a] shrink-0" />
          <span>New Year 2027</span>
        </span>
        <span className="text-[10px] font-medium text-cyan-600 dark:text-cyan-300/90 whitespace-nowrap">
          {cd.arrived ? "Live" : "Countdown"}
        </span>
      </div>
      {cd.arrived ? (
        <div className="text-[11px] font-medium text-slate-700 dark:text-[#f9e7a2]">
          Happy New Year 2027
        </div>
      ) : (
        <div className="font-mono text-xs font-semibold tabular-nums tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-1">
          <span>{pad2(cd.days)}d</span>
          <span className="text-[#d4af37]">:</span>
          <span>{pad2(cd.hours)}h</span>
          <span className="text-[#d4af37]">:</span>
          <span>{pad2(cd.minutes)}m</span>
          <span className="text-[#22d3ee]">:</span>
          <span className="text-cyan-600 dark:text-cyan-300">{pad2(cd.seconds)}s</span>
        </div>
      )}
    </div>
  );
}

interface NewYearCountdownBannerProps {
  dayDateLabel: string;
  timeLabel: string;
}

export function NewYearCountdownBanner({
  dayDateLabel,
  timeLabel,
}: NewYearCountdownBannerProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const cd = getNewYear2027Countdown(now);
  const units = [
    { label: "Days", value: pad2(cd.days), accent: "text-[#f3d17a]" },
    { label: "Hours", value: pad2(cd.hours), accent: "text-white" },
    { label: "Minutes", value: pad2(cd.minutes), accent: "text-purple-200" },
    { label: "Seconds", value: pad2(cd.seconds), accent: "text-cyan-300" },
  ];

  return (
    <div className="ny-banner-card relative w-full rounded-2xl p-5 sm:p-6 mb-6 overflow-hidden">
      {/* Subtle internal corner glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full bg-cyan-400/15 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -left-10 w-44 h-44 rounded-full bg-violet-500/20 blur-2xl"
      />

      <div className="relative z-10 flex flex-col items-center text-center">
        {/* Date, day & live clock */}
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] sm:text-xs font-medium text-slate-200/90 mb-2">
          <Calendar className="w-3.5 h-3.5 text-[#f3d17a] shrink-0" />
          <span>{dayDateLabel}</span>
          <span className="text-white/30">·</span>
          <span className="tabular-nums text-cyan-200/90">{timeLabel}</span>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f3d17a] mb-2">
          <Sparkles className="w-3 h-3 shrink-0" />
          <span>{cd.arrived ? "Welcome to 2027" : "Tomorrow is New Year 2027"}</span>
          <Sparkles className="w-3 h-3 shrink-0" />
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-balance ny-shimmer-text ny-text-glow mb-2">
          Happy New Year 2027
        </h1>

        <p className="text-xs sm:text-sm text-slate-200/80 max-w-lg leading-relaxed mb-4">
          {cd.arrived
            ? "Here is to a bold new year of innovation, clarity, and breakthroughs with Orbis AI."
            : "Step into 2027 with sharper focus, real-time intelligence, and fearless creativity."}
        </p>

        {!cd.arrived && (
          <div className="grid grid-cols-4 gap-2 sm:gap-3 w-full max-w-md">
            {units.map((u) => (
              <div
                key={u.label}
                className="rounded-xl bg-[#050918]/75 border border-white/10 backdrop-blur-sm py-2.5 px-1.5 sm:px-3"
              >
                <div
                  className={`font-mono text-xl sm:text-2xl font-bold tabular-nums leading-none ${u.accent}`}
                >
                  {u.value}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-slate-300/75 mt-1">
                  {u.label}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
