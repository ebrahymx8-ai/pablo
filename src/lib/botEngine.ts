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

export async function requestBotGeminiReply(params: {
  botName: string;
  botRole: string;
  alivePlayers: string[];
  recentMessages: Array<{ senderName: string; text: string }>;
  investigatedResult?: {
    targetName: string;
    result: "gang" | "innocent";
  } | null;
  fallbackParams: {
    bot: Player;
    livingPlayers: Player[];
    room: Room;
    usedMessages: Set<string>;
  };
}): Promise<string> {
  try {
    const res = await fetch("/api/bot-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        botName: params.botName,
        botRole: params.botRole,
        alivePlayers: params.alivePlayers,
        recentMessages: params.recentMessages.slice(-8),
        investigatedResult: params.investigatedResult ?? null,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { reply?: string };
      if (typeof data.reply === "string" && data.reply.trim().length > 0) {
        return data.reply.trim();
      }
    }
  } catch {
    // Fall back to local Arabic reply if network/API fails
  }
  return generateBotDayChatMessage(params.fallbackParams);
}

/**
 * Generates a short, natural Arabic discussion chat message for a living, non-silenced bot.
 */
export function generateBotDayChatMessage(params: {
  bot: Player;
  livingPlayers: Player[];
  room: Room;
  usedMessages: Set<string>;
}): string {
  const { bot, livingPlayers, room, usedMessages } = params;
  const others = livingPlayers.filter((p) => p.id !== bot.id);
  const candidates: string[] = [];

  if (room.lastNightSummary?.doctorSaved) {
    candidates.push(...DOCTOR_SAVED_LINES);
  }

  if (others.length > 0 && Math.random() < 0.55) {
    const suspect = pickRandom(others);
    if (suspect) {
      for (const tpl of SUSPECT_DAY_TEMPLATES) {
        candidates.push(tpl.replace("{name}", suspect.name));
      }
    }
  }

  candidates.push(...GENERIC_DAY_LINES);

  const unused = candidates.filter((line) => !usedMessages.has(line));
  const pool = unused.length > 0 ? unused : GENERIC_DAY_LINES;
  return pickRandom(pool) ?? GENERIC_DAY_LINES[0];
}
