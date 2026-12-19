"use client";

import React, { useState } from "react";
import {
  Clock,
  MicOff,
  ShieldCheck,
  Skull,
  Sun,
  Users,
  Vote,
} from "lucide-react";
import { formatSecondsArabic } from "@/lib/gameLogic";
import { ROLE_DEFINITIONS } from "@/lib/roles";
import { Player, Room } from "@/types/game";

interface DayDiscussionViewProps {
  room: Room;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  remainingSeconds: number;
  onEndDiscussionEarly: () => Promise<void>;
}

export function DayDiscussionView({
  room,
  players,
  currentPlayerId,
  isHost,
  remainingSeconds,
  onEndDiscussionEarly,
}: DayDiscussionViewProps) {
  const [transitioning, setTransitioning] = useState(false);

  const summary = room.lastNightSummary;
  const livingPlayers = players.filter((p) => p.isAlive);
  const eliminatedPlayers = players.filter((p) => !p.isAlive);
  const isSelfSilenced = room.silencedPlayerId === currentPlayerId;

  const handleSkipToVote = async () => {
    if (transitioning) return;
    setTransitioning(true);
    try {
      await onEndDiscussionEarly();
    } finally {
      setTransitioning(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Day Header & Synchronized Countdown */}
      <div className="rounded-3xl border border-teal-500/45 bg-gradient-to-br from-teal-950/60 via-[#131A22] to-[#0E1318] p-5 shadow-[0_12px_36px_rgba(20,184,166,0.16)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-teal-400/50 bg-teal-500/20 text-teal-200">
              <Sun className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#F4EFE6]">
                حوار النهار — الجولة {room.round}
              </h2>
              <p className="text-xs text-teal-200/80">
                ناقشوا الشكوك واستعدوا للتصويت قبل نفاد الوقت
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-teal-400/50 bg-[#0E1318]/90 px-4 py-2 font-mono text-2xl font-black text-teal-200">
            <Clock className="h-5 w-5" />
            <span>{formatSecondsArabic(remainingSeconds)}</span>
          </div>
        </div>

        {isHost && (
          <div className="mt-4 flex justify-end border-t border-teal-500/20 pt-3">
            <button
              type="button"
              disabled={transitioning}
              onClick={handleSkipToVote}
              className="inline-flex items-center gap-2 rounded-xl border border-[#B91C1C]/60 bg-[#8B1E24]/35 px-4 py-2 text-xs font-extrabold text-[#FECACA] transition hover:bg-[#8B1E24]/55 disabled:opacity-50"
            >
              <Vote className="h-4 w-4" />
              {transitioning
                ? "جاري الانتقال للتصويت..."
                : "إنهاء النقاش والانتقال للتصويت الآن"}
            </button>
          </div>
        )}
      </div>

      {/* Night Results Announcements */}
      {summary && (
        <div className="space-y-2.5">
          {summary.eliminatedPlayerName ? (
            <div className="flex items-start gap-3 rounded-2xl border border-[#B91C1C]/60 bg-[#8B1E24]/25 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B1E24]/60 text-[#FECACA]">
                <Skull className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#FECACA]">
                  تمت تصفية {summary.eliminatedPlayerName} الليلة!
                </h3>
                {summary.eliminatedRole && (
                  <p className="mt-0.5 text-xs font-bold text-[#F4EFE6]/85">
                    دوره الحقيقي كان:{" "}
                    <span className="text-[#E6C775]">
                      {ROLE_DEFINITIONS[summary.eliminatedRole].nameAr}
                    </span>
                  </p>
                )}
              </div>
            </div>
          ) : summary.doctorSaved ? (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/55 bg-emerald-950/50 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-emerald-200">
                  الطبيبة أنقذت الضحية الليلة!
                </h3>
                <p className="text-xs text-emerald-200/75">
                  لم يفقد أهل المدينة أي لاعب هذا الصباح.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-700/70 bg-[#131A22] p-4 text-sm font-bold text-[#F4EFE6]/85">
              مرت الليلة بسلام ولم يُصفَّ أحد.
            </div>
          )}

          {summary.silencedPlayerName && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-500/60 bg-amber-950/45 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                <MicOff className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-amber-200">
                  تم إسكات {summary.silencedPlayerName} لهذه الجولة! ممنوع
                  يتكلم أو يكتب
                </h3>
                <p className="mt-0.5 text-xs text-amber-200/80">
                  {isSelfSilenced
                    ? "تم قفل المايك والشات لديك تلقائياً، لكن لا يزال بإمكانك التصويت في المرحلة القادمة."
                    : "تم قفل المايك والشات على اللاعب المُسكَت طوال وقت الحوار."}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Living & Eliminated Roster Overview */}
      <div className="pablo-card rounded-3xl p-5">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[#E6C775]">
          <Users className="h-4 w-4" />
          حالة لاعبي المدينة ({livingPlayers.length} أحياء)
        </h3>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {livingPlayers.map((p) => {
            const silenced = room.silencedPlayerId === p.id;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                  silenced
                    ? "border-amber-500/60 bg-amber-950/35"
                    : "border-slate-700/70 bg-[#131A22]"
                }`}
              >
                <span className="truncate text-xs font-bold text-[#F4EFE6]">
                  {p.name}
                  {p.id === currentPlayerId ? " (أنت)" : ""}
                </span>
                {silenced ? (
                  <span className="shrink-0 rounded-md bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-200">
                    مُسكَت
                  </span>
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                )}
              </div>
            );
          })}
        </div>

        {eliminatedPlayers.length > 0 && (
          <div className="mt-4 border-t border-slate-800 pt-3">
            <div className="mb-2 text-xs font-bold text-[#F4EFE6]/55">
              المُقصَون ({eliminatedPlayers.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {eliminatedPlayers.map((p) => {
                const revealed = room.revealedRoles[p.id];
                return (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0E1318] px-3 py-1 text-xs text-[#F4EFE6]/55 line-through"
                  >
                    <span>{p.name}</span>
                    {revealed && (
                      <span className="no-underline text-[10px] font-bold text-[#E6C775]/80">
                        ({ROLE_DEFINITIONS[revealed].nameAr})
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
