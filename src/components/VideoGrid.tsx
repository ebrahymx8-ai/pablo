"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Crown,
  LayoutGrid,
  MicOff,
  Rows3,
  Skull,
  Volume2,
} from "lucide-react";
import { Player } from "@/types/game";

interface VideoTileProps {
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

function VideoTile({
  player,
  stream,
  isLocal,
  isSpeaking,
  isSilenced,
  isCompact,
}: VideoTileProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const hasLiveVideo = Boolean(
    stream &&
      stream
        .getVideoTracks()
        .some((track) => track.readyState === "live" && track.enabled)
  );

  useEffect(() => {
    if (videoRef.current && hasLiveVideo && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream, hasLiveVideo]);

  useEffect(() => {
    if (!isLocal && audioRef.current && stream) {
      audioRef.current.srcObject = stream;
    }
  }, [isLocal, stream]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-[#131A22] transition-all duration-200 ${
        isCompact ? "h-28 w-28 shrink-0 sm:h-32 sm:w-32" : "aspect-[4/3] w-full"
      } ${
        isSpeaking && player.isAlive && !isSilenced
          ? "speaking-ring border-[#C9A24B]"
          : !player.isAlive
            ? "border-slate-800 opacity-60 grayscale"
            : isSilenced
              ? "border-amber-500/70"
              : "border-slate-700/70"
      }`}
    >
      {/* Always keep remote audio playing even if camera is off */}
      {!isLocal && <audio ref={audioRef} autoPlay playsInline />}

      {hasLiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`h-full w-full object-cover ${isLocal ? "scale-x-[-1]" : ""}`}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1A2430] to-[#0E1318]">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#F4EFE6]/20 text-sm font-black text-[#F4EFE6] shadow-inner"
            style={{ backgroundColor: player.avatarColor }}
          >
            {getInitials(player.name)}
          </div>
        </div>
      )}

      {/* Top status badges */}
      <div className="absolute top-1.5 right-1.5 left-1.5 flex items-start justify-between gap-1">
        <div className="flex flex-wrap gap-1">
          {player.isHost && (
            <span
              className="flex h-5 w-5 items-center justify-center rounded-md bg-[#C9A24B]/90 text-[#0E1318] shadow"
              title="مضيف الغرفة"
            >
              <Crown className="h-3 w-3" />
            </span>
          )}
          {!player.isAlive && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#8B1E24]/90 px-1.5 py-0.5 text-[10px] font-bold text-[#F4EFE6]">
              <Skull className="h-2.5 w-2.5" />
              مُقصى
            </span>
          )}
          {player.isAlive && isSilenced && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-600/95 px-1.5 py-0.5 text-[10px] font-bold text-[#0E1318]">
              <MicOff className="h-2.5 w-2.5" />
              مُسكَت
            </span>
          )}
        </div>

        {isSpeaking && player.isAlive && !isSilenced && (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-500/90 text-[#0E1318]">
            <Volume2 className="h-3 w-3" />
          </span>
        )}
      </div>

      {/* Bottom Nameplate */}
      <div className="absolute right-0 bottom-0 left-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-2 pt-4 pb-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-[11px] font-bold text-[#F4EFE6]">
            {player.name}
            {isLocal ? " (أنت)" : ""}
          </span>
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              !player.isAlive
                ? "bg-rose-500"
                : player.isConnected
                  ? "bg-emerald-400"
                  : "bg-slate-500"
            }`}
          />
        </div>
      </div>
    </div>
  );
}

interface VideoGridProps {
  players: Player[];
  localPlayerId: string | null;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  speakingPeers: Record<string, boolean>;
  silencedPlayerId: string | null;
}

export function VideoGrid({
  players,
  localPlayerId,
  localStream,
  remoteStreams,
  speakingPeers,
  silencedPlayerId,
}: VideoGridProps) {
  const [viewMode, setViewMode] = useState<"strip" | "grid">("strip");
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section className="rounded-2xl border border-slate-700/60 bg-[#131A22]/90 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <h3 className="text-xs font-extrabold text-[#F4EFE6]/90">
            مكالمة الغرفة ({players.length})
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
            const stream = isLocal
              ? localStream
              : (remoteStreams[player.id] ?? null);
            return (
              <VideoTile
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
