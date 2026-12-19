export type ThemeId =
  | "cartel-light"
  | "girls-pink-light"
  | "boys-noir-gold-light"
  | "village";

export type RoleId =
  | "pablo"
  | "right_hand"
  | "doctor"
  | "detective"
  | "con_artist"
  | "citizen";

export type TeamId = "gang" | "town" | "neutral";

export type GamePhase =
  | "lobby"
  | "night"
  | "day_discussion"
  | "voting"
  | "ended";

export interface RoomSettings {
  discussionSeconds: number;
  nightSeconds: number;
  votingSeconds: number;
  enableDoctor: boolean;
  enableDetective: boolean;
  enableConArtist: boolean;
  doublePablo: boolean;
  revealRoleOnElimination: boolean;
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  discussionSeconds: 120,
  nightSeconds: 45,
  votingSeconds: 45,
  enableDoctor: true,
  enableDetective: true,
  enableConArtist: false,
  doublePablo: false,
  revealRoleOnElimination: true,
};

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  isAlive: boolean;
  joinedAt: number;
  avatarColor: string;
  isConnected: boolean;
  lastSeenAt: number;
}

export interface GangTeammate {
  id: string;
  name: string;
  role: "pablo" | "right_hand";
}

export interface InvestigationRecord {
  round: number;
  targetId: string;
  targetName: string;
  result: "gang" | "innocent";
  resolvedAt: number;
}

export interface RoleAssignment {
  playerId: string;
  role: RoleId;
  originalRole: RoleId;
  promotedFromRightHand?: boolean;
  gangTeammates?: GangTeammate[];
  investigationHistory?: InvestigationRecord[];
  doctorSelfHealUsed?: boolean;
  updatedAt: number;
}

export type NightActionType =
  | "kill"
  | "silence"
  | "protect"
  | "investigate"
  | "swap_self"
  | "swap_others"
  | "skip";

export interface NightAction {
  id: string;
  round: number;
  playerId: string;
  role: RoleId;
  actionType: NightActionType;
  targetId: string | null;
  secondTargetId?: string | null;
  submittedAt: number;
}

export interface GangNightProposal {
  pabloId: string;
  pabloName: string;
  targetId: string | null;
  targetName: string | null;
  confirmed: boolean;
  updatedAt: number;
}

export interface GangNightDoc {
  round: number;
  proposals: Record<string, GangNightProposal>;
}

export interface VoteRecord {
  id: string;
  round: number;
  voterId: string;
  targetId: string; // playerId or "SKIP"
  submittedAt: number;
}

export interface NightSummary {
  round: number;
  eliminatedPlayerId: string | null;
  eliminatedPlayerName: string | null;
  eliminatedRole: RoleId | null;
  doctorSaved: boolean;
  silencedPlayerId: string | null;
  silencedPlayerName: string | null;
  silenceWasted: boolean;
  rightHandPromoted: boolean;
}

export interface VotingSummary {
  round: number;
  eliminatedPlayerId: string | null;
  eliminatedPlayerName: string | null;
  eliminatedRole: RoleId | null;
  isTie: boolean;
  isSkipWin: boolean;
  tallies: Record<string, number>;
  rightHandPromoted: boolean;
}

export interface RoundHistoryEntry {
  round: number;
  night: {
    eliminatedPlayerName: string | null;
    eliminatedRole: RoleId | null;
    doctorSaved: boolean;
    silencedPlayerName: string | null;
  } | null;
  voting: {
    eliminatedPlayerName: string | null;
    eliminatedRole: RoleId | null;
    isTie: boolean;
    isSkipWin: boolean;
  } | null;
  updatedAt: number;
}

export interface Room {
  code: string;
  hostId: string;
  theme?: ThemeId;
  phase: GamePhase;
  round: number;
  settings: RoomSettings;
  createdAt: number;
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  silencedPlayerId: string | null;
  lastSilencedPlayerId: string | null;
  doctorSelfHealUsed: boolean;
  lastNightSummary: NightSummary | null;
  lastVotingSummary: VotingSummary | null;
  roundHistory?: RoundHistoryEntry[];
  winner: "town" | "gang" | null;
  winReason: string | null;
  revealedRoles: Record<string, RoleId>;
  activeNightRoleCount: number;
}

export type ChatMessageType =
  | "chat"
  | "system"
  | "alert_danger"
  | "alert_success"
  | "alert_gold"
  | "alert_silence";

export interface ChatMessage {
  id: string;
  senderId: string | null;
  senderName: string;
  text: string;
  type: ChatMessageType;
  createdAt: number;
}

export interface WebRTCSignal {
  id: string;
  from: string;
  to: string;
  type: "offer" | "answer" | "ice";
  sdp?: string;
  candidate?: RTCIceCandidateInit;
  createdAt: number;
}

export interface PlayerSession {
  playerId: string;
  displayName: string;
  lastRoomCode?: string;
}
