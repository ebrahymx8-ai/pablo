"use client";

import React from "react";
import { Lock, MessageSquare, Mic, MicOff } from "lucide-react";

interface ControlBarProps {
  micAllowed: boolean;
  lockReasonAr: string | null;
  isMicEnabled: boolean;
  unreadCount: number;
  onToggleMic: () => void;
  onToggleChat: () => void;
}

export function ControlBar({
  micAllowed,
  lockReasonAr,
  isMicEnabled,
  unreadCount,
  onToggleMic,
  onToggleChat,
}: ControlBarProps) {
  return (
    <div
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--theme-border)] px-3 pt-2 pb-3 shadow-[0_-6px_24px_rgba(15,23,42,0.06)] backdrop-blur-md"
      style={{ backgroundColor: "var(--theme-header-bg)" }}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
        {!micAllowed && lockReasonAr && (
          <div className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] px-3 py-1 text-center text-[11px] font-extrabold text-[var(--theme-primary-ink)]">
            <Lock className="h-3 w-3 shrink-0" />
            <span className="truncate">{lockReasonAr}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          {/* Mic Button */}
          <button
            type="button"
            onClick={onToggleMic}
            disabled={!micAllowed}
            className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-extrabold transition ${
              !micAllowed
                ? "cursor-not-allowed border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] text-[var(--theme-primary-ink)] opacity-85"
                : isMicEnabled
                  ? "border-[var(--theme-day-border)] bg-[var(--theme-day)] text-white shadow-sm hover:brightness-105"
                  : "border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)] hover:border-[var(--theme-primary)]"
            }`}
          >
            {!micAllowed ? (
              <>
                <Lock className="h-4 w-4" />
                <span>المايك مقفل</span>
              </>
            ) : isMicEnabled ? (
              <>
                <Mic className="h-4 w-4" />
                <span>المايك يعمل</span>
              </>
            ) : (
              <>
                <MicOff className="h-4 w-4" />
                <span>المايك مكتوم</span>
              </>
            )}
          </button>

          {/* Chat Drawer Button */}
          <button
            type="button"
            onClick={onToggleChat}
            className="relative flex items-center justify-center gap-2 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-2.5 text-xs font-extrabold text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)]"
          >
            <MessageSquare className="h-4 w-4 text-[var(--theme-primary)]" />
            <span>الشات</span>
            {unreadCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--theme-primary)] px-1.5 text-[10px] font-black text-[var(--theme-on-primary)] shadow">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
