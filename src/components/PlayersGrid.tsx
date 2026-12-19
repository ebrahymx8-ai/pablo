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
import { Player } from "@/types/game";

interface PlayerVoiceCardProps {
  player: Player;
  stream: MediaStream | null;
  isLocal: boolean;
  isSpeaking: boolean;
  isSilenced: boolean;
  isCompact: boolean;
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
      className={`relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border bg-gradient-to-br from-[#19232F] to-[#11171F] p-2.5 transition-all duration-200 ${
        isCompact ? "h-28 w-28 shrink-0 sm:h-30 sm:w-30" : "min-h-28 w-full"
      } ${
        activeSpeaking
          ? "speaking-ring border-[#C9A24B]"
          : !player.isAlive
            ? "border-slate-800 opacity-60 grayscale"
            : isSilenced
              ? "border-amber-500/70"
              : "border-slate-700/70"
      }`}
    >
      {/* Hidden audio element for remote WebRTC voice stream */}
      {!isLocal && <audio ref={audioRef} autoPlay playsInline />}

      {/* Top status badges */}
      <div className="flex w-full items-start justify-between gap-1">
        <div className="flex flex-wrap gap-1">
          {player.isHost && (
            <span
              className="flex h-5 w-5 items-center justify-center rounded-md bg-[#C9A24B]/90 text-[#0E1318] shadow"
              title="مضيف الغرفة"
            >
              <Crown className="h-3 w-3" />
            </span>
          )}
          {!player.isAlive ? (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#8B1E24]/90 px-1.5 py-0.5 text-[10px] font-bold text-[#F4EFE6]">
              <Skull className="h-2.5 w-2.5" />
              مُقصى
            </span>
          ) : isSilenced ? (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-600/95 px-1.5 py-0.5 text-[10px] font-bold text-[#0E1318]">
              <MicOff className="h-2.5 w-2.5" />
              مُسكَت
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-950/75 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              حي
            </span>
          )}
        </div>

        {activeSpeaking && (
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-500/90 text-[#0E1318]"
            title="يتحدث الآن"
          >
            <Volume2 className="h-3 w-3" />
          </span>
        )}
      </div>

      {/* Avatar */}
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-sm font-black text-[#F4EFE6] shadow-inner transition-transform ${
          activeSpeaking
            ? "scale-105 border-[#E6C775]"
            : "border-[#F4EFE6]/20"
        }`}
        style={{ backgroundColor: player.avatarColor }}
      >
        {getInitials(player.name)}
      </div>

      {/* Nameplate */}
      <div className="flex w-full items-center justify-center gap-1">
        <span className="truncate text-[11px] font-bold text-[#F4EFE6]">
          {player.name}
          {isLocal ? " (أنت)" : ""}
        </span>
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
}

export function PlayersGrid({
  players,
  localPlayerId,
  remoteStreams,
  speakingPeers,
  silencedPlayerId,
}: PlayersGridProps) {
  const [viewMode, setViewMode] = useState<"strip" | "grid">("strip");
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section className="rounded-2xl border border-slate-700/60 bg-[#131A22]/90 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Headphones className="h-3.5 w-3.5 text-[#E6C775]" />
          <h3 className="text-xs font-extrabold text-[#F4EFE6]/90">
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
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0E1318] px-2 py-1 text-[11px] font-bold text-[#F4EFE6]/80 transition hover:border-[#C9A24B]/50 hover:text-[#E6C775]"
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
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0E1318] px-2 py-1 text-[11px] font-bold text-[#F4EFE6]/80 transition hover:border-[#C9A24B]/50"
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
            return (
              <PlayerVoiceCard
                key={player.id}
                player={player}
                stream={stream}
                isLocal={isLocal}
                isSpeaking={Boolean(speakingPeers[player.id])}
                isSilenced={silencedPlayerId === player.id}
                isCompact={viewMode === "strip"}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
