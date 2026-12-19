import { isGangRole } from "@/lib/roles";
import {
  NightActionType,
  Player,
  RoleAssignment,
  Room,
} from "@/types/game";

/**
 * Fixed official bot display names list — strictly selected in this exact order,
 * skipping any name currently taken by a real player or an existing bot in the room.
 */
export const BOT_NAMES_ORDER = [
  "إبراهيم",
  "سعد",
  "ياسين",
  "صالح",
  "عمار",
  "حسام",
] as const;

export function pickNextAvailableBotNames(
  existingPlayers: Player[],
  countNeeded: number
): string[] {
  if (countNeeded <= 0) return [];
  const takenNames = new Set(
    existingPlayers.map((p) => p.name.trim().toLowerCase())
  );

  const chosen: string[] = [];
  for (const candidate of BOT_NAMES_ORDER) {
    if (chosen.length >= countNeeded) break;
    const normalized = candidate.trim().toLowerCase();
    if (!takenNames.has(normalized)) {
      chosen.push(candidate);
      takenNames.add(normalized);
    }
  }
  return chosen;
}

function pickRandom<T>(items: T[]): T | null {
  if (items.length === 0) return null;
  const idx = Math.floor(Math.random() * items.length);
  return items[idx] ?? null;
}

export interface BotNightDecision {
  actionType: NightActionType;
  targetId: string | null;
  targetName: string | null;
  secondTargetId?: string | null;
}

/**
 * Computes a logical, rule-compliant night action for a living AI Bot.
 */
export function decideBotNightAction(params: {
  bot: Player;
  assignment: RoleAssignment;
  allPlayers: Player[];
  allAssignments: Record<string, RoleAssignment>;
  room: Room;
}): BotNightDecision | null {
  const { bot, assignment, allPlayers, allAssignments, room } = params;
  const living = allPlayers.filter((p) => p.isAlive);
  const livingOthers = living.filter((p) => p.id !== bot.id);

  switch (assignment.role) {
    case "pablo": {
      // Pick a living target strictly OUTSIDE the gang
      const nonGangLiving = livingOthers.filter((p) => {
        const targetRole = allAssignments[p.id]?.role ?? "citizen";
        return !isGangRole(targetRole);
      });
      const target = pickRandom(
        nonGangLiving.length > 0 ? nonGangLiving : livingOthers
      );
      if (!target) return null;
      return {
        actionType: "kill",
        targetId: target.id,
        targetName: target.name,
      };
    }

    case "right_hand": {
      // Pick a living player to silence (cannot repeat lastSilencedPlayerId, prefer non-gang)
      const eligible = livingOthers.filter(
        (p) => p.id !== room.lastSilencedPlayerId
      );
      const nonGangEligible = eligible.filter((p) => {
        const targetRole = allAssignments[p.id]?.role ?? "citizen";
        return !isGangRole(targetRole);
      });
      const target = pickRandom(
        nonGangEligible.length > 0 ? nonGangEligible : eligible
      );
      if (!target) {
        return { actionType: "skip", targetId: null, targetName: null };
      }
      return {
        actionType: "silence",
        targetId: target.id,
        targetName: target.name,
      };
    }

    case "doctor": {
      // Protect a living player (respecting once-per-game self-heal)
      const eligible = room.doctorSelfHealUsed ? livingOthers : living;
      const target = pickRandom(eligible);
      if (!target) return null;
      return {
        actionType: "protect",
        targetId: target.id,
        targetName: target.name,
      };
    }

    case "detective": {
      // Investigate a living player (prefer not already investigated)
      const alreadyChecked = new Set(
        (assignment.investigationHistory ?? []).map((h) => h.targetId)
      );
      const unchecked = livingOthers.filter((p) => !alreadyChecked.has(p.id));
      const target = pickRandom(
        unchecked.length > 0 ? unchecked : livingOthers
      );
      if (!target) return null;
      return {
        actionType: "investigate",
        targetId: target.id,
        targetName: target.name,
      };
    }

    case "con_artist": {
      // Choose randomly between swap_self, swap_others, or skip
      const roll = Math.random();
      if (roll < 0.45 && livingOthers.length >= 1) {
        const target = pickRandom(livingOthers);
        if (target) {
          return {
            actionType: "swap_self",
            targetId: target.id,
            targetName: target.name,
          };
        }
      } else if (roll < 0.85 && livingOthers.length >= 2) {
        const first = pickRandom(livingOthers);
        const rest = livingOthers.filter((p) => p.id !== first?.id);
        const second = pickRandom(rest);
        if (first && second) {
          return {
            actionType: "swap_others",
            targetId: first.id,
            targetName: first.name,
            secondTargetId: second.id,
          };
        }
      }
      return { actionType: "skip", targetId: null, targetName: null };
    }

    case "citizen":
    default:
      return null;
  }
}

