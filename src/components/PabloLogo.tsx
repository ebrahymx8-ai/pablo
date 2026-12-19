import React from "react";

interface PabloLogoProps {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
}

export function PabloLogo({
  size = "md",
  showSubtitle = false,
}: PabloLogoProps) {
  const iconSize = size === "lg" ? 64 : size === "md" ? 44 : 34;
  const titleClass =
    size === "lg"
      ? "text-4xl sm:text-5xl font-black tracking-tight"
      : size === "md"
        ? "text-2xl font-extrabold"
        : "text-lg font-extrabold";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div
        className="relative flex items-center justify-center rounded-2xl border border-[var(--theme-border-strong)] bg-[var(--theme-surface)] shadow-md"
        style={{ width: iconSize, height: iconSize }}
      >
        <svg
          viewBox="0 0 64 64"
          className="h-4/5 w-4/5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Emblem frame */}
          <path
            d="M32 5L58 32L32 59L6 32L32 5Z"
            stroke="var(--theme-accent)"
            strokeWidth="2.4"
            strokeOpacity="0.8"
          />
          {/* Retro Cartel Fedora Hat */}
          <path
            d="M19 31C21 21 25 18 32 20C39 18 43 21 45 31H19Z"
            fill="var(--theme-ink)"
          />
          <path
            d="M19.8 28.5H44.2L44.8 31.2H19.2L19.8 28.5Z"
            fill="var(--theme-primary)"
          />
          <ellipse cx="32" cy="32.5" rx="20" ry="3.6" fill="var(--theme-accent)" />
          {/* Mustache Signature */}
          <path
            d="M21 43C24 39.5 28.5 39.5 32 42C35.5 39.5 40 39.5 43 43C39.5 44.8 35.5 44.5 32 43.2C28.5 44.5 24.5 44.8 21 43Z"
            fill="var(--theme-ink)"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <div className="flex items-baseline gap-2">
          <span className={`${titleClass} text-[var(--theme-ink)]`}>بابلو</span>
          <span className="text-[11px] font-black tracking-[0.26em] text-[var(--theme-primary)] uppercase">
            PABLO
          </span>
        </div>
        {showSubtitle && (
          <span className="mt-1 text-xs font-semibold text-[var(--theme-ink-muted)]">
            لعبة الغموض والاستنتاج الاجتماعي المباشرة
          </span>
        )}
      </div>
    </div>
  );
}
