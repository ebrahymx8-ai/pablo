"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crown,
  FastForward,
  HeartPulse,
  MicOff,
  MoonStar,
  Search,
  ShieldAlert,
  Shuffle,
  Skull,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { formatSecondsArabic } from "@/lib/gameLogic";
import { getRoleDefinition, getThemeDisplayCopy } from "@/lib/roles";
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
  isResolvingPhase: boolean;
  phaseResolveError: string | null;
  onForceResolveNight: () => Promise<void>;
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
  isResolvingPhase,
  phaseResolveError,
  onForceResolveNight,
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

  const { theme } = useTheme();
  const copy = getThemeDisplayCopy(theme);
  const livingPlayers = players.filter((p) => p.isAlive);
  const role = assignment?.role ?? "citizen";
  const roleDef = getRoleDefinition(role, theme);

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

  const showDecoyScreen =
    !currentPlayer.isAlive || !roleDef.hasNightAction || Boolean(myNightAction);

  return (
    <div className="space-y-4">
      {/* Night Header & Synchronized Timer */}
      <div className="rounded-3xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--theme-primary-border)] bg-[var(--theme-surface)] text-[var(--theme-primary)] shadow-xs">
              <MoonStar className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[var(--theme-ink)]">
                الليلة رقم {room.round}
              </h2>
              <p className="text-xs font-semibold text-[var(--theme-primary-ink)]">
                المايك والشات مغلقان حتى شروق الصباح
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <span
              className={`flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 font-mono text-lg font-black shadow-xs transition ${
                remainingSeconds > 0 && remainingSeconds <= 10
                  ? "timer-urgent border-red-600 bg-red-600 text-white"
                  : "border-[var(--theme-primary-border)] bg-[var(--theme-surface)] text-[var(--theme-primary-ink)]"
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatSecondsArabic(remainingSeconds)}
            </span>
            {remainingSeconds > 0 && remainingSeconds <= 10 && (
              <span className="mt-1 text-[10px] font-black text-red-700">
                آخر 10 ثوانٍ!
              </span>
            )}
            {isHost && room.activeNightRoleCount > 0 && (
              <span className="mt-1 text-[10px] font-bold text-[var(--theme-ink-muted)]">
                نُفّذت الأوامر: {hostNightActionsCount} / {room.activeNightRoleCount}
              </span>
            )}
          </div>
        </div>

        {/* Host-only emergency force-resolve control */}
        {isHost && (
          <div className="mt-3 space-y-2 border-t border-[var(--theme-primary-border)]/50 pt-3">
            {phaseResolveError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{phaseResolveError}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--theme-ink-muted)]">
                {remainingSeconds === 0 ||
                (room.activeNightRoleCount > 0 &&
                  hostNightActionsCount >= room.activeNightRoleCount)
                  ? "اكتملت الأوامر أو انتهى الوقت — يمكنك الحسم فوراً إذا تأخر التزامن:"
                  : "تحكم المضيف الطارئ:"}
              </span>
              <button
                type="button"
                disabled={isResolvingPhase}
                onClick={() => void onForceResolveNight()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-surface)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--theme-primary-ink)] shadow-xs transition hover:bg-[var(--theme-primary)] hover:text-[var(--theme-on-primary)] disabled:opacity-50"
              >
                <FastForward className="h-3.5 w-3.5" />
                {isResolvingPhase
                  ? "جاري حسم الليل..."
                  : "تجاوز الليل / حسم الجولة"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detective Immediate Pre-Swap Result Banner */}
      {role === "detective" && myNightAction && currentPlayer.isAlive && (
        <div className="rounded-3xl border border-sky-300 bg-sky-50 p-5 shadow-xs">
          <div className="mb-2 flex items-center gap-2 text-sm font-extrabold text-sky-900">
            <Search className="h-4 w-4" />
            نتيجة التحقيق الفورية (قبل أي تبديل للأدوار)
          </div>
          {currentRoundInvestigation ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-white p-4">
              <div>
                <div className="text-xs font-semibold text-[var(--theme-ink-muted)]">
                  المشتبه به
                </div>
                <div className="text-lg font-black text-[var(--theme-ink)]">
                  {currentRoundInvestigation.targetName}
                </div>
              </div>
              <div
                className={`rounded-2xl border px-4 py-2 text-base font-black ${
                  currentRoundInvestigation.result === "gang"
                    ? "border-rose-300 bg-rose-50 text-rose-800"
                    : "border-emerald-300 bg-emerald-50 text-emerald-800"
                }`}
              >
                {currentRoundInvestigation.result === "gang"
                  ? `${copy.gangTeamAr}!`
                  : copy.innocentVerdictAr}
              </div>
            </div>
          ) : (
            <p className="text-xs font-bold text-sky-800">
              جاري فحص ملف المشتبه به سراً...
            </p>
          )}
        </div>
      )}

      {showDecoyScreen ? (
        <div className="pablo-card flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]">
            {myNightAction ? (
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            ) : (
              <MoonStar className="h-8 w-8" />
            )}
          </div>
          <h3 className="text-xl font-black text-[var(--theme-ink)]">
            المدينة نائمة... انتظر حتى الصباح
          </h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-[var(--theme-ink-muted)]">
            {!currentPlayer.isAlive
              ? "أنت الآن في وضع المشاهدة بعد إقصائك. راقب مجريات الليل بصمت."
              : myNightAction
                ? "تم تسجيل قرارك السري بنجاح! بانتظار بقية الأدوار الليلية حتى يشرق الصباح."
                : "حافظ على هدوئك ولا تُظهر أي تفاعل بينما يتحرك أصحاب الأدوار في الظلام."}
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
              <p className="mt-2 text-sm font-bold text-[var(--theme-ink)]">
                {roleDef.nightActionHintAr}
              </p>
            </div>
          </div>

          {/* Double Pablo Live Partner Coordination Banner */}
          {role === "pablo" && room.settings.doublePablo && (
            <div className="rounded-2xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] p-3.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--theme-primary-ink)]">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                {copy.doublePabloBannerTitleAr}
              </div>
              {partnerProposals.length > 0 ? (
                <div className="mt-1.5 space-y-1 text-xs text-[var(--theme-ink)]">
                  {partnerProposals.map((prop) => (
                    <div key={prop.pabloId}>
                      {copy.doublePabloPartnerLabelAr} ({prop.pabloName}) اختار:{" "}
                      <strong className="text-[var(--theme-primary-ink)]">
                        {prop.targetName}
                      </strong>{" "}
                      {prop.confirmed ? "(ثبّت الاختيار)" : "(يفكّر...)"}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-xs text-[var(--theme-ink-muted)]">
                  {copy.doublePabloWaitingAr}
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
                    ? "border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-ink)]"
                    : "border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] text-[var(--theme-ink-muted)] hover:border-[var(--theme-accent)]"
                }`}
              >
                <div className="text-sm font-extrabold">
                  (أ) تبديل دوري مع لاعب
                </div>
                <p className="mt-0.5 text-xs opacity-80">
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
                    ? "border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-ink)]"
                    : "border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] text-[var(--theme-ink-muted)] hover:border-[var(--theme-accent)]"
                }`}
              >
                <div className="text-sm font-extrabold">
                  (ب) تبديل بين لاعبين آخرين
                </div>
                <p className="mt-0.5 text-xs opacity-80">
                  اختر لاعبين لتبديل أدوارهما بصمت تام دون علمهما.
                </p>
              </button>
            </div>
          )}

          {/* Target Selection Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {livingPlayers.map((target) => {
              const isSelf = target.id === currentPlayer.id;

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
                helperNote = copy.detectiveSelfNoteAr;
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
                        ? "border-emerald-500 bg-emerald-50 shadow-sm"
                        : role === "detective"
                          ? "border-sky-500 bg-sky-50 shadow-sm"
                          : role === "pablo"
                            ? "border-[var(--theme-primary)] bg-[var(--theme-primary-soft)] shadow-sm"
                            : "border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] shadow-sm"
                      : "border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] hover:border-[var(--theme-border-strong)]"
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white"
                        style={{ backgroundColor: target.avatarColor }}
                      >
                        {target.name.slice(0, 2)}
                      </span>
                      <span className="truncate text-sm font-extrabold text-[var(--theme-ink)]">
                        {target.name}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="rounded-md bg-[var(--theme-ink)] px-1.5 py-0.5 text-[10px] font-black text-white">
                        {isSecondSelected ? "2" : "1"}
                      </span>
                    )}
                  </div>
                  {helperNote && (
                    <span className="mt-1.5 text-[10px] font-bold text-[var(--theme-accent-ink)]">
                      {helperNote}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
              {error}
            </p>
          )}

          {/* Confirm Action Buttons */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleConfirm(false)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-black shadow-sm transition disabled:opacity-50 ${
                role === "pablo"
                  ? "bg-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)]"
                  : role === "doctor"
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : role === "detective"
                      ? "bg-sky-600 text-white hover:bg-sky-700"
                      : "bg-[var(--theme-accent)] text-[var(--theme-on-accent)] hover:bg-[var(--theme-accent-hover)]"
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
                className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-4 py-3 text-xs font-extrabold text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)]"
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
