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
import { useTheme } from "@/components/ThemeProvider";
import { formatSecondsArabic } from "@/lib/gameLogic";
import { getRoleDefinition, getThemeDisplayCopy } from "@/lib/roles";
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
  const { theme } = useTheme();
  const copy = getThemeDisplayCopy(theme);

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
      <div className="rounded-3xl border border-[var(--theme-day-border)] bg-[var(--theme-day-soft)] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--theme-day-border)] bg-[var(--theme-surface)] text-[var(--theme-day)] shadow-xs">
              <Sun className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[var(--theme-ink)]">
                حوار النهار — الجولة {room.round}
              </h2>
              <p className="text-xs font-semibold text-[var(--theme-day-ink)]">
                ناقشوا الشكوك واستعدوا للتصويت قبل نفاد الوقت
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <div
              className={`flex items-center gap-2 rounded-2xl border px-4 py-2 font-mono text-2xl font-black shadow-xs transition ${
                remainingSeconds > 0 && remainingSeconds <= 10
                  ? "timer-urgent border-red-600 bg-red-600 text-white"
                  : "border-[var(--theme-day-border)] bg-[var(--theme-surface)] text-[var(--theme-day-ink)]"
              }`}
            >
              <Clock className="h-5 w-5" />
              <span>{formatSecondsArabic(remainingSeconds)}</span>
            </div>
            {remainingSeconds > 0 && remainingSeconds <= 10 && (
              <span className="mt-1 text-[10px] font-black text-red-700">
                آخر 10 ثوانٍ قبل التصويت!
              </span>
            )}
          </div>
        </div>

        {isHost && (
          <div className="mt-4 flex justify-end border-t border-[var(--theme-day-border)]/60 pt-3">
            <button
              type="button"
              disabled={transitioning}
              onClick={handleSkipToVote}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--theme-primary)] px-4 py-2 text-xs font-extrabold text-[var(--theme-on-primary)] shadow-xs transition hover:bg-[var(--theme-primary-hover)] disabled:opacity-50"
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
            <div className="flex items-start gap-3 rounded-2xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary)] text-[var(--theme-on-primary)]">
                <Skull className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[var(--theme-primary-ink)]">
                  تمت تصفية {summary.eliminatedPlayerName} الليلة!
                </h3>
                <p className="mt-0.5 text-xs font-bold text-[var(--theme-ink)]">
                  الدور:{" "}
                  <span className="text-[var(--theme-accent-ink)]">
                    {summary.eliminatedRole &&
                    room.settings.revealRoleOnElimination
                      ? getRoleDefinition(summary.eliminatedRole, theme).nameAr
                      : "دور سري"}
                  </span>
                </p>
              </div>
            </div>
          ) : summary.doctorSaved ? (
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-emerald-900">
                  {copy.doctorSavedHeadlineAr}
                </h3>
                <p className="text-xs font-semibold text-emerald-800">
                  {copy.doctorSavedSubAr}
                </p>
              </div>
            </div>
          ) : (
            <div className="pablo-card rounded-2xl p-4 text-sm font-bold text-[var(--theme-ink)]">
              مرت الليلة بسلام ولم يُصفَّ أحد.
            </div>
          )}

          {summary.silencedPlayerName && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                <MicOff className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-amber-950">
                  تم إسكات {summary.silencedPlayerName} لهذه الجولة! ممنوع
                  يتكلم أو يكتب
                </h3>
                <p className="mt-0.5 text-xs font-semibold text-amber-900">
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
        <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-[var(--theme-primary-ink)]">
          <Users className="h-4 w-4" />
          {copy.rosterHeadingAr} ({livingPlayers.length} أحياء)
        </h3>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {livingPlayers.map((p) => {
            const silenced = room.silencedPlayerId === p.id;
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                  silenced
                    ? "border-amber-300 bg-amber-50"
                    : "border-[var(--theme-border)] bg-[var(--theme-surface-elevated)]"
                }`}
              >
                <span className="truncate text-xs font-extrabold text-[var(--theme-ink)]">
                  {p.name}
                  {p.id === currentPlayerId ? " (أنت)" : ""}
                </span>
                {silenced ? (
                  <span className="shrink-0 rounded-md bg-amber-200 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-950">
                    مُسكَت
                  </span>
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                )}
              </div>
            );
          })}
        </div>

        {eliminatedPlayers.length > 0 && (
          <div className="mt-4 border-t border-[var(--theme-border)] pt-3">
            <div className="mb-2 text-xs font-bold text-[var(--theme-ink-muted)]">
              المُقصَون ({eliminatedPlayers.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {eliminatedPlayers.map((p) => {
                const revealed = room.revealedRoles[p.id];
                return (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-3 py-1 text-xs text-[var(--theme-ink-muted)] line-through"
                  >
                    <span>{p.name}</span>
                    <span className="no-underline text-[10px] font-extrabold text-[var(--theme-accent-ink)]">
                      (
                      {revealed && room.settings.revealRoleOnElimination
                        ? getRoleDefinition(revealed, theme).nameAr
                        : "دور سري"}
                      )
                    </span>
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
