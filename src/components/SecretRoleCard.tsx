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
import { isGangRole, ROLE_DEFINITIONS } from "@/lib/roles";
import { RoleAssignment } from "@/types/game";

interface SecretRoleCardProps {
  assignment: RoleAssignment | null;
  isAlive: boolean;
}

export function SecretRoleCard({ assignment, isAlive }: SecretRoleCardProps) {
  const [revealed, setRevealed] = useState(false);

  if (!assignment) return null;

  const def = ROLE_DEFINITIONS[assignment.role];
  const gangTeammates = assignment.gangTeammates ?? [];
  const investigationHistory = assignment.investigationHistory ?? [];

  return (
    <div
      className={`overflow-hidden rounded-2xl border transition-all duration-300 ${
        revealed
          ? `${def.borderAccentClass} ${def.glowClass} bg-gradient-to-br from-[#1A2430] via-[#131A22] to-[#11161D]`
          : "border-[#C9A24B]/35 bg-gradient-to-br from-[#18212C] to-[#11171E]"
      }`}
    >
      <button
        type="button"
        onClick={() => setRevealed((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-right transition hover:bg-white/[0.02]"
        aria-expanded={revealed}
      >
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
              revealed
                ? def.badgeColorClass
                : "border-[#C9A24B]/40 bg-[#C9A24B]/15 text-[#E6C775]"
            }`}
          >
            {revealed ? (
              <RoleIcon role={assignment.role} className="h-5 w-5" />
            ) : (
              <Lock className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-[#F4EFE6]">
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
                <span className="rounded-full border border-rose-500/40 bg-rose-950/60 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                  مُقصى
                </span>
              )}
            </div>
            <p className="text-xs text-[#F4EFE6]/60">
              {revealed
                ? "اضغط لإخفاء بطاقتك فوراً"
                : "اضغط للكشف عن دورك السري — تأكد أن لا أحد ينظر لشاشتك"}
            </p>
          </div>
        </div>

        <span className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0E1318]/80 px-3 py-1.5 text-xs font-bold text-[#E6C775]">
          {revealed ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              إخفاء
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              كشف
            </>
          )}
        </span>
      </button>

      {revealed && (
        <div className="space-y-3 border-t border-white/10 px-4 py-4">
          {/* Always display short, clear description of what the role does */}
          <div className="rounded-xl border border-white/10 bg-[#0E1318]/75 p-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-bold text-[#E6C775]">
                دورك وقدرتك في الجولة:
              </span>
              <span className="text-[11px] text-[#F4EFE6]/55">
                {def.subtitleAr}
              </span>
            </div>
            <p className="text-sm leading-6 text-[#F4EFE6]">
              {def.shortAbilityAr}
            </p>
          </div>

          {assignment.promotedFromRightHand && assignment.role === "pablo" && (
            <div className="flex items-center gap-2 rounded-xl border border-[#C9A24B]/50 bg-[#C9A24B]/15 px-3 py-2 text-xs font-bold text-[#F3D993]">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>
                تمت ترقيتك من الذراع اليمين إلى «بابلو» بعد إقصاء القادة وورثت
                قدرة التصفية!
              </span>
            </div>
          )}

          {/* Gang Teammates */}
          {isGangRole(assignment.role) && (
            <div className="rounded-xl border border-[#B91C1C]/40 bg-[#8B1E24]/15 p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#FCA5A5]">
                <ShieldAlert className="h-3.5 w-3.5" />
                أعضاء عصابة بابلو معك:
              </div>
              {gangTeammates.length === 0 ? (
                <p className="text-xs text-[#F4EFE6]/70">
                  أنت العضو الوحيد المتبقي في العصابة حالياً.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {gangTeammates.map((mate) => (
                    <span
                      key={mate.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#B91C1C]/40 bg-[#131A22] px-2.5 py-1 text-xs font-bold text-[#F4EFE6]"
                    >
                      <span>{mate.name}</span>
                      <span className="text-[10px] text-[#E6C775]">
                        ({ROLE_DEFINITIONS[mate.role].nameAr})
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Detective Past Investigations */}
          {investigationHistory.length > 0 && (
            <div className="rounded-xl border border-sky-500/35 bg-sky-950/30 p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-sky-300">
                <Search className="h-3.5 w-3.5" />
                سجل تحقيقاتك السرية:
              </div>
              <div className="space-y-1.5">
                {investigationHistory.map((item) => (
                  <div
                    key={`${item.round}_${item.targetId}`}
                    className="flex items-center justify-between rounded-lg bg-[#0E1318]/80 px-2.5 py-1.5 text-xs"
                  >
                    <span className="text-[#F4EFE6]/85">
                      الليلة {item.round}: <strong>{item.targetName}</strong>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                        item.result === "gang"
                          ? "bg-[#8B1E24]/60 text-[#FCA5A5]"
                          : "bg-emerald-950/80 text-emerald-300"
                      }`}
                    >
                      {item.result === "gang" ? "عصابة بابلو" : "بريء"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {assignment.role === "doctor" && assignment.doctorSelfHealUsed && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>لقد استخدمتِ ميزة حماية نفسك سابقاً في هذه المباراة.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
