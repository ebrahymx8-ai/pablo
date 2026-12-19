import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import { pickNextAvailableBotNames } from "@/lib/botEngine";
import {
  buildRoleDeck,
  computeGangTeammates,
  countLivingActiveNightRoles,
  evaluateWinCondition,
  generateRoomCode,
  MAX_PLAYERS,
  MIN_PLAYERS,
  normalizeRoomCode,
  validateStartGame,
} from "@/lib/gameLogic";
import {
  canPlayerSpeakAndChat,
  isGangRole,
  pickAvatarColor,
  ROLE_DEFINITIONS,
} from "@/lib/roles";
import {
  ChatMessageType,
  DEFAULT_ROOM_SETTINGS,
  GangNightDoc,
  NightAction,
  NightActionType,
  NightSummary,
  Player,
  RoleAssignment,
  RoleId,
  Room,
  RoomSettings,
  VoteRecord,
  VotingSummary,
} from "@/types/game";

function makeMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function addSystemMessage(
  roomCode: string,
  text: string,
  type: ChatMessageType = "system"
): Promise<void> {
  const db = getDb();
  const id = makeMessageId();
  await setDoc(doc(db, "rooms", roomCode, "messages", id), {
    id,
    senderId: null,
    senderName: "النظام",
    text,
    type,
    createdAt: Date.now(),
  });
}

export async function createRoom(
  hostId: string,
  hostName: string
): Promise<string> {
  const trimmedName = hostName.trim();
  if (trimmedName.length < 2 || trimmedName.length > 20) {
    throw new Error("يجب أن يكون الاسم بين حرفين و20 حرفاً.");
  }

  const db = getDb();
  let code = "";

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateRoomCode(6);
    const existing = await getDoc(doc(db, "rooms", candidate));
    if (!existing.exists()) {
      code = candidate;
      break;
    }
  }

  if (!code) {
    throw new Error("تعذر إنشاء كود غرفة فريد، حاول مرة أخرى.");
  }

  const now = Date.now();
  const roomData: Room = {
    code,
    hostId,
    phase: "lobby",
    round: 0,
    settings: { ...DEFAULT_ROOM_SETTINGS },
    createdAt: now,
    phaseStartedAt: now,
    phaseEndsAt: null,
    silencedPlayerId: null,
    lastSilencedPlayerId: null,
    doctorSelfHealUsed: false,
    lastNightSummary: null,
    lastVotingSummary: null,
    winner: null,
    winReason: null,
    revealedRoles: {},
    activeNightRoleCount: 0,
  };

  const hostPlayer: Player = {
    id: hostId,
    name: trimmedName,
    isHost: true,
    isAlive: true,
    joinedAt: now,
    avatarColor: pickAvatarColor(hostId + trimmedName),
    isConnected: true,
    lastSeenAt: now,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, "rooms", code), roomData);
  batch.set(doc(db, "rooms", code, "players", hostId), hostPlayer);
  const msgId = makeMessageId();
  batch.set(doc(db, "rooms", code, "messages", msgId), {
    id: msgId,
    senderId: null,
    senderName: "النظام",
    text: `أنشأ ${trimmedName} غرفة «بابلو» بكود ${code}. شارك الكود مع أصدقائك (الحد الأدنى 6 لاعبين).`,
    type: "alert_gold" as ChatMessageType,
    createdAt: now,
  });
  await batch.commit();

  return code;
}

export async function joinRoom(
  rawCode: string,
  playerId: string,
  displayName: string
): Promise<string> {
  const code = normalizeRoomCode(rawCode);
  const trimmedName = displayName.trim();

  if (code.length < 4) {
    throw new Error("يرجى إدخال كود غرفة صحيح.");
  }
  if (trimmedName.length < 2 || trimmedName.length > 20) {
    throw new Error("يجب أن يكون الاسم بين حرفين و20 حرفاً.");
  }

  const db = getDb();
  const roomRef = doc(db, "rooms", code);
  const roomSnap = await getDoc(roomRef);

  if (!roomSnap.exists()) {
    throw new Error("كود الغرفة غير صحيح أو الغرفة غير موجودة.");
  }

  const room = roomSnap.data() as Room;
  const playersSnap = await getDocs(collection(db, "rooms", code, "players"));
  const existingPlayers = playersSnap.docs.map((d) => d.data() as Player);

  // Reconnect existing player smoothly even mid-game
  const existingSelf = existingPlayers.find((p) => p.id === playerId);
  if (existingSelf) {
    await updateDoc(doc(db, "rooms", code, "players", playerId), {
      isConnected: true,
      lastSeenAt: Date.now(),
    });
    return code;
  }

  if (room.phase !== "lobby") {
    throw new Error("المباراة بدأت بالفعل ولا يمكن انضمام لاعبين جدد الآن.");
  }

  if (existingPlayers.length >= MAX_PLAYERS) {
    throw new Error(`الغرفة ممتلئة (الحد الأقصى ${MAX_PLAYERS} لاعباً).`);
  }

  const normalizedName = trimmedName.toLowerCase();
  const duplicate = existingPlayers.some(
    (p) => p.name.trim().toLowerCase() === normalizedName
  );
  if (duplicate) {
    throw new Error("هذا الاسم مستخدم بالفعل في الغرفة، يرجى اختيار اسم آخر.");
  }

  const now = Date.now();
  const newPlayer: Player = {
    id: playerId,
    name: trimmedName,
    isHost: false,
    isAlive: true,
    joinedAt: now,
    avatarColor: pickAvatarColor(playerId + trimmedName),
    isConnected: true,
    lastSeenAt: now,
  };

  await setDoc(doc(db, "rooms", code, "players", playerId), newPlayer);
  await addSystemMessage(code, `انضم ${trimmedName} إلى الغرفة.`, "system");

  return code;
}

