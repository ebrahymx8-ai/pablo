"use client";

import React from "react";
import {
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Video,
  VideoOff,
} from "lucide-react";

interface ControlBarProps {
  micAllowed: boolean;
  lockReasonAr: string | null;
  isMicEnabled: boolean;
  isCameraEnabled: boolean;
  unreadCount: number;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onToggleChat: () => void;
}

export function ControlBar({
  micAllowed,
  lockReasonAr,
  isMicEnabled,
  isCameraEnabled,
  unreadCount,
  onToggleMic,
  onToggleCamera,
  onToggleChat,
}: ControlBarProps) {
  return (
    <div className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#C9A24B]/20 bg-[#0E1318]/95 px-3 pt-2 pb-3 backdrop-blur-md">
      <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
        {!micAllowed && lockReasonAr && (
          <div className="flex items-center justify-center gap-1.5 rounded-lg bg-[#8B1E24]/25 px-3 py-1 text-center text-[11px] font-bold text-[#FCA5A5]">
            <Lock className="h-3 w-3 shrink-0" />
            <span className="truncate">{lockReasonAr}</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {/* Mic Button */}
          <button
            type="button"
            onClick={onToggleMic}
            disabled={!micAllowed}
            className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-extrabold transition ${
              !micAllowed
                ? "cursor-not-allowed border-[#8B1E24]/50 bg-[#8B1E24]/20 text-[#FCA5A5]/80"
                : isMicEnabled
                  ? "border-teal-500/60 bg-teal-950/60 text-teal-200 hover:bg-teal-900/70"
                  : "border-slate-700 bg-[#17202A] text-[#F4EFE6]/85 hover:border-[#C9A24B]/50"
            }`}
          >
            {!micAllowed ? (
              <>
                <Lock className="h-4 w-4" />
                <span>مقفل</span>
              </>
            ) : isMicEnabled ? (
              <>
                <Mic className="h-4 w-4" />
                <span>المايك يعمل</span>
              </>
            ) : (
              <>
                <MicOff className="h-4 w-4" />
                <span>مكتوم</span>
              </>
            )}
          </button>

          {/* Camera Button */}
          <button
            type="button"
            onClick={onToggleCamera}
            className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-extrabold transition ${
              isCameraEnabled
                ? "border-[#C9A24B]/60 bg-[#C9A24B]/20 text-[#F3D993] hover:bg-[#C9A24B]/30"
                : "border-slate-700 bg-[#17202A] text-[#F4EFE6]/85 hover:border-[#C9A24B]/50"
            }`}
          >
            {isCameraEnabled ? (
              <>
                <Video className="h-4 w-4" />
                <span>الكاميرا تعمل</span>
              </>
            ) : (
              <>
                <VideoOff className="h-4 w-4" />
                <span>الكاميرا مغلقة</span>
              </>
            )}
          </button>

          {/* Chat Drawer Button */}
          <button
            type="button"
            onClick={onToggleChat}
            className="relative flex items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-[#17202A] px-3 py-2.5 text-xs font-extrabold text-[#F4EFE6] transition hover:border-[#C9A24B]/60"
          >
            <MessageSquare className="h-4 w-4 text-[#E6C775]" />
            <span>الشات</span>
            {unreadCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B91C1C] px-1.5 text-[10px] font-black text-[#F4EFE6] shadow">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
