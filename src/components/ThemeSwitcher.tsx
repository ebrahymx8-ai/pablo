"use client";

import React from "react";
import { Palette, Volume2, VolumeX } from "lucide-react";
import {
  THEME_OPTIONS,
  ThemeId,
  useTheme,
} from "@/components/ThemeProvider";

interface ThemeSwitcherProps {
  variant?: "compact" | "full";
  showSoundToggle?: boolean;
}

export function ThemeSwitcher({
  variant = "compact",
  showSoundToggle = true,
}: ThemeSwitcherProps) {
  const { theme, setTheme, sfxMuted, toggleSfxMuted } = useTheme();

  if (variant === "compact") {
    return (
      <div className="inline-flex items-center gap-1">
        <div
          className="inline-flex items-center gap-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-1 shadow-xs"
          role="radiogroup"
          aria-label="اختيار ثيم الواجهة"
        >
          {THEME_OPTIONS.map((opt) => {
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setTheme(opt.id as ThemeId)}
                title={opt.labelAr}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                  active
                    ? "bg-[var(--theme-primary)] text-[var(--theme-on-primary)] shadow-xs"
                    : "text-[var(--theme-ink-muted)] hover:bg-[var(--theme-bg-subtle)] hover:text-[var(--theme-ink)]"
                }`}
              >
                <span className="flex items-center -space-x-1 space-x-reverse">
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: opt.swatches[1] }}
                  />
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: opt.swatches[2] }}
                  />
                </span>
                <span className="hidden md:inline">{opt.shortLabelAr}</span>
              </button>
            );
          })}
        </div>

        {showSoundToggle && (
          <button
            type="button"
            onClick={toggleSfxMuted}
            title={sfxMuted ? "تفعيل أصوات الثيم" : "كتم أصوات الثيم"}
            aria-label={sfxMuted ? "تفعيل أصوات الثيم" : "كتم أصوات الثيم"}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition ${
              sfxMuted
                ? "border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] text-[var(--theme-ink-muted)]"
                : "border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]"
            }`}
          >
            {sfxMuted ? (
              <VolumeX className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="pablo-card rounded-2xl p-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--theme-ink)]">
          <Palette className="h-4 w-4 text-[var(--theme-primary)]" />
          ثيم الغرفة (حصرياً للمضيف عند الإنشاء)
        </span>
        <button
          type="button"
          onClick={toggleSfxMuted}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
            sfxMuted
              ? "border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] text-[var(--theme-ink-muted)]"
              : "border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]"
          }`}
        >
          {sfxMuted ? (
            <>
              <VolumeX className="h-3.5 w-3.5" />
              <span>الصوت مكتوم</span>
            </>
          ) : (
            <>
              <Volume2 className="h-3.5 w-3.5" />
              <span>صوت الثيم مفعل</span>
            </>
          )}
        </button>
      </div>

      <div
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        role="radiogroup"
        aria-label="اختيار ثيم الواجهة"
      >
        {THEME_OPTIONS.map((opt) => {
          const active = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(opt.id as ThemeId)}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-right transition ${
                active
                  ? "border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] shadow-xs"
                  : "border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] hover:border-[var(--theme-border-strong)]"
              }`}
            >
              <div className="min-w-0">
                <div
                  className={`truncate text-xs font-black ${
                    active
                      ? "text-[var(--theme-primary-ink)]"
                      : "text-[var(--theme-ink)]"
                  }`}
                >
                  {opt.labelAr}
                </div>
                <div className="mt-0.5 truncate text-[10px] text-[var(--theme-ink-muted)]">
                  {opt.descriptionAr}
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-0.5">
                {opt.swatches.map((color, idx) => (
                  <span
                    key={`${opt.id}_${idx}`}
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: color }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