export async function leaveRoom(
  roomCode: string,
  playerId: string
): Promise<void> {
  const db = getDb();
  const roomRef = doc(db, "rooms", roomCode);
  const roomSnap = await getDoc(roomRef);
  if (!roomSnap.exists()) return;

  const room = roomSnap.data() as Room;
  const playersSnap = await getDocs(collection(db, "rooms", roomCode, "players"));
  const players = playersSnap.docs
    .map((d) => d.data() as Player)
    .sort((a, b) => a.joinedAt - b.joinedAt);

  const leavingPlayer = players.find((p) => p.id === playerId);
  if (!leavingPlayer) return;

  const remaining = players.filter((p) => p.id !== playerId);

  if (room.phase === "lobby") {
    await deleteDoc(doc(db, "rooms", roomCode, "players", playerId));
  } else {
    await updateDoc(doc(db, "rooms", roomCode, "players", playerId), {
      isConnected: false,
      lastSeenAt: Date.now(),
    });
  }

  if (room.hostId === playerId && remaining.length > 0) {
    const nextHost =
      remaining.find((p) => !p.isBot && p.isConnected) ??
      remaining.find((p) => !p.isBot) ??
      remaining[0];
    const batch = writeBatch(db);
    batch.update(roomRef, { hostId: nextHost.id });
    batch.update(doc(db, "rooms", roomCode, "players", nextHost.id), {
      isHost: true,
    });
    if (room.phase !== "lobby") {
      batch.update(doc(db, "rooms", roomCode, "players", playerId), {
        isHost: false,
      });
    }
    await batch.commit();
    await addSystemMessage(
      roomCode,
      `غادر ${leavingPlayer.name} وانتقلت قيادة الغرفة إلى ${nextHost.name}.`,
      "system"
    );
  } else if (room.phase === "lobby") {
    await addSystemMessage(
      roomCode,
      `غادر ${leavingPlayer.name} الغرفة.`,
      "system"
    );
  }
}

export async function updateRoomSettings(
  roomCode: string,
  settings: Partial<RoomSettings>
): Promise<void> {
  const db = getDb();
  const roomRef = doc(db, "rooms", roomCode);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as Room;
    if (room.phase !== "lobby") return;
    tx.update(roomRef, {
      settings: {
        ...room.settings,
        ...settings,
      },
    });
  });
}

export async function startGame(
  roomCode: string,
  hostId: string
): Promise<void> {
  const db = getDb();
  const playersSnap = await getDocs(collection(db, "rooms", roomCode, "players"));
  const players = playersSnap.docs
    .map((d) => d.data() as Player)
    .sort((a, b) => a.joinedAt - b.joinedAt);

  const roomRef = doc(db, "rooms", roomCode);
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) {
      throw new Error("الغرفة غير موجودة.");
    }
    const room = roomSnap.data() as Room;
    if (room.hostId !== hostId) {
      throw new Error("فقط مضيف الغرفة يمكنه بدء المباراة.");
    }
    if (room.phase !== "lobby") {
      throw new Error("المباراة قيد التشغيل بالفعل.");
    }

    const validationError = validateStartGame(players, room.settings);
    if (validationError) {
      throw new Error(validationError);
    }

    const deck = buildRoleDeck(players.length, room.settings);
    const playersMap: Record<string, Player> = {};
    const assignmentsMap: Record<string, RoleAssignment> = {};

    players.forEach((p, index) => {
      const alivePlayer: Player = { ...p, isAlive: true };
      playersMap[p.id] = alivePlayer;
      const role = deck[index];
      assignmentsMap[p.id] = {
        playerId: p.id,
        role,
        originalRole: role,
        promotedFromRightHand: false,
        gangTeammates: [],
        investigationHistory: [],
        doctorSelfHealUsed: false,
        updatedAt: now,
      };
    });

    // Attach gang teammate lists ONLY to gang members
    for (const p of players) {
      assignmentsMap[p.id].gangTeammates = computeGangTeammates(
        p.id,
        assignmentsMap,
        playersMap
      );
      tx.set(doc(db, "rooms", roomCode, "players", p.id), playersMap[p.id]);
      tx.set(
        doc(db, "rooms", roomCode, "assignments", p.id),
        assignmentsMap[p.id]
      );
    }

    const activeNightRoleCount = countLivingActiveNightRoles(
      Object.values(playersMap),
      assignmentsMap
    );

    const emptyGangNight: GangNightDoc = {
      round: 1,
      proposals: {},
    };
    tx.set(doc(db, "rooms", roomCode, "gangNight", "1"), emptyGangNight);

    tx.update(roomRef, {
      phase: "night",
      round: 1,
      phaseStartedAt: now,
      phaseEndsAt: now + room.settings.nightSeconds * 1000,
      silencedPlayerId: null,
      lastSilencedPlayerId: null,
      doctorSelfHealUsed: false,
      lastNightSummary: null,
      lastVotingSummary: null,
      winner: null,
      winReason: null,
      revealedRoles: {},
      activeNightRoleCount,
    });

    const msgId = makeMessageId();
    tx.set(doc(db, "rooms", roomCode, "messages", msgId), {
      id: msgId,
      senderId: null,
      senderName: "النظام",
      text: "بدأت المباراة! تم توزيع الأدوار السرية وخيّم الليل الأول على المدينة. المايك والشات مغلقان حتى الصباح.",
      type: "alert_gold" as ChatMessageType,
      createdAt: now,
    });
  });
}

