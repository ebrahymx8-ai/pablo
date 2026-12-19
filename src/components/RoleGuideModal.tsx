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
        <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-[#E6C775]">
          <BookOpen className="h-4 w-4" />
          الأدوار السرية وقدراتها
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {ROLE_ORDER.map((roleId) => {
            const def = ROLE_DEFINITIONS[roleId];
            return (
              <div
                key={roleId}
                className={`rounded-2xl border bg-[#131A22]/90 p-4 transition-colors ${def.borderAccentClass}`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-xl border ${def.badgeColorClass}`}
                    >
                      <RoleIcon role={roleId} className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-base font-extrabold text-[#F4EFE6]">
                        {def.nameAr}
                      </div>
                      <div className="text-xs text-[#F4EFE6]/60">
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
                <p className="text-xs leading-6 text-[#F4EFE6]/85">
                  {def.fullDescriptionAr}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Game Loop & Rules */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-700/70 bg-[#131A22]/85 p-4">
          <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-teal-300">
            <Vote className="h-4 w-4" />
            مراحل اللعب والتصويت
          </h4>
          <ul className="space-y-1.5 text-xs leading-6 text-[#F4EFE6]/80">
            <li>
              <strong className="text-[#F4EFE6]">1. الليل:</strong> ينفّذ
              أصحاب القدرات أوامرهم سراً بترتيب حاسم (المحقق ثم الطبيبة ثم بابلو
              ثم الذراع اليمين ثم تبديل المحتال في نهاية الليل).
            </li>
            <li>
              <strong className="text-[#F4EFE6]">2. حوار النهار:</strong> تُعلن
              نتائج الليل واسم اللاعب المُسكَت، ويفتح المايك والشات للأحياء فقط
              حتى ينتهي المؤقت.
            </li>
            <li>
              <strong className="text-[#F4EFE6]">3. التصويت:</strong> يصوّت
              جميع الأحياء (بمن فيهم المُسكَت) على مشتبه به أو خيار{" "}
              <strong className="text-[#E6C775]">«تسكيب»</strong>. عند التعادل
              أو فوز التسكيب لا يُقصى أحد.
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[#8B1E24]/50 bg-[#1A1216]/80 p-4">
          <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#FCA5A5]">
            <Skull className="h-4 w-4" />
            شروط الفوز وقوانين المايك
          </h4>
          <ul className="space-y-1.5 text-xs leading-6 text-[#F4EFE6]/80">
            <li>
              <strong className="text-emerald-300">فوز أهل المدينة:</strong> عند
              إقصاء جميع أفراد عصابة بابلو (كل قادة بابلو + الذراع اليمين).
            </li>
            <li>
              <strong className="text-[#FCA5A5]">فوز عصابة بابلو:</strong>{" "}
              عندما يصبح عدد أفراد العصابة الأحياء مساوياً أو أكبر من بقية
              الأحياء.
            </li>
            <li>
              <strong className="text-[#E6C775]">قفل المايك والشات:</strong>{" "}
              مفتوحان في اللوبي وحوار النهار فقط، ويُغلقان تلقائياً في الليل
              والتصويت وللمُسكَت والمُقصى.
            </li>
          </ul>
        </div>
      </div>

      {/* Privacy Tip */}
      <div className="flex items-center gap-3 rounded-xl border border-[#C9A24B]/30 bg-[#C9A24B]/10 px-4 py-3 text-xs text-[#F4EFE6]/90">
        <Eye className="h-4 w-4 shrink-0 text-[#E6C775]" />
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="دليل الأدوار والتعليمات"
      onClick={onClose}
    >
      <div
        className="pablo-card relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#C9A24B]/20 px-5 py-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#F4EFE6]">
              دليل الأدوار والتعليمات
            </h2>
            <p className="text-xs text-[#F4EFE6]/65">
              كل ما تحتاج معرفته للعب «بابلو» باحتراف
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-[#131A22] text-[#F4EFE6]/80 transition hover:border-[#C9A24B]/60 hover:text-[#F4EFE6]"
            aria-label="إغلاق الدليل"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          <RoleGuideContent />
        </div>

        <div className="border-t border-slate-800 bg-[#11171E] px-5 py-3 text-left">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#C9A24B] px-5 py-2 text-sm font-bold text-[#0E1318] transition hover:bg-[#E6C775]"
          >
            فهمت، لنبدأ!
          </button>
        </div>
      </div>
    </div>
  );
}
