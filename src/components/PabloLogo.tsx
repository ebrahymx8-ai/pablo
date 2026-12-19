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
        className="relative flex items-center justify-center rounded-2xl border border-[#C9A24B]/50 bg-gradient-to-br from-[#1C2530] via-[#131A22] to-[#2A1014] shadow-[0_8px_28px_rgba(139,30,36,0.35)]"
        style={{ width: iconSize, height: iconSize }}
      >
        <svg
          viewBox="0 0 64 64"
          className="h-4/5 w-4/5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Gold diamond emblem */}
          <path
            d="M32 5L58 32L32 59L6 32L32 5Z"
            stroke="#C9A24B"
            strokeWidth="2"
            strokeOpacity="0.55"
          />
          {/* Retro Cartel Fedora Hat */}
          <path
            d="M19 31C21 21 25 18 32 20C39 18 43 21 45 31H19Z"
            fill="#F4EFE6"
            fillOpacity="0.95"
          />
          <path d="M19.8 28.5H44.2L44.8 31.2H19.2L19.8 28.5Z" fill="#8B1E24" />
          <ellipse cx="32" cy="32.5" rx="20" ry="3.6" fill="#C9A24B" />
          {/* Mustache / Cartel Signature */}
          <path
            d="M21 43C24 39.5 28.5 39.5 32 42C35.5 39.5 40 39.5 43 43C39.5 44.8 35.5 44.5 32 43.2C28.5 44.5 24.5 44.8 21 43Z"
            fill="#F4EFE6"
          />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <div className="flex items-baseline gap-2">
          <span
            className={`${titleClass} bg-gradient-to-l from-[#F4EFE6] via-[#E6C775] to-[#C9A24B] bg-clip-text text-transparent`}
          >
            بابلو
          </span>
          <span className="text-[11px] font-bold tracking-[0.28em] text-[#C9A24B]/80 uppercase">
            PABLO
          </span>
        </div>
        {showSubtitle && (
          <span className="mt-1 text-xs font-medium text-[#F4EFE6]/70">
            لعبة الغموض والاستنتاج الاجتماعي المباشرة
          </span>
        )}
      </div>
    </div>
  );
}
