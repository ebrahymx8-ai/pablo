"use client";

import React, { useState } from "react";
import { Crown, RotateCcw, ShieldCheck, Skull, Trophy } from "lucide-react";
import { RoleIcon } from "@/components/RoleGuideModal";
import { ROLE_DEFINITIONS } from "@/lib/roles";
import { Player, Room } from "@/types/game";

interface GameEndedViewProps {
  room: Room;
  players: Player[];
  isHost: boolean;
  onPlayAgain: () => Promise<void>;
}

export function GameEndedView({
  room,
  players,
  isHost,
  onPlayAgain,
}: GameEndedViewProps) {
  const [resetting, setResetting] = useState(false);
  const isGangWin = room.winner === "gang";

  const handleReset = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await onPlayAgain();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Winner Hero Card */}
      <div
        className={`rounded-3xl border p-6 text-center shadow-md ${
          isGangWin
            ? "border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)]"
            : "border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)]"
        }`}
      >
        <div
          className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border bg-[var(--theme-surface)] shadow-xs ${
            isGangWin
              ? "border-[var(--theme-primary-border)] text-[var(--theme-primary)]"
              : "border-[var(--theme-accent-border)] text-[var(--theme-accent-ink)]"
          }`}
        >
          {isGangWin ? (
            <Crown className="h-9 w-9" />
          ) : (
            <Trophy className="h-9 w-9" />
          )}
        </div>

        <h2
          className={`text-2xl font-black sm:text-3xl ${
            isGangWin
              ? "text-[var(--theme-primary-ink)]"
              : "text-[var(--theme-accent-ink)]"
          }`}
        >
          {isGangWin ? "انتصرت عصابة بابلو!" : "انتصر أهل المدينة!"}
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm font-semibold leading-6 text-[var(--theme-ink)]">
          {room.winReason}
        </p>

        {isHost && (
          <div className="mt-5">
            <button
              type="button"
              disabled={resetting}
              onClick={handleReset}
              className="inline-flex items-center gap-2 rounded-2xl bg-[var(--theme-primary)] px-6 py-3 text-sm font-black text-[var(--theme-on-primary)] shadow-md transition hover:bg-[var(--theme-primary-hover)] disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              {resetting ? "جاري العودة للوبي..." : "جولة جديدة (العودة للوبي)"}
            </button>
          </div>
        )}
      </div>

      {/* Full Role Reveal Table */}
      <div className="pablo-card rounded-3xl p-5">
        <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-[var(--theme-ink)]">
          <ShieldCheck className="h-5 w-5 text-[var(--theme-primary)]" />
          كشف جميع الأدوار النهائية
        </h3>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {players.map((p) => {
            const roleId = room.revealedRoles[p.id] ?? "citizen";
            const def = ROLE_DEFINITIONS[roleId];
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border bg-[var(--theme-surface-elevated)] px-4 py-3 ${def.borderAccentClass}`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${def.badgeColorClass}`}
                  >
                    <RoleIcon role={roleId} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-extrabold text-[var(--theme-ink)]">
                        {p.name}
                      </span>
                      {p.isBot && (
                        <span className="shrink-0 rounded-md border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] px-1.5 py-0.5 text-[9px] font-black text-[var(--theme-accent-ink)]">
                          بوت
                        </span>
                      )}
                      {!p.isAlive && (
                        <Skull className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--theme-ink-muted)]">
                      {p.isAlive ? "نجا حتى النهاية" : "أُقصي أثناء المباراة"}
                    </span>
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-extrabold ${def.badgeColorClass}`}
                >
                  {def.nameAr}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
