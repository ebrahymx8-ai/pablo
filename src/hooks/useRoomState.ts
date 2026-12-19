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
  decideBotNightAction,
  decideBotVoteTarget,
  requestBotGeminiReply,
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
  const botNightRoundRef = useRef<number>(0);
  const botVoteRoundRef = useRef<number>(0);
  const dayAssignmentsCacheRef = useRef<{
    round: number;
    map: Record<string, RoleAssignment>;
  } | null>(null);
  const lastBotReplyAtRef = useRef<number>(0);
  const nextBotCooldownMsRef = useRef<number>(7500);
  const lastSpeakingBotIdRef = useRef<string | null>(null);
  const botReplyInFlightRef = useRef<boolean>(false);
  const lastHandledHumanMsgIdRef = useRef<string | null>(null);
  const pendingBotChatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const dayChatActiveRef = useRef<boolean>(false);
  const usedFallbackLinesRef = useRef<Set<string>>(new Set());
  const latestRoomRef = useRef<Room | null>(null);
  const latestPlayersRef = useRef<Player[]>([]);
  const latestMessagesRef = useRef<ChatMessage[]>([]);

  useEffect(() => {
    latestRoomRef.current = room;
  }, [room]);

  useEffect(() => {
    latestPlayersRef.current = players;
  }, [players]);

  useEffect(() => {
    latestMessagesRef.current = messages;
  }, [messages]);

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

    // 9b) Bot Voting (all living bots vote randomly for another living player, never themselves)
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

  // 10) Host-driven Gemini AI Bot Chat during Day Discussion ONLY
  // Trigger helper shared between opening remark & reactive human-chat watcher.
  const scheduleGeminiBotReplyRef = useRef<
    ((roundTarget: number, delayMs: number) => void) | null
  >(null);

  useEffect(() => {
    if (!isHost || roomPhase !== "day_discussion" || roomRound <= 0) {
      dayChatActiveRef.current = false;
      if (pendingBotChatTimerRef.current) {
        clearTimeout(pendingBotChatTimerRef.current);
        pendingBotChatTimerRef.current = null;
      }
      scheduleGeminiBotReplyRef.current = null;
      return;
    }

    dayChatActiveRef.current = true;

    const runGeminiBotReply = async (roundTarget: number) => {
      if (!dayChatActiveRef.current || botReplyInFlightRef.current) return;
      const liveRoom = latestRoomRef.current;
      const livePlayers = latestPlayersRef.current;
      if (
        !liveRoom ||
        liveRoom.phase !== "day_discussion" ||
        liveRoom.round !== roundTarget
      ) {
        return;
      }

      // Enforce 6-10 second cooldown between bot replies
      const elapsed = Date.now() - lastBotReplyAtRef.current;
      if (
        lastBotReplyAtRef.current > 0 &&
        elapsed < nextBotCooldownMsRef.current
      ) {
        return;
      }

      const eligibleBots = livePlayers.filter(
        (p) => p.isBot && p.isAlive && p.id !== liveRoom.silencedPlayerId
      );
      if (eligibleBots.length === 0) return;

      // Avoid the same bot replying twice in a row when other bots are available
      const nonRepeating =
        eligibleBots.length > 1 && lastSpeakingBotIdRef.current
          ? eligibleBots.filter((b) => b.id !== lastSpeakingBotIdRef.current)
          : eligibleBots;
      const chosenBot =
        nonRepeating[Math.floor(Math.random() * nonRepeating.length)] ??
        eligibleBots[0];
      if (!chosenBot) return;

      botReplyInFlightRef.current = true;
      try {
        let assignmentsMap =
          dayAssignmentsCacheRef.current?.round === roundTarget
            ? dayAssignmentsCacheRef.current.map
            : null;
        if (!assignmentsMap) {
          assignmentsMap = await fetchRoomAssignmentsForHost(roomCode);
          dayAssignmentsCacheRef.current = {
            round: roundTarget,
            map: assignmentsMap,
          };
        }
        if (!dayChatActiveRef.current) return;

        const botAssign = assignmentsMap[chosenBot.id];
        const roleId = botAssign?.role ?? "citizen";
        const botRoleAr =
          roleId === "citizen" ? "مواطن" : ROLE_DEFINITIONS[roleId].nameAr;

        const latestInvestigation =
          roleId === "detective" && botAssign?.investigationHistory?.length
            ? botAssign.investigationHistory[
                botAssign.investigationHistory.length - 1
              ]
            : null;

        const livingPlayers = livePlayers.filter((p) => p.isAlive);
        const dayRecentMessages = latestMessagesRef.current
          .filter((m) => m.createdAt >= liveRoom.phaseStartedAt - 1500)
          .slice(-8)
          .map((m) => ({
            senderName: m.senderName,
            text: m.text,
          }));

        const reply = await requestBotGeminiReply({
          botName: chosenBot.name,
          botRole: botRoleAr,
          alivePlayers: livingPlayers.map((p) => p.name),
          recentMessages: dayRecentMessages,
          investigatedResult: latestInvestigation
            ? {
                targetName: latestInvestigation.targetName,
                result: latestInvestigation.result,
              }
            : null,
          fallbackParams: {
            bot: chosenBot,
            livingPlayers,
            room: liveRoom,
            usedMessages: usedFallbackLinesRef.current,
          },
        });

        if (!dayChatActiveRef.current || !reply) return;

        const postRoom = latestRoomRef.current;
        const postBot = latestPlayersRef.current.find(
          (p) => p.id === chosenBot.id
        );
        if (
          !postRoom ||
          postRoom.phase !== "day_discussion" ||
          postRoom.round !== roundTarget ||
          !postBot ||
          !postBot.isAlive ||
          postRoom.silencedPlayerId === postBot.id
        ) {
          return;
        }

        usedFallbackLinesRef.current.add(reply);
        lastSpeakingBotIdRef.current = chosenBot.id;
        lastBotReplyAtRef.current = Date.now();
        // Random cooldown between 6 and 10 seconds
        nextBotCooldownMsRef.current = 6000 + Math.floor(Math.random() * 4001);

        await sendBotChatMessage(roomCode, postRoom, postBot, reply);
      } catch (err) {
        console.error("Gemini bot chat error:", err);
      } finally {
        botReplyInFlightRef.current = false;
      }
    };

    const schedule = (roundTarget: number, delayMs: number) => {
      if (pendingBotChatTimerRef.current) return;
      pendingBotChatTimerRef.current = setTimeout(() => {
        pendingBotChatTimerRef.current = null;
        void runGeminiBotReply(roundTarget);
      }, delayMs);
    };

    scheduleGeminiBotReplyRef.current = schedule;

    // 10a) Opening spontaneous remark a few seconds after Day Discussion starts
    const openDelay = 3000 + Math.floor(Math.random() * 1500);
    schedule(roomRound, openDelay);

    return () => {
      dayChatActiveRef.current = false;
      scheduleGeminiBotReplyRef.current = null;
      if (pendingBotChatTimerRef.current) {
        clearTimeout(pendingBotChatTimerRef.current);
        pendingBotChatTimerRef.current = null;
      }
    };
  }, [isHost, roomCode, roomPhase, roomRound]);

  // 10b) Reactive Gemini bot reply whenever a real (non-bot) player posts during Day Discussion
  useEffect(() => {
    if (!isHost || roomPhase !== "day_discussion" || roomRound <= 0) return;
    const latestRoom = latestRoomRef.current;
    if (!latestRoom) return;

    const humanPlayerIds = new Set(
      latestPlayersRef.current.filter((p) => !p.isBot).map((p) => p.id)
    );
    const latestHumanMsg = [...messages]
      .reverse()
      .find(
        (m) =>
          m.type === "chat" &&
          m.senderId !== null &&
          humanPlayerIds.has(m.senderId) &&
          m.createdAt >= latestRoom.phaseStartedAt
      );

    if (
      latestHumanMsg &&
      latestHumanMsg.id !== lastHandledHumanMsgIdRef.current
    ) {
      lastHandledHumanMsgIdRef.current = latestHumanMsg.id;
      const now = Date.now();
      const cooldownRemaining =
        lastBotReplyAtRef.current > 0
          ? Math.max(
              0,
              nextBotCooldownMsRef.current - (now - lastBotReplyAtRef.current)
            )
          : 0;
      const naturalDelay = Math.max(1500, cooldownRemaining + 400);
      scheduleGeminiBotReplyRef.current?.(roomRound, naturalDelay);
    }
  }, [isHost, roomPhase, roomRound, messages]);

  // Reset bot automation round guards when returning to lobby
  useEffect(() => {
    if (room?.phase === "lobby") {
      botNightRoundRef.current = 0;
      botVoteRoundRef.current = 0;
      dayAssignmentsCacheRef.current = null;
      lastBotReplyAtRef.current = 0;
      lastSpeakingBotIdRef.current = null;
      lastHandledHumanMsgIdRef.current = null;
      usedFallbackLinesRef.current.clear();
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
