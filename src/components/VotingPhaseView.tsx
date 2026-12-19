"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FastForward,
  SkipForward,
  Vote,
} from "lucide-react";
import { formatSecondsArabic } from "@/lib/gameLogic";
import { Player, Room, VoteRecord } from "@/types/game";

interface VotingPhaseViewProps {
  room: Room;
  players: Player[];
  currentPlayer: Player;
  votes: VoteRecord[];
  remainingSeconds: number;
  isHost: boolean;
  isResolvingPhase: boolean;
  phaseResolveError: string | null;
  onForceResolveVoting: () => Promise<void>;
  onSubmitVote: (targetId: string) => Promise<void>;
}

export function VotingPhaseView({
  room,
  players,
  currentPlayer,
  votes,
  remainingSeconds,
  isHost,
  isResolvingPhase,
  phaseResolveError,
  onForceResolveVoting,
  onSubmitVote,
}: VotingPhaseViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const livingPlayers = useMemo(
    () => players.filter((p) => p.isAlive),
    [players]
  );

  const myVote = useMemo(
    () => votes.find((v) => v.voterId === currentPlayer.id) ?? null,
    [votes, currentPlayer.id]
  );

  const livingIds = useMemo(
    () => new Set(livingPlayers.map((p) => p.id)),
    [livingPlayers]
  );

  const tallies = useMemo(() => {
    const counts: Record<string, number> = {};
    votes.forEach((v) => {
      if (!livingIds.has(v.voterId)) return;
      counts[v.targetId] = (counts[v.targetId] ?? 0) + 1;
    });
    return counts;
  }, [votes, livingIds]);

  const totalCast = useMemo(
    () => votes.filter((v) => livingIds.has(v.voterId)).length,
    [votes, livingIds]
  );

  const handleConfirmVote = async () => {
    if (!selectedId || submitting || myVote || !currentPlayer.isAlive) return;
    setSubmitting(true);
    try {
      await onSubmitVote(selectedId);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Voting Header */}
      <div className="rounded-3xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--theme-primary-border)] bg-[var(--theme-surface)] text-[var(--theme-primary)] shadow-xs">
              <Vote className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[var(--theme-ink)]">
                التصويت الحاسم — الجولة {room.round}
              </h2>
              <p className="text-xs font-semibold text-[var(--theme-primary-ink)]">
                جميع الأحياء يصوّتون الآن (بمن فيهم المُسكَت) — المايك والشات
                مغلقان
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <div
              className={`flex items-center gap-2 rounded-2xl border px-4 py-2 font-mono text-xl font-black shadow-xs transition ${
                remainingSeconds > 0 && remainingSeconds <= 10
                  ? "timer-urgent border-red-600 bg-red-600 text-white"
                  : "border-[var(--theme-primary-border)] bg-[var(--theme-surface)] text-[var(--theme-primary-ink)]"
              }`}
            >
              <Clock className="h-5 w-5" />
              <span>{formatSecondsArabic(remainingSeconds)}</span>
            </div>
            {remainingSeconds > 0 && remainingSeconds <= 10 && (
              <span className="mt-1 text-[10px] font-black text-red-700">
                آخر 10 ثوانٍ للتصويت!
              </span>
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-xs font-bold text-[var(--theme-ink)]">
            <span>تقدم التصويت</span>
            <span>
              صوّت {totalCast} من {livingPlayers.length} أحياء
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/80">
            <div
              className="h-full rounded-full bg-[var(--theme-primary)] transition-all duration-300"
              style={{
                width: `${
                  livingPlayers.length > 0
                    ? Math.min(100, (totalCast / livingPlayers.length) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        {isHost && (
          <div className="mt-3 space-y-2 border-t border-[var(--theme-primary-border)]/50 pt-3">
            {phaseResolveError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{phaseResolveError}</span>
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isResolvingPhase}
                onClick={() => void onForceResolveVoting()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-surface)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--theme-primary-ink)] shadow-xs transition hover:bg-[var(--theme-primary)] hover:text-[var(--theme-on-primary)] disabled:opacity-50"
              >
                <FastForward className="h-3.5 w-3.5" />
                {isResolvingPhase ? "جاري فرز الأصوات..." : "حسم التصويت الآن"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Ballot Card */}
      <div className="pablo-card space-y-4 rounded-3xl p-5">
        {!currentPlayer.isAlive ? (
          <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] p-5 text-center text-sm font-bold text-[var(--theme-ink-muted)]">
            أنت في وضع المشاهدة ولا يمكنك التصويت بعد الإقصاء.
          </div>
        ) : myVote ? (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
            <div>
              <div className="text-sm font-extrabold text-emerald-900">
                تم تسجيل صوتك بنجاح!
              </div>
              <p className="text-xs font-semibold text-emerald-800">
                اختيارك:{" "}
                <strong>
                  {myVote.targetId === "SKIP"
                    ? "تسكيب (عدم إقصاء أحد)"
                    : (livingPlayers.find((p) => p.id === myVote.targetId)
                        ?.name ?? "لاعب")}
                </strong>{" "}
                — بانتظار بقية الأصوات...
              </p>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {livingPlayers.map((candidate) => {
            const count = tallies[candidate.id] ?? 0;
            const isPicked = (myVote?.targetId ?? selectedId) === candidate.id;
            const isSelf = candidate.id === currentPlayer.id;

            return (
              <button
                key={candidate.id}
                type="button"
                disabled={!currentPlayer.isAlive || Boolean(myVote)}
                onClick={() => setSelectedId(candidate.id)}
                className={`flex flex-col justify-between rounded-2xl border p-3.5 text-right transition ${
                  isPicked
                    ? "border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] shadow-sm"
                    : "border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] hover:border-[var(--theme-border-strong)]"
                } disabled:cursor-not-allowed disabled:opacity-75`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black text-white"
                      style={{ backgroundColor: candidate.avatarColor }}
                    >
                      {candidate.name.slice(0, 2)}
                    </span>
                    <span className="truncate text-sm font-extrabold text-[var(--theme-ink)]">
                      {candidate.name}
                      {isSelf ? " (أنت)" : ""}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--theme-ink-muted)]">
                    {room.silencedPlayerId === candidate.id ? "مُسكَت" : "حي"}
                  </span>
                  <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-surface)] px-2 py-0.5 font-extrabold text-[var(--theme-primary-ink)]">
                    {count} صوت
                  </span>
                </div>
              </button>
            );
          })}

          {/* Skip Option */}
          <button
            type="button"
            disabled={!currentPlayer.isAlive || Boolean(myVote)}
            onClick={() => setSelectedId("SKIP")}
            className={`col-span-2 flex items-center justify-between rounded-2xl border p-4 text-right transition sm:col-span-3 ${
              (myVote?.targetId ?? selectedId) === "SKIP"
                ? "border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] shadow-sm"
                : "border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] hover:border-[var(--theme-border-strong)]"
            } disabled:cursor-not-allowed disabled:opacity-75`}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]">
                <SkipForward className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-black text-[var(--theme-ink)]">
                  تسكيب (Skip)
                </div>
                <p className="text-xs text-[var(--theme-ink-muted)]">
                  لا يُقصى أحد هذه الجولة إذا فاز التسكيب أو حدث تعادل
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-1 text-xs font-extrabold text-[var(--theme-accent-ink)]">
              {tallies["SKIP"] ?? 0} صوت
            </span>
          </button>
        </div>

        {currentPlayer.isAlive && !myVote && (
          <button
            type="button"
            disabled={!selectedId || submitting}
            onClick={handleConfirmVote}
            className="w-full rounded-2xl bg-[var(--theme-primary)] px-6 py-3.5 text-sm font-black text-[var(--theme-on-primary)] shadow-md transition hover:bg-[var(--theme-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {submitting ? "جاري تثبيت صوتك..." : "تأكيد التصويت"}
          </button>
        )}
      </div>
    </div>
  );
}
