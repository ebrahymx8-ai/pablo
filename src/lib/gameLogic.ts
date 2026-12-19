import { isGangRole, ROLE_DEFINITIONS } from "@/lib/roles";
import {
  GangTeammate,
  Player,
  RoleAssignment,
  RoleId,
  RoomSettings,
} from "@/types/game";

export const MIN_PLAYERS = 6;
export const MAX_PLAYERS = 16;

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode(length = 6): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = "";
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return code;
}

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    let j: number;
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      j = buf[0] % (i + 1);
    } else {
      j = Math.floor(Math.random() * (i + 1));
    }
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function validateStartGame(
  players: Player[],
  settings: RoomSettings
): string | null {
  if (players.length < MIN_PLAYERS) {
    return `يلزم وجود ${MIN_PLAYERS} لاعبين على الأقل لبدء المباراة (الحالي: ${players.length}).`;
  }
  if (settings.doublePablo && players.length < 7) {
    return "وضع «اثنين بابلو» يتطلب 7 لاعبين على الأقل للحفاظ على توازن العصابة والمدينة.";
  }

  let requiredRoles = 1; // Right Hand
  requiredRoles += settings.doublePablo ? 2 : 1; // Pablo(s)
  if (settings.enableDoctor) requiredRoles += 1;
  if (settings.enableDetective) requiredRoles += 1;
  if (settings.enableConArtist) requiredRoles += 1;

  if (requiredRoles > players.length) {
    return "عدد الأدوار الخاصة المفعّلة يتجاوز عدد اللاعبين الحاليين في الغرفة.";
  }

  if (settings.discussionSeconds < 30 || settings.discussionSeconds > 600) {
    return "مدة مؤقت الحوار يجب أن تكون بين 30 و600 ثانية.";
  }
  if (settings.nightSeconds < 15 || settings.nightSeconds > 180) {
    return "مدة مرحلة الليل يجب أن تكون بين 15 و180 ثانية.";
  }
  if (settings.votingSeconds < 15 || settings.votingSeconds > 180) {
    return "مدة التصويت يجب أن تكون بين 15 و180 ثانية.";
  }

  return null;
}

export function buildRoleDeck(
  playerCount: number,
  settings: RoomSettings
): RoleId[] {
  const roles: RoleId[] = ["pablo", "right_hand"];
  if (settings.doublePablo) {
    roles.push("pablo");
  }
  if (settings.enableDoctor) {
    roles.push("doctor");
  }
  if (settings.enableDetective) {
    roles.push("detective");
  }
  if (settings.enableConArtist) {
    roles.push("con_artist");
  }
  while (roles.length < playerCount) {
    roles.push("citizen");
  }
  return shuffleArray(roles);
}

export function computeGangTeammates(
  forPlayerId: string,
  assignments: Record<string, RoleAssignment>,
  players: Record<string, Player>
): GangTeammate[] {
  const self = assignments[forPlayerId];
  if (!self || !isGangRole(self.role)) return [];

  const teammates: GangTeammate[] = [];
  for (const [id, assignment] of Object.entries(assignments)) {
    if (id === forPlayerId) continue;
    if (assignment.role === "pablo" || assignment.role === "right_hand") {
      const player = players[id];
      if (player) {
        teammates.push({
          id,
          name: player.name,
          role: assignment.role,
        });
      }
    }
  }
  return teammates;
}

export function countLivingActiveNightRoles(
  players: Player[],
  assignments: Record<string, RoleAssignment>
): number {
  let count = 0;
  for (const player of players) {
    if (!player.isAlive) continue;
    const role = assignments[player.id]?.role;
    if (role && ROLE_DEFINITIONS[role].hasNightAction) {
      count += 1;
    }
  }
  return count;
}

export function evaluateWinCondition(
  players: Player[],
  assignments: Record<string, RoleAssignment>
): { winner: "town" | "gang"; winReason: string } | null {
  let livingGang = 0;
  let livingNonGang = 0;

  for (const player of players) {
    if (!player.isAlive) continue;
    const role = assignments[player.id]?.role ?? "citizen";
    if (isGangRole(role)) {
      livingGang += 1;
    } else {
      livingNonGang += 1;
    }
  }

  if (livingGang === 0) {
    return {
      winner: "town",
      winReason:
        "تم إقصاء جميع أفراد عصابة بابلو (بابلو والذراع اليمين)! المدينة تنتصر.",
    };
  }

  if (livingGang >= livingNonGang) {
    return {
      winner: "gang",
      winReason:
        "تساوى أو تفوّق عدد أفراد عصابة بابلو على بقية الأحياء! العصابة تسيطر على المدينة.",
    };
  }

  return null;
}

export function formatSecondsArabic(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
