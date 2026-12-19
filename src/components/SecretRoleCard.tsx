"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Lock,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { RoleIcon } from "@/components/RoleGuideModal";
import { useTheme } from "@/components/ThemeProvider";
import {
  getRoleDefinition,
  getThemeDisplayCopy,
  isGangRole,
} from "@/lib/roles";
import { RoleAssignment } from "@/types/game";

interface SecretRoleCardProps {
  assignment: RoleAssignment | null;
  isAlive: boolean;
}

export function SecretRoleCard({ assignment, isAlive }: SecretRoleCardProps) {
  const [revealed, setRevealed] = useState(false);
  const { theme } = useTheme();

  if (!assignment) return null;

  const def = getRoleDefinition(assignment.role, theme);
  const copy = getThemeDisplayCopy(theme);
  const gangTeammates = assignment.gangTeammates ?? [];
  const investigationHistory = assignment.investigationHistory ?? [];

  return (
    <div
      className={`overflow-hidden rounded-2xl border bg-[var(--theme-surface)] transition-all duration-300 ${
        revealed
          ? `${def.borderAccentClass} ${def.glowClass}`
          : "border-[var(--theme-border-strong)] shadow-sm"
      }`}
    >
      <button
        type="button"
        onClick={() => setRevealed((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-right transition hover:bg-[var(--theme-bg-subtle)]/50"
        aria-expanded={revealed}
      >
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
              revealed
                ? def.badgeColorClass
                : "border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]"
            }`}
          >
            {revealed ? (
              <RoleIcon role={assignment.role} className="h-5 w-5" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black text-[var(--theme-ink)]">
                {revealed ? def.nameAr : "بطاقة دورك السري"}
              </span>
              {revealed && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${def.badgeColorClass}`}
                >
                  {def.teamLabelAr}
                </span>
              )}
              {!isAlive && (
                <span className="rounded-full border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  مُقصى
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--theme-ink-muted)]">
              {revealed
                ? "اضغط لإخفاء بطاقتك فوراً"
                : "اضغط للكشف عن دورك السري — تأكد أن لا أحد ينظر لشاشتك"}
            </p>
          </div>
        </div>

        <span className="flex items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-3 py-1.5 text-xs font-extrabold text-[var(--theme-ink)]">
          {revealed ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              إخفاء
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 text-[var(--theme-primary)]" />
              كشف
            </>
          )}
        </span>
      </button>

      {revealed && (
        <div className="space-y-3 border-t border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] px-4 py-4">
          {/* Always display short, clear description of what the role does */}
          <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-extrabold text-[var(--theme-accent-ink)]">
                دورك وقدرتك في الجولة:
              </span>
              <span className="text-[11px] font-semibold text-[var(--theme-ink-muted)]">
                {def.subtitleAr}
              </span>
            </div>
            <p className="text-sm font-semibold leading-6 text-[var(--theme-ink)]">
              {def.shortAbilityAr}
            </p>
          </div>

          {assignment.promotedFromRightHand && assignment.role === "pablo" && (
            <div className="flex items-center gap-2 rounded-xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] px-3 py-2 text-xs font-extrabold text-[var(--theme-accent-ink)]">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{copy.promotedBannerAr}</span>
            </div>
          )}

          {/* Gang Teammates */}
          {isGangRole(assignment.role) && (
            <div className="rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-[var(--theme-primary-ink)]">
                <ShieldAlert className="h-3.5 w-3.5" />
                أعضاء {copy.gangTeamAr} معك:
              </div>
              {gangTeammates.length === 0 ? (
                <p className="text-xs text-[var(--theme-ink-muted)]">
                  أنت العضو الوحيد المتبقي في العصابة حالياً.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {gangTeammates.map((mate) => (
                    <span
                      key={mate.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--theme-primary-border)] bg-[var(--theme-surface)] px-2.5 py-1 text-xs font-bold text-[var(--theme-ink)]"
                    >
                      <span>{mate.name}</span>
                      <span className="text-[10px] font-extrabold text-[var(--theme-primary-ink)]">
                        ({getRoleDefinition(mate.role, theme).nameAr})
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Detective Past Investigations */}
          {investigationHistory.length > 0 && (
            <div className="rounded-xl border border-sky-300 bg-sky-50 p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-sky-800">
                <Search className="h-3.5 w-3.5" />
                سجل تحقيقاتك السرية:
              </div>
              <div className="space-y-1.5">
                {investigationHistory.map((item) => (
                  <div
                    key={`${item.round}_${item.targetId}`}
                    className="flex items-center justify-between rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <span className="text-[var(--theme-ink)]">
                      الليلة {item.round}: <strong>{item.targetName}</strong>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                        item.result === "gang"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {item.result === "gang"
                        ? copy.gangTeamAr
                        : copy.innocentVerdictAr}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {assignment.role === "doctor" && assignment.doctorSelfHealUsed && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>لقد استخدمتِ ميزة حماية نفسك سابقاً في هذه المباراة.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