export async function updatePabloProposal(
  roomCode: string,
  round: number,
  pabloId: string,
  pabloName: string,
  targetId: string | null,
  targetName: string | null,
  confirmed: boolean
): Promise<void> {
  const db = getDb();
  const gangRef = doc(db, "rooms", roomCode, "gangNight", String(round));
  await setDoc(
    gangRef,
    {
      round,
      proposals: {
        [pabloId]: {
          pabloId,
          pabloName,
          targetId,
          targetName,
          confirmed,
          updatedAt: Date.now(),
        },
      },
    },
    { merge: true }
  );
}

export async function submitNightAction(
  roomCode: string,
  params: {
    round: number;
    playerId: string;
    playerName: string;
    role: RoleId;
    actionType: NightActionType;
    targetId: string | null;
    targetName?: string | null;
    secondTargetId?: string | null;
  }
): Promise<void> {
  const db = getDb();
  const actionId = `${params.round}_${params.playerId}`;
  const actionDoc: NightAction = {
    id: actionId,
    round: params.round,
    playerId: params.playerId,
    role: params.role,
    actionType: params.actionType,
    targetId: params.targetId,
    secondTargetId: params.secondTargetId ?? null,
    submittedAt: Date.now(),
  };

  await setDoc(doc(db, "rooms", roomCode, "nightActions", actionId), actionDoc);

  if (params.role === "pablo") {
    try {
      await updatePabloProposal(
        roomCode,
        params.round,
        params.playerId,
        params.playerName,
        params.targetId,
        params.targetName ?? null,
        true
      );
    } catch (err) {
      console.error("[PABLO][submitNightAction] Failed to sync gangNight proposal:", err);
    }
  }
}

/**
 * Host immediately resolves Detective's investigation against the target's PRE-SWAP role
 * and writes the verdict privately into the Detective's own assignment doc.
 */
export async function resolveDetectiveAction(
  roomCode: string,
  round: number,
  detectiveAction: NightAction
): Promise<void> {
  if (
    detectiveAction.actionType !== "investigate" ||
    !detectiveAction.targetId
  ) {
    return;
  }

  const db = getDb();
  const roomRef = doc(db, "rooms", roomCode);
  const detectiveAssignRef = doc(
    db,
    "rooms",
    roomCode,
    "assignments",
    detectiveAction.playerId
  );
  const targetAssignRef = doc(
    db,
    "rooms",
    roomCode,
    "assignments",
    detectiveAction.targetId
  );
  const targetPlayerRef = doc(
    db,
    "rooms",
    roomCode,
    "players",
    detectiveAction.targetId
  );

  await runTransaction(db, async (tx) => {
    const [roomSnap, detSnap, targetAssignSnap, targetPlayerSnap] =
      await Promise.all([
        tx.get(roomRef),
        tx.get(detectiveAssignRef),
        tx.get(targetAssignRef),
        tx.get(targetPlayerRef),
      ]);

    if (!roomSnap.exists() || !detSnap.exists() || !targetAssignSnap.exists()) {
      return;
    }
    const room = roomSnap.data() as Room;
    if (room.phase !== "night" || room.round !== round) return;

    const detAssign = detSnap.data() as RoleAssignment;
    if (detAssign.role !== "detective") return;

    const history = detAssign.investigationHistory ?? [];
    if (history.some((item) => item.round === round)) {
      return; // Already resolved for this round
    }

    const targetAssign = targetAssignSnap.data() as RoleAssignment;
    const targetPlayer = targetPlayerSnap.exists()
      ? (targetPlayerSnap.data() as Player)
      : null;

    const verdict: "gang" | "innocent" = isGangRole(targetAssign.role)
      ? "gang"
      : "innocent";

    tx.update(detectiveAssignRef, {
      investigationHistory: [
        ...history,
        {
          round,
          targetId: detectiveAction.targetId,
          targetName: targetPlayer?.name ?? "لاعب",
          result: verdict,
          resolvedAt: Date.now(),
        },
      ],
      updatedAt: Date.now(),
    });
  });
}

/**
 * Atomically resolves ALL night actions in deterministic order:
 * 1. Detective check (pre-swap role, fallback if not already resolved on submit)
 * 2. Doctor protection (enforcing once-per-game self-heal)
 * 3. Pablo elimination (single or Double Pablo collaboration)
 * 4. Right Hand silence (enforcing no consecutive silence & wasted if victim dies)
 * 5. Con Artist silent role swap (atomic at end of night, if alive)
 * 6. Right Hand -> Pablo promotion if all Pablos are eliminated
 * 7. Win condition evaluation -> 'ended' or 'day_discussion'
 */
