"use client";

import React, { FormEvent, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  VolumeX,
  X,
} from "lucide-react";
import { ChatMessage } from "@/types/game";

interface ChatDrawerProps {
  open: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  currentPlayerId: string | null;
  chatAllowed: boolean;
  lockReasonAr: string | null;
  onSendMessage: (text: string) => Promise<void>;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString("ar-EG", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function ChatDrawer({
  open,
  onClose,
  messages,
  currentPlayerId,
  chatAllowed,
  lockReasonAr,
  onSendMessage,
}: ChatDrawerProps) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, messages.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatAllowed || !draft.trim() || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await onSendMessage(draft);
      setDraft("");
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : "تعذر إرسال الرسالة الآن."
      );
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="دردشة الغرفة"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-r border-[#C9A24B]/25 bg-[#0E1318] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#131A22] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="h-5 w-5 text-[#E6C775]" />
            <div>
              <h2 className="text-sm font-extrabold text-[#F4EFE6]">
                محادثة المدينة
              </h2>
              <p className="text-[11px] text-[#F4EFE6]/60">
                {chatAllowed
                  ? "الشات مفتوح الآن"
                  : "الشات مغلق حالياً"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-[#0E1318] text-[#F4EFE6]/80 transition hover:border-[#C9A24B]/60"
            aria-label="إغلاق الشات"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#F4EFE6]/50">
              لا توجد رسائل بعد.
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.type !== "chat") {
                const styleMap = {
                  system:
                    "border-slate-700/70 bg-[#16202B] text-[#F4EFE6]/85",
                  alert_danger:
                    "border-[#B91C1C]/55 bg-[#8B1E24]/25 text-[#FECACA]",
                  alert_success:
                    "border-emerald-500/50 bg-emerald-950/50 text-emerald-200",
                  alert_gold:
                    "border-[#C9A24B]/50 bg-[#C9A24B]/15 text-[#F3D993]",
                  alert_silence:
                    "border-amber-500/60 bg-amber-950/50 text-amber-200",
                };
                return (
                  <div
                    key={msg.id}
                    className={`rounded-xl border px-3 py-2.5 text-xs leading-6 ${styleMap[msg.type]}`}
                  >
                    <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] font-bold opacity-80">
                      <span className="inline-flex items-center gap-1">
                        {msg.type === "alert_danger" && (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        {msg.type === "alert_success" && (
                          <ShieldCheck className="h-3 w-3" />
                        )}
                        {msg.type === "alert_gold" && (
                          <Sparkles className="h-3 w-3" />
                        )}
                        {msg.type === "alert_silence" && (
                          <VolumeX className="h-3 w-3" />
                        )}
                        إعلان النظام
                      </span>
                      <span>{formatTime(msg.createdAt)}</span>
                    </div>
                    <p className="font-semibold">{msg.text}</p>
                  </div>
                );
              }

              const isMine = msg.senderId === currentPlayerId;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isMine ? "items-start" : "items-end"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl border px-3.5 py-2.5 ${
                      isMine
                        ? "rounded-tr-sm border-[#C9A24B]/40 bg-[#C9A24B]/15 text-[#F4EFE6]"
                        : "rounded-tl-sm border-slate-700/80 bg-[#17202A] text-[#F4EFE6]"
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between gap-3 text-[10px]">
                      <span className="font-extrabold text-[#E6C775]">
                        {isMine ? "أنت" : msg.senderName}
                      </span>
                      <span className="text-[#F4EFE6]/45">
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>
                    <p className="break-words text-sm leading-6">{msg.text}</p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input / Strict Lock Footer */}
        <div className="border-t border-slate-800 bg-[#131A22] p-3">
          {!chatAllowed ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#B91C1C]/45 bg-[#8B1E24]/20 px-3.5 py-3 text-xs font-bold text-[#FCA5A5]">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {lockReasonAr ?? "المايك والشات مغلقان خارج وقت الحوار"}
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-1.5">
              {sendError && (
                <p className="text-xs font-semibold text-rose-400">
                  {sendError}
                </p>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={400}
                  placeholder="اكتب رسالتك هنا..."
                  className="flex-1 rounded-xl border border-slate-700 bg-[#0E1318] px-3.5 py-2.5 text-sm text-[#F4EFE6] placeholder:text-[#F4EFE6]/40 focus:border-[#C9A24B] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C9A24B] text-[#0E1318] transition hover:bg-[#E6C775] disabled:cursor-not-allowed disabled:opacity-45"
                  aria-label="إرسال"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
}
