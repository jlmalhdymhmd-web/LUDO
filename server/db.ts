import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  AVATARS,
  BADGES,
  DAILY_REWARDS,
  SHOP_ITEMS,
  TITLES,
  WHEEL_PRIZES,
} from '../src/shared/catalog';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'ludo-db.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export interface QuestProgress {
  date: string;
  matchesPlayed: number;
  wins: number;
  captures: number;
  sixes: number;
  claimedIds: string[];
}

export interface UserRecord {
  id: string;
  username: string;
  isGuest: boolean;
  passwordHash: string | null;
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
  dailyQuests: QuestProgress;
  tournaments: {
    dailyPoints: number;
    weeklyPoints: number;
    joinedDaily: boolean;
    joinedWeekly: boolean;
  };
  lastSeen: string;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  sticker?: string;
  ts: string;
}

interface DatabaseSchema {
  users: Record<string, UserRecord>;
  directMessages: DirectMessage[];
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function ensureQuestFresh(user: UserRecord): void {
  const today = todayKey();
  if (!user.dailyQuests || user.dailyQuests.date !== today) {
    user.dailyQuests = {
      date: today,
      matchesPlayed: 0,
      wins: 0,
      captures: 0,
      sixes: 0,
      claimedIds: [],
    };
  }
}

export function computeLevel(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(xp / 100)) + 1);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hex] = stored.split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signToken(userId: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 14; // 14 days
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token: string | undefined | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data.uid !== 'string' || typeof data.exp !== 'number') return null;
    if (Date.now() > data.exp) return null;
    return data.uid;
  } catch {
    return null;
  }
}

class LudoDatabase {
  private data: DatabaseSchema;

