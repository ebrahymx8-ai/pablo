"use client";

import React, {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  History,
  Loader2,
  LogOut,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { ChatDrawer } from "@/components/ChatDrawer";
import { ControlBar } from "@/components/ControlBar";
import { DayDiscussionView } from "@/components/DayDiscussionView";
import { GameEndedView } from "@/components/GameEndedView";
import { LobbyView } from "@/components/LobbyView";
import { NightPhaseView } from "@/components/NightPhaseView";
import { PabloLogo } from "@/components/PabloLogo";
import { RoleGuideModal } from "@/components/RoleGuideModal";
import { RoundHistoryDrawer } from "@/components/RoundHistoryDrawer";
import { SecretRoleCard } from "@/components/SecretRoleCard";
import { isValidTheme, useTheme } from "@/components/ThemeProvider";
import { PlayersGrid } from "@/components/PlayersGrid";
import { VotingPhaseView } from "@/components/VotingPhaseView";
import { useRoomState } from "@/hooks/useRoomState";
import { useWebRTC } from "@/hooks/useWebRTC";
import { resolvePlayerIdentity } from "@/lib/firebase";
import { normalizeRoomCode } from "@/lib/gameLogic";
import {
  playCountdownTickSound,
  playDawnSound,
  playEliminationSound,
  playNightStartSound,
  playSavedSound,
  playVotingEndSound,
} from "@/lib/themeSound";
import {
  joinRoom,
  leaveRoom,
  resetRoomToLobby,
  sendChatMessage,
  startGame,
  submitNightAction,
  submitVote,
  transitionDiscussionToVoting,
  updatePabloProposal,
  updateRoomSettings,
} from "@/lib/gameService";
import { canPlayerSpeakAndChat, PHASE_META } from "@/lib/roles";
import {
  loadPlayerSession,
  updateSessionNameAndRoom,
} from "@/lib/session";
import { NightActionType, RoomSettings } from "@/types/game";

export function RoomClient() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { theme, setRoomThemeOverride, sfxMuted, toggleSfxMuted } = useTheme();
  const roomCode = normalizeRoomCode(params?.code ?? "");

  const [playerId, setPlayerId] = useState<string | null>(null);
  const [identityReady, setIdentityReady] = useState(false);
  const [joinName, setJoinName] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [seenMsgCount, setSeenMsgCount] = useState(0);

  const prevPhaseKeyRef = useRef<string | null>(null);
  const lastVotingRoundSoundRef = useRef<number>(0);
  const lastCountdownTickKeyRef = useRef<string | null>(null);

  // Resolve Firebase Auth / localStorage player identity on mount
  useEffect(() => {
    let mounted = true;
    void resolvePlayerIdentity().then((id) => {
      if (!mounted) return;
      const existing = loadPlayerSession();
      if (existing?.displayName) {
        setJoinName(existing.displayName);
      }
      setPlayerId(id);
      setIdentityReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const {
    room,
    players,
    currentPlayer,
    assignment,
    messages,
    votes,
    myNightAction,
    gangNight,
    hostNightActionsCount,
    remainingSeconds,
    loading,
    error,
    phaseResolveError,
    isResolvingPhase,
    forceResolveNight,
    forceResolveVoting,
  } = useRoomState(roomCode, playerId);

  const isInRoom = Boolean(currentPlayer);
  const isHost = Boolean(room && playerId && room.hostId === playerId);

  // Sync room theme from Firestore for ALL players (Host + Guests) automatically; clear on leave/unmount
  const syncedRoomTheme = room?.theme ?? null;
  useEffect(() => {
    if (syncedRoomTheme && isValidTheme(syncedRoomTheme)) {
      setRoomThemeOverride(syncedRoomTheme);
    } else if (room) {
      setRoomThemeOverride("cartel-light");
    }
  }, [syncedRoomTheme, room, setRoomThemeOverride]);

  useEffect(() => {
    return () => {
      setRoomThemeOverride(null);
    };
  }, [setRoomThemeOverride]);

  // Strict Phase & Silence Lock calculation
  const commStatus = useMemo(() => {
    if (!room || !currentPlayer) {
      return { allowed: false, reasonAr: "جاري الاتصال بالغرفة..." };
    }
    return canPlayerSpeakAndChat(
      room.phase,
      currentPlayer.isAlive,
      room.silencedPlayerId === currentPlayer.id,
      theme
    );
  }, [room, currentPlayer, theme]);

  // Multi-party WebRTC Voice & Video mesh (only active once player is inside the room)
  const commEpochKey = `${room?.phase ?? "none"}_${room?.round ?? 0}_${commStatus.allowed ? "1" : "0"}`;
  const webrtc = useWebRTC({
    roomCode: isInRoom ? roomCode : "",
    localPlayerId: isInRoom ? playerId : null,
    players: isInRoom ? players : [],
    micAllowed: commStatus.allowed,
    commEpochKey,
  });

  // Derived unread chat messages count
  const unreadCount = chatOpen
    ? 0
    : Math.max(0, messages.length - seenMsgCount);

  const handleToggleChat = useCallback(() => {
    setChatOpen((prev) => {
      setSeenMsgCount(messages.length);
      return !prev;
    });
  }, [messages.length]);

  const handleCloseChat = useCallback(() => {
    setSeenMsgCount(messages.length);
    setChatOpen(false);
  }, [messages.length]);

  // Lightweight theme-aware event sounds on phase transitions
  const roomPhaseForSfx = room?.phase ?? null;
  const roomRoundForSfx = room?.round ?? 0;
  const lastVotingRoundForSfx = room?.lastVotingSummary?.round ?? 0;
  const lastNightSavedForSfx = room?.lastNightSummary?.doctorSaved ?? false;
  const lastNightElimForSfx = Boolean(
    room?.lastNightSummary?.eliminatedPlayerId
  );

  useEffect(() => {
    if (!isInRoom || !roomPhaseForSfx) return;

    const currentKey = `${roomPhaseForSfx}_${roomRoundForSfx}`;
    const prevKey = prevPhaseKeyRef.current;
    prevPhaseKeyRef.current = currentKey;

    if (!prevKey || prevKey === currentKey) return;

    const followUpTimers: ReturnType<typeof setTimeout>[] = [];

    if (
      lastVotingRoundForSfx > 0 &&
      lastVotingRoundForSfx !== lastVotingRoundSoundRef.current &&
      prevKey.startsWith("voting_")
    ) {
      lastVotingRoundSoundRef.current = lastVotingRoundForSfx;
      playVotingEndSound(theme, sfxMuted);
      if (roomPhaseForSfx === "night") {
        followUpTimers.push(
          setTimeout(() => playNightStartSound(theme, sfxMuted), 450)
        );
      }
      return () => {
        followUpTimers.forEach((t) => clearTimeout(t));
      };
    }

    if (roomPhaseForSfx === "night") {
      playNightStartSound(theme, sfxMuted);
    } else if (roomPhaseForSfx === "day_discussion") {
      playDawnSound(theme, sfxMuted);
      if (lastNightSavedForSfx) {
        followUpTimers.push(
          setTimeout(() => playSavedSound(theme, sfxMuted), 550)
        );
      } else if (lastNightElimForSfx) {
        followUpTimers.push(
          setTimeout(() => playEliminationSound(theme, sfxMuted), 550)
        );
      }
    }

    return () => {
      followUpTimers.forEach((t) => clearTimeout(t));
    };
  }, [
    isInRoom,
    roomPhaseForSfx,
    roomRoundForSfx,
    lastVotingRoundForSfx,
    lastNightSavedForSfx,
    lastNightElimForSfx,
    theme,
    sfxMuted,
  ]);

  // Last-10-seconds gentle audio tick during timed phases
  useEffect(() => {
    if (
      !isInRoom ||
      !roomPhaseForSfx ||
      (roomPhaseForSfx !== "night" &&
        roomPhaseForSfx !== "day_discussion" &&
        roomPhaseForSfx !== "voting")
    ) {
      return;
    }
    if (remainingSeconds <= 0 || remainingSeconds > 10) return;

    const tickKey = `${roomPhaseForSfx}_${roomRoundForSfx}_${remainingSeconds}`;
    if (lastCountdownTickKeyRef.current === tickKey) return;
    lastCountdownTickKeyRef.current = tickKey;
    playCountdownTickSound(remainingSeconds, sfxMuted);
  }, [
    isInRoom,
    roomPhaseForSfx,
    roomRoundForSfx,
    remainingSeconds,
    sfxMuted,
  ]);

  const handleDirectJoin = async (e: FormEvent) => {
    e.preventDefault();
    if (!playerId || joining) return;
    setJoinError(null);
    setJoining(true);
    try {
      await joinRoom(roomCode, playerId, joinName);
      updateSessionNameAndRoom(playerId, joinName, roomCode);
    } catch (err) {
      setJoinError(
        err instanceof Error ? err.message : "تعذر الانضمام إلى الغرفة."
      );
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = useCallback(async () => {
    if (playerId && roomCode && isInRoom) {
      await leaveRoom(roomCode, playerId).catch(() => {});
    }
    router.push("/");
  }, [playerId, roomCode, isInRoom, router]);

  const handleUpdateSettings = useCallback(
    async (partial: Partial<RoomSettings>) => {
      await updateRoomSettings(roomCode, partial);
    },
    [roomCode]
  );

  const handleStartGame = useCallback(async () => {
    if (!playerId) return;
    await startGame(roomCode, playerId);
  }, [roomCode, playerId]);

  const handleNightSubmit = useCallback(
    async (actionParams: {
      actionType: NightActionType;
      targetId: string | null;
      targetName?: string | null;
      secondTargetId?: string | null;
    }) => {
      if (!room || !currentPlayer || !assignment) return;
      await submitNightAction(roomCode, {
        round: room.round,
        playerId: currentPlayer.id,
        playerName: currentPlayer.name,
        role: assignment.role,
        ...actionParams,
      });
    },
    [room, roomCode, currentPlayer, assignment]
  );

  const handleUpdatePabloProposal = useCallback(
    async (targetId: string | null, targetName: string | null) => {
      if (!room || !currentPlayer) return;
      await updatePabloProposal(
        roomCode,
        room.round,
        currentPlayer.id,
        currentPlayer.name,
        targetId,
        targetName,
        false
      );
    },
    [room, roomCode, currentPlayer]
  );

  const handleEndDiscussionEarly = useCallback(async () => {
    if (!room) return;
    await transitionDiscussionToVoting(roomCode, room.round);
  }, [room, roomCode]);

  const handleSubmitVote = useCallback(
    async (targetId: string) => {
      if (!room || !currentPlayer) return;
      await submitVote(roomCode, room.round, currentPlayer.id, targetId);
    },
    [room, roomCode, currentPlayer]
  );

  const handlePlayAgain = useCallback(async () => {
    if (!playerId) return;
    await resetRoomToLobby(
      roomCode,
      playerId,
      players.map((p) => p.id)
    );
  }, [roomCode, playerId, players]);

  const handleSendChat = useCallback(
    async (text: string) => {
      if (!room || !currentPlayer) return;
      await sendChatMessage(roomCode, room, currentPlayer, text);
    },
    [roomCode, room, currentPlayer]
  );

  // Loading state
  if (!identityReady || loading) {
    return (
      <div className="pablo-backdrop flex min-h-screen flex-col items-center justify-center gap-4 px-4">
        <PabloLogo size="md" />
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--theme-primary-ink)]">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>جاري الاتصال بغرفة {roomCode}...</span>
        </div>
      </div>
    );
  }

  // Room not found / Error state
  if (error || !room) {
    return (
      <div className="pablo-backdrop flex min-h-screen flex-col items-center justify-center px-4">
        <div className="pablo-card max-w-md rounded-3xl p-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-300 bg-rose-50 text-rose-700">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-black text-[var(--theme-ink)]">
            تعذر دخول الغرفة
          </h1>
          <p className="mt-2 text-xs leading-6 text-[var(--theme-ink-muted)]">
            {error ?? "الغرفة غير موجودة أو انتهت صلاحيتها."}
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-5 w-full rounded-2xl bg-[var(--theme-primary)] py-3 text-sm font-black text-[var(--theme-on-primary)] transition hover:bg-[var(--theme-primary-hover)]"
          >
            العودة للصفحة الرئيسية
          </button>
        </div>
      </div>
    );
  }

  // Direct Invite Link Join Prompt (player opened /room/[code] without joining yet)
  if (!currentPlayer) {
    return (
      <div className="pablo-backdrop flex min-h-screen flex-col items-center justify-center px-4">
        <div className="pablo-card w-full max-w-md rounded-3xl p-6">
          <div className="mb-5 flex justify-center">
            <PabloLogo size="md" />
          </div>
          <h1 className="text-center text-lg font-black text-[var(--theme-ink)]">
            الانضمام إلى غرفة{" "}
            <span className="font-mono text-[var(--theme-primary-ink)]">
              {room.code}
            </span>
          </h1>
          <p className="mt-1 text-center text-xs text-[var(--theme-ink-muted)]">
            عدد اللاعبين الحاليين: {players.length}
          </p>

          <form onSubmit={handleDirectJoin} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="inviteName"
                className="mb-1.5 block text-xs font-extrabold text-[var(--theme-ink)]"
              >
                اكتب اسمك للدخول
              </label>
              <input
                id="inviteName"
                type="text"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                maxLength={20}
                placeholder="اسمك في الغرفة..."
                className="w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] px-4 py-3 text-sm font-bold text-[var(--theme-ink)] focus:border-[var(--theme-primary)] focus:bg-[var(--theme-surface)] focus:outline-none"
                required
              />
            </div>

            {joinError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                {joinError}
              </div>
            )}

            <button
              type="submit"
              disabled={joining}
              className="w-full rounded-2xl bg-[var(--theme-primary)] py-3 text-sm font-black text-[var(--theme-on-primary)] transition hover:bg-[var(--theme-primary-hover)] disabled:opacity-50"
            >
              {joining ? "جاري الدخول..." : "دخول الغرفة الآن"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const phaseMeta = PHASE_META[room.phase];

  return (
    <div className="pablo-backdrop min-h-screen pb-28">
      {/* Sticky Room Topbar */}
      <header
        className="sticky top-0 z-30 border-b border-[var(--theme-border)] backdrop-blur-md"
        style={{ backgroundColor: "var(--theme-header-bg)" }}
      >
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
          <div className="flex items-center gap-2">
            <PabloLogo size="sm" />
            <span className="hidden rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] px-2 py-1 font-mono text-xs font-extrabold tracking-widest text-[var(--theme-primary-ink)] sm:inline-block">
              {room.code}
            </span>
          </div>

          <span
            className={`rounded-full border px-3 py-1 text-[11px] font-extrabold ${phaseMeta.badgeClass}`}
          >
            {phaseMeta.titleAr}
            {room.round > 0 && room.phase !== "ended"
              ? ` • جولة ${room.round}`
              : ""}
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleSfxMuted}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                sfxMuted
                  ? "border-[var(--theme-border)] bg-[var(--theme-bg-subtle)] text-[var(--theme-ink-muted)]"
                  : "border-[var(--theme-accent-border)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-ink)] hover:border-[var(--theme-primary)]"
              }`}
              title={sfxMuted ? "تشغيل أصوات الغرفة" : "كتم أصوات الغرفة"}
              aria-label={sfxMuted ? "تشغيل أصوات الغرفة" : "كتم أصوات الغرفة"}
            >
              {sfxMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="relative flex h-9 items-center justify-center gap-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-2.5 text-xs font-extrabold text-[var(--theme-ink)] transition hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary-ink)]"
              title="سجل الجولات"
              aria-label="سجل الجولات"
            >
              <History className="h-4 w-4 text-[var(--theme-primary)]" />
              <span className="hidden sm:inline">سجل الجولات</span>
              {(room.roundHistory?.length ?? 0) > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--theme-primary)] px-1 text-[10px] font-black text-[var(--theme-on-primary)]">
                  {room.roundHistory?.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-accent-ink)] transition hover:border-[var(--theme-primary)]"
              title="دليل الأدوار والتعليمات"
              aria-label="دليل الأدوار والتعليمات"
            >
              <BookOpen className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleLeave()}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-rose-700 transition hover:border-rose-400 hover:bg-rose-50"
              title="مغادرة الغرفة"
              aria-label="مغادرة الغرفة"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-4 px-3 pt-4 sm:px-5">
        {/* Graceful Media Permission Error Banner */}
        {webrtc.mediaError && (
          <div className="flex items-start justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{webrtc.mediaError}</span>
            </div>
            <button
              type="button"
              onClick={webrtc.clearMediaError}
              className="text-amber-700 hover:text-amber-950"
              aria-label="إغلاق التنبيه"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Multi-Party WebRTC Audio-Only Players Grid */}
        <PlayersGrid
          players={players}
          localPlayerId={playerId}
          remoteStreams={webrtc.remoteStreams}
          speakingPeers={webrtc.speakingPeers}
          silencedPlayerId={room.silencedPlayerId}
          revealedRoles={room.revealedRoles}
        />

        {/* Tap-to-Reveal / Hide Secret Role Card (visible during active match & end screen) */}
        {room.phase !== "lobby" && assignment && (
          <SecretRoleCard
            assignment={assignment}
            isAlive={currentPlayer.isAlive}
          />
        )}

        {/* Phase-Specific Game Surface */}
        {room.phase === "lobby" && (
          <LobbyView
            room={room}
            players={players}
            currentPlayerId={currentPlayer.id}
            isHost={isHost}
            onUpdateSettings={handleUpdateSettings}
            onStartGame={handleStartGame}
          />
        )}

        {room.phase === "night" && (
          <NightPhaseView
            room={room}
            players={players}
            currentPlayer={currentPlayer}
            assignment={assignment}
            myNightAction={myNightAction}
            gangNight={gangNight}
            remainingSeconds={remainingSeconds}
            isHost={isHost}
            hostNightActionsCount={hostNightActionsCount}
            isResolvingPhase={isResolvingPhase}
            phaseResolveError={phaseResolveError}
            onForceResolveNight={forceResolveNight}
            onSubmitAction={handleNightSubmit}
            onUpdatePabloProposal={handleUpdatePabloProposal}
          />
        )}

        {room.phase === "day_discussion" && (
          <DayDiscussionView
            room={room}
            players={players}
            currentPlayerId={currentPlayer.id}
            isHost={isHost}
            remainingSeconds={remainingSeconds}
            onEndDiscussionEarly={handleEndDiscussionEarly}
          />
        )}

        {room.phase === "voting" && (
          <VotingPhaseView
            room={room}
            players={players}
            currentPlayer={currentPlayer}
            votes={votes}
            remainingSeconds={remainingSeconds}
            isHost={isHost}
            isResolvingPhase={isResolvingPhase}
            phaseResolveError={phaseResolveError}
            onForceResolveVoting={forceResolveVoting}
            onSubmitVote={handleSubmitVote}
          />
        )}

        {room.phase === "ended" && (
          <GameEndedView
            room={room}
            players={players}
            isHost={isHost}
            onPlayAgain={handlePlayAgain}
          />
        )}
      </main>

      {/* Fixed Bottom Control Bar (Mic & Chat Drawer Toggle) */}
      <ControlBar
        micAllowed={commStatus.allowed}
        lockReasonAr={commStatus.reasonAr}
        isMicEnabled={webrtc.isMicEnabled}
        unreadCount={unreadCount}
        onToggleMic={() => void webrtc.toggleMic()}
        onToggleChat={handleToggleChat}
      />

      {/* Real-Time Chat Drawer with Strict Phase & Silence Locks */}
      <ChatDrawer
        open={chatOpen}
        onClose={handleCloseChat}
        messages={messages}
        currentPlayerId={playerId}
        chatAllowed={commStatus.allowed}
        lockReasonAr={commStatus.reasonAr}
        onSendMessage={handleSendChat}
      />

      {/* Round History Drawer */}
      <RoundHistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        history={room.roundHistory ?? []}
        revealRoleOnElimination={room.settings.revealRoleOnElimination}
      />

      {/* In-Room Quick Role Guide Modal */}
      <RoleGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
