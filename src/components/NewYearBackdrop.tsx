interface NewYearBackdropProps {
  enabled: boolean;
}

const MOTES = [
  { left: "6%", top: "14%", size: 3, delay: "0s", dur: "11s" },
  { left: "14%", top: "68%", size: 2, delay: "1.4s", dur: "14s" },
  { left: "23%", top: "28%", size: 2.5, delay: "2.8s", dur: "12s" },
  { left: "34%", top: "82%", size: 2, delay: "0.7s", dur: "15s" },
  { left: "44%", top: "18%", size: 3, delay: "3.2s", dur: "13s" },
  { left: "56%", top: "72%", size: 2, delay: "1.9s", dur: "16s" },
  { left: "65%", top: "12%", size: 2.5, delay: "4.1s", dur: "12.5s" },
  { left: "74%", top: "48%", size: 2, delay: "0.4s", dur: "14.5s" },
  { left: "82%", top: "22%", size: 3, delay: "2.2s", dur: "11.5s" },
  { left: "91%", top: "64%", size: 2.5, delay: "3.6s", dur: "13.5s" },
  { left: "48%", top: "42%", size: 2, delay: "5s", dur: "17s" },
  { left: "86%", top: "86%", size: 2, delay: "1.1s", dur: "15.5s" },
] as const;

export function NewYearBackdrop({ enabled }: NewYearBackdropProps) {
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Subtle champagne-gold atmospheric glow */}
      <div className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-amber-300/[0.08] dark:bg-amber-400/[0.055] blur-3xl" />
      <div className="absolute -top-20 -right-24 w-[380px] h-[380px] rounded-full bg-amber-200/[0.09] dark:bg-yellow-300/[0.045] blur-3xl" />
      <div className="absolute bottom-[-120px] left-1/3 w-[520px] h-[320px] rounded-full bg-blue-400/[0.04] dark:bg-amber-500/[0.03] blur-3xl" />

      {/* Delicate floating gold starlight motes */}
      {MOTES.map((m, i) => (
        <span
          key={i}
          className="ny-mote absolute rounded-full bg-amber-500/45 dark:bg-[#f3d98b]/45"
          style={{
            left: m.left,
            top: m.top,
            width: `${m.size}px`,
            height: `${m.size}px`,
            animationDelay: m.delay,
            animationDuration: m.dur,
          }}
        />
      ))}
    </div>
  );
}