export async function resolveNightPhase(
  roomCode: string,
  expectedRound: number,
  playerIds: string[]
): Promise<void> {
  const db = getDb();
  const roomRef = doc(db, "rooms", roomCode);
  const now = Date.now();

  try {
    await runTransaction(db, async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) return;
    const room = roomSnap.data() as Room;
    if (room.phase !== "night" || room.round !== expectedRound) return;

    // Read all players, assignments, and round night actions atomically
    const playerRefs = playerIds.map((id) =>
      doc(db, "rooms", roomCode, "players", id)
    );
    const assignRefs = playerIds.map((id) =>
      doc(db, "rooms", roomCode, "assignments", id)
    );
    const actionRefs = playerIds.map((id) =>
      doc(db, "rooms", roomCode, "nightActions", `${expectedRound}_${id}`)
    );

    const [playerSnaps, assignSnaps, actionSnaps] = await Promise.all([
      Promise.all(playerRefs.map((r) => tx.get(r))),
      Promise.all(assignRefs.map((r) => tx.get(r))),
      Promise.all(actionRefs.map((r) => tx.get(r))),
    ]);

    const playersMap: Record<string, Player> = {};
    const assignmentsMap: Record<string, RoleAssignment> = {};
    const actions: NightAction[] = [];

    playerSnaps.forEach((s) => {
      if (s.exists()) {
        const p = s.data() as Player;
        playersMap[p.id] = { ...p };
      }
    });
    assignSnaps.forEach((s) => {
      if (s.exists()) {
        const a = s.data() as RoleAssignment;
        assignmentsMap[a.playerId] = { ...a };
      }
    });
    actionSnaps.forEach((s) => {
      if (s.exists()) {
        const act = s.data() as NightAction;
        if (act.round === expectedRound) {
          actions.push(act);
        }
      }
    });

    // Helper: only accept actions from players who are currently alive and match their role
    const validActions = actions.filter((act) => {
      const p = playersMap[act.playerId];
      const a = assignmentsMap[act.playerId];
      return Boolean(p && p.isAlive && a && a.role === act.role);
    });

    // 1) Detective pre-swap resolution fallback
    const detectiveAction = validActions.find(
      (a) => a.role === "detective" && a.actionType === "investigate" && a.targetId
    );
    if (detectiveAction && detectiveAction.targetId) {
      const detAssign = assignmentsMap[detectiveAction.playerId];
      const targetAssign = assignmentsMap[detectiveAction.targetId];
      const targetPlayer = playersMap[detectiveAction.targetId];
      const history = detAssign.investigationHistory ?? [];
      if (targetAssign && !history.some((h) => h.round === expectedRound)) {
        detAssign.investigationHistory = [
          ...history,
          {
            round: expectedRound,
            targetId: detectiveAction.targetId,
            targetName: targetPlayer?.name ?? "لاعب",
            result: isGangRole(targetAssign.role) ? "gang" : "innocent",
            resolvedAt: now,
          },
        ];
        detAssign.updatedAt = now;
      }
    }

    // 2) Doctor protection
    let protectedPlayerId: string | null = null;
    let doctorSelfHealUsed = room.doctorSelfHealUsed;
    const doctorAction = validActions.find(
      (a) => a.role === "doctor" && a.actionType === "protect" && a.targetId
    );
    if (doctorAction && doctorAction.targetId) {
      const targetPlayer = playersMap[doctorAction.targetId];
      if (targetPlayer && targetPlayer.isAlive) {
        if (doctorAction.targetId === doctorAction.playerId) {
          if (!doctorSelfHealUsed) {
            protectedPlayerId = doctorAction.targetId;
            doctorSelfHealUsed = true;
            assignmentsMap[doctorAction.playerId].doctorSelfHealUsed = true;
          }
        } else {
          protectedPlayerId = doctorAction.targetId;
        }
      }
    }

    // 3) Pablo elimination (supports single or Double Pablo)
    const pabloActions = validActions
      .filter((a) => a.role === "pablo" && a.actionType === "kill" && a.targetId)
      .filter((a) => {
        const target = a.targetId ? playersMap[a.targetId] : null;
        return Boolean(target && target.isAlive);
      })
      .sort((a, b) => a.submittedAt - b.submittedAt);

    let killTargetId: string | null = null;
    if (pabloActions.length === 1) {
      killTargetId = pabloActions[0].targetId;
    } else if (pabloActions.length >= 2) {
      // If both Pablos agree, use consensus; if they picked differently at timeout,
      // deterministically use the earliest locked-in kill target.
      const first = pabloActions[0].targetId;
      const consensus = pabloActions.find((a) => a.targetId === first);
      killTargetId = consensus?.targetId ?? first;
    }

    let eliminatedPlayerId: string | null = null;
    let eliminatedPlayerName: string | null = null;
    let eliminatedRole: RoleId | null = null;
    let doctorSaved = false;

    if (killTargetId && playersMap[killTargetId]) {
      if (killTargetId === protectedPlayerId) {
        doctorSaved = true;
      } else {
        playersMap[killTargetId].isAlive = false;
        eliminatedPlayerId = killTargetId;
        eliminatedPlayerName = playersMap[killTargetId].name;
        eliminatedRole = assignmentsMap[killTargetId]?.role ?? null;
      }
    }

    // 4) Right Hand silence
    const silenceAction = validActions.find(
      (a) => a.role === "right_hand" && a.actionType === "silence" && a.targetId
    );
    let silencedPlayerId: string | null = null;
    let silencedPlayerName: string | null = null;
    let silenceWasted = false;
    let nextLastSilencedId: string | null = null;

    if (silenceAction && silenceAction.targetId) {
      const sTargetId = silenceAction.targetId;
      const isConsecutive = sTargetId === room.lastSilencedPlayerId;
      const targetPlayer = playersMap[sTargetId];
      if (!isConsecutive && targetPlayer) {
        if (eliminatedPlayerId === sTargetId) {
          // Pablo eliminated the same player and Doctor did NOT save them -> silence wasted
          silenceWasted = true;
          silencedPlayerId = null;
          nextLastSilencedId = null;
        } else if (targetPlayer.isAlive) {
          silencedPlayerId = sTargetId;
          silencedPlayerName = targetPlayer.name;
          nextLastSilencedId = sTargetId;
        }
      }
    }

    // 5) Con Artist silent atomic swap at end of Night (only if Con Artist survived the night)
    const conArtistAction = validActions.find(
      (a) =>
        a.role === "con_artist" &&
        (a.actionType === "swap_self" || a.actionType === "swap_others")
    );
    if (conArtistAction && playersMap[conArtistAction.playerId]?.isAlive) {
      if (
        conArtistAction.actionType === "swap_self" &&
        conArtistAction.targetId &&
        conArtistAction.targetId !== conArtistAction.playerId &&
        playersMap[conArtistAction.targetId]?.isAlive
      ) {
        const aId = conArtistAction.playerId;
        const bId = conArtistAction.targetId;
        const roleA = assignmentsMap[aId].role;
        const roleB = assignmentsMap[bId].role;
        assignmentsMap[aId].role = roleB;
        assignmentsMap[bId].role = roleA;
        assignmentsMap[aId].updatedAt = now;
        assignmentsMap[bId].updatedAt = now;
      } else if (
        conArtistAction.actionType === "swap_others" &&
        conArtistAction.targetId &&
        conArtistAction.secondTargetId &&
        conArtistAction.targetId !== conArtistAction.secondTargetId &&
        conArtistAction.targetId !== conArtistAction.playerId &&
        conArtistAction.secondTargetId !== conArtistAction.playerId &&
        playersMap[conArtistAction.targetId]?.isAlive &&
        playersMap[conArtistAction.secondTargetId]?.isAlive
      ) {
        const aId = conArtistAction.targetId;
        const bId = conArtistAction.secondTargetId;
        const roleA = assignmentsMap[aId].role;
        const roleB = assignmentsMap[bId].role;
        assignmentsMap[aId].role = roleB;
        assignmentsMap[bId].role = roleA;
        assignmentsMap[aId].updatedAt = now;
        assignmentsMap[bId].updatedAt = now;
      }
    }

    // 6) Right Hand promotion if all Pablos are eliminated
    const livingPlayers = Object.values(playersMap).filter((p) => p.isAlive);
    const livingPablos = livingPlayers.filter(
      (p) => assignmentsMap[p.id]?.role === "pablo"
    );
    let rightHandPromoted = false;
    if (livingPablos.length === 0) {
      const livingRightHand = livingPlayers.find(
        (p) => assignmentsMap[p.id]?.role === "right_hand"
      );
      if (livingRightHand) {
        assignmentsMap[livingRightHand.id].role = "pablo";
        assignmentsMap[livingRightHand.id].promotedFromRightHand = true;
        assignmentsMap[livingRightHand.id].updatedAt = now;
        rightHandPromoted = true;
      }
    }

    // Refresh gangTeammates view for everyone after swaps/promotions
    for (const id of Object.keys(assignmentsMap)) {
      assignmentsMap[id].gangTeammates = computeGangTeammates(
        id,
        assignmentsMap,
        playersMap
      );
      if (assignmentsMap[id].role === "doctor") {
        assignmentsMap[id].doctorSelfHealUsed = doctorSelfHealUsed;
      }
    }

    // Persist updated players & assignments
    for (const p of Object.values(playersMap)) {
      tx.set(doc(db, "rooms", roomCode, "players", p.id), p);
    }
    for (const a of Object.values(assignmentsMap)) {
      tx.set(doc(db, "rooms", roomCode, "assignments", a.playerId), a);
    }

    const revealedRoles: Record<string, RoleId> = { ...room.revealedRoles };
    if (eliminatedPlayerId && eliminatedRole && room.settings.revealRoleOnElimination) {
      revealedRoles[eliminatedPlayerId] = eliminatedRole;
    }

    const nightSummary: NightSummary = {
      round: expectedRound,
      eliminatedPlayerId,
      eliminatedPlayerName,
      eliminatedRole:
        room.settings.revealRoleOnElimination ? eliminatedRole : null,
      doctorSaved,
      silencedPlayerId,
      silencedPlayerName,
      silenceWasted,
      rightHandPromoted,
    };

    // 7) Check Win Conditions
    const winResult = evaluateWinCondition(
      Object.values(playersMap),
      assignmentsMap
    );

    if (winResult) {
      // Reveal all roles on game end
      for (const a of Object.values(assignmentsMap)) {
        revealedRoles[a.playerId] = a.role;
      }
      tx.update(roomRef, {
        phase: "ended",
        phaseStartedAt: now,
        phaseEndsAt: null,
        silencedPlayerId: null,
        lastSilencedPlayerId: nextLastSilencedId,
        doctorSelfHealUsed,
        lastNightSummary: nightSummary,
        winner: winResult.winner,
        winReason: winResult.winReason,
        revealedRoles,
      });

      const endMsgId = makeMessageId();
      tx.set(doc(db, "rooms", roomCode, "messages", endMsgId), {
        id: endMsgId,
        senderId: null,
        senderName: "النظام",
        text: `${
          eliminatedPlayerName
            ? `تمت تصفية ${eliminatedPlayerName} الليلة. `
            : ""
        }${winResult.winReason}`,
        type: (winResult.winner === "gang"
          ? "alert_danger"
          : "alert_gold") as ChatMessageType,
        createdAt: now,
      });
      return;
    }

    // Transition to Day Discussion
    tx.update(roomRef, {
      phase: "day_discussion",
      phaseStartedAt: now,
      phaseEndsAt: now + room.settings.discussionSeconds * 1000,
      silencedPlayerId,
      lastSilencedPlayerId: nextLastSilencedId,
      doctorSelfHealUsed,
      lastNightSummary: nightSummary,
      revealedRoles,
    });

    // Post styled Day announcements in chat
    let offset = 0;
    const pushMsg = (text: string, type: ChatMessageType) => {
      offset += 1;
      const id = `${makeMessageId()}_${offset}`;
      tx.set(doc(db, "rooms", roomCode, "messages", id), {
        id,
        senderId: null,
        senderName: "النظام",
        text,
        type,
        createdAt: now + offset,
      });
    };

    if (eliminatedPlayerName) {
      const roleNote =
        room.settings.revealRoleOnElimination && eliminatedRole
          ? ` (دوره كان: ${ROLE_DEFINITIONS[eliminatedRole].nameAr})`
          : "";
      pushMsg(
        `أشرق الصباح بخبر صادم: تمت تصفية ${eliminatedPlayerName} الليلة!${roleNote}`,
        "alert_danger"
      );
    } else if (doctorSaved) {
      pushMsg(
        "أشرق الصباح بسلام: الطبيبة أنقذت الضحية الليلة!",
        "alert_success"
      );
    } else {
      pushMsg(
        "أشرق الصباح ولم يُصفَّ أحد هذه الليلة.",
        "system"
      );
    }

    if (silencedPlayerName) {
      pushMsg(
        `تم إسكات ${silencedPlayerName} لهذه الجولة! ممنوع يتكلم أو يكتب طوال الحوار.`,
        "alert_silence"
      );
    }
    });
  } catch (err) {
    console.error(
      `[PABLO][resolveNightPhase] Transaction failed for room ${roomCode} round ${expectedRound}:`,
      err
    );
    throw err;
  }
}