  constructor() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    this.data = this.load();
    this.seedInitialChampions();
  }

  private load(): DatabaseSchema {
    if (!fs.existsSync(DB_FILE)) {
      return { users: {}, directMessages: [] };
    }
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      return {
        users: parsed.users || {},
        directMessages: Array.isArray(parsed.directMessages) ? parsed.directMessages : [],
      };
    } catch {
      return { users: {}, directMessages: [] };
    }
  }

  private save(): void {
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  }

  private seedInitialChampions(): void {
    // Seed a few realistic community champions for leaderboard & tournaments if empty
    if (Object.keys(this.data.users).length > 0) return;

    const seeds: Array<{
      id: string;
      username: string;
      avatarId: string;
      frameId: string;
      titleId: string;
      wins: number;
      losses: number;
      xp: number;
      dailyPoints: number;
      weeklyPoints: number;
    }> = [
      {
        id: 'bot_tariq',
        username: 'طارق_الملك',
        avatarId: 'royal_falcon',
        frameId: 'gold_filigree',
        titleId: 'royal_grandmaster',
        wins: 42,
        losses: 11,
        xp: 6400,
        dailyPoints: 340,
        weeklyPoints: 1850,
      },
      {
        id: 'bot_layla',
        username: 'Layla_Strategist',
        avatarId: 'emerald_queen',
        frameId: 'emerald_crest',
        titleId: 'falcon_ace',
        wins: 31,
        losses: 9,
        xp: 4900,
        dailyPoints: 280,
        weeklyPoints: 1540,
      },
      {
        id: 'bot_zaid',
        username: 'Zaid_Falcon',
        avatarId: 'cyber_knight',
        frameId: 'diamond_halo',
        titleId: 'falcon_ace',
        wins: 24,
        losses: 14,
        xp: 3600,
        dailyPoints: 210,
        weeklyPoints: 1120,
      },
      {
        id: 'bot_noura',
        username: 'نورة_البطلة',
        avatarId: 'desert_phoenix',
        frameId: 'bronze_ring',
        titleId: 'tactician',
        wins: 18,
        losses: 10,
        xp: 2500,
        dailyPoints: 175,
        weeklyPoints: 890,
      },
    ];

    const now = new Date().toISOString();
    for (const s of seeds) {
      this.data.users[s.id] = {
        id: s.id,
        username: s.username,
        isGuest: false,
        passwordHash: null,
        avatarId: s.avatarId,
        frameId: s.frameId,
        titleId: s.titleId,
        coins: 2400,
        gems: 55,
        xp: s.xp,
        level: computeLevel(s.xp),
        wins: s.wins,
        losses: s.losses,
        captures: s.wins * 3,
        sixesRolled: s.wins * 6,
        dailyStreak: 4,
        lastDailyClaim: null,
        lastWheelSpin: null,
        ownedItems: ['ivory_classic', 'royal_pawn', 'walnut_gold', s.frameId],
        equipped: {
          dice: 'ivory_classic',
          token: 'royal_pawn',
          board: 'walnut_gold',
          frame: s.frameId,
          title: s.titleId,
        },
        friends: [],
        friendRequestsIn: [],
        friendRequestsOut: [],
        blocked: [],
        privacy: {
          allowFriendRequests: true,
          showOnline: true,
          allowStrangersInvite: true,
        },
        achievements: ['first_win', 'capturer', 'six_master'],
        dailyQuests: {
          date: todayKey(),
          matchesPlayed: 2,
          wins: 1,
          captures: 3,
          sixes: 4,
          claimedIds: [],
        },
        tournaments: {
          dailyPoints: s.dailyPoints,
          weeklyPoints: s.weeklyPoints,
          joinedDaily: true,
          joinedWeekly: true,
        },
        lastSeen: now,
        createdAt: now,
      };
    }
    this.save();
  }

  public sanitizeUser(user: UserRecord) {
    ensureQuestFresh(user);
    const { passwordHash: _ph, ...safe } = user;
    return safe;
  }

  public getUser(id: string): UserRecord | null {
    const u = this.data.users[id];
    if (!u) return null;
    ensureQuestFresh(u);
    return u;
  }

  public findByUsername(username: string): UserRecord | null {
    const lower = username.trim().toLowerCase();
    return (
      Object.values(this.data.users).find((u) => u.username.toLowerCase() === lower) || null
    );
  }

  public createGuestUser(): UserRecord {
    const id = `u_${crypto.randomBytes(8).toString('hex')}`;
    const num = Math.floor(1000 + Math.random() * 9000);
    const now = new Date().toISOString();
    const user: UserRecord = {
      id,
      username: `Player_${num}`,
      isGuest: true,
      passwordHash: null,
      avatarId: 'royal_falcon',
      frameId: 'none',
      titleId: 'challenger',
      coins: 1200,
      gems: 25,
      xp: 100,
      level: 2,
      wins: 0,
      losses: 0,
      captures: 0,
      sixesRolled: 0,
      dailyStreak: 0,
      lastDailyClaim: null,
      lastWheelSpin: null,
      ownedItems: ['ivory_classic', 'royal_pawn', 'walnut_gold', 'none', 'royal_falcon', 'emerald_queen'],
      equipped: {
        dice: 'ivory_classic',
        token: 'royal_pawn',
        board: 'walnut_gold',
        frame: 'none',
        title: 'challenger',
      },
      friends: [],
      friendRequestsIn: [],
      friendRequestsOut: [],
      blocked: [],
      privacy: {
        allowFriendRequests: true,
        showOnline: true,
        allowStrangersInvite: true,
      },
      achievements: [],
      dailyQuests: {
        date: todayKey(),
        matchesPlayed: 0,
        wins: 0,
        captures: 0,
        sixes: 0,
        claimedIds: [],
      },
      tournaments: {
        dailyPoints: 0,
        weeklyPoints: 0,
        joinedDaily: false,
        joinedWeekly: false,
      },
      lastSeen: now,
      createdAt: now,
    };
    this.data.users[id] = user;
    this.save();
    return user;
  }

  public registerUser(username: string, password: string, upgradeGuestId?: string): UserRecord | { error: string } {
    const clean = username.trim();
    if (clean.length < 3 || clean.length > 20) {
      return { error: 'Username must be 3-20 characters' };
    }
    if (password.length < 6 || password.length > 64) {
      return { error: 'Password must be 6-64 characters' };
    }
    const existing = this.findByUsername(clean);
    if (existing && existing.id !== upgradeGuestId) {
      return { error: 'Username already taken' };
    }

    if (upgradeGuestId && this.data.users[upgradeGuestId]?.isGuest) {
      const guest = this.data.users[upgradeGuestId];
      guest.username = clean;
      guest.isGuest = false;
      guest.passwordHash = hashPassword(password);
      guest.coins += 300; // Registration bonus
      guest.lastSeen = new Date().toISOString();
      this.save();
      return guest;
    }

    const user = this.createGuestUser();
    user.username = clean;
    user.isGuest = false;
    user.passwordHash = hashPassword(password);
    user.coins += 300;
    this.save();
    return user;
  }

  public loginUser(username: string, password: string): UserRecord | { error: string } {
    const user = this.findByUsername(username);
    if (!user || !user.passwordHash) {
      return { error: 'Invalid credentials' };
    }
    if (!verifyPassword(password, user.passwordHash)) {
      return { error: 'Invalid credentials' };
    }
    user.lastSeen = new Date().toISOString();
    this.save();
    return user;
  }

  public touchLastSeen(userId: string): void {
    const u = this.data.users[userId];
    if (u) {
      u.lastSeen = new Date().toISOString();
      this.save();
    }
  }

  public updateProfile(
    userId: string,
    patch: {
      username?: string;
      avatarId?: string;
      equipped?: Partial<UserRecord['equipped']>;
      privacy?: Partial<UserRecord['privacy']>;
    }
  ): UserRecord | { error: string } {
    const u = this.data.users[userId];
    if (!u) return { error: 'User not found' };

    if (typeof patch.username === 'string') {
      const clean = patch.username.trim();
      if (clean.length < 3 || clean.length > 20) return { error: 'Invalid username length' };
      const dup = this.findByUsername(clean);
      if (dup && dup.id !== userId) return { error: 'Username already taken' };
      u.username = clean;
    }

    if (typeof patch.avatarId === 'string') {
      const validAvatar = AVATARS.find((a) => a.id === patch.avatarId);
      if (validAvatar && (validAvatar.priceCoins === 0 && validAvatar.priceGems === 0 || u.ownedItems.includes(validAvatar.id))) {
        u.avatarId = validAvatar.id;
      }
    }

    if (patch.equipped) {
      if (patch.equipped.dice && u.ownedItems.includes(patch.equipped.dice)) {
        u.equipped.dice = patch.equipped.dice;
      }
      if (patch.equipped.token && u.ownedItems.includes(patch.equipped.token)) {
        u.equipped.token = patch.equipped.token;
      }
      if (patch.equipped.board && u.ownedItems.includes(patch.equipped.board)) {
        u.equipped.board = patch.equipped.board;
      }
      if (patch.equipped.frame && u.ownedItems.includes(patch.equipped.frame)) {
        u.equipped.frame = patch.equipped.frame;
        u.frameId = patch.equipped.frame;
      }
      if (patch.equipped.title) {
        const title = TITLES.find((t) => t.id === patch.equipped!.title);
        if (title && u.wins >= title.reqWins) {
          u.equipped.title = title.id;
          u.titleId = title.id;
        }
      }
    }

    if (patch.privacy) {
      if (typeof patch.privacy.allowFriendRequests === 'boolean') {
        u.privacy.allowFriendRequests = patch.privacy.allowFriendRequests;
      }
      if (typeof patch.privacy.showOnline === 'boolean') {
        u.privacy.showOnline = patch.privacy.showOnline;
      }
      if (typeof patch.privacy.allowStrangersInvite === 'boolean') {
        u.privacy.allowStrangersInvite = patch.privacy.allowStrangersInvite;
      }
    }

    this.save();
    return u;
  }

  public buyItem(userId: string, itemId: string, kind: 'shop' | 'avatar'): UserRecord | { error: string } {
    const u = this.data.users[userId];
    if (!u) return { error: 'User not found' };
    if (u.ownedItems.includes(itemId)) return { error: 'Already owned' };

    let priceCoins = 0;
    let priceGems = 0;
    let category: string = 'avatar';

    if (kind === 'avatar') {
      const av = AVATARS.find((a) => a.id === itemId);
      if (!av) return { error: 'Item not found' };
      priceCoins = av.priceCoins;
      priceGems = av.priceGems;
    } else {
      const item = SHOP_ITEMS.find((i) => i.id === itemId);
      if (!item) return { error: 'Item not found' };
      priceCoins = item.priceCoins;
      priceGems = item.priceGems;
      category = item.category;
    }

    if (u.coins < priceCoins || u.gems < priceGems) {
      return { error: 'Insufficient balance' };
    }

    u.coins -= priceCoins;
    u.gems -= priceGems;
    u.ownedItems.push(itemId);

    // Auto-equip newly bought item
    if (kind === 'avatar') u.avatarId = itemId;
    else if (category === 'dice') u.equipped.dice = itemId;
    else if (category === 'token') u.equipped.token = itemId;
    else if (category === 'board') u.equipped.board = itemId;
    else if (category === 'frame') {
      u.equipped.frame = itemId;
      u.frameId = itemId;
    }

    if (u.ownedItems.length >= 5 && !u.achievements.includes('collector')) {
      u.achievements.push('collector');
    }

    this.save();
    return u;
  }

  public claimDailyReward(userId: string): { user: UserRecord; reward: { day: number; coins: number; gems: number } } | { error: string } {
    const u = this.data.users[userId];
    if (!u) return { error: 'User not found' };
    const today = todayKey();
    if (u.lastDailyClaim === today) return { error: 'Already claimed today' };

    const nextDay = (u.dailyStreak % 7) + 1;
    const reward = DAILY_REWARDS.find((d) => d.day === nextDay) || DAILY_REWARDS[0];
    u.dailyStreak = nextDay;
    u.lastDailyClaim = today;
    u.coins += reward.coins;
    u.gems += reward.gems;
    this.save();
    return { user: u, reward };
  }

  public spinWheel(userId: string): { user: UserRecord; prizeIndex: number; prize: (typeof WHEEL_PRIZES)[number] } | { error: string } {
    const u = this.data.users[userId];
    if (!u) return { error: 'User not found' };
    const today = todayKey();
    const isFree = u.lastWheelSpin !== today;
    if (!isFree) {
      if (u.coins < 100) return { error: 'Need 100 coins for extra spin' };
      u.coins -= 100;
    }
    u.lastWheelSpin = today;
    const prizeIndex = Math.floor(Math.random() * WHEEL_PRIZES.length);
    const prize = WHEEL_PRIZES[prizeIndex];
    if (prize.type === 'coins') u.coins += prize.amount;
    else u.gems += prize.amount;

    this.save();
    return { user: u, prizeIndex, prize };
  }

  public openChest(userId: string, tier: 'silver' | 'royal'): { user: UserRecord; coins: number; gems: number } | { error: string } {
    const u = this.data.users[userId];
    if (!u) return { error: 'User not found' };
    const costCoins = tier === 'silver' ? 200 : 0;
    const costGems = tier === 'royal' ? 15 : 0;
    if (u.coins < costCoins || u.gems < costGems) return { error: 'Insufficient balance' };

    u.coins -= costCoins;
    u.gems -= costGems;

    const coins = tier === 'silver' ? Math.floor(150 + Math.random() * 280) : Math.floor(450 + Math.random() * 650);
    const gems = tier === 'silver' ? Math.floor(1 + Math.random() * 6) : Math.floor(10 + Math.random() * 22);
    u.coins += coins;
    u.gems += gems;
    this.save();
    return { user: u, coins, gems };
  }

  public recordMatchResult(
    userId: string,
    stats: { won: boolean; captures: number; sixes: number; mode: string }
  ): UserRecord | null {
    const u = this.data.users[userId];
    if (!u) return null;
    ensureQuestFresh(u);

    const cappedCaptures = Math.min(20, Math.max(0, Math.floor(stats.captures || 0)));
    const cappedSixes = Math.min(30, Math.max(0, Math.floor(stats.sixes || 0)));

    if (stats.won) {
      u.wins += 1;
      u.coins += stats.mode === 'online' ? 300 : 160;
      u.gems += stats.mode === 'online' ? 4 : 1;
      u.xp += stats.mode === 'online' ? 180 : 110;
      u.dailyQuests.wins += 1;
      if (u.tournaments.joinedDaily) u.tournaments.dailyPoints += 60;
      if (u.tournaments.joinedWeekly) u.tournaments.weeklyPoints += 90;
    } else {
      u.losses += 1;
      u.coins += 45;
      u.xp += 40;
      if (u.tournaments.joinedDaily) u.tournaments.dailyPoints += 15;
      if (u.tournaments.joinedWeekly) u.tournaments.weeklyPoints += 25;
    }

    u.captures += cappedCaptures;
    u.sixesRolled += cappedSixes;
    u.level = computeLevel(u.xp);

    u.dailyQuests.matchesPlayed += 1;
    u.dailyQuests.captures += cappedCaptures;
    u.dailyQuests.sixes += cappedSixes;

    // Achievements
    if (u.wins >= 1 && !u.achievements.includes('first_win')) u.achievements.push('first_win');
    if (u.captures >= 5 && !u.achievements.includes('capturer')) u.achievements.push('capturer');
    if (u.sixesRolled >= 10 && !u.achievements.includes('six_master')) u.achievements.push('six_master');

    // Auto-unlock titles if eligible
    for (const t of TITLES) {
      if (u.wins >= t.reqWins && t.reqWins > 0) {
        u.titleId = t.id;
        u.equipped.title = t.id;
      }
    }

    this.save();
    return u;
  }

  public claimQuest(userId: string, questId: string): UserRecord | { error: string } {
    const u = this.data.users[userId];
    if (!u) return { error: 'User not found' };
    ensureQuestFresh(u);
    if (u.dailyQuests.claimedIds.includes(questId)) return { error: 'Already claimed' };

    const q = u.dailyQuests;
    let eligible = false;
    let rewardCoins = 0;
    let rewardGems = 0;

    if (questId === 'q_play3' && q.matchesPlayed >= 3) {
      eligible = true;
      rewardCoins = 220;
      rewardGems = 3;
    } else if (questId === 'q_win1' && q.wins >= 1) {
      eligible = true;
      rewardCoins = 300;
      rewardGems = 5;
    } else if (questId === 'q_cap3' && q.captures >= 3) {
      eligible = true;
      rewardCoins = 250;
      rewardGems = 4;
    } else if (questId === 'q_six5' && q.sixes >= 5) {
      eligible = true;
      rewardCoins = 200;
      rewardGems = 3;
    }

    if (!eligible) return { error: 'Quest not completed yet' };
    u.dailyQuests.claimedIds.push(questId);
    u.coins += rewardCoins;
    u.gems += rewardGems;
    u.xp += 80;
    u.level = computeLevel(u.xp);
    this.save();
    return u;
  }

  public joinTournament(userId: string, kind: 'daily' | 'weekly'): UserRecord | { error: string } {
    const u = this.data.users[userId];
    if (!u) return { error: 'User not found' };
    if (kind === 'daily') u.tournaments.joinedDaily = true;
    else u.tournaments.joinedWeekly = true;
    this.save();
    return u;
  }

  public getLeaderboard() {
    return Object.values(this.data.users)
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 25)
      .map((u) => ({
        id: u.id,
        username: u.username,
        avatarId: u.avatarId,
        frameId: u.frameId,
        titleId: u.titleId,
        level: u.level,
        wins: u.wins,
        losses: u.losses,
        xp: u.xp,
        dailyPoints: u.tournaments.dailyPoints,
        weeklyPoints: u.tournaments.weeklyPoints,
      }));
  }

  // Friends & Social
  public searchPlayers(currentId: string, query: string) {
    const q = query.trim().toLowerCase();
    const me = this.data.users[currentId];
    return Object.values(this.data.users)
      .filter(
        (u) =>
          u.id !== currentId &&
          !me?.blocked.includes(u.id) &&
          !u.blocked.includes(currentId) &&
          (q === '' || u.username.toLowerCase().includes(q))
      )
      .slice(0, 20)
      .map((u) => ({
        id: u.id,
        username: u.username,
        avatarId: u.avatarId,
        frameId: u.frameId,
        level: u.level,
        wins: u.wins,
        lastSeen: u.lastSeen,
        showOnline: u.privacy.showOnline,
      }));
  }

  public sendFriendRequest(fromId: string, toId: string): { ok: true } | { error: string } {
    const from = this.data.users[fromId];
    const to = this.data.users[toId];
    if (!from || !to) return { error: 'Player not found' };
    if (fromId === toId) return { error: 'Cannot add yourself' };
    if (to.blocked.includes(fromId) || from.blocked.includes(toId)) return { error: 'Blocked' };
    if (!to.privacy.allowFriendRequests) return { error: 'Player disabled friend requests' };
    if (from.friends.includes(toId)) return { error: 'Already friends' };

    // Auto-accept if target is a seeded community champion or already sent request
    if (to.id.startsWith('bot_') || from.friendRequestsIn.includes(toId)) {
      if (!from.friends.includes(toId)) from.friends.push(toId);
      if (!to.friends.includes(fromId)) to.friends.push(fromId);
      from.friendRequestsIn = from.friendRequestsIn.filter((id) => id !== toId);
      to.friendRequestsOut = to.friendRequestsOut.filter((id) => id !== fromId);
      if (!from.achievements.includes('social_star')) from.achievements.push('social_star');
      this.save();
      return { ok: true };
    }

    if (!to.friendRequestsIn.includes(fromId)) to.friendRequestsIn.push(fromId);
    if (!from.friendRequestsOut.includes(toId)) from.friendRequestsOut.push(toId);
    this.save();
    return { ok: true };
  }

  public respondFriendRequest(userId: string, requesterId: string, accept: boolean): void {
    const u = this.data.users[userId];
    const req = this.data.users[requesterId];
    if (!u || !req) return;
    u.friendRequestsIn = u.friendRequestsIn.filter((id) => id !== requesterId);
    req.friendRequestsOut = req.friendRequestsOut.filter((id) => id !== userId);
    if (accept) {
      if (!u.friends.includes(requesterId)) u.friends.push(requesterId);
      if (!req.friends.includes(userId)) req.friends.push(userId);
      if (!u.achievements.includes('social_star')) u.achievements.push('social_star');
      if (!req.achievements.includes('social_star')) req.achievements.push('social_star');
    }
    this.save();
  }

  public removeFriend(userId: string, friendId: string): void {
    const u = this.data.users[userId];
    const f = this.data.users[friendId];
    if (u) u.friends = u.friends.filter((id) => id !== friendId);
    if (f) f.friends = f.friends.filter((id) => id !== userId);
    this.save();
  }

  public blockUser(userId: string, targetId: string): void {
    const u = this.data.users[userId];
    const t = this.data.users[targetId];
    if (!u) return;
    if (!u.blocked.includes(targetId)) u.blocked.push(targetId);
    u.friends = u.friends.filter((id) => id !== targetId);
    u.friendRequestsIn = u.friendRequestsIn.filter((id) => id !== targetId);
    u.friendRequestsOut = u.friendRequestsOut.filter((id) => id !== targetId);
    if (t) {
      t.friends = t.friends.filter((id) => id !== userId);
      t.friendRequestsIn = t.friendRequestsIn.filter((id) => id !== userId);
      t.friendRequestsOut = t.friendRequestsOut.filter((id) => id !== userId);
    }
    this.save();
  }

  public unblockUser(userId: string, targetId: string): void {
    const u = this.data.users[userId];
    if (!u) return;
    u.blocked = u.blocked.filter((id) => id !== targetId);
    this.save();
  }

  public saveDirectMessage(fromId: string, toId: string, text: string, sticker?: string): DirectMessage | { error: string } {
    const from = this.data.users[fromId];
    const to = this.data.users[toId];
    if (!from || !to) return { error: 'User not found' };
    if (from.blocked.includes(toId) || to.blocked.includes(fromId)) return { error: 'Blocked' };

    const msg: DirectMessage = {
      id: `dm_${crypto.randomBytes(6).toString('hex')}`,
      fromId,
      toId,
      text: text.slice(0, 400),
      sticker,
      ts: new Date().toISOString(),
    };
    this.data.directMessages.push(msg);
    if (this.data.directMessages.length > 2000) {
      this.data.directMessages = this.data.directMessages.slice(-1500);
    }
    this.save();
    return msg;
  }

  public getDirectMessages(userId: string, friendId: string): DirectMessage[] {
    return this.data.directMessages
      .filter(
        (m) =>
          (m.fromId === userId && m.toId === friendId) ||
          (m.fromId === friendId && m.toId === userId)
      )
      .slice(-60);
  }
}

export const db = new LudoDatabase();
export { BADGES };
