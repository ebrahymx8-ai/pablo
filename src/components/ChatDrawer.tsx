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
import { useTheme } from "@/components/ThemeProvider";
import { localizeSystemTextForTheme } from "@/lib/roles";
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
  const { theme } = useTheme();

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
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="دردشة الغرفة"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-r border-[var(--theme-border)] bg-[var(--theme-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="h-5 w-5 text-[var(--theme-primary)]" />
            <div>
              <h2 className="text-sm font-extrabold text-[var(--theme-ink)]">
                محادثة المدينة
              </h2>
              <p className="text-[11px] font-semibold text-[var(--theme-ink-muted)]">
                {chatAllowed ? "الشات مفتوح الآن" : "الشات مغلق حالياً"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)]"
            aria-label="إغلاق الشات"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--theme-ink-muted)]">
              لا توجد رسائل بعد.
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.type !== "chat") {
                const styleMap = {
                  system:
                    "border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)]",
                  alert_danger:
                    "border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] text-[var(--theme-primary-ink)]",
                  alert_success:
                    "border-emerald-300 bg-emerald-50 text-emerald-900",
                  alert_gold:
                    "border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)]",
                  alert_silence:
                    "border-amber-300 bg-amber-50 text-amber-900",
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
                    <p className="font-bold">
                      {localizeSystemTextForTheme(msg.text, theme)}
                    </p>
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
                    className={`max-w-[85%] rounded-2xl border px-3.5 py-2.5 shadow-xs ${
                      isMine
                        ? "rounded-tr-sm border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] text-[var(--theme-ink)]"
                        : "rounded-tl-sm border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-ink)]"
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between gap-3 text-[10px]">
                      <span className="font-extrabold text-[var(--theme-primary-ink)]">
                        {isMine ? "أنت" : msg.senderName}
                      </span>
                      <span className="text-[var(--theme-ink-muted)]">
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
        <div className="border-t border-[var(--theme-border)] bg-[var(--theme-surface)] p-3">
          {!chatAllowed ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--theme-primary-border)] bg-[var(--theme-primary-soft)] px-3.5 py-3 text-xs font-extrabold text-[var(--theme-primary-ink)]">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {lockReasonAr ?? "المايك والشات مغلقان خارج وقت الحوار"}
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-1.5">
              {sendError && (
                <p className="text-xs font-semibold text-rose-700">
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
                  className="flex-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--theme-ink)] placeholder:text-[var(--theme-ink-muted)]/70 focus:border-[var(--theme-primary)] focus:bg-[var(--theme-surface)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary)] text-[var(--theme-on-primary)] transition hover:bg-[var(--theme-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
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
