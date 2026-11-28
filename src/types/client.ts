import { BoardArms, LudoMatchState } from '../shared/ludoEngine';
import { GraphicsQuality, Language, ThemeMode } from '../shared/catalog';

export interface UserProfile {
  id: string;
  username: string;
  isGuest: boolean;
  avatarId: string;
  frameId: string;
  titleId: string;
  coins: number;
  gems: number;
  xp: number;
  level: number;
  wins: number;
  losses: number;
  captures: number;
  sixesRolled: number;
  dailyStreak: number;
  lastDailyClaim: string | null;
  lastWheelSpin: string | null;
  ownedItems: string[];
  equipped: {
    dice: string;
    token: string;
    board: string;
    frame: string;
    title: string;
  };
  friends: string[];
  friendRequestsIn: string[];
  friendRequestsOut: string[];
  blocked: string[];
  privacy: {
    allowFriendRequests: boolean;
    showOnline: boolean;
    allowStrangersInvite: boolean;
  };
  achievements: string[];
  dailyQuests: {
    date: string;
    matchesPlayed: number;
    wins: number;
    captures: number;
    sixes: number;
    claimedIds: string[];
  };
  tournaments: {
    dailyPoints: number;
    weeklyPoints: number;
    joinedDaily: boolean;
    joinedWeekly: boolean;
  };
  lastSeen: string;
}

export interface PublicPlayer {
  id: string;
  username: string;
  avatarId: string;
  frameId: string;
  titleId?: string;
  level: number;
  wins: number;
  online: boolean;
  lastSeen: string;
}

export interface RoomParticipant {
  userId: string;
  name: string;
  avatarId: string;
  frameId: string;
  isAI: boolean;
  ready: boolean;
}

export interface RoomChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sticker?: string;
  ts: string;
}

export interface OnlineRoomView {
  code: string;
  isPrivate: boolean;
  pin: string | null;
  hostId: string;
  arms: BoardArms;
  maxPlayers: number;
  participants: RoomParticipant[];
  status: 'waiting' | 'playing' | 'finished';
  matchState: LudoMatchState | null;
  chat: RoomChatMessage[];
}

export interface DirectMessageView {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  sticker?: string;
  ts: string;
}

export interface GameInvite {
  id: string;
  fromId: string;
  fromName: string;
  code: string;
  pin: string | null;
  maxPlayers: number;
}

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  graphics: GraphicsQuality;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

export type CameraPreset = 'isometric' | 'top' | 'hero';
