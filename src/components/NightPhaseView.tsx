"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Crown,
  HeartPulse,
  MicOff,
  MoonStar,
  Search,
  ShieldAlert,
  Shuffle,
  Skull,
} from "lucide-react";
import { formatSecondsArabic } from "@/lib/gameLogic";
import { ROLE_DEFINITIONS } from "@/lib/roles";
import {
  GangNightDoc,
  NightAction,
  NightActionType,
  Player,
  RoleAssignment,
  Room,
} from "@/types/game";

interface NightPhaseViewProps {
  room: Room;
  players: Player[];
  currentPlayer: Player;
  assignment: RoleAssignment | null;
  myNightAction: NightAction | null;
  gangNight: GangNightDoc | null;
  remainingSeconds: number;
  isHost: boolean;
  hostNightActionsCount: number;
  onSubmitAction: (params: {
    actionType: NightActionType;
    targetId: string | null;
    targetName?: string | null;
    secondTargetId?: string | null;
  }) => Promise<void>;
  onUpdatePabloProposal: (
    targetId: string | null,
    targetName: string | null
  ) => Promise<void>;
}

export function NightPhaseView({
  room,
  players,
  currentPlayer,
  assignment,
  myNightAction,
  gangNight,
  remainingSeconds,
  isHost,
  hostNightActionsCount,
  onSubmitAction,
  onUpdatePabloProposal,
}: NightPhaseViewProps) {
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [secondTargetId, setSecondTargetId] = useState<string | null>(null);
  const [conMode, setConMode] = useState<"swap_self" | "swap_others">(
    "swap_self"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const livingPlayers = players.filter((p) => p.isAlive);
  const role = assignment?.role ?? "citizen";
  const roleDef = ROLE_DEFINITIONS[role];

  const currentRoundInvestigation = assignment?.investigationHistory?.find(
    (item) => item.round === room.round
  );

  const partnerProposals = Object.values(gangNight?.proposals ?? {}).filter(
    (prop) => prop.pabloId !== currentPlayer.id && prop.targetId
  );

  const gangIds = new Set(
    (assignment?.gangTeammates ?? []).map((t) => t.id)
  );

  const handleConfirm = async (overrideSkip = false) => {
    if (submitting || myNightAction) return;
    setError(null);

    let actionType: NightActionType = "skip";
    let targetId: string | null = selectedTargetId;
    let secondId: string | null = null;

    if (!overrideSkip) {
      if (role === "pablo") {
        if (!selectedTargetId) {
          setError("اختر لاعباً لتصفيته الليلة.");
          return;
        }
        actionType = "kill";
      } else if (role === "right_hand") {
        if (!selectedTargetId) {
          setError("اختر لاعباً لإسكاته في الحوار القادم.");
          return;
        }
        actionType = "silence";
      } else if (role === "doctor") {
        if (!selectedTargetId) {
          setError("اختر لاعباً لحمايته هذه الليلة.");
          return;
        }
        actionType = "protect";
      } else if (role === "detective") {
        if (!selectedTargetId) {
          setError("اختر لاعباً للتحقيق في انتمائه.");
          return;
        }
        actionType = "investigate";
      } else if (role === "con_artist") {
        if (conMode === "swap_self") {
          if (!selectedTargetId) {
            setError("اختر اللاعب الذي تريد تبديل دورك معه.");
            return;
          }
          actionType = "swap_self";
        } else {
          if (
            !selectedTargetId ||
            !secondTargetId ||
            selectedTargetId === secondTargetId
          ) {
            setError("اختر لاعبين مختلفين لتبديل أدوارهما بصمت.");
            return;
          }
          actionType = "swap_others";
          secondId = secondTargetId;
        }
      }
    } else {
      targetId = null;
    }

    const targetName =
      livingPlayers.find((p) => p.id === targetId)?.name ?? null;

    setSubmitting(true);
    try {
      await onSubmitAction({
        actionType,
        targetId,
        targetName,
        secondTargetId: secondId,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إرسال الأمر الليلي.");
    } finally {
      setSubmitting(false);
    }
  };

  // Decoy / Waiting Screen for eliminated players, Citizens, or players who already submitted
  const showDecoyScreen =
    !currentPlayer.isAlive || !roleDef.hasNightAction || Boolean(myNightAction);

  return (
    <div className="space-y-4">
      {/* Night Header & Synchronized Timer */}
      <div className="rounded-3xl border border-[#8B1E24]/50 bg-gradient-to-br from-[#1B1218] via-[#131A22] to-[#0E1318] p-5 shadow-[0_12px_40px_rgba(139,30,36,0.22)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#B91C1C]/50 bg-[#8B1E24]/30 text-[#FCA5A5]">
              <MoonStar className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#F4EFE6]">
                الليلة رقم {room.round}
              </h2>
              <p className="text-xs text-[#F4EFE6]/65">
                المايك والشات مغلقان حتى شروق الصباح
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <span className="flex items-center gap-1.5 rounded-2xl border border-[#C9A24B]/45 bg-[#0E1318]/90 px-3.5 py-2 font-mono text-lg font-black text-[#E6C775]">
              <Clock className="h-4 w-4" />
              {formatSecondsArabic(remainingSeconds)}
            </span>
            {isHost && room.activeNightRoleCount > 0 && (
              <span className="mt-1 text-[10px] font-bold text-[#F4EFE6]/55">
                نُفّذت الأوامر: {hostNightActionsCount} / {room.activeNightRoleCount}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Detective Immediate Pre-Swap Result Banner */}
      {role === "detective" && myNightAction && currentPlayer.isAlive && (
        <div className="rounded-3xl border border-sky-500/50 bg-gradient-to-br from-sky-950/60 to-[#131A22] p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-extrabold text-sky-300">
            <Search className="h-4 w-4" />
            نتيجة التحقيق الفورية (قبل أي تبديل للأدوار)
          </div>
          {currentRoundInvestigation ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0E1318]/90 p-4">
              <div>
                <div className="text-xs text-[#F4EFE6]/65">المشتبه به</div>
                <div className="text-lg font-black text-[#F4EFE6]">
                  {currentRoundInvestigation.targetName}
                </div>
              </div>
              <div
                className={`rounded-2xl border px-4 py-2 text-base font-black ${
                  currentRoundInvestigation.result === "gang"
                    ? "border-[#B91C1C] bg-[#8B1E24]/40 text-[#FCA5A5]"
                    : "border-emerald-500 bg-emerald-950/70 text-emerald-300"
                }`}
              >
                {currentRoundInvestigation.result === "gang"
                  ? "عصابة بابلو!"
                  : "بريء"}
              </div>
            </div>
          ) : (
            <p className="text-xs font-bold text-sky-200/80">
              جاري فحص ملف المشتبه به سراً...
            </p>
          )}
        </div>
      )}

      {showDecoyScreen ? (
        <div className="pablo-card flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#C9A24B]/35 bg-[#131A22] text-[#E6C775] shadow-[0_0_30px_rgba(201,162,75,0.18)]">
            {myNightAction ? (
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
            ) : (
              <MoonStar className="h-8 w-8" />
            )}
          </div>
          <h3 className="text-xl font-black text-[#F4EFE6]">
            المدينة نائمة... انتظر حتى الصباح
          </h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-[#F4EFE6]/70">
            {!currentPlayer.isAlive
              ? "أنت الآن في وضع المشاهدة بعد إقصائك. راقب مجريات الليل بصمت."
              : myNightAction
                ? "تم تسجيل قرارك السري بنجاح! بانتظار بقية الأدوار الليلية حتى يشرق الصباح."
                : "حافظ على هدوئك ولا تُظهر أي تفاعل على وجهك بينما يتحرك أصحاب الأدوار في الظلام."}
          </p>
        </div>
      ) : (
        <div className="pablo-card space-y-4 rounded-3xl p-5">
          {/* Role Action Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${roleDef.badgeColorClass}`}
              >
                {role === "pablo" && <Crown className="h-3.5 w-3.5" />}
                {role === "right_hand" && <MicOff className="h-3.5 w-3.5" />}
                {role === "doctor" && <HeartPulse className="h-3.5 w-3.5" />}
                {role === "detective" && <Search className="h-3.5 w-3.5" />}
                {role === "con_artist" && <Shuffle className="h-3.5 w-3.5" />}
                دورك الليلة: {roleDef.nameAr}
              </span>
              <p className="mt-2 text-sm font-bold text-[#F4EFE6]">
                {roleDef.nightActionHintAr}
              </p>
            </div>
          </div>

          {/* Double Pablo Live Partner Coordination Banner */}
          {role === "pablo" && room.settings.doublePablo && (
            <div className="rounded-2xl border border-[#B91C1C]/50 bg-[#8B1E24]/20 p-3.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#FCA5A5]">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                تنسيق وضع «اثنين بابلو»
              </div>
              {partnerProposals.length > 0 ? (
                <div className="mt-1.5 space-y-1 text-xs text-[#F4EFE6]/90">
                  {partnerProposals.map((prop) => (
                    <div key={prop.pabloId}>
                      بابلو الشريك ({prop.pabloName}) اختار:{" "}
                      <strong className="text-[#E6C775]">
                        {prop.targetName}
                      </strong>{" "}
                      {prop.confirmed ? "(ثبّت الاختيار)" : "(يفكّر...)"}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-[#F4EFE6]/70">
                  شريكك «بابلو» لم يختر هدفاً بعد. اختيارك يظهر له فوراً للتنسيق
                  على ضحية واحدة.
                </p>
              )}
            </div>
          )}

          {/* Con Artist Mode Selector */}
          {role === "con_artist" && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setConMode("swap_self");
                  setSelectedTargetId(null);
                  setSecondTargetId(null);
                }}
                className={`rounded-2xl border p-3 text-right transition ${
                  conMode === "swap_self"
                    ? "border-[#C9A24B] bg-[#C9A24B]/20 text-[#F4EFE6]"
                    : "border-slate-700 bg-[#131A22] text-[#F4EFE6]/75 hover:border-[#C9A24B]/50"
                }`}
              >
                <div className="text-sm font-extrabold">
                  (أ) تبديل دوري مع لاعب
                </div>
                <p className="mt-0.5 text-xs opacity-75">
                  تأخذ دور اللاعب المختار، ويصبح هو المحتال سراً.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setConMode("swap_others");
                  setSelectedTargetId(null);
                  setSecondTargetId(null);
                }}
                className={`rounded-2xl border p-3 text-right transition ${
                  conMode === "swap_others"
                    ? "border-[#C9A24B] bg-[#C9A24B]/20 text-[#F4EFE6]"
                    : "border-slate-700 bg-[#131A22] text-[#F4EFE6]/75 hover:border-[#C9A24B]/50"
                }`}
              >
                <div className="text-sm font-extrabold">
                  (ب) تبديل بين لاعبين آخرين
                </div>
                <p className="mt-0.5 text-xs opacity-75">
                  اختر لاعبين لتبديل أدوارهما بصمت تام دون علمهما.
                </p>
              </button>
            </div>
          )}

          {/* Target Selection Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {livingPlayers.map((target) => {
              const isSelf = target.id === currentPlayer.id;

              // Determine if this target is disallowed for the current role
              let disabled = false;
              let helperNote: string | null = null;

              if (role === "pablo" && isSelf) {
                disabled = true;
                helperNote = "لا يمكنك استهداف نفسك";
              } else if (role === "pablo" && gangIds.has(target.id)) {
                helperNote = "حليفك في العصابة";
              } else if (role === "right_hand") {
                if (isSelf) {
                  disabled = true;
                  helperNote = "لا يمكنك إسكات نفسك";
                } else if (room.lastSilencedPlayerId === target.id) {
                  disabled = true;
                  helperNote = "أُسكِت الليلة الماضية";
                }
              } else if (role === "doctor") {
                if (isSelf && room.doctorSelfHealUsed) {
                  disabled = true;
                  helperNote = "استخدمتِ حماية النفس سابقاً";
                } else if (isSelf) {
                  helperNote = "حماية نفسك (مرة واحدة)";
                }
              } else if (role === "detective" && isSelf) {
                disabled = true;
                helperNote = "أنت المحقق";
              } else if (role === "con_artist" && isSelf) {
                disabled = true;
                helperNote = "أنت المحتال";
              }

              const isFirstSelected = selectedTargetId === target.id;
              const isSecondSelected =
                role === "con_artist" &&
                conMode === "swap_others" &&
                secondTargetId === target.id;
              const isSelected = isFirstSelected || isSecondSelected;

              const handleSelect = () => {
                if (disabled) return;
                if (role === "con_artist" && conMode === "swap_others") {
                  if (selectedTargetId === target.id) {
                    setSelectedTargetId(null);
                  } else if (secondTargetId === target.id) {
                    setSecondTargetId(null);
                  } else if (!selectedTargetId) {
                    setSelectedTargetId(target.id);
                  } else if (!secondTargetId) {
                    setSecondTargetId(target.id);
                  } else {
                    setSelectedTargetId(secondTargetId);
                    setSecondTargetId(target.id);
                  }
                  return;
                }

                setSelectedTargetId(target.id);
                if (role === "pablo") {
                  void onUpdatePabloProposal(target.id, target.name);
                }
              };

              return (
                <button
                  key={target.id}
                  type="button"
                  disabled={disabled}
                  onClick={handleSelect}
                  className={`flex flex-col items-start rounded-2xl border p-3 text-right transition ${
                    isSelected
                      ? role === "doctor"
                        ? "border-emerald-400 bg-emerald-950/60 shadow-[0_0_18px_rgba(16,185,129,0.28)]"
                        : role === "detective"
                          ? "border-sky-400 bg-sky-950/60 shadow-[0_0_18px_rgba(56,189,248,0.28)]"
                          : role === "pablo"
                            ? "border-[#B91C1C] bg-[#8B1E24]/35 shadow-[0_0_18px_rgba(185,28,28,0.3)]"
                            : "border-[#C9A24B] bg-[#C9A24B]/20 shadow-[0_0_18px_rgba(201,162,75,0.25)]"
                      : "border-slate-700/70 bg-[#131A22] hover:border-[#C9A24B]/50"
                  } disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-[#F4EFE6]"
                        style={{ backgroundColor: target.avatarColor }}
                      >
                        {target.name.slice(0, 2)}
                      </span>
                      <span className="truncate text-sm font-bold text-[#F4EFE6]">
                        {target.name}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="rounded-md bg-[#F4EFE6] px-1.5 py-0.5 text-[10px] font-black text-[#0E1318]">
                        {isSecondSelected ? "2" : "1"}
                      </span>
                    )}
                  </div>
                  {helperNote && (
                    <span className="mt-1.5 text-[10px] font-semibold text-[#E6C775]/85">
                      {helperNote}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs font-bold text-rose-200">
              {error}
            </p>
          )}

          {/* Confirm Action Buttons */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm(false)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-black transition disabled:opacity-50 ${
                role === "pablo"
                  ? "bg-gradient-to-l from-[#8B1E24] to-[#B91C1C] text-[#F4EFE6]"
                  : role === "doctor"
                    ? "bg-emerald-600 text-[#0E1318] hover:bg-emerald-500"
                    : role === "detective"
                      ? "bg-sky-500 text-[#0E1318] hover:bg-sky-400"
                      : "bg-[#C9A24B] text-[#0E1318] hover:bg-[#E6C775]"
              }`}
            >
              {role === "pablo" && <Skull className="h-4 w-4" />}
              {submitting ? "جاري تثبيت القرار..." : "تثبيت القرار الليلي"}
            </button>

            {role === "con_artist" && (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleConfirm(true)}
                className="rounded-2xl border border-slate-700 bg-[#131A22] px-4 py-3 text-xs font-extrabold text-[#F4EFE6]/80 transition hover:border-[#C9A24B]/60"
              >
                عدم التبديل الليلة
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
