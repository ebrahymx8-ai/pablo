"use client";

import React, { useState } from "react";
import {
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  Play,
  Settings2,
  Shield,
  Users,
} from "lucide-react";
import { MIN_PLAYERS, validateStartGame } from "@/lib/gameLogic";
import { Player, Room, RoomSettings } from "@/types/game";

interface LobbyViewProps {
  room: Room;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onUpdateSettings: (partial: Partial<RoomSettings>) => Promise<void>;
  onStartGame: () => Promise<void>;
}

const TIMER_PRESETS = [60, 90, 120, 180];

export function LobbyView({
  room,
  players,
  currentPlayerId,
  isHost,
  onUpdateSettings,
  onStartGame,
}: LobbyViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [customSeconds, setCustomSeconds] = useState(
    String(room.settings.discussionSeconds)
  );
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const validationError = validateStartGame(players, room.settings);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyLink = async () => {
    try {
      const url = `${window.location.origin}/room/${room.code}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCustomTimerApply = () => {
    const num = Number(customSeconds);
    if (!Number.isFinite(num) || num < 30 || num > 600) return;
    void onUpdateSettings({ discussionSeconds: Math.round(num) });
  };

  const handleStart = async () => {
    if (validationError || starting) return;
    setStarting(true);
    setStartError(null);
    try {
      await onStartGame();
    } catch (err) {
      setStartError(
        err instanceof Error ? err.message : "تعذر بدء المباراة."
      );
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Room Code Banner */}
      <div className="pablo-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-[#E6C775]">
              كود الغرفة السحابية
            </span>
            <div className="mt-1 flex items-center gap-3">
              <span className="font-mono text-3xl font-black tracking-[0.22em] text-[#F4EFE6]">
                {room.code}
              </span>
              <span className="rounded-full border border-emerald-500/40 bg-emerald-950/50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                متصل مباشر
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A24B]/45 bg-[#C9A24B]/15 px-3.5 py-2 text-xs font-extrabold text-[#F3D993] transition hover:bg-[#C9A24B]/25"
            >
              {copiedCode ? (
                <>
                  <Check className="h-4 w-4" />
                  تم نسخ الكود
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  نسخ الكود
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#131A22] px-3.5 py-2 text-xs font-extrabold text-[#F4EFE6]/90 transition hover:border-[#C9A24B]/50"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  تم نسخ الرابط
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4 text-[#E6C775]" />
                  رابط الدعوة
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Players Roster */}
      <div className="pablo-card rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#F4EFE6]">
            <Users className="h-5 w-5 text-[#E6C775]" />
            اللاعبون في الغرفة
          </h2>
          <span
            className={`rounded-full border px-3 py-0.5 text-xs font-extrabold ${
              players.length >= MIN_PLAYERS
                ? "border-emerald-500/45 bg-emerald-950/60 text-emerald-300"
                : "border-amber-500/45 bg-amber-950/50 text-amber-200"
            }`}
          >
            {players.length} / {MIN_PLAYERS} الحد الأدنى
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {players.map((p) => (
            <div
              key={p.id}
              className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 ${
                p.id === currentPlayerId
                  ? "border-[#C9A24B]/50 bg-[#C9A24B]/10"
                  : "border-slate-700/70 bg-[#131A22]/90"
              }`}
            >
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black text-[#F4EFE6]"
                style={{ backgroundColor: p.avatarColor }}
              >
                {p.name.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-bold text-[#F4EFE6]">
                    {p.name}
                  </span>
                  {p.isHost && (
                    <Crown className="h-3.5 w-3.5 shrink-0 text-[#E6C775]" />
                  )}
                </div>
                <span className="text-[10px] text-[#F4EFE6]/55">
                  {p.id === currentPlayerId
                    ? "أنت"
                    : p.isHost
                      ? "مضيف الغرفة"
                      : "جاهز للعب"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Host Customization Panel */}
      <div className="pablo-card rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#F4EFE6]">
            <Settings2 className="h-5 w-5 text-[#E6C775]" />
            إعدادات المباراة والأدوار
          </h2>
          {!isHost && (
            <span className="rounded-full border border-slate-700 bg-[#131A22] px-2.5 py-0.5 text-[11px] font-bold text-[#F4EFE6]/65">
              يتحكم بها المضيف فقط
            </span>
          )}
        </div>

        {/* Discussion Timer */}
        <div className="mb-5 rounded-2xl border border-slate-700/70 bg-[#131A22]/85 p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-bold text-[#F4EFE6]">
              <Clock className="h-4 w-4 text-teal-300" />
              مؤقت الحوار والمناقشة
            </span>
            <span className="rounded-lg bg-teal-950/70 px-2.5 py-0.5 text-xs font-extrabold text-teal-200">
              {room.settings.discussionSeconds} ثانية
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {TIMER_PRESETS.map((sec) => {
              const active = room.settings.discussionSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  disabled={!isHost}
                  onClick={() => {
                    setCustomSeconds(String(sec));
                    void onUpdateSettings({ discussionSeconds: sec });
                  }}
                  className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                    active
                      ? "border-teal-400 bg-teal-500/20 text-teal-200"
                      : "border-slate-700 bg-[#0E1318] text-[#F4EFE6]/80 hover:border-[#C9A24B]/50"
                  } disabled:cursor-not-allowed disabled:opacity-65`}
                >
                  {sec} ث
                </button>
              );
            })}
          </div>

          {isHost && (
            <div className="mt-3 flex items-center gap-2">
              <input
                type="number"
                min={30}
                max={600}
                value={customSeconds}
                onChange={(e) => setCustomSeconds(e.target.value)}
                className="w-28 rounded-xl border border-slate-700 bg-[#0E1318] px-3 py-1.5 text-xs font-bold text-[#F4EFE6] focus:border-teal-400 focus:outline-none"
                aria-label="مدة مخصصة بالثواني"
              />
              <button
                type="button"
                onClick={handleCustomTimerApply}
                className="rounded-xl border border-teal-500/45 bg-teal-950/60 px-3 py-1.5 text-xs font-bold text-teal-200 transition hover:bg-teal-900/70"
              >
                تطبيق مدة مخصصة (30-600ث)
              </button>
            </div>
          )}
        </div>

        {/* Role Toggles */}
        <div className="space-y-2.5">
          <SettingToggleRow
            title="الطبيبة (حماية ليلية)"
            description="تحمي لاعباً واحداً كل ليلة، ويمكنها حماية نفسها مرة واحدة فقط."
            checked={room.settings.enableDoctor}
            disabled={!isHost}
            accent="emerald"
            onChange={(val) => void onUpdateSettings({ enableDoctor: val })}
          />

          <SettingToggleRow
            title="المحقق (فحص الانتماء)"
            description="يكشف فوراً إن كان المشتبه به من عصابة بابلو أم بريئاً."
            checked={room.settings.enableDetective}
            disabled={!isHost}
            accent="sky"
            onChange={(val) => void onUpdateSettings({ enableDetective: val })}
          />

          <SettingToggleRow
            title="المحتال (تبديل الأدوار الصامت)"
            description="يبدّل دوره مع لاعب آخر أو يبدّل بين لاعبين آخرين بصمت نهاية الليل."
            checked={room.settings.enableConArtist}
            disabled={!isHost}
            accent="gold"
            onChange={(val) => void onUpdateSettings({ enableConArtist: val })}
          />

          <SettingToggleRow
            title="اثنين بابلو (Double Pablo)"
            description="قائدان في العصابة يتشاركان الرؤية والتنسيق الليلي (مُوصى به لـ 7+ لاعبين)."
            checked={room.settings.doublePablo}
            disabled={!isHost}
            accent="crimson"
            badge="7+ لاعبين"
            onChange={(val) => void onUpdateSettings({ doublePablo: val })}
          />

          <SettingToggleRow
            title="كشف دور المُقصى بعد التصويت والتصفية"
            description="إعلان الدور الحقيقي للاعب الذي يخرج من اللعبة فوراً."
            checked={room.settings.revealRoleOnElimination}
            disabled={!isHost}
            accent="gold"
            onChange={(val) =>
              void onUpdateSettings({ revealRoleOnElimination: val })
            }
          />
        </div>
      </div>

      {/* Start Game Action */}
      <div className="pablo-card rounded-3xl p-4">
        {isHost ? (
          <div className="space-y-3">
            {validationError && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3.5 py-2.5 text-xs font-bold text-amber-200">
                <Shield className="h-4 w-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}
            {startError && (
              <div className="rounded-xl border border-rose-500/50 bg-rose-950/50 px-3.5 py-2.5 text-xs font-bold text-rose-200">
                {startError}
              </div>
            )}
            <button
              type="button"
              onClick={handleStart}
              disabled={Boolean(validationError) || starting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#8B1E24] via-[#B91C1C] to-[#8B1E24] px-6 py-3.5 text-base font-black text-[#F4EFE6] shadow-[0_10px_30px_rgba(185,28,28,0.35)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-5 w-5 fill-current" />
              {starting ? "جاري توزيع الأدوار وبدء الليل..." : "ابدأ مباراة بابلو"}
            </button>
          </div>
        ) : (
          <div className="py-2 text-center text-sm font-bold text-[#E6C775]">
            بانتظار مضيف الغرفة لضبط الإعدادات وبدء المباراة...
          </div>
        )}
      </div>
    </div>
  );
}

interface SettingToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  accent: "emerald" | "sky" | "gold" | "crimson";
  badge?: string;
  onChange: (next: boolean) => void;
}

function SettingToggleRow({
  title,
  description,
  checked,
  disabled,
  accent,
  badge,
  onChange,
}: SettingToggleRowProps) {
  const trackOn =
    accent === "emerald"
      ? "bg-emerald-500"
      : accent === "sky"
        ? "bg-sky-500"
        : accent === "crimson"
          ? "bg-[#B91C1C]"
          : "bg-[#C9A24B]";

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-700/60 bg-[#131A22]/85 px-4 py-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-extrabold text-[#F4EFE6]">{title}</span>
          {badge && (
            <span className="rounded-full border border-[#B91C1C]/50 bg-[#8B1E24]/30 px-2 py-0.5 text-[10px] font-bold text-[#FCA5A5]">
              {badge}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-[#F4EFE6]/65">{description}</p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition ${
          checked ? trackOn : "bg-slate-700"
        } disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-[#F4EFE6] shadow transition-transform ${
            checked ? "-translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}
