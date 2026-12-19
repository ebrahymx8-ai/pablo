"use client";

import React from "react";
import {
  BookOpen,
  Crown,
  Eye,
  HeartPulse,
  MicOff,
  Search,
  Shuffle,
  Skull,
  Users,
  Vote,
  X,
} from "lucide-react";
import { ROLE_DEFINITIONS, ROLE_ORDER } from "@/lib/roles";
import { RoleId } from "@/types/game";

export function RoleIcon({
  role,
  className = "h-5 w-5",
}: {
  role: RoleId;
  className?: string;
}) {
  switch (role) {
    case "pablo":
      return <Crown className={className} />;
    case "right_hand":
      return <MicOff className={className} />;
    case "doctor":
      return <HeartPulse className={className} />;
    case "detective":
      return <Search className={className} />;
    case "con_artist":
      return <Shuffle className={className} />;
    case "citizen":
      return <Users className={className} />;
  }
}

export function RoleGuideContent() {
  return (
    <div className="space-y-6 text-right">
      {/* Roles Grid */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 text-base font-extrabold text-[var(--theme-primary-ink)]">
          <BookOpen className="h-4 w-4" />
          الأدوار السرية وقدراتها
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {ROLE_ORDER.map((roleId) => {
            const def = ROLE_DEFINITIONS[roleId];
            return (
              <div
                key={roleId}
                className={`rounded-2xl border bg-[var(--theme-surface-elevated)] p-4 transition-colors ${def.borderAccentClass}`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border ${def.badgeColorClass}`}
                    >
                      <RoleIcon role={roleId} className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-base font-extrabold text-[var(--theme-ink)]">
                        {def.nameAr}
                      </div>
                      <div className="text-xs text-[var(--theme-ink-muted)]">
                        {def.subtitleAr}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${def.badgeColorClass}`}
                  >
                    {def.teamLabelAr}
                  </span>
                </div>
                <p className="text-xs leading-6 text-[var(--theme-ink-muted)]">
                  {def.fullDescriptionAr}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Game Loop & Rules */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--theme-day-border)] bg-[var(--theme-day-soft)] p-4">
          <h4 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-[var(--theme-day-ink)]">
            <Vote className="h-4 w-4" />
            مراحل اللعب والتصويت
          </h4>
          <ul className="space-y-1.5 text-xs leading-6 text-[var(--theme-ink)]">
            <li>
              <strong>1. الليل:</strong> ينفّذ أصحاب القدرات أوامرهم سراً بترتيب
              حاسم (المحقق ثم الطبيبة ثم بابلو ثم الذراع اليمين ثم تبديل المحتال
              في نهاية الليل).
            </li>
            <li>
              <strong>2. حوار النهار:</strong> تُعلن نتائج الليل واسم اللاعب
              المُسكَت، ويفتح المايك والشات للأحياء فقط حتى ينتهي المؤقت.
            </li>
            <li>
              <strong>3. التصويت:</strong> يصوّت جميع الأحياء (بمن فيهم
              المُسكَت) على مشتبه به أو خيار{" "}
              <strong className="text-[var(--theme-primary-ink)]">
                «تسكيب»
              </strong>
              . عند التعادل أو فوز التسكيب لا يُقصى أحد.
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] p-4">
          <h4 className="mb-2 flex items-center gap-2 text-sm font-extrabold text-[var(--theme-primary-ink)]">
            <Skull className="h-4 w-4" />
            شروط الفوز وقوانين المايك
          </h4>
          <ul className="space-y-1.5 text-xs leading-6 text-[var(--theme-ink)]">
            <li>
              <strong className="text-emerald-800">فوز أهل المدينة:</strong> عند
              إقصاء جميع أفراد عصابة بابلو (كل قادة بابلو + الذراع اليمين).
            </li>
            <li>
              <strong className="text-[var(--theme-primary-ink)]">
                فوز عصابة بابلو:
              </strong>{" "}
              عندما يصبح عدد أفراد العصابة الأحياء مساوياً أو أكبر من بقية
              الأحياء.
            </li>
            <li>
              <strong className="text-[var(--theme-accent-ink)]">
                قفل المايك والشات:
              </strong>{" "}
              مفتوحان في اللوبي وحوار النهار فقط، ويُغلقان تلقائياً في الليل
              والتصويت وللمُسكَت والمُقصى.
            </li>
          </ul>
        </div>
      </div>

      {/* Privacy Tip */}
      <div className="flex items-center gap-3 rounded-xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] px-4 py-3 text-xs font-semibold text-[var(--theme-ink)]">
        <Eye className="h-4 w-4 shrink-0 text-[var(--theme-accent-ink)]" />
        <span>
          أثناء الجولة، بطاقة دورك السري مخفية افتراضياً — اضغط عليها للكشف ثم
          أخفها فوراً حتى لا يراها من بجانبك.
        </span>
      </div>
    </div>
  );
}

interface RoleGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function RoleGuideModal({ open, onClose }: RoleGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="دليل الأدوار والتعليمات"
      onClick={onClose}
    >
      <div
        className="pablo-card relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] px-5 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-[var(--theme-ink)]">
              دليل الأدوار والتعليمات
            </h2>
            <p className="text-xs text-[var(--theme-ink-muted)]">
              كل ما تحتاج معرفته للعب «بابلو» باحتراف
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)]"
            aria-label="إغلاق الدليل"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          <RoleGuideContent />
        </div>

        <div className="border-t border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] px-5 py-3 text-left">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[var(--theme-primary)] px-5 py-2 text-sm font-bold text-[var(--theme-on-primary)] transition hover:bg-[var(--theme-primary-hover)]"
          >
            فهمت، لنبدأ!
          </button>
        </div>
      </div>
    </div>
  );
}