/**
 * Picks a random living target for a bot's vote (never votes for itself).
 */
export function decideBotVoteTarget(
  bot: Player,
  allPlayers: Player[]
): string | null {
  const livingOthers = allPlayers.filter((p) => p.isAlive && p.id !== bot.id);
  const picked = pickRandom(livingOthers);
  return picked ? picked.id : null;
}

const GENERIC_DAY_LINES = [
  "أحس فيه أحد هادي بزيادة اليوم 👀",
  "لا نستعجل بالتصويت، خلونا نسمع كلام الجميع أول.",
  "أنا بريء تماماً يا جماعة، ركزوا على اللي يتجنب الكلام!",
  "الوضع مشبوه اليوم... مين تتوقعون بابلو؟",
  "الليلة الماضية كانت متوترة، لازم نطلع واحد من العصابة هالجولة.",
  "أشوف إن العصابة تحاول تشتت انتباهنا، خلونا نركز!",
  "عندكم أي أدلة ولا بنمشي بالإحساس؟ 🤔",
  "لو طلعنا بريء اليوم بنعطي العصابة فرصة، فكّروا زين.",
];

const SUSPECT_DAY_TEMPLATES = [
  "بصراحة عندي شك بسيط في {name}، وش رأيكم؟",
  "يا {name} ما سمعنا تحليلك للحين، تكلم خلنا نعرف!",
  "أحس {name} يعرف أكثر مما يقول 😅",
  "لو اضطرينا نصوّت اليوم، عيني على {name}.",
];

const DOCTOR_SAVED_LINES = [
  "كفو يا الطبيبة! أنقذتِ الموقف الليلة 👏",
  "الطبيبة أسطورية والله! بس العصابة لسه بيننا.",
];

export interface BotRecentMessagePayload {
  senderName: string;
  senderType: "human" | "bot" | "system";
  text: string;
}

export interface BotNightSummaryPayload {
  round: number;
  eliminatedPlayerName: string | null;
  eliminatedRoleAr: string | null;
  doctorSaved: boolean;
  silencedPlayerName: string | null;
}

export interface BotReplyToPayload {
  senderName: string;
  senderType: "human" | "bot";
  text: string;
}

export interface BotGeminiReplyResult {
  reply: string;
  source: "gemini" | "fallback";
  debugReason: string;
  modelUsed?: string;
  latencyMs?: number;
}

/**
 * Finds the first living player whose display name appears in `text`.
 */
export function findMentionedPlayer(
  text: string,
  players: Player[],
  excludePlayerId?: string | null
): Player | null {
  const cleanText = text.trim();
  if (!cleanText) return null;
  const sorted = [...players]
    .filter((p) => p.isAlive && p.id !== excludePlayerId)
    .sort((a, b) => b.name.trim().length - a.name.trim().length);

  for (const candidate of sorted) {
    const cleanName = candidate.name.trim();
    if (cleanName.length >= 2 && cleanText.includes(cleanName)) {
      return candidate;
    }
  }
  return null;
}

