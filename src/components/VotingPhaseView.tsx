"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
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
  onSubmitVote: (targetId: string) => Promise<void>;
}

export function VotingPhaseView({
  room,
  players,
  currentPlayer,
  votes,
  remainingSeconds,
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
      <div className="rounded-3xl border border-[#B91C1C]/55 bg-gradient-to-br from-[#231115] via-[#131A22] to-[#0E1318] p-5 shadow-[0_12px_36px_rgba(185,28,28,0.22)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#B91C1C]/60 bg-[#8B1E24]/35 text-[#FCA5A5]">
              <Vote className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#F4EFE6]">
                التصويت الحاسم — الجولة {room.round}
              </h2>
              <p className="text-xs text-[#FCA5A5]/85">
                جميع الأحياء يصوّتون الآن (بمن فيهم المُسكَت) — المايك والشات
                مغلقان
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl border border-[#B91C1C]/55 bg-[#0E1318]/90 px-4 py-2 font-mono text-xl font-black text-[#FCA5A5]">
            <Clock className="h-5 w-5" />
            <span>{formatSecondsArabic(remainingSeconds)}</span>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-xs font-bold text-[#F4EFE6]/75">
            <span>تقدم التصويت</span>
            <span>
              صوّت {totalCast} من {livingPlayers.length} أحياء
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#C9A24B] to-[#B91C1C] transition-all duration-300"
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
      </div>

      {/* Ballot Card */}
      <div className="pablo-card space-y-4 rounded-3xl p-5">
        {!currentPlayer.isAlive ? (
          <div className="rounded-2xl border border-slate-700 bg-[#131A22] p-5 text-center text-sm font-bold text-[#F4EFE6]/70">
            أنت في وضع المشاهدة ولا يمكنك التصويت بعد الإقصاء.
          </div>
        ) : myVote ? (
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/45 bg-emerald-950/40 p-4">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-400" />
            <div>
              <div className="text-sm font-extrabold text-emerald-200">
                تم تسجيل صوتك بنجاح!
              </div>
              <p className="text-xs text-emerald-200/75">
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
                    ? "border-[#B91C1C] bg-[#8B1E24]/35 shadow-[0_0_20px_rgba(185,28,28,0.28)]"
                    : "border-slate-700/70 bg-[#131A22] hover:border-[#C9A24B]/55"
                } disabled:cursor-not-allowed disabled:opacity-75`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black text-[#F4EFE6]"
                      style={{ backgroundColor: candidate.avatarColor }}
                    >
                      {candidate.name.slice(0, 2)}
                    </span>
                    <span className="truncate text-sm font-extrabold text-[#F4EFE6]">
                      {candidate.name}
                      {isSelf ? " (أنت)" : ""}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px]">
                  <span className="text-[#F4EFE6]/55">
                    {room.silencedPlayerId === candidate.id ? "مُسكَت" : "حي"}
                  </span>
                  <span className="rounded-full bg-[#0E1318] px-2 py-0.5 font-extrabold text-[#E6C775]">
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
                ? "border-[#C9A24B] bg-[#C9A24B]/20 shadow-[0_0_20px_rgba(201,162,75,0.25)]"
                : "border-slate-700/70 bg-[#131A22] hover:border-[#C9A24B]/55"
            } disabled:cursor-not-allowed disabled:opacity-75`}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A24B]/40 bg-[#C9A24B]/15 text-[#E6C775]">
                <SkipForward className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-black text-[#F4EFE6]">
                  تسكيب (Skip)
                </div>
                <p className="text-xs text-[#F4EFE6]/65">
                  لا يُقصى أحد هذه الجولة إذا فاز التسكيب أو حدث تعادل
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[#0E1318] px-3 py-1 text-xs font-extrabold text-[#E6C775]">
              {tallies["SKIP"] ?? 0} صوت
            </span>
          </button>
        </div>

        {currentPlayer.isAlive && !myVote && (
          <button
            type="button"
            disabled={!selectedId || submitting}
            onClick={handleConfirmVote}
            className="w-full rounded-2xl bg-gradient-to-l from-[#8B1E24] via-[#B91C1C] to-[#8B1E24] px-6 py-3.5 text-sm font-black text-[#F4EFE6] shadow-[0_10px_28px_rgba(185,28,28,0.3)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {submitting ? "جاري تثبيت صوتك..." : "تأكيد التصويت"}
          </button>
        )}
      </div>
    </div>
  );
}
