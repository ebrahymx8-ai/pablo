import { PlayerSession } from "@/types/game";

const SESSION_KEY = "pablo_player_session_v1";

function generateFallbackId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `plr_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  }
  return `plr_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
}

export function loadPlayerSession(): PlayerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerSession>;
    if (typeof parsed.playerId === "string" && parsed.playerId.length > 0) {
      return {
        playerId: parsed.playerId,
        displayName: typeof parsed.displayName === "string" ? parsed.displayName : "",
        lastRoomCode:
          typeof parsed.lastRoomCode === "string" ? parsed.lastRoomCode : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function savePlayerSession(session: PlayerSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function ensurePlayerId(preferredUid?: string | null): string {
  const existing = loadPlayerSession();
  if (preferredUid) {
    const next: PlayerSession = {
      playerId: preferredUid,
      displayName: existing?.displayName ?? "",
      lastRoomCode: existing?.lastRoomCode,
    };
    savePlayerSession(next);
    return preferredUid;
  }
  if (existing?.playerId) {
    return existing.playerId;
  }
  const created = generateFallbackId();
  savePlayerSession({ playerId: created, displayName: "" });
  return created;
}

export function updateSessionNameAndRoom(
  playerId: string,
  displayName: string,
  lastRoomCode?: string
): PlayerSession {
  const next: PlayerSession = {
    playerId,
    displayName: displayName.trim(),
    lastRoomCode,
  };
  savePlayerSession(next);
  return next;
}