export async function transitionDiscussionToVoting(
  roomCode: string,
  expectedRound: number
): Promise<void> {
  const db = getDb();
  const roomRef = doc(db, "rooms", roomCode);
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as Room;
    if (room.phase !== "day_discussion" || room.round !== expectedRound) return;

    tx.update(roomRef, {
      phase: "voting",
      phaseStartedAt: now,
      phaseEndsAt: now + room.settings.votingSeconds * 1000,
    });

    const msgId = makeMessageId();
    tx.set(doc(db, "rooms", roomCode, "messages", msgId), {
      id: msgId,
      senderId: null,
      senderName: "النظام",
      text: "انتهى وقت الحوار! بدأت مرحلة التصويت الآن — المايك والشات مغلقان. صوّت لاستبعاد مشتبه به أو اختر «تسكيب».",
      type: "alert_danger" as ChatMessageType,
      createdAt: now,
    });
  });
}

export async function submitVote(
  roomCode: string,
  round: number,
  voterId: string,
  targetId: string // playerId or "SKIP"
): Promise<void> {
  const db = getDb();
  const voteId = `${round}_${voterId}`;
  const voteDoc: VoteRecord = {
    id: voteId,
    round,
    voterId,
    targetId,
    submittedAt: Date.now(),
  };
  await setDoc(doc(db, "rooms", roomCode, "votes", voteId), voteDoc);
}