export async function requestBotGeminiReply(params: {
  botName: string;
  botRole: string;
  alivePlayers: string[];
  mutedPlayerNames: string[];
  deadOrEliminatedNames: string[];
  lastSpeakerName: string | null;
  lastBotReplies: string[];
  recentMessages: BotRecentMessagePayload[];
  lastNightSummary: BotNightSummaryPayload | null;
  replyToMessage: BotReplyToPayload | null;
  targetBotName: string | null;
  investigatedResult?: {
    targetName: string;
    result: "gang" | "innocent";
  } | null;
  fallbackParams: {
    bot: Player;
    livingPlayers: Player[];
    mutedPlayerNames: string[];
    deadOrEliminatedNames: string[];
    room: Room;
    usedMessages: Set<string>;
    replyToMessage?: BotReplyToPayload | null;
  };
}): Promise<BotGeminiReplyResult> {
  const mutedCount = params.mutedPlayerNames.length;
  const eliminatedCount = params.deadOrEliminatedNames.length;

  const logOutcome = (outcome: BotGeminiReplyResult) => {
    const payload = {
      botName: params.botName,
      botRole: params.botRole,
      source: outcome.source,
      debugReason: outcome.debugReason,
      excludedCounts: {
        muted: mutedCount,
        eliminated: eliminatedCount,
      },
      ...(outcome.modelUsed ? { modelUsed: outcome.modelUsed } : {}),
      ...(typeof outcome.latencyMs === "number"
        ? { latencyMs: outcome.latencyMs }
        : {}),
    };
    if (outcome.source === "fallback") {
      console.warn("[PABLO_BOT_CHAT][FALLBACK]", payload);
    } else {
      console.log("[PABLO_BOT_CHAT][GEMINI]", payload);
    }
  };

  try {
    const res = await fetch("/api/bot-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        botName: params.botName,
        botRole: params.botRole,
        alivePlayers: params.alivePlayers,
        mutedPlayerNames: params.mutedPlayerNames,
        deadOrEliminatedNames: params.deadOrEliminatedNames,
        lastSpeakerName: params.lastSpeakerName,
        lastBotReplies: params.lastBotReplies.slice(-8),
        recentMessages: params.recentMessages.slice(-8),
        lastNightSummary: params.lastNightSummary,
        replyToMessage: params.replyToMessage,
        targetBotName: params.targetBotName,
        investigatedResult: params.investigatedResult ?? null,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        reply?: string;
        source?: "gemini" | "fallback";
        debugReason?: string;
        modelUsed?: string;
        latencyMs?: number;
      };
      if (typeof data.reply === "string" && data.reply.trim().length > 0) {
        const outcome: BotGeminiReplyResult = {
          reply: data.reply.trim(),
          source: data.source === "gemini" ? "gemini" : "fallback",
          debugReason:
            data.debugReason ?? (data.source === "gemini" ? "ok" : "unknown"),
          modelUsed: data.modelUsed,
          latencyMs: data.latencyMs,
        };
        logOutcome(outcome);
        return outcome;
      }
      const outcome: BotGeminiReplyResult = {
        reply: generateBotDayChatMessage(params.fallbackParams),
        source: "fallback",
        debugReason: "client_empty_payload",
      };
      logOutcome(outcome);
      return outcome;
    }
    const outcome: BotGeminiReplyResult = {
      reply: generateBotDayChatMessage(params.fallbackParams),
      source: "fallback",
      debugReason: `http_${res.status}`,
    };
    logOutcome(outcome);
    return outcome;
  } catch {
    const outcome: BotGeminiReplyResult = {
      reply: generateBotDayChatMessage(params.fallbackParams),
      source: "fallback",
      debugReason: "network_error",
    };
    logOutcome(outcome);
    return outcome;
  }
}

/**
 * Generates a short, context-aware Saudi Arabic discussion message when API is unreachable.
 * Strictly excludes muted and dead/eliminated players from direct addressing.
 */
