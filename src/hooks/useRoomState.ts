"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { getDb, isFirebaseConfigured } from "@/lib/firebase";
import {
  resolveDetectiveAction,
  resolveNightPhase,
  resolveVotingPhase,
  transitionDiscussionToVoting,
} from "@/lib/gameService";
import { isGangRole } from "@/lib/roles";
import {
  ChatMessage,
  GangNightDoc,
  NightAction,
  Player,
  RoleAssignment,
  Room,
  VoteRecord,
} from "@/types/game";

export interface UseRoomStateResult {
  room: Room | null;
  players: Player[];
  currentPlayer: Player | null;
  assignment: RoleAssignment | null;
  messages: ChatMessage[];
  votes: VoteRecord[];
  myNightAction: NightAction | null;
  gangNight: GangNightDoc | null;
  hostNightActionsCount: number;
  remainingSeconds: number;
  loading: boolean;
  error: string | null;
  phaseResolveError: string | null;
  isResolvingPhase: boolean;
  forceResolveNight: () => Promise<void>;
  forceResolveVoting: () => Promise<void>;
}

export function useRoomState(
  roomCode: string,
  playerId: string | null
): UseRoomStateResult {
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [assignment, setAssignment] = useState<RoleAssignment | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [votes, setVotes] = useState<VoteRecord[]>([]);
  const [myNightAction, setMyNightAction] = useState<NightAction | null>(null);
  const [gangNight, setGangNight] = useState<GangNightDoc | null>(null);
  const [hostNightActions, setHostNightActions] = useState<NightAction[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loading, setLoading] = useState<boolean>(
    Boolean(roomCode && isFirebaseConfigured)
  );
  const [error, setError] = useState<string | null>(
    !isFirebaseConfigured ? "إعدادات Firebase غير مكتملة في البيئة." : null
  );
  const [phaseResolveError, setPhaseResolveError] = useState<string | null>(
    null
  );
  const [isResolvingPhase, setIsResolvingPhase] = useState<boolean>(false);

  const resolvingKeyRef = useRef<string | null>(null);
  const phaseResolveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const phaseResolveInFlightRef = useRef<boolean>(false);
  const detectiveResolvedRoundRef = useRef<number>(0);
  const latestRoomRef = useRef<Room | null>(null);
  const latestPlayersRef = useRef<Player[]>([]);

  useEffect(() => {
    latestRoomRef.current = room;
  }, [room]);

  useEffect(() => {
    latestPlayersRef.current = players;
  }, [players]);

  // 1) Room, Players, and Messages subscriptions
  useEffect(() => {
    if (!roomCode || !isFirebaseConfigured) {
      return;
    }

    const db = getDb();
    let roomLoaded = false;

    const unsubRoom = onSnapshot(
      doc(db, "rooms", roomCode),
      (snap) => {
        roomLoaded = true;
        if (snap.exists()) {
          setRoom(snap.data() as Room);
          setError(null);
        } else {
          setRoom(null);
          setError("لم يتم العثور على هذه الغرفة أو تم إغلاقها.");
        }
        setLoading(false);
      },
      (err) => {
        console.error("Room listener error:", err);
        setError(
          "تعذر الاتصال بالغرفة في Firestore. تحقق من قواعد الأمان والاتصال."
        );
        setLoading(false);
      }
    );

    const unsubPlayers = onSnapshot(
      query(
        collection(db, "rooms", roomCode, "players"),
        orderBy("joinedAt", "asc")
      ),
      (snap) => {
        setPlayers(snap.docs.map((d) => d.data() as Player));
      },
      (err) => {
        console.error("Players listener error:", err);
      }
    );

    const unsubMessages = onSnapshot(
      query(
        collection(db, "rooms", roomCode, "messages"),
        orderBy("createdAt", "asc")
      ),
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      (err) => {
        console.error("Messages listener error:", err);
      }
    );

    const safetyTimeout = setTimeout(() => {
      if (!roomLoaded) setLoading(false);
    }, 6000);

    return () => {
      clearTimeout(safetyTimeout);
      unsubRoom();
      unsubPlayers();
      unsubMessages();
    };
  }, [roomCode]);

  // 2) Private Role Assignment subscription (strictly scoped to current player)
  useEffect(() => {
    if (!roomCode || !playerId || !isFirebaseConfigured) {
      return;
    }
    const db = getDb();
    const unsub = onSnapshot(
      doc(db, "rooms", roomCode, "assignments", playerId),
      (snap) => {
        setAssignment(snap.exists() ? (snap.data() as RoleAssignment) : null);
      },
      () => {
        setAssignment(null);
      }
    );
    return () => unsub();
  }, [roomCode, playerId]);

  const effectiveAssignment =
    roomCode && playerId && isFirebaseConfigured ? assignment : null;

  const roomRound = room?.round ?? 0;
  const roomPhase = room?.phase ?? "lobby";
  const isHost = Boolean(room && playerId && room.hostId === playerId);

  // 3) Current player's Night Action subscription
  useEffect(() => {
    if (
      !roomCode ||
      !playerId ||
      !isFirebaseConfigured ||
      roomPhase !== "night" ||
      roomRound <= 0
    ) {
      return;
    }

    const db = getDb();
    const actionId = `${roomRound}_${playerId}`;
    const unsub = onSnapshot(
      doc(db, "rooms", roomCode, "nightActions", actionId),
      (snap) => {
        setMyNightAction(snap.exists() ? (snap.data() as NightAction) : null);
      },
      () => {
        setMyNightAction(null);
      }
    );
    return () => unsub();
  }, [roomCode, playerId, roomPhase, roomRound]);

  // 4) Gang Night coordination subscription (Double Pablo & Right Hand)
  const myRole = effectiveAssignment?.role ?? null;
  useEffect(() => {
    if (
      !roomCode ||
      !isFirebaseConfigured ||
      roomPhase !== "night" ||
      roomRound <= 0 ||
      !myRole ||
      !isGangRole(myRole)
    ) {
      return;
    }

    const db = getDb();
    const unsub = onSnapshot(
      doc(db, "rooms", roomCode, "gangNight", String(roomRound)),
      (snap) => {
        setGangNight(snap.exists() ? (snap.data() as GangNightDoc) : null);
      },
      () => {
        setGangNight(null);
      }
    );
    return () => unsub();
  }, [roomCode, roomPhase, roomRound, myRole]);

  // 5) Current round votes subscription
  useEffect(() => {
    if (
      !roomCode ||
      !isFirebaseConfigured ||
      roomPhase !== "voting" ||
      roomRound <= 0
    ) {
      return;
    }

    const db = getDb();
    const unsub = onSnapshot(
      query(
        collection(db, "rooms", roomCode, "votes"),
        where("round", "==", roomRound)
      ),
      (snap) => {
        setVotes(snap.docs.map((d) => d.data() as VoteRecord));
      },
      (err) => {
        console.error("Votes listener error:", err);
      }
    );
    return () => unsub();
  }, [roomCode, roomPhase, roomRound]);

  // 6) Host-only watcher on Night Actions
  useEffect(() => {
    if (
      !roomCode ||
      !isFirebaseConfigured ||
      !isHost ||
      roomPhase !== "night" ||
      roomRound <= 0
    ) {
      return;
    }

    const db = getDb();
    const unsub = onSnapshot(
      query(
        collection(db, "rooms", roomCode, "nightActions"),
        where("round", "==", roomRound)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as NightAction);
        setHostNightActions(list);

        // Immediately resolve Detective pre-swap investigation
        const detAction = list.find(
          (a) =>
            a.role === "detective" &&
            a.actionType === "investigate" &&
            a.targetId
        );
        if (detAction && detectiveResolvedRoundRef.current !== roomRound) {
          detectiveResolvedRoundRef.current = roomRound;
          void resolveDetectiveAction(roomCode, roomRound, detAction).catch(
            (err) => {
              console.error("Detective resolve error:", err);
              detectiveResolvedRoundRef.current = 0;
            }
          );
        }
      },
      (err) => {
        console.error("Host nightActions listener error:", err);
      }
    );

    return () => unsub();
  }, [roomCode, isHost, roomPhase, roomRound]);

  // 7) Synchronized countdown timer tick
  const phaseEndsAt = room?.phaseEndsAt ?? null;
  useEffect(() => {
    if (!phaseEndsAt) return;
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => clearInterval(interval);
  }, [phaseEndsAt]);

  const remainingSeconds = phaseEndsAt
    ? Math.max(0, Math.ceil((phaseEndsAt - nowMs) / 1000))
    : 0;

  // Derived phase-scoped collections (no stale flashes across rounds)
  const effectiveMyNightAction =
    roomPhase === "night" && roomRound > 0 && myNightAction?.round === roomRound
      ? myNightAction
      : null;

  const effectiveGangNight =
    roomPhase === "night" &&
    roomRound > 0 &&
    myRole &&
    isGangRole(myRole) &&
    gangNight?.round === roomRound
      ? gangNight
      : null;

  const effectiveVotes = useMemo(
    () =>
      roomPhase === "voting" && roomRound > 0
        ? votes.filter((v) => v.round === roomRound)
        : [],
    [roomPhase, roomRound, votes]
  );

  const effectiveHostNightActions = useMemo(
    () =>
      isHost && roomPhase === "night" && roomRound > 0
        ? hostNightActions.filter((a) => a.round === roomRound)
        : [],
    [isHost, roomPhase, roomRound, hostNightActions]
  );

  // 8) Host automatic phase resolution (early completion OR timer expiration)
  // Dedicated phase-change cleanup: ONLY cancels a pending resolution timer when phase/round actually changes or unmounts,
  // NEVER when the 500ms countdown clock ticks `remainingSeconds`!
  useEffect(() => {
    return () => {
      if (phaseResolveTimerRef.current) {
        clearTimeout(phaseResolveTimerRef.current);
        phaseResolveTimerRef.current = null;
      }
      resolvingKeyRef.current = null;
    };
  }, [isHost, roomCode, roomPhase, roomRound]);

  const executePhaseResolution = useCallback(
    async (
      kind: "night" | "day_discussion" | "voting",
      expectedRound: number,
      force = false
    ) => {
      const key = `${kind}_${expectedRound}`;
      if (!force && (phaseResolveInFlightRef.current || resolvingKeyRef.current === key)) {
        return;
      }
      if (phaseResolveInFlightRef.current) return;

      if (phaseResolveTimerRef.current) {
        clearTimeout(phaseResolveTimerRef.current);
        phaseResolveTimerRef.current = null;
      }

      resolvingKeyRef.current = key;
      phaseResolveInFlightRef.current = true;
      setIsResolvingPhase(true);
      setPhaseResolveError(null);

      try {
        const allPlayerIds = latestPlayersRef.current.map((p) => p.id);
        if (kind === "night") {
          await resolveNightPhase(roomCode, expectedRound, allPlayerIds);
        } else if (kind === "day_discussion") {
          await transitionDiscussionToVoting(roomCode, expectedRound);
        } else {
          await resolveVotingPhase(roomCode, expectedRound, allPlayerIds);
        }
      } catch (err) {
        console.error(
          `[PABLO][HostPhaseResolve] Failed to resolve ${kind} (round ${expectedRound}):`,
          err
        );
        const msg =
          err instanceof Error
            ? err.message
            : "حدث خطأ أثناء تحديث مرحلة الغرفة في Firestore.";
        setPhaseResolveError(
          `تعذر الانتقال التلقائي من المرحلة (${kind}): ${msg}`
        );
        resolvingKeyRef.current = null;
      } finally {
        phaseResolveInFlightRef.current = false;
        setIsResolvingPhase(false);
      }
    },
    [roomCode]
  );

  const forceResolveNight = useCallback(async () => {
    const liveRoom = latestRoomRef.current;
    if (!isHost || !liveRoom || liveRoom.phase !== "night") return;
    await executePhaseResolution("night", liveRoom.round, true);
  }, [isHost, executePhaseResolution]);

  const forceResolveVoting = useCallback(async () => {
    const liveRoom = latestRoomRef.current;
    if (!isHost || !liveRoom || liveRoom.phase !== "voting") return;
    await executePhaseResolution("voting", liveRoom.round, true);
  }, [isHost, executePhaseResolution]);

  useEffect(() => {
    if (!isHost || !room || players.length === 0) return;

    const livingPlayers = players.filter((p) => p.isAlive);

    if (room.phase === "night") {
      const key = `night_${room.round}`;
      const allActiveSubmitted =
        room.activeNightRoleCount > 0 &&
        effectiveHostNightActions.length >= room.activeNightRoleCount;
      const timerExpired =
        room.phaseEndsAt !== null && Date.now() >= room.phaseEndsAt;

      if (
        (allActiveSubmitted || timerExpired) &&
        resolvingKeyRef.current !== key &&
        !phaseResolveInFlightRef.current
      ) {
        resolvingKeyRef.current = key;
        const roundToResolve = room.round;
        const delayMs = allActiveSubmitted && !timerExpired ? 1200 : 150;
        phaseResolveTimerRef.current = setTimeout(() => {
          phaseResolveTimerRef.current = null;
          resolvingKeyRef.current = null;
          void executePhaseResolution("night", roundToResolve);
        }, delayMs);
      }
      return;
    }

    if (room.phase === "day_discussion") {
      const key = `day_discussion_${room.round}`;
      const timerExpired =
        room.phaseEndsAt !== null && Date.now() >= room.phaseEndsAt;
      if (
        timerExpired &&
        resolvingKeyRef.current !== key &&
        !phaseResolveInFlightRef.current
      ) {
        void executePhaseResolution("day_discussion", room.round);
      }
      return;
    }

    if (room.phase === "voting") {
      const key = `voting_${room.round}`;
      const livingIds = new Set(livingPlayers.map((p) => p.id));
      const validVotesCount = effectiveVotes.filter((v) =>
        livingIds.has(v.voterId)
      ).length;
      const allLivingVoted =
        livingPlayers.length > 0 && validVotesCount >= livingPlayers.length;
      const timerExpired =
        room.phaseEndsAt !== null && Date.now() >= room.phaseEndsAt;

      if (
        (allLivingVoted || timerExpired) &&
        resolvingKeyRef.current !== key &&
        !phaseResolveInFlightRef.current
      ) {
        resolvingKeyRef.current = key;
        const roundToResolve = room.round;
        const delayMs = allLivingVoted && !timerExpired ? 800 : 150;
        phaseResolveTimerRef.current = setTimeout(() => {
          phaseResolveTimerRef.current = null;
          resolvingKeyRef.current = null;
          void executePhaseResolution("voting", roundToResolve);
        }, delayMs);
      }
    }
  }, [
    isHost,
    room,
    players,
    effectiveHostNightActions.length,
    effectiveVotes,
    remainingSeconds,
    executePhaseResolution,
  ]);

  // Reset round guards when returning to lobby
  useEffect(() => {
    if (room?.phase === "lobby") {
      resolvingKeyRef.current = null;
      detectiveResolvedRoundRef.current = 0;
    }
  }, [room?.phase]);

  const currentPlayer = useMemo(
    () => players.find((p) => p.id === playerId) ?? null,
    [players, playerId]
  );

  return {
    room,
    players,
    currentPlayer,
    assignment: effectiveAssignment,
    messages,
    votes: effectiveVotes,
    myNightAction: effectiveMyNightAction,
    gangNight: effectiveGangNight,
    hostNightActionsCount: effectiveHostNightActions.length,
    remainingSeconds,
    loading: Boolean(roomCode && isFirebaseConfigured) ? loading : false,
    error: !isFirebaseConfigured
      ? "إعدادات Firebase غير مكتملة في البيئة."
      : error,
    phaseResolveError,
    isResolvingPhase,
    forceResolveNight,
    forceResolveVoting,
  };
}