export async function resolveVotingPhase(
  roomCode: string,
  expectedRound: number,
  playerIds: string[]
): Promise<void> {
  const db = getDb();
  const roomRef = doc(db, "rooms", roomCode);
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists()) return;
    const room = roomSnap.data() as Room;
    if (room.phase !== "voting" || room.round !== expectedRound) return;

    const playerRefs = playerIds.map((id) =>
      doc(db, "rooms", roomCode, "players", id)
    );
    const assignRefs = playerIds.map((id) =>
      doc(db, "rooms", roomCode, "assignments", id)
    );
    const voteRefs = playerIds.map((id) =>
      doc(db, "rooms", roomCode, "votes", `${expectedRound}_${id}`)
    );

    const [playerSnaps, assignSnaps, voteSnaps] = await Promise.all([
      Promise.all(playerRefs.map((r) => tx.get(r))),
      Promise.all(assignRefs.map((r) => tx.get(r))),
      Promise.all(voteRefs.map((r) => tx.get(r))),
    ]);

    const playersMap: Record<string, Player> = {};
    const assignmentsMap: Record<string, RoleAssignment> = {};
    const tallies: Record<string, number> = {};

    playerSnaps.forEach((s) => {
      if (s.exists()) {
        const p = s.data() as Player;
        playersMap[p.id] = { ...p };
      }
    });
    assignSnaps.forEach((s) => {
      if (s.exists()) {
        const a = s.data() as RoleAssignment;
        assignmentsMap[a.playerId] = { ...a };
      }
    });

    voteSnaps.forEach((s) => {
      if (!s.exists()) return;
      const vote = s.data() as VoteRecord;
      if (vote.round !== expectedRound) return;
      const voter = playersMap[vote.voterId];
      if (!voter || !voter.isAlive) return;
      if (vote.targetId === "SKIP" || playersMap[vote.targetId]?.isAlive) {
        tallies[vote.targetId] = (tallies[vote.targetId] ?? 0) + 1;
      }
    });

    let maxVotes = 0;
    let leaders: string[] = [];
    for (const [target, count] of Object.entries(tallies)) {
      if (count > maxVotes) {
        maxVotes = count;
        leaders = [target];
      } else if (count === maxVotes && count > 0) {
        leaders.push(target);
      }
    }

    const isTie = leaders.length !== 1 || maxVotes === 0;
    const isSkipWin = !isTie && leaders[0] === "SKIP";

    let eliminatedPlayerId: string | null = null;
    let eliminatedPlayerName: string | null = null;
    let eliminatedRole: RoleId | null = null;

    if (!isTie && !isSkipWin) {
      const victimId = leaders[0];
      if (playersMap[victimId]) {
        playersMap[victimId].isAlive = false;
        eliminatedPlayerId = victimId;
        eliminatedPlayerName = playersMap[victimId].name;
        eliminatedRole = assignmentsMap[victimId]?.role ?? null;
      }
    }

    // Check Right Hand -> Pablo promotion if all Pablos are now eliminated
    const livingPlayers = Object.values(playersMap).filter((p) => p.isAlive);
    const livingPablos = livingPlayers.filter(
      (p) => assignmentsMap[p.id]?.role === "pablo"
    );
    let rightHandPromoted = false;
    if (livingPablos.length === 0) {
      const livingRightHand = livingPlayers.find(
        (p) => assignmentsMap[p.id]?.role === "right_hand"
      );
      if (livingRightHand) {
        assignmentsMap[livingRightHand.id].role = "pablo";
        assignmentsMap[livingRightHand.id].promotedFromRightHand = true;
        assignmentsMap[livingRightHand.id].updatedAt = now;
        rightHandPromoted = true;
      }
    }

    // Refresh gangTeammates if promotion happened
    if (rightHandPromoted) {
      for (const id of Object.keys(assignmentsMap)) {
        assignmentsMap[id].gangTeammates = computeGangTeammates(
          id,
          assignmentsMap,
          playersMap
        );
      }
    }

    // Persist players & assignments
    for (const p of Object.values(playersMap)) {
      tx.set(doc(db, "rooms", roomCode, "players", p.id), p);
    }
    for (const a of Object.values(assignmentsMap)) {
      tx.set(doc(db, "rooms", roomCode, "assignments", a.playerId), a);
    }

    const revealedRoles: Record<string, RoleId> = { ...room.revealedRoles };
    if (
      eliminatedPlayerId &&
      eliminatedRole &&
      room.settings.revealRoleOnElimination
    ) {
      revealedRoles[eliminatedPlayerId] = eliminatedRole;
    }

    const votingSummary: VotingSummary = {
      round: expectedRound,
      eliminatedPlayerId,
      eliminatedPlayerName,
      eliminatedRole:
        room.settings.revealRoleOnElimination ? eliminatedRole : null,
      isTie,
      isSkipWin,
      tallies,
      rightHandPromoted,
    };

    const winResult = evaluateWinCondition(
      Object.values(playersMap),
      assignmentsMap
    );

    const voteAnnouncement = eliminatedPlayerName
      ? `قررت المدينة إقصاء ${eliminatedPlayerName} بالتصويت (${maxVotes} أصوات)${
          room.settings.revealRoleOnElimination && eliminatedRole
            ? ` — دوره كان: ${ROLE_DEFINITIONS[eliminatedRole].nameAr}`
            : ""
        }.`
      : isSkipWin
        ? `فاز خيار «تسكيب» (${maxVotes} أصوات) — لم يُستبعد أحد هذه الجولة.`
        : "تعادل في الأصوات — لم يُستبعد أحد هذه الجولة.";

    if (winResult) {
      for (const a of Object.values(assignmentsMap)) {
        revealedRoles[a.playerId] = a.role;
      }
      tx.update(roomRef, {
        phase: "ended",
        phaseStartedAt: now,
        phaseEndsAt: null,
        silencedPlayerId: null,
        lastVotingSummary: votingSummary,
        winner: winResult.winner,
        winReason: winResult.winReason,
        revealedRoles,
      });

      const msgId = makeMessageId();
      tx.set(doc(db, "rooms", roomCode, "messages", msgId), {
        id: msgId,
        senderId: null,
        senderName: "النظام",
        text: `${voteAnnouncement} ${winResult.winReason}`,
        type: (winResult.winner === "gang"
          ? "alert_danger"
          : "alert_gold") as ChatMessageType,
        createdAt: now,
      });
      return;
    }

    const nextRound = expectedRound + 1;
    const activeNightRoleCount = countLivingActiveNightRoles(
      Object.values(playersMap),
      assignmentsMap
    );

    tx.set(doc(db, "rooms", roomCode, "gangNight", String(nextRound)), {
      round: nextRound,
      proposals: {},
    } as GangNightDoc);

    tx.update(roomRef, {
      phase: "night",
      round: nextRound,
      phaseStartedAt: now,
      phaseEndsAt: now + room.settings.nightSeconds * 1000,
      silencedPlayerId: null,
      lastVotingSummary: votingSummary,
      revealedRoles,
      activeNightRoleCount,
    });

    const msgId = makeMessageId();
    tx.set(doc(db, "rooms", roomCode, "messages", msgId), {
      id: msgId,
      senderId: null,
      senderName: "النظام",
      text: `${voteAnnouncement} خيّم الليل رقم ${nextRound} على المدينة...`,
      type: (eliminatedPlayerName ? "alert_danger" : "system") as ChatMessageType,
      createdAt: now,
    });
  });
}

