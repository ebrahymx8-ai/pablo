"use client";

import React, { useState } from "react";
import {
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  Play,
  Settings2,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { MIN_PLAYERS, validateStartGame } from "@/lib/gameLogic";
import { Player, Room, RoomSettings } from "@/types/game";

interface LobbyViewProps {
  room: Room;
  players: Player[];
  currentPlayerId: string;
  isHost: boolean;
  onUpdateSettings: (partial: Partial<RoomSettings>) => Promise<void>;
  onStartGame: () => Promise<void>;
  onFillWithBots: () => Promise<void>;
  onRemoveBots: () => Promise<void>;
  onFillAndStartWithBots: () => Promise<void>;
}

const TIMER_PRESETS = [60, 90, 120, 180];

export function LobbyView({
  room,
  players,
  currentPlayerId,
  isHost,
  onUpdateSettings,
  onStartGame,
  onFillWithBots,
  onRemoveBots,
  onFillAndStartWithBots,
}: LobbyViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [customSeconds, setCustomSeconds] = useState(
    String(room.settings.discussionSeconds)
  );
  const [starting, setStarting] = useState(false);
  const [botBusy, setBotBusy] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const validationError = validateStartGame(players, room.settings);
  const botsCount = players.filter((p) => p.isBot).length;
  const needsMoreForSix = players.length < MIN_PLAYERS;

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

  const handleFillBots = async () => {
    if (botBusy || !needsMoreForSix) return;
    setBotBusy(true);
    setStartError(null);
    try {
      await onFillWithBots();
    } catch (err) {
      setStartError(
        err instanceof Error ? err.message : "تعذر إضافة البوتات."
      );
    } finally {
      setBotBusy(false);
    }
  };

  const handleRemoveBots = async () => {
    if (botBusy || botsCount === 0) return;
    setBotBusy(true);
    setStartError(null);
    try {
      await onRemoveBots();
    } catch (err) {
      setStartError(
        err instanceof Error ? err.message : "تعذر إزالة البوتات."
      );
    } finally {
      setBotBusy(false);
    }
  };

  const handleStartWithBots = async () => {
    if (starting || botBusy) return;
    setStarting(true);
    setStartError(null);
    try {
      await onFillAndStartWithBots();
    } catch (err) {
      setStartError(
        err instanceof Error ? err.message : "تعذر الإكمال بالبوتات وبدء المباراة."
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
            <span className="text-xs font-extrabold text-[var(--theme-accent-ink)]">
              كود الغرفة السحابية
            </span>
            <div className="mt-1 flex items-center gap-3">
              <span className="font-mono text-3xl font-black tracking-[0.22em] text-[var(--theme-ink)]">
                {room.code}
              </span>
              <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                متصل مباشر
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] px-3.5 py-2 text-xs font-extrabold text-[var(--theme-accent-ink)] transition hover:bg-[var(--theme-accent)] hover:text-[var(--theme-on-accent)]"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-3.5 py-2 text-xs font-extrabold text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-emerald-700" />
                  تم نسخ الرابط
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4 text-[var(--theme-primary)]" />
                  رابط الدعوة
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* In-Lobby Theme Selector */}
      <ThemeSwitcher variant="full" />

      {/* Players Roster */}
      <div className="pablo-card rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[var(--theme-ink)]">
            <Users className="h-5 w-5 text-[var(--theme-primary)]" />
            اللاعبون في الغرفة
          </h2>
          <span
            className={`rounded-full border px-3 py-0.5 text-xs font-extrabold ${
              players.length >= MIN_PLAYERS
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-amber-300 bg-amber-50 text-amber-900"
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
                  ? "border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)]"
                  : p.isBot
                    ? "border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)]/60"
                    : "border-[var(--theme-border)] bg-[var(--theme-surface-elevated)]"
              }`}
            >
              <div
                className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black text-white"
                style={{ backgroundColor: p.avatarColor }}
              >
                {p.isBot ? <Bot className="h-4 w-4" /> : p.name.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-extrabold text-[var(--theme-ink)]">
                    {p.name}
                  </span>
                  {p.isHost && (
                    <Crown className="h-3.5 w-3.5 shrink-0 text-[var(--theme-accent-ink)]" />
                  )}
                  {p.isBot && (
                    <span className="shrink-0 rounded-md border border-[var(--theme-accent-border)] bg-[var(--theme-surface)] px-1.5 py-0.5 text-[9px] font-black text-[var(--theme-accent-ink)]">
                      بوت
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-semibold text-[var(--theme-ink-muted)]">
                  {p.id === currentPlayerId
                    ? "أنت"
                    : p.isBot
                      ? "لاعب آلي (صامت)"
                      : p.isHost
                        ? "مضيف الغرفة"
                        : "جاهز للعب"}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Host Bot Auto-Fill Controls */}
        {isHost && (needsMoreForSix || botsCount > 0) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--theme-ink)]">
              <Bot className="h-4 w-4 shrink-0 text-[var(--theme-accent-ink)]" />
              <span>
                {needsMoreForSix
                  ? `يمكنك إكمال العدد إلى ${MIN_PLAYERS} لاعبين بإضافة ${MIN_PLAYERS - players.length} بوت تلقائياً`
                  : `يوجد ${botsCount} بوت حالياً في الغرفة`}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {needsMoreForSix && (
                <button
                  type="button"
                  disabled={botBusy || starting}
                  onClick={() => void handleFillBots()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--theme-accent)] px-3.5 py-2 text-xs font-black text-[var(--theme-on-accent)] shadow-xs transition hover:bg-[var(--theme-accent-hover)] disabled:opacity-50"
                >
                  <Bot className="h-3.5 w-3.5" />
                  {botBusy ? "جاري الإضافة..." : "إكمال العدد ببوتات إلى 6"}
                </button>
              )}

              {botsCount > 0 && (
                <button
                  type="button"
                  disabled={botBusy || starting}
                  onClick={() => void handleRemoveBots()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-extrabold text-rose-800 transition hover:bg-rose-100 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  إزالة البوتات
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Host Customization Panel */}
      <div className="pablo-card rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[var(--theme-ink)]">
            <Settings2 className="h-5 w-5 text-[var(--theme-primary)]" />
            إعدادات المباراة والأدوار
          </h2>
          {!isHost && (
            <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--theme-ink-muted)]">
              يتحكم بها المضيف فقط
            </span>
          )}
        </div>

        {/* Discussion Timer */}
        <div className="mb-5 rounded-2xl border border-[var(--theme-day-border)] bg-[var(--theme-day-soft)] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-extrabold text-[var(--theme-ink)]">
              <Clock className="h-4 w-4 text-[var(--theme-day)]" />
              مؤقت الحوار والمناقشة
            </span>
            <span className="rounded-lg border border-[var(--theme-day-border)] bg-[var(--theme-surface)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--theme-day-ink)]">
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
                      ? "border-[var(--theme-day)] bg-[var(--theme-day)] text-white shadow-xs"
                      : "border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)] hover:border-[var(--theme-day)]"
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
                className="w-28 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-1.5 text-xs font-bold text-[var(--theme-ink)] focus:border-[var(--theme-day)] focus:outline-none"
                aria-label="مدة مخصصة بالثواني"
              />
              <button
                type="button"
                onClick={handleCustomTimerApply}
                className="rounded-xl border border-[var(--theme-day-border)] bg-[var(--theme-surface)] px-3 py-1.5 text-xs font-extrabold text-[var(--theme-day-ink)] transition hover:bg-[var(--theme-day)] hover:text-white"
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
              <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-extrabold text-amber-900">
                <Shield className="h-4 w-4 shrink-0 text-amber-700" />
                <span>{validationError}</span>
              </div>
            )}
            {startError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                {startError}
              </div>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleStart}
                disabled={Boolean(validationError) || starting || botBusy}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--theme-primary)] px-6 py-3.5 text-base font-black text-[var(--theme-on-primary)] shadow-md transition hover:bg-[var(--theme-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Play className="h-5 w-5 fill-current" />
                {starting
                  ? "جاري توزيع الأدوار وبدء الليل..."
                  : "ابدأ مباراة بابلو"}
              </button>

              {needsMoreForSix && (
                <button
                  type="button"
                  onClick={() => void handleStartWithBots()}
                  disabled={starting || botBusy}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent)] px-5 py-3.5 text-sm font-black text-[var(--theme-on-accent)] shadow-md transition hover:bg-[var(--theme-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Bot className="h-5 w-5" />
                  <span>{starting ? "جاري التحضير..." : "بدء بالبوتات"}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="py-2 text-center text-sm font-extrabold text-[var(--theme-accent-ink)]">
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
      ? "bg-emerald-600"
      : accent === "sky"
        ? "bg-sky-600"
        : accent === "crimson"
          ? "bg-[var(--theme-primary)]"
          : "bg-[var(--theme-accent)]";

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] px-4 py-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-extrabold text-[var(--theme-ink)]">
            {title}
          </span>
          {badge && (
            <span className="rounded-full border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--theme-primary-ink)]">
              {badge}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-[var(--theme-ink-muted)]">
          {description}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition ${
          checked ? trackOn : "bg-slate-300"
        } disabled:cursor-not-allowed disabled:opacity-60`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "-translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}
