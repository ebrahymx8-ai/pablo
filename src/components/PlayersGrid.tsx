"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Crown,
  Headphones,
  LayoutGrid,
  MicOff,
  Rows3,
  Skull,
  Volume2,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { getRoleDefinition } from "@/lib/roles";
import { Player, RoleId } from "@/types/game";

interface PlayerVoiceCardProps {
  player: Player;
  stream: MediaStream | null;
  isLocal: boolean;
  isSpeaking: boolean;
  isSilenced: boolean;
  isCompact: boolean;
  revealedRoleName?: string | null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`;
  }
  return name.trim().slice(0, 2);
}

function PlayerVoiceCard({
  player,
  stream,
  isLocal,
  isSpeaking,
  isSilenced,
  isCompact,
  revealedRoleName,
}: PlayerVoiceCardProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!isLocal && audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [isLocal, stream]);

  const activeSpeaking = isSpeaking && player.isAlive && !isSilenced;

  return (
    <div
      className={`relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border bg-[var(--theme-surface-elevated)] p-2.5 transition-all duration-200 ${
        isCompact ? "h-28 w-28 shrink-0 sm:h-30 sm:w-30" : "min-h-28 w-full"
      } ${
        activeSpeaking
          ? "speaking-ring border-[var(--theme-accent)]"
          : !player.isAlive
            ? "border-[var(--theme-border)] opacity-55 grayscale"
            : isSilenced
              ? "border-amber-400 bg-amber-50/70"
              : "border-[var(--theme-border)]"
      }`}
    >
      {/* Hidden audio element for remote WebRTC voice stream */}
      {!isLocal && <audio ref={audioRef} autoPlay playsInline />}

      {/* Top status badges */}
      <div className="flex w-full items-start justify-between gap-1">
        <div className="flex flex-wrap gap-1">
          {player.isHost && (
            <span
              className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--theme-accent)] text-[var(--theme-on-accent)] shadow-xs"
              title="مضيف الغرفة"
            >
              <Crown className="h-3 w-3" />
            </span>
          )}
          {!player.isAlive ? (
            <span className="inline-flex items-center gap-0.5 rounded-md border border-rose-300 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
              <Skull className="h-2.5 w-2.5" />
              مُقصى
            </span>
          ) : isSilenced ? (
            <span className="inline-flex items-center gap-0.5 rounded-md border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
              <MicOff className="h-2.5 w-2.5" />
              مُسكَت
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              حي
            </span>
          )}
        </div>

        {activeSpeaking && (
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--theme-day)] text-white"
            title="يتحدث الآن"
          >
            <Volume2 className="h-3 w-3" />
          </span>
        )}
      </div>

      {/* Avatar */}
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-sm font-black text-white shadow-sm transition-transform ${
          activeSpeaking
            ? "scale-105 border-[var(--theme-accent)]"
            : "border-white/80"
        }`}
        style={{ backgroundColor: player.avatarColor }}
      >
        {getInitials(player.name)}
      </div>

      {/* Nameplate */}
      <div className="flex w-full flex-col items-center justify-center">
        <span className="max-w-full truncate text-[11px] font-extrabold text-[var(--theme-ink)]">
          {player.name}
          {isLocal ? " (أنت)" : ""}
        </span>
        {revealedRoleName && (
          <span className="max-w-full truncate text-[9px] font-extrabold text-[var(--theme-primary-ink)]">
            {revealedRoleName}
          </span>
        )}
      </div>
    </div>
  );
}

interface PlayersGridProps {
  players: Player[];
  localPlayerId: string | null;
  remoteStreams: Record<string, MediaStream>;
  speakingPeers: Record<string, boolean>;
  silencedPlayerId: string | null;
  revealedRoles?: Record<string, RoleId>;
}

export function PlayersGrid({
  players,
  localPlayerId,
  remoteStreams,
  speakingPeers,
  silencedPlayerId,
  revealedRoles,
}: PlayersGridProps) {
  const [viewMode, setViewMode] = useState<"strip" | "grid">("strip");
  const [collapsed, setCollapsed] = useState(false);
  const { theme } = useTheme();

  return (
    <section className="pablo-card rounded-2xl p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Headphones className="h-3.5 w-3.5 text-[var(--theme-primary)]" />
          <h3 className="text-xs font-extrabold text-[var(--theme-ink)]">
            الغرفة الصوتية ({players.length})
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {!collapsed && (
            <button
              type="button"
              onClick={() =>
                setViewMode((m) => (m === "strip" ? "grid" : "strip"))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-2 py-1 text-[11px] font-bold text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary-ink)]"
            >
              {viewMode === "strip" ? (
                <>
                  <LayoutGrid className="h-3.5 w-3.5" />
                  شبكة
                </>
              ) : (
                <>
                  <Rows3 className="h-3.5 w-3.5" />
                  شريط
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-2 py-1 text-[11px] font-bold text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)]"
          >
            {collapsed ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                إظهار
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                طيّ
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div
          className={
            viewMode === "strip"
              ? "flex gap-2.5 overflow-x-auto pb-1.5"
              : "grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4"
          }
        >
          {players.map((player) => {
            const isLocal = player.id === localPlayerId;
            const stream = isLocal ? null : (remoteStreams[player.id] ?? null);
            const revealedId = revealedRoles?.[player.id];
            const revealedRoleName = revealedId
              ? getRoleDefinition(revealedId, theme).nameAr
              : null;
            return (
              <PlayerVoiceCard
                key={player.id}
                player={player}
                stream={stream}
                isLocal={isLocal}
                isSpeaking={Boolean(speakingPeers[player.id])}
                isSilenced={silencedPlayerId === player.id}
                isCompact={viewMode === "strip"}
                revealedRoleName={revealedRoleName}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