export async function resetRoomToLobby(
  roomCode: string,
  hostId: string,
  playerIds: string[]
): Promise<void> {
  const db = getDb();
  const roomRef = doc(db, "rooms", roomCode);
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) return;
    const room = snap.data() as Room;
    if (room.hostId !== hostId) {
      throw new Error("فقط مضيف الغرفة يمكنه إعادة فتح اللوبي.");
    }

    const playerSnaps = await Promise.all(
      playerIds.map((id) => tx.get(doc(db, "rooms", roomCode, "players", id)))
    );

    playerSnaps.forEach((s) => {
      if (s.exists()) {
        const p = s.data() as Player;
        tx.update(doc(db, "rooms", roomCode, "players", p.id), {
          isAlive: true,
        });
      }
    });

    tx.update(roomRef, {
      phase: "lobby",
      round: 0,
      phaseStartedAt: now,
      phaseEndsAt: null,
      silencedPlayerId: null,
      lastSilencedPlayerId: null,
      doctorSelfHealUsed: false,
      lastNightSummary: null,
      lastVotingSummary: null,
      winner: null,
      winReason: null,
      revealedRoles: {},
      activeNightRoleCount: 0,
    });

    const msgId = makeMessageId();
    tx.set(doc(db, "rooms", roomCode, "messages", msgId), {
      id: msgId,
      senderId: null,
      senderName: "النظام",
      text: "تمت إعادة الغرفة إلى اللوبي لبدء جولة جديدة! المايك والشات مفتوحان للجميع.",
      type: "alert_gold" as ChatMessageType,
      createdAt: now,
    });
  });
}