export function generateBotDayChatMessage(params: {
  bot: Player;
  livingPlayers: Player[];
  mutedPlayerNames: string[];
  deadOrEliminatedNames: string[];
  room: Room;
  usedMessages: Set<string>;
  replyToMessage?: BotReplyToPayload | null;
}): string {
  const {
    bot,
    livingPlayers,
    mutedPlayerNames,
    deadOrEliminatedNames,
    room,
    usedMessages,
    replyToMessage,
  } = params;

  const norm = (s: string) => s.replace(/\s*\(بوت\)\s*$/u, "").trim().toLowerCase();
  const mutedSet = new Set(mutedPlayerNames.map(norm));
  const deadSet = new Set(deadOrEliminatedNames.map(norm));

  const speakableOthers = livingPlayers.filter((p) => {
    const n = norm(p.name);
    return p.id !== bot.id && !mutedSet.has(n) && !deadSet.has(n);
  });

  const randomSpeakable = pickRandom(speakableOthers)?.name ?? null;
  const candidates: string[] = [];

  if (replyToMessage) {
    const sender = replyToMessage.senderName.replace(/\s*\(بوت\)\s*$/u, "").trim();
    const senderNorm = norm(sender);
    const canAddressSender =
      Boolean(sender) &&
      senderNorm !== norm(bot.name) &&
      !mutedSet.has(senderNorm) &&
      !deadSet.has(senderNorm);

    if (canAddressSender) {
      if (replyToMessage.text.includes(bot.name)) {
        candidates.push(
          randomSpeakable
            ? `مالي علاقة بالعصابة يا ${sender}، يا ${randomSpeakable} وش رايك؟`
            : `مالي علاقة بالعصابة يا ${sender}، ركز زين قبل التصويت!`,
          randomSpeakable
            ? `استعجلت بالحكم علي يا ${sender}، خلنا نسمع رأي ${randomSpeakable}.`
            : `استعجلت بالحكم علي يا ${sender}، أنا مع المدينة.`
        );
      } else {
        candidates.push(
          randomSpeakable
            ? `كلامك مهم يا ${sender}، بس وش وجهة نظر ${randomSpeakable}؟`
            : `كلامك مهم يا ${sender}، خلنا نفكر بهدوء قبل التصويت.`,
          randomSpeakable
            ? `لحظة يا ${sender}، نحتاج نسمع رأي ${randomSpeakable} أول.`
            : `لحظة يا ${sender}، لا نستعجل بالحكم.`
        );
      }
    }
  }

  if (room.lastNightSummary?.eliminatedPlayerName) {
    const fallen = room.lastNightSummary.eliminatedPlayerName;
    candidates.push(
      randomSpeakable
        ? `خسارة خروج ${fallen} الليلة، يا ${randomSpeakable} مين تتوقع استهدفه؟`
        : `خسارة خروج ${fallen} الليلة، لازم نكشف العصابة اليوم.`,
      randomSpeakable
        ? `ليش بابلو صفّى ${fallen} بالذات؟ عطنا تحليلك يا ${randomSpeakable}.`
        : `تصفية ${fallen} فيها لغز، خلونا نركز بالتصويت.`
    );
  } else if (room.lastNightSummary?.doctorSaved) {
    candidates.push(...DOCTOR_SAVED_LINES);
  } else if (room.lastNightSummary?.silencedPlayerName) {
    const silenced = room.lastNightSummary.silencedPlayerName;
    candidates.push(
      randomSpeakable
        ? `إسكات ${silenced} غريب، يا ${randomSpeakable} وش تفسيرك؟`
        : `إسكات ${silenced} يخلينا نركز أكثر قبل التصويت.`
    );
  }

  if (randomSpeakable) {
    for (const tpl of SUSPECT_DAY_TEMPLATES) {
      candidates.push(tpl.replace("{name}", randomSpeakable));
    }
  }

  candidates.push(...GENERIC_DAY_LINES);

  const unused = candidates.filter((line) => !usedMessages.has(line));
  const pool = unused.length > 0 ? unused : GENERIC_DAY_LINES;
  return pickRandom(pool) ?? GENERIC_DAY_LINES[0];
}
