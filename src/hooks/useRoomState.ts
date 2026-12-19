"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  decideBotNightAction,
  decideBotVoteTarget,
  generateBotDayChatMessage,
} from "@/lib/botEngine";
import {
  fetchRoomAssignmentsForHost,
  resolveDetectiveAction,
  resolveNightPhase,
  resolveVotingPhase,
  sendBotChatMessage,
  submitNightAction,
  submitVote,
  transitionDiscussionToVoting,
} from "@/lib/gameService";
import { isGangRole, ROLE_DEFINITIONS } from "@/lib/roles";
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

  const resolvingKeyRef = useRef<string | null>(null);
  const detectiveResolvedRoundRef = useRef<number>(0);
  const botNightRoundRef = useRef<number>(0);
  const botChatRoundRef = useRef<number>(0);
  const botVoteRoundRef = useRef<number>(0);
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
  const playerIdsKey = useMemo(
    () => players.map((p) => p.id).join(","),
    [players]
  );

  useEffect(() => {
    if (!isHost || !room || players.length === 0) return;

    const allPlayerIds = players.map((p) => p.id);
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
        resolvingKeyRef.current !== key
      ) {
        resolvingKeyRef.current = key;
        const delayMs = allActiveSubmitted ? 1200 : 150;
        const timer = setTimeout(() => {
          void resolveNightPhase(roomCode, room.round, allPlayerIds).catch(
            (err) => {
              console.error("resolveNightPhase error:", err);
              resolvingKeyRef.current = null;
            }
          );
        }, delayMs);
        return () => clearTimeout(timer);
      }
    }

    if (room.phase === "day_discussion") {
      const key = `day_${room.round}`;
      const timerExpired =
        room.phaseEndsAt !== null && Date.now() >= room.phaseEndsAt;
      if (timerExpired && resolvingKeyRef.current !== key) {
        resolvingKeyRef.current = key;
        void transitionDiscussionToVoting(roomCode, room.round).catch((err) => {
          console.error("transitionDiscussionToVoting error:", err);
          resolvingKeyRef.current = null;
        });
      }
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
        resolvingKeyRef.current !== key
      ) {
        resolvingKeyRef.current = key;
        const delayMs = allLivingVoted ? 800 : 150;
        const timer = setTimeout(() => {
          void resolveVotingPhase(roomCode, room.round, allPlayerIds).catch(
            (err) => {
              console.error("resolveVotingPhase error:", err);
              resolvingKeyRef.current = null;
            }
          );
        }, delayMs);
        return () => clearTimeout(timer);
      }
    }
  }, [
    isHost,
    room,
    roomCode,
    players,
    playerIdsKey,
    effectiveHostNightActions.length,
    effectiveVotes,
    remainingSeconds,
  ]);

  // 9) Host-driven AI Bot Automation (Night actions, Day spontaneous chat, and Voting)
  // Depends only on [isHost, roomCode, roomPhase, roomRound] so timers aren't canceled by unrelated room updates.
  useEffect(() => {
    const currentRoom = latestRoomRef.current;
    const currentPlayers = latestPlayersRef.current;
    if (!isHost || !currentRoom || roomRound <= 0 || currentPlayers.length === 0) {
      return;
    }

    const livingBots = currentPlayers.filter((p) => p.isBot && p.isAlive);
    if (livingBots.length === 0) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;

    // 9a) Bot Night Actions
    if (roomPhase === "night" && botNightRoundRef.current !== roomRound) {
      botNightRoundRef.current = roomRound;

      void fetchRoomAssignmentsForHost(roomCode)
        .then((allAssignments) => {
          if (cancelled) return;
          const activeRoom = latestRoomRef.current ?? currentRoom;
          const activePlayers = latestPlayersRef.current;
          const activeBots = activePlayers.filter((p) => p.isBot && p.isAlive);

          activeBots.forEach((bot, idx) => {
            const assign = allAssignments[bot.id];
            if (!assign || !ROLE_DEFINITIONS[assign.role].hasNightAction) {
              return;
            }
            const decision = decideBotNightAction({
              bot,
              assignment: assign,
              allPlayers: activePlayers,
              allAssignments,
              room: activeRoom,
            });
            if (!decision) return;

            const delayMs = 1400 + idx * 550;
            const t = setTimeout(() => {
              if (cancelled) return;
              const liveRoom = latestRoomRef.current;
              if (
                !liveRoom ||
                liveRoom.phase !== "night" ||
                liveRoom.round !== roomRound
              ) {
                return;
              }
              void submitNightAction(roomCode, {
                round: roomRound,
                playerId: bot.id,
                playerName: bot.name,
                role: assign.role,
                actionType: decision.actionType,
                targetId: decision.targetId,
                targetName: decision.targetName,
                secondTargetId: decision.secondTargetId ?? null,
              }).catch((err) => {
                console.error("Bot night action error:", err);
              });
            }, delayMs);
            timers.push(t);
          });
        })
        .catch((err) => {
          console.error("Failed to fetch assignments for bots:", err);
          botNightRoundRef.current = 0;
        });
    }

    // 9b) Bot Day Discussion Spontaneous Chat (strictly excludes silenced & eliminated bots)
    if (
      roomPhase === "day_discussion" &&
      botChatRoundRef.current !== roomRound
    ) {
      botChatRoundRef.current = roomRound;
      const speakingBots = livingBots.filter(
        (b) => b.id !== currentRoom.silencedPlayerId
      );
      if (speakingBots.length > 0) {
        const shuffled = [...speakingBots].sort(() => Math.random() - 0.5);
        const chosenBots = shuffled.slice(0, Math.min(3, shuffled.length));
        const usedMessages = new Set<string>();
        const livingAll = currentPlayers.filter((p) => p.isAlive);

        chosenBots.forEach((bot, idx) => {
          const text = generateBotDayChatMessage({
            bot,
            livingPlayers: livingAll,
            room: currentRoom,
            usedMessages,
          });
          usedMessages.add(text);

          const delayMs = 2600 + idx * 3200;
          const t = setTimeout(() => {
            if (cancelled) return;
            const liveRoom = latestRoomRef.current;
            if (
              !liveRoom ||
              liveRoom.phase !== "day_discussion" ||
              liveRoom.round !== roomRound
            ) {
              return;
            }
            void sendBotChatMessage(roomCode, liveRoom, bot, text).catch(
              () => {}
            );
          }, delayMs);
          timers.push(t);
        });
      }
    }

    // 9c) Bot Voting (all living bots vote randomly for another living player, never themselves)
    if (roomPhase === "voting" && botVoteRoundRef.current !== roomRound) {
      botVoteRoundRef.current = roomRound;

      livingBots.forEach((bot, idx) => {
        const targetId = decideBotVoteTarget(bot, currentPlayers);
        if (!targetId) return;

        const delayMs = 1500 + idx * 500;
        const t = setTimeout(() => {
          if (cancelled) return;
          const liveRoom = latestRoomRef.current;
          if (
            !liveRoom ||
            liveRoom.phase !== "voting" ||
            liveRoom.round !== roomRound
          ) {
            return;
          }
          void submitVote(roomCode, roomRound, bot.id, targetId).catch(
            (err) => {
              console.error("Bot vote error:", err);
            }
          );
        }, delayMs);
        timers.push(t);
      });
    }

    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
  }, [isHost, roomCode, roomPhase, roomRound]);

  // Reset bot automation round guards when returning to lobby
  useEffect(() => {
    if (room?.phase === "lobby") {
      botNightRoundRef.current = 0;
      botChatRoundRef.current = 0;
      botVoteRoundRef.current = 0;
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
  };
}
