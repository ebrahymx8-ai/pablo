"use client";

import React from "react";
import {
  History,
  MicOff,
  MoonStar,
  ShieldCheck,
  SkipForward,
  Skull,
  Vote,
  X,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { getRoleDefinition, getThemeDisplayCopy } from "@/lib/roles";
import { RoundHistoryEntry } from "@/types/game";

interface RoundHistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  history: RoundHistoryEntry[];
  revealRoleOnElimination: boolean;
}

export function RoundHistoryDrawer({
  open,
  onClose,
  history,
  revealRoleOnElimination,
}: RoundHistoryDrawerProps) {
  const { theme } = useTheme();
  const copy = getThemeDisplayCopy(theme);

  if (!open) return null;

  const ordered = [...history].sort((a, b) => b.round - a.round);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="سجل الجولات"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-r border-[var(--theme-border)] bg-[var(--theme-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-[var(--theme-primary)]" />
            <div>
              <h2 className="text-sm font-extrabold text-[var(--theme-ink)]">
                سجل الجولات
              </h2>
              <p className="text-[11px] font-semibold text-[var(--theme-ink-muted)]">
                ملخص أحداث الليل والتصويت ({history.length} جولة)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)]"
            aria-label="إغلاق سجل الجولات"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Entries */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {ordered.length === 0 ? (
            <div className="pablo-card rounded-2xl px-5 py-10 text-center">
              <History className="mx-auto mb-2 h-8 w-8 text-[var(--theme-ink-muted)]/60" />
              <p className="text-sm font-extrabold text-[var(--theme-ink)]">
                لا توجد جولات مسجّلة بعد
              </p>
              <p className="mt-1 text-xs text-[var(--theme-ink-muted)]">
                ستظهر هنا نتائج كل ليلة وكل تصويت تلقائياً مع تقدّم المباراة.
              </p>
            </div>
          ) : (
            ordered.map((entry) => {
              const nightRoleLabel = entry.night?.eliminatedPlayerName
                ? entry.night.eliminatedRole
                  ? getRoleDefinition(entry.night.eliminatedRole, theme).nameAr
                  : revealRoleOnElimination
                    ? "غير محدد"
                    : "دور سري"
                : null;

              const voteRoleLabel = entry.voting?.eliminatedPlayerName
                ? entry.voting.eliminatedRole
                  ? getRoleDefinition(entry.voting.eliminatedRole, theme).nameAr
                  : revealRoleOnElimination
                    ? "غير محدد"
                    : "دور سري"
                : null;

              return (
                <div
                  key={entry.round}
                  className="pablo-card space-y-2.5 rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-2">
                    <span className="text-sm font-black text-[var(--theme-primary-ink)]">
                      الجولة رقم {entry.round}
                    </span>
                    <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--theme-ink-muted)]">
                      {entry.voting ? "مكتملة" : "جارية"}
                    </span>
                  </div>

                  {/* Night Summary */}
                  {entry.night && (
                    <div className="space-y-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] p-3">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--theme-ink)]">
                        <MoonStar className="h-3.5 w-3.5 text-[var(--theme-primary)]" />
                        <span>أحداث الليل</span>
                      </div>

                      {entry.night.eliminatedPlayerName ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-bold text-[var(--theme-primary-ink)]">
                            <Skull className="h-3.5 w-3.5" />
                            تمت تصفية {entry.night.eliminatedPlayerName}
                          </span>
                          {nightRoleLabel && (
                            <span className="rounded-md border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--theme-accent-ink)]">
                              {nightRoleLabel}
                            </span>
                          )}
                        </div>
                      ) : entry.night.doctorSaved ? (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>{copy.doctorSavedHeadlineAr}</span>
                        </div>
                      ) : (
                        <div className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                          مرت الليلة بسلام دون سقوط أحد.
                        </div>
                      )}

                      {entry.night.silencedPlayerName && (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                          <MicOff className="h-3.5 w-3.5" />
                          <span>
                            أُسكِت في الحوار: {entry.night.silencedPlayerName}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Voting Summary */}
                  {entry.voting && (
                    <div className="space-y-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] p-3">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--theme-ink)]">
                        <Vote className="h-3.5 w-3.5 text-[var(--theme-primary)]" />
                        <span>نتيجة التصويت</span>
                      </div>

                      {entry.voting.eliminatedPlayerName ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-bold text-[var(--theme-primary-ink)]">
                            <Skull className="h-3.5 w-3.5" />
                            أُقصي بالتصويت: {entry.voting.eliminatedPlayerName}
                          </span>
                          {voteRoleLabel && (
                            <span className="rounded-md border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--theme-accent-ink)]">
                              {voteRoleLabel}
                            </span>
                          )}
                        </div>
                      ) : entry.voting.isSkipWin ? (
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--theme-accent-ink)]">
                          <SkipForward className="h-3.5 w-3.5" />
                          <span>فاز خيار «تسكيب» — لم يخرج أحد</span>
                        </div>
                      ) : (
                        <div className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                          تعادل في الأصوات — لم يخرج أحد.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