export async function fillRoomWithBots(
  roomCode: string,
  hostId: string,
  targetCount = MIN_PLAYERS
): Promise<number> {
  const db = getDb();
  const roomSnap = await getDoc(doc(db, "rooms", roomCode));
  if (!roomSnap.exists()) {
    throw new Error("الغرفة غير موجودة.");
  }
  const room = roomSnap.data() as Room;
  if (room.hostId !== hostId) {
    throw new Error("فقط مضيف الغرفة يمكنه إضافة البوتات.");
  }
  if (room.phase !== "lobby") {
    throw new Error("لا يمكن إضافة بوتات بعد بدء المباراة.");
  }

  const playersSnap = await getDocs(collection(db, "rooms", roomCode, "players"));
  const existingPlayers = playersSnap.docs.map((d) => d.data() as Player);

  const needed = Math.max(0, targetCount - existingPlayers.length);
  if (needed === 0) return 0;

  const botNames = pickNextAvailableBotNames(existingPlayers, needed);
  if (botNames.length === 0) {
    throw new Error("جميع أسماء البوتات المعتمدة مستخدمة حالياً في الغرفة.");
  }

  const now = Date.now();
  const batch = writeBatch(db);

  botNames.forEach((name, idx) => {
    const botId = `bot_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
    const botPlayer: Player = {
      id: botId,
      name,
      isHost: false,
      isBot: true,
      isAlive: true,
      joinedAt: now + idx + 1,
      avatarColor: pickAvatarColor(botId + name),
      isConnected: true,
      lastSeenAt: now,
    };
    batch.set(doc(db, "rooms", roomCode, "players", botId), botPlayer);
  });

  const msgId = makeMessageId();
  batch.set(doc(db, "rooms", roomCode, "messages", msgId), {
    id: msgId,
    senderId: null,
    senderName: "النظام",
    text: `تمت إضافة ${botNames.length} بوت لإكمال الغرفة: ${botNames.join("، ")}.`,
    type: "alert_gold" as ChatMessageType,
    createdAt: now + botNames.length + 2,
  });

  await batch.commit();
  return botNames.length;
}

export async function removeAllBots(
  roomCode: string,
  hostId: string
): Promise<number> {
  const db = getDb();
  const roomSnap = await getDoc(doc(db, "rooms", roomCode));
  if (!roomSnap.exists()) return 0;
  const room = roomSnap.data() as Room;
  if (room.hostId !== hostId || room.phase !== "lobby") return 0;

  const playersSnap = await getDocs(collection(db, "rooms", roomCode, "players"));
  const bots = playersSnap.docs
    .map((d) => d.data() as Player)
    .filter((p) => p.isBot);

  if (bots.length === 0) return 0;

  const batch = writeBatch(db);
  bots.forEach((bot) => {
    batch.delete(doc(db, "rooms", roomCode, "players", bot.id));
  });
  const msgId = makeMessageId();
  batch.set(doc(db, "rooms", roomCode, "messages", msgId), {
    id: msgId,
    senderId: null,
    senderName: "النظام",
    text: `أزال المضيف ${bots.length} بوت من غرفة الانتظار.`,
    type: "system" as ChatMessageType,
    createdAt: Date.now(),
  });

  await batch.commit();
  return bots.length;
}

export async function fillAndStartWithBots(
  roomCode: string,
  hostId: string
): Promise<void> {
  await fillRoomWithBots(roomCode, hostId, MIN_PLAYERS);
  await startGame(roomCode, hostId);
}

export async function fetchRoomAssignmentsForHost(
  roomCode: string
): Promise<Record<string, RoleAssignment>> {
  const db = getDb();
  const snap = await getDocs(collection(db, "rooms", roomCode, "assignments"));
  const map: Record<string, RoleAssignment> = {};
  snap.docs.forEach((d) => {
    const data = d.data() as RoleAssignment;
    map[data.playerId] = data;
  });
  return map;
}

export async function sendBotChatMessage(
  roomCode: string,
  room: Room,
  bot: Player,
  text: string
): Promise<void> {
  if (!bot.isBot) return;
  const trimmed = text.trim();
  if (!trimmed) return;

  const isSilenced = room.silencedPlayerId === bot.id;
  const lockCheck = canPlayerSpeakAndChat(room.phase, bot.isAlive, isSilenced);
  if (!lockCheck.allowed) return;

  const db = getDb();
  const id = makeMessageId();
  await setDoc(doc(db, "rooms", roomCode, "messages", id), {
    id,
    senderId: bot.id,
    senderName: `${bot.name} (بوت)`,
    text: trimmed.slice(0, 240),
    type: "chat" as ChatMessageType,
    createdAt: Date.now(),
  });
}

export async function sendChatMessage(
  roomCode: string,
  room: Room,
  sender: Player,
  text: string
): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;

  const isSilenced = room.silencedPlayerId === sender.id;
  const lockCheck = canPlayerSpeakAndChat(room.phase, sender.isAlive, isSilenced);
  if (!lockCheck.allowed) {
    throw new Error(
      lockCheck.reasonAr ?? "الشات مغلق حالياً."
    );
  }

  const db = getDb();
  const id = makeMessageId();
  await setDoc(doc(db, "rooms", roomCode, "messages", id), {
    id,
    senderId: sender.id,
    senderName: sender.name,
    text: trimmed.slice(0, 400),
    type: "chat" as ChatMessageType,
    createdAt: Date.now(),
  });
}
