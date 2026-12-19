"use client";

import React, { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  DoorOpen,
  PlusCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { PabloLogo } from "@/components/PabloLogo";
import { RoleGuideContent, RoleGuideModal } from "@/components/RoleGuideModal";
import { useTheme } from "@/components/ThemeProvider";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { isFirebaseConfigured, resolvePlayerIdentity } from "@/lib/firebase";
import { normalizeRoomCode } from "@/lib/gameLogic";
import { createRoom, joinRoom } from "@/lib/gameService";
import {
  loadPlayerSession,
  updateSessionNameAndRoom,
} from "@/lib/session";

export function HomeClient() {
  const router = useRouter();
  const { theme } = useTheme();
  const [mode, setMode] = useState<"create" | "join">("create");
  const [displayName, setDisplayName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [lastRoomCode, setLastRoomCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const session = loadPlayerSession();
      if (session?.displayName) {
        setDisplayName(session.displayName);
      }
      if (session?.lastRoomCode) {
        setLastRoomCode(session.lastRoomCode);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!isFirebaseConfigured) {
      setError(
        "لم يتم إعداد متغيرات Firebase بعد. انسخ .env.local.example إلى .env.local وأضف مفاتيح مشروعك."
      );
      return;
    }

    const trimmedName = displayName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 20) {
      setError("يرجى إدخال اسم بين حرفين و20 حرفاً.");
      return;
    }

    setSubmitting(true);
    try {
      const playerId = await resolvePlayerIdentity();
      if (mode === "create") {
        const code = await createRoom(playerId, trimmedName, theme);
        updateSessionNameAndRoom(playerId, trimmedName, code);
        router.push(`/room/${code}`);
      } else {
        const normalized = normalizeRoomCode(roomCode);
        if (normalized.length < 4) {
          setError("يرجى إدخال كود الغرفة بشكل صحيح.");
          setSubmitting(false);
          return;
        }
        const code = await joinRoom(normalized, playerId, trimmedName);
        updateSessionNameAndRoom(playerId, trimmedName, code);
        router.push(`/room/${code}`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "حدث خطأ أثناء الاتصال بغرفة اللعبة."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="pablo-backdrop min-h-screen pb-16">
      <div className="mx-auto max-w-4xl px-4 pt-5 sm:px-6 sm:pt-8">
        {/* Top Bar with Guide (ThemeSwitcher is exclusively inside Create Room) */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <PabloLogo size="md" />
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-2 text-xs font-extrabold text-[var(--theme-ink)] shadow-xs transition hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary-ink)]"
          >
            <BookOpen className="h-4 w-4 text-[var(--theme-primary)]" />
            <span>دليل الأدوار والتعليمات</span>
          </button>
        </header>

        {/* Hero Section */}
        <section className="mt-8 text-center sm:mt-10">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] px-4 py-1.5 text-xs font-extrabold text-[var(--theme-accent-ink)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>متزامنة سحابياً • مكالمة صوتية وشات • 6+ لاعبين</span>
          </div>

          <div className="flex justify-center">
            <PabloLogo size="lg" />
          </div>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[var(--theme-ink-muted)] sm:text-base">
            من يختبئ خلف قناع البراءة، ومن هو{" "}
            <strong className="text-[var(--theme-primary-ink)]">بابلو</strong>{" "}
            الحقيقي؟ اجمع أصدقاءك في غرفة واحدة بالمكالمة الصوتية والشات،
            واكشفوا العصابة قبل أن تسيطر على المدينة.
          </p>
        </section>

        {/* Firebase Config Warning */}
        {!isFirebaseConfigured && (
          <div className="mx-auto mt-5 max-w-xl rounded-2xl border border-amber-300 bg-amber-50 p-4 text-right">
            <div className="flex items-start gap-2.5 text-xs leading-6 text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <strong className="block text-sm font-extrabold">
                  إعداد Firebase مطلوب للتشغيل المباشر
                </strong>
                أضف متغيرات{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px]">
                  NEXT_PUBLIC_FIREBASE_*
                </code>{" "}
                في ملف <code className="font-mono">.env.local</code> (راجع{" "}
                <code className="font-mono">.env.local.example</code>).
              </div>
            </div>
          </div>
        )}

        {/* Create / Join Card */}
        <section className="pablo-card mx-auto mt-6 max-w-xl rounded-3xl p-5 sm:p-7">
          {/* Mode Switcher */}
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode("create");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${
                mode === "create"
                  ? "bg-[var(--theme-primary)] text-[var(--theme-on-primary)] shadow-sm"
                  : "text-[var(--theme-ink-muted)] hover:text-[var(--theme-ink)]"
              }`}
            >
              <PlusCircle className="h-4 w-4" />
              إنشاء غرفة جديدة
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("join");
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition ${
                mode === "join"
                  ? "bg-[var(--theme-accent)] text-[var(--theme-on-accent)] shadow-sm"
                  : "text-[var(--theme-ink-muted)] hover:text-[var(--theme-ink)]"
              }`}
            >
              <DoorOpen className="h-4 w-4" />
              الانضمام بكود الغرفة
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="displayName"
                className="mb-1.5 block text-xs font-extrabold text-[var(--theme-ink)]"
              >
                اسمك في اللعبة
              </label>
              <input
                id="displayName"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={20}
                placeholder="مثال: أبو فهد، سارة، طارق..."
                className="w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-4 py-3 text-sm font-bold text-[var(--theme-ink)] placeholder:text-[var(--theme-ink-muted)]/60 focus:border-[var(--theme-primary)] focus:bg-[var(--theme-surface)] focus:outline-none"
                required
              />
            </div>

            {mode === "create" && (
              <div className="space-y-1.5">
                <ThemeSwitcher variant="full" />
                <p className="text-[11px] font-semibold text-[var(--theme-ink-muted)]">
                  يُحفظ الثيم المختار للغرفة ويظهر تلقائياً لجميع اللاعبين ولا
                  يمكن تغييره بعد الإنشاء.
                </p>
              </div>
            )}

            {mode === "join" && (
              <div>
                <label
                  htmlFor="roomCode"
                  className="mb-1.5 block text-xs font-extrabold text-[var(--theme-ink)]"
                >
                  كود الغرفة
                </label>
                <input
                  id="roomCode"
                  type="text"
                  value={roomCode}
                  onChange={(e) =>
                    setRoomCode(normalizeRoomCode(e.target.value))
                  }
                  maxLength={8}
                  placeholder="مثال: P7K9M2"
                  dir="ltr"
                  className="w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-4 py-3 text-center font-mono text-lg font-black tracking-[0.25em] text-[var(--theme-ink)] uppercase placeholder:tracking-normal placeholder:text-[var(--theme-ink-muted)]/60 focus:border-[var(--theme-primary)] focus:bg-[var(--theme-surface)] focus:outline-none"
                  required
                />
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base font-black shadow-md transition disabled:opacity-55 ${
                mode === "create"
                  ? "bg-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)]"
                  : "bg-[var(--theme-accent)] text-[var(--theme-on-accent)] hover:bg-[var(--theme-accent-hover)]"
              }`}
            >
              <span>
                {submitting
                  ? "جاري الاتصال بالسحابة..."
                  : mode === "create"
                    ? "إنشاء غرفة بابلو الآن"
                    : "دخول الغرفة"}
              </span>
              <ArrowLeft className="h-5 w-5" />
            </button>
          </form>

          {/* Quick Reconnect */}
          {lastRoomCode && (
            <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--theme-ink)]">
                <Users className="h-4 w-4 text-[var(--theme-accent-ink)]" />
                <span>
                  آخر غرفة لك:{" "}
                  <strong className="font-mono text-[var(--theme-accent-ink)]">
                    {lastRoomCode}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => router.push(`/room/${lastRoomCode}`)}
                className="rounded-lg border border-[var(--theme-accent-border)] bg-[var(--theme-surface)] px-3 py-1 text-xs font-extrabold text-[var(--theme-accent-ink)] transition hover:bg-[var(--theme-accent)] hover:text-[var(--theme-on-accent)]"
              >
                عودة للغرفة
              </button>
            </div>
          )}
        </section>

        {/* Divider */}
        <div className="pablo-gold-divider my-10" />

        {/* Home Page Accessible Role Guide & Instructions Section */}
        <section
          id="roles-guide"
          aria-labelledby="roles-guide-heading"
          className="pablo-card rounded-3xl p-5 sm:p-7"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                id="roles-guide-heading"
                className="text-xl font-black text-[var(--theme-ink)]"
              >
                دليل الأدوار والتعليمات
              </h2>
              <p className="mt-0.5 text-xs text-[var(--theme-ink-muted)]">
                تعرّف على كل دور وقدرته وقوانين اللعب قبل دخول الغرفة
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-3.5 py-2 text-xs font-bold text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary-ink)]"
            >
              فتح في نافذة مستقلة
            </button>
          </div>

          <RoleGuideContent />
        </section>
      </div>

      <RoleGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
