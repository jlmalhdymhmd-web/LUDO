import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { FriendsChatModal } from './components/FriendsChatModal';
import { GameHUD } from './components/GameHUD';
import { GameViewport } from './components/GameViewport';
import { LobbyModal } from './components/LobbyModal';
import { MusicPlayerModal } from './components/MusicPlayerModal';
import { ProfileSettingsModal } from './components/ProfileSettingsModal';
import { ShopRewardsModal } from './components/ShopRewardsModal';
import { TitleScreen } from './components/TitleScreen';
import { LeaderboardEntry, TournamentsModal } from './components/TournamentsModal';
import { t } from './i18n/translations';
import {
  AVATARS,
  BoardThemeId,
  DAILY_REWARDS,
  DiceSkinId,
  SHOP_ITEMS,
  TokenStyleId,
  WHEEL_PRIZES,
} from './shared/catalog';
import {
  applyMove,
  BoardArms,
  chooseBestAIMove,
  createMatchState,
  LudoMatchState,
  PlayerSeed,
  rollDiceForState,
} from './shared/ludoEngine';
import {
  AppSettings,
  CameraPreset,
  DirectMessageView,
  GameInvite,
  OnlineRoomView,
  PublicPlayer,
  RoomChatMessage,
  UserProfile,
} from './types/client';

type ActiveModal = 'none' | 'lobby' | 'shop' | 'friends' | 'tournaments' | 'music' | 'profile';

const DEFAULT_USER: UserProfile = {
  id: 'guest_boot',
  username: 'Player',
  isGuest: true,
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
    date: new Date().toISOString().slice(0, 10),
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
  lastSeen: new Date().toISOString(),
};

const SETTINGS_STORAGE_KEY = 'ludo_app_settings';
const OFFLINE_PROFILE_KEY = 'ludo_offline_profile';

const DEFAULT_SETTINGS: AppSettings = {
  language: 'ar',
  theme: 'dark',
  graphics: 'high',
  musicEnabled: true,
  sfxEnabled: true,
  masterVolume: 0.85,
  musicVolume: 0.4,
  sfxVolume: 0.7,
  muted: false,
};

function loadSavedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.masterVolume))
          : DEFAULT_SETTINGS.masterVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.musicVolume))
          : DEFAULT_SETTINGS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadOfflineProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(OFFLINE_PROFILE_KEY);
    if (!raw) return DEFAULT_USER;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_USER,
      ...parsed,
      equipped: { ...DEFAULT_USER.equipped, ...(parsed.equipped || {}) },
      privacy: { ...DEFAULT_USER.privacy, ...(parsed.privacy || {}) },
      dailyQuests: { ...DEFAULT_USER.dailyQuests, ...(parsed.dailyQuests || {}) },
      tournaments: { ...DEFAULT_USER.tournaments, ...(parsed.tournaments || {}) },
    };
  } catch {
    return DEFAULT_USER;
  }
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile>(loadOfflineProfile);
  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings);

  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [lobbyPreset, setLobbyPreset] = useState<{ tab: 'solo' | 'online'; count: number }>({
    tab: 'solo',
    count: 4,
  });

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('isometric');
  const [localMatch, setLocalMatch] = useState<LudoMatchState | null>(null);
  const [localChat, setLocalChat] = useState<RoomChatMessage[]>([]);
  const [lastLocalConfig, setLastLocalConfig] = useState<{
    mode: 'ai' | 'local';
    playerCount: number;
    names: string[];
  }>({ mode: 'ai', playerCount: 4, names: [] });

  // Online Room & Social State
  const [activeRoom, setActiveRoom] = useState<OnlineRoomView | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [friends, setFriends] = useState<PublicPlayer[]>([]);
  const [requestsIn, setRequestsIn] = useState<PublicPlayer[]>([]);
  const [blocked, setBlocked] = useState<PublicPlayer[]>([]);
  const [searchResults, setSearchResults] = useState<PublicPlayer[]>([]);
  const [dmHistory, setDmHistory] = useState<Record<string, DirectMessageView[]>>({});
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [pendingInvite, setPendingInvite] = useState<GameInvite | null>(null);

  // Audio state synced from soundEngine
  const [audioState, setAudioState] = useState(() => soundEngine.getState());
  const musicBootedRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const recordedMatchIdRef = useRef<string | null>(null);

  const activeMatchState = activeRoom?.matchState ?? localMatch;
  const activeChatMessages = activeRoom ? activeRoom.chat : localChat;

  // Auto-save settings (including audio levels & mute state)
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  // Persist offline user profile when running standalone (e.g. Android APK offline mode)
  useEffect(() => {
    if (token) return;
    try {
      localStorage.setItem(OFFLINE_PROFILE_KEY, JSON.stringify(user));
    } catch {
      // ignore storage errors
    }
  }, [token, user]);

  // Sync HTML dir/lang/dark class
  useEffect(() => {
    const html = document.documentElement;
    html.lang = settings.language;
    html.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    if (settings.theme === 'dark') html.classList.add('dark');
    else html.classList.remove('dark');
  }, [settings.language, settings.theme]);

  // Sync soundEngine settings
  useEffect(() => {
    soundEngine.applySettings({
      musicEnabled: settings.musicEnabled,
      sfxEnabled: settings.sfxEnabled,
      masterVolume: settings.masterVolume,
      musicVolume: settings.musicVolume,
      sfxVolume: settings.sfxVolume,
      muted: settings.muted,
    });
  }, [
    settings.musicEnabled,
    settings.sfxEnabled,
    settings.masterVolume,
    settings.musicVolume,
    settings.sfxVolume,
    settings.muted,
  ]);

  useEffect(() => {
    return soundEngine.subscribe(() => {
      setAudioState(soundEngine.getState());
    });
  }, []);

  // Start background theme gently on first user click anywhere
  useEffect(() => {
    const startOnce = () => {
      if (!musicBootedRef.current) {
        musicBootedRef.current = true;
        const st = soundEngine.getState();
        if (st.musicEnabled && !st.muted) {
          soundEngine.playMusic(0);
        }
      }
    };
    window.addEventListener('pointerdown', startOnce, { once: true });
    return () => window.removeEventListener('pointerdown', startOnce);
  }, []);

  const apiFetch = useCallback(
    async (url: string, opts: RequestInit = {}, overrideToken?: string) => {
      const tk = overrideToken ?? token;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(opts.headers as Record<string, string>),
      };
      if (tk) headers.Authorization = `Bearer ${tk}`;
      const res = await fetch(url, { ...opts, headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed');
      return data;
    },
    [token]
  );

  // Boot guest session in memory
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/guest', { method: 'POST' });
        const data = await res.json();
        if (!cancelled && data.token && data.user) {
          setToken(data.token);
          setUser(data.user);
        }
      } catch {
        // Offline/fallback safety
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshFriends = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiFetch('/api/friends');
      setFriends(data.friends || []);
      setRequestsIn(data.requestsIn || []);
      setBlocked(data.blocked || []);
    } catch {
      // ignore
    }
  }, [token, apiFetch]);

  // WebSocket Connection
  useEffect(() => {
    if (!token) return;
    let closed = false;
    let reconnectTimer: number | undefined;

    const connect = () => {
      if (closed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onmessage = (ev) => {
        let msg: Record<string, any>;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        if (msg.type === 'room:joined' || msg.type === 'room:state') {
          setRoomError(null);
          setActiveRoom(msg.room);
          if (msg.room.status === 'playing') {
            setActiveModal('none');
            setLocalMatch(null);
          }
        } else if (msg.type === 'room:chat_msg') {
          setActiveRoom((prev) =>
            prev ? { ...prev, chat: [...prev.chat, msg.message] } : prev
          );
        } else if (msg.type === 'user:updated' && msg.user) {
          setUser(msg.user);
        } else if (msg.type === 'dm:message' && msg.message) {
          const m = msg.message as DirectMessageView;
          const peerId = m.fromId === user.id ? m.toId : m.fromId;
          setDmHistory((prev) => {
            const existing = prev[peerId] || [];
            if (existing.some((x) => x.id === m.id)) return prev;
            return { ...prev, [peerId]: [...existing, m] };
          });
        } else if (msg.type === 'invite:received') {
          setPendingInvite({
            id: `${msg.code}_${Date.now()}`,
            fromId: msg.fromId,
            fromName: msg.fromName,
            code: msg.code,
            pin: msg.pin,
            maxPlayers: msg.maxPlayers,
          });
        } else if (msg.type === 'error') {
          setRoomError(msg.message || 'Error');
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [token, user.id]);

  // Play SFX when match events occur
  const lastEventTsRef = useRef(0);
  useEffect(() => {
    const ev = activeMatchState?.lastEvent;
    if (!ev || ev.ts === lastEventTsRef.current) return;
    lastEventTsRef.current = ev.ts;

    if (ev.type === 'roll' || ev.type === 'skip') {
      soundEngine.playDiceRoll();
    } else if (ev.type === 'move') {
      soundEngine.playTokenHop(1);
    } else if (ev.type === 'capture') {
      soundEngine.playCapture();
    } else if (ev.type === 'home') {
      soundEngine.playHomeGoal();
    } else if (ev.type === 'win') {
      soundEngine.playVictory();
    }
  }, [activeMatchState?.lastEvent]);

  // Local AI Turn Loop
  useEffect(() => {
    if (!localMatch || localMatch.phase === 'finished') return;
    const current = localMatch.players[localMatch.currentTurnSeat];
    if (!current || !current.isAI) return;

    const timer = window.setTimeout(() => {
      setLocalMatch((prev) => {
        if (!prev || prev.phase === 'finished') return prev;
        if (prev.phase === 'await_roll') {
          return rollDiceForState(prev);
        }
        if (prev.phase === 'await_move') {
          const moveId = chooseBestAIMove(prev, prev.currentTurnSeat);
          if (moveId !== null) {
            return applyMove(prev, prev.currentTurnSeat, moveId);
          }
        }
        return prev;
      });
    }, 820);

    return () => clearTimeout(timer);
  }, [localMatch]);

  // Record finished local/AI match to server or offline storage once
  useEffect(() => {
    if (!localMatch || localMatch.phase !== 'finished') return;
    if (recordedMatchIdRef.current === localMatch.matchId) return;
    recordedMatchIdRef.current = localMatch.matchId;

    const me = localMatch.players.find((p) => p.userId === user.id) || localMatch.players[0];
    const won = localMatch.winnerSeat === me.seat;

    if (token) {
      apiFetch('/api/match/record', {
        method: 'POST',
        body: JSON.stringify({
          won,
          captures: me.captures,
          sixes: me.sixesRolled,
          mode: localMatch.mode,
        }),
      })
        .then((res) => {
          if (res.user) setUser(res.user);
        })
        .catch(() => {});
    } else {
      const today = new Date().toISOString().slice(0, 10);
      setUser((prev) => {
        const nextXp = prev.xp + (won ? 80 : 25);
        const nextLevel = Math.max(1, Math.floor(Math.sqrt(nextXp / 100)) + 1);
        const dq =
          prev.dailyQuests.date === today
            ? prev.dailyQuests
            : { date: today, matchesPlayed: 0, wins: 0, captures: 0, sixes: 0, claimedIds: [] };
        return {
          ...prev,
          coins: prev.coins + (won ? 150 : 35),
          xp: nextXp,
          level: nextLevel,
          wins: prev.wins + (won ? 1 : 0),
          losses: prev.losses + (won ? 0 : 1),
          captures: prev.captures + me.captures,
          sixesRolled: prev.sixesRolled + me.sixesRolled,
          dailyQuests: {
            ...dq,
            matchesPlayed: dq.matchesPlayed + 1,
            wins: dq.wins + (won ? 1 : 0),
            captures: dq.captures + me.captures,
            sixes: dq.sixes + me.sixesRolled,
          },
        };
      });
    }
  }, [localMatch, token, user.id, apiFetch]);

  // Start Local or VS Computer match
  const handleStartLocalOrAI = useCallback(
    (mode: 'ai' | 'local', playerCount: number, customNames: string[]) => {
      soundEngine.playClick();
      const arms: BoardArms = playerCount > 6 ? 8 : playerCount > 4 ? 6 : 4;
      const seeds: PlayerSeed[] = [];
      const aiNames = ['سيف', 'ليلى', 'عمر', 'نور', 'خالد', 'مريم', 'زياد'];

      for (let i = 0; i < playerCount; i++) {
        if (i === 0) {
          seeds.push({
            userId: user.id,
            name: customNames[0]?.trim() || user.username,
            avatarId: user.avatarId,
            frameId: user.frameId,
            isAI: false,
          });
        } else {
          const isAI = mode === 'ai';
          seeds.push({
            userId: isAI ? `ai_${i}` : `local_${i}`,
            name: isAI
              ? `${aiNames[(i - 1) % aiNames.length]} (AI)`
              : customNames[i]?.trim() || `Player ${i + 1}`,
            avatarId: ['emerald_queen', 'cyber_knight', 'desert_phoenix', 'royal_falcon'][i % 4],
            frameId: 'none',
            isAI,
          });
        }
      }

      setActiveRoom(null);
      setLocalChat([]);
      setLastLocalConfig({ mode, playerCount, names: customNames });
      setLocalMatch(createMatchState(`m_${Date.now()}`, arms, mode, seeds));
      setActiveModal('none');
      setCameraPreset('isometric');
    },
    [user]
  );

  // Keyboard shortcuts on Title Screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeModal !== 'none') {
        setActiveModal('none');
      } else if (
        (e.key === 'Enter' || e.key === ' ') &&
        !activeMatchState &&
        activeModal === 'none'
      ) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'BUTTON') {
          e.preventDefault();
          handleStartLocalOrAI('ai', 4, [user.username]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, activeMatchState, handleStartLocalOrAI, user.username]);

  const sendWs = (payload: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const handleRollDice = () => {
    if (!activeMatchState || activeMatchState.phase !== 'await_roll') return;
    const activePlayer = activeMatchState.players[activeMatchState.currentTurnSeat];
    if (activePlayer.isAI) return;

    if (activeRoom) {
      if (activePlayer.userId !== user.id) return;
      sendWs({ type: 'game:roll' });
    } else {
      setLocalMatch((prev) => (prev ? rollDiceForState(prev) : prev));
    }
  };

  const handleTokenClick = (seat: number, tokenId: number) => {
    if (!activeMatchState || activeMatchState.phase !== 'await_move') return;
    if (seat !== activeMatchState.currentTurnSeat) return;
    if (!activeMatchState.legalTokenIds.includes(tokenId)) return;

    const activePlayer = activeMatchState.players[seat];
    if (activePlayer.isAI) return;

    if (activeRoom) {
      if (activePlayer.userId !== user.id) return;
      sendWs({ type: 'game:move', tokenId });
    } else {
      setLocalMatch((prev) => (prev ? applyMove(prev, seat, tokenId) : prev));
    }
  };

  const handleSendRoomChat = (text: string, sticker?: string) => {
    if (activeRoom) {
      sendWs({ type: 'room:chat', text, sticker });
    } else {
      setLocalChat((prev) => [
        ...prev,
        {
          id: `lc_${Date.now()}`,
          senderId: user.id,
          senderName: user.username,
          text,
          sticker,
          ts: new Date().toISOString(),
        },
      ]);
    }
  };

  const handleExitMatch = () => {
    soundEngine.playClick();
    if (activeRoom) {
      sendWs({ type: 'room:leave' });
      setActiveRoom(null);
    }
    setLocalMatch(null);
  };

  const handlePlayAgain = () => {
    soundEngine.playClick();
    if (activeRoom) {
      sendWs({ type: 'room:leave' });
      setActiveRoom(null);
      setActiveModal('lobby');
    } else {
      handleStartLocalOrAI(
        lastLocalConfig.mode,
        lastLocalConfig.playerCount,
        lastLocalConfig.names
      );
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none">
      {/* Persistent Isolated 3D Viewport */}
      <GameViewport
        matchState={activeMatchState}
        tokenStyle={user.equipped.token as TokenStyleId}
        boardTheme={user.equipped.board as BoardThemeId}
        diceSkin={user.equipped.dice as DiceSkinId}
        themeMode={settings.theme}
        graphics={settings.graphics}
        cameraPreset={cameraPreset}
        onTokenClick={handleTokenClick}
        onDiceClick={handleRollDice}
      />

      {/* Either Title Screen OR Active Match HUD */}
      {!activeMatchState ? (
        <TitleScreen
          lang={settings.language}
          user={user}
          musicPlaying={audioState.isPlaying}
          muted={settings.muted}
          pendingRequestsCount={requestsIn.length}
          onQuickStartAI={() => handleStartLocalOrAI('ai', 4, [user.username])}
          onOpenLobby={(tab = 'solo', count = 4) => {
            soundEngine.playClick();
            setLobbyPreset({ tab, count });
            refreshFriends();
            setActiveModal('lobby');
          }}
          onOpenShop={() => {
            soundEngine.playClick();
            setActiveModal('shop');
          }}
          onOpenFriends={() => {
            soundEngine.playClick();
            setActiveModal('friends');
          }}
          onOpenTournaments={() => {
            soundEngine.playClick();
            setActiveModal('tournaments');
          }}
          onOpenMusic={() => {
            soundEngine.playClick();
            setActiveModal('music');
          }}
          onOpenProfile={() => {
            soundEngine.playClick();
            setAuthError(null);
            setActiveModal('profile');
          }}
          onToggleLanguage={() => {
            soundEngine.playClick();
            setSettings((s) => ({ ...s, language: s.language === 'ar' ? 'en' : 'ar' }));
          }}
          onToggleMute={() => {
            setSettings((s) => ({ ...s, muted: !s.muted }));
          }}
        />
      ) : (
        <GameHUD
          lang={settings.language}
          matchState={activeMatchState}
          localUserId={user.id}
          cameraPreset={cameraPreset}
          musicPlaying={audioState.isPlaying}
          muted={settings.muted}
          musicTitle={
            settings.language === 'ar'
              ? audioState.currentTrack.titleAr
              : audioState.currentTrack.titleEn
          }
          roomChat={activeChatMessages}
          onRollDice={handleRollDice}
          onChangeCamera={(preset) => {
            soundEngine.playClick();
            setCameraPreset(preset);
          }}
          onToggleMusic={() => {
            setSettings((s) => ({ ...s, musicEnabled: !audioState.isPlaying, muted: false }));
            soundEngine.toggleMusic();
          }}
          onToggleMute={() => {
            setSettings((s) => ({ ...s, muted: !s.muted }));
          }}
          onNextMusic={() => soundEngine.nextTrack()}
          onOpenMusicModal={() => setActiveModal('music')}
          onSendChat={handleSendRoomChat}
          onExitMatch={handleExitMatch}
          onPlayAgain={handlePlayAgain}
        />
      )}

      {/* Real-Time Room Invitation Toast */}
      {pendingInvite && (
        <div className="fixed top-20 end-4 z-50 w-80 p-4 rounded-2xl bg-white dark:bg-zinc-950 border border-amber-500 shadow-2xl space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-stone-900 dark:text-white">
            <Gamepad2 className="w-5 h-5 text-amber-500" />
            <span>{t(settings.language, 'inviteReceivedTitle')}</span>
          </div>
          <p className="text-xs text-stone-600 dark:text-stone-300">
            <strong>{pendingInvite.fromName}</strong> · {pendingInvite.maxPlayers}P ·{' '}
            <span className="font-mono">{pendingInvite.code}</span>
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                sendWs({
                  type: 'room:join',
                  code: pendingInvite.code,
                  pin: pendingInvite.pin || '',
                });
                setPendingInvite(null);
                setActiveModal('lobby');
              }}
              className="flex-1 py-2 rounded-xl bg-amber-500 text-zinc-950 text-xs font-extrabold cursor-pointer"
            >
              {t(settings.language, 'joinInvite')}
            </button>
            <button
              onClick={() => setPendingInvite(null)}
              className="px-3 py-2 rounded-xl bg-stone-200 dark:bg-zinc-800 text-xs font-bold cursor-pointer"
            >
              {t(settings.language, 'dismiss')}
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      {activeModal === 'lobby' && (
        <LobbyModal
          lang={settings.language}
          initialTab={lobbyPreset.tab}
          initialPlayerCount={lobbyPreset.count}
          currentUserId={user.id}
          activeRoom={activeRoom}
          friends={friends}
          roomError={roomError}
          onClose={() => setActiveModal('none')}
          onStartLocalOrAI={handleStartLocalOrAI}
          onQuickMatchOnline={(maxPlayers) => {
            setRoomError(null);
            sendWs({ type: 'room:quick_match', maxPlayers });
          }}
          onCreatePrivateRoom={(maxPlayers, pin) => {
            setRoomError(null);
            sendWs({ type: 'room:create', maxPlayers, isPrivate: true, pin });
          }}
          onJoinRoom={(code, pin) => {
            setRoomError(null);
            sendWs({ type: 'room:join', code, pin });
          }}
          onStartOnlineRoom={() => {
            if (activeRoom) {
              sendWs({ type: 'room:start', code: activeRoom.code, fillWithAI: true });
            }
          }}
          onLeaveOnlineRoom={() => {
            sendWs({ type: 'room:leave' });
            setActiveRoom(null);
          }}
          onInviteFriend={(friendId, code) => {
            sendWs({ type: 'room:invite', targetId: friendId, code });
          }}
        />
      )}

      {activeModal === 'shop' && (
        <ShopRewardsModal
          lang={settings.language}
          user={user}
          onClose={() => setActiveModal('none')}
          onBuyItem={async (itemId, kind) => {
            if (token) {
              try {
                const res = await apiFetch('/api/shop/buy', {
                  method: 'POST',
                  body: JSON.stringify({ itemId, kind }),
                });
                setUser(res.user);
                soundEngine.playHomeGoal();
              } catch {
                // insufficient balance
              }
              return;
            }
            const item =
              kind === 'avatar'
                ? AVATARS.find((a) => a.id === itemId)
                : SHOP_ITEMS.find((i) => i.id === itemId);
            if (!item) return;
            setUser((prev) => {
              if (prev.ownedItems.includes(itemId)) return prev;
              if (prev.coins < item.priceCoins || prev.gems < item.priceGems) return prev;
              soundEngine.playHomeGoal();
              return {
                ...prev,
                coins: prev.coins - item.priceCoins,
                gems: prev.gems - item.priceGems,
                ownedItems: [...prev.ownedItems, itemId],
              };
            });
          }}
          onEquipItem={async (category, itemId) => {
            const patch =
              category === 'avatar'
                ? { avatarId: itemId }
                : { equipped: { [category]: itemId } };
            if (token) {
              const res = await apiFetch('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify(patch),
              });
              setUser(res.user);
              soundEngine.playClick();
              return;
            }
            setUser((prev) =>
              category === 'avatar'
                ? { ...prev, avatarId: itemId }
                : { ...prev, equipped: { ...prev.equipped, [category]: itemId } }
            );
            soundEngine.playClick();
          }}
          onClaimDaily={async () => {
            if (token) {
              try {
                const res = await apiFetch('/api/rewards/daily', { method: 'POST' });
                setUser(res.user);
                soundEngine.playHomeGoal();
              } catch {}
              return;
            }
            const today = new Date().toISOString().slice(0, 10);
            if (user.lastDailyClaim === today) return;
            const dayIdx = user.dailyStreak % DAILY_REWARDS.length;
            const reward = DAILY_REWARDS[dayIdx];
            setUser((prev) => ({
              ...prev,
              coins: prev.coins + reward.coins,
              gems: prev.gems + reward.gems,
              dailyStreak: prev.dailyStreak + 1,
              lastDailyClaim: today,
            }));
            soundEngine.playHomeGoal();
          }}
          onSpinWheel={async () => {
            if (token) {
              try {
                const res = await apiFetch('/api/rewards/wheel', { method: 'POST' });
                setUser(res.user);
                const prize = WHEEL_PRIZES[res.prizeIndex];
                return {
                  prizeIndex: res.prizeIndex,
                  label: settings.language === 'ar' ? prize.labelAr : prize.labelEn,
                };
              } catch {
                return null;
              }
            }
            const today = new Date().toISOString().slice(0, 10);
            const isFree = user.lastWheelSpin !== today;
            if (!isFree && user.coins < 100) return null;
            const prizeIndex = Math.floor(Math.random() * WHEEL_PRIZES.length);
            const prize = WHEEL_PRIZES[prizeIndex];
            setUser((prev) => ({
              ...prev,
              coins:
                prev.coins - (isFree ? 0 : 100) + (prize.type === 'coins' ? prize.amount : 0),
              gems: prev.gems + (prize.type === 'gems' ? prize.amount : 0),
              lastWheelSpin: today,
            }));
            return {
              prizeIndex,
              label: settings.language === 'ar' ? prize.labelAr : prize.labelEn,
            };
          }}
          onOpenChest={async (tier) => {
            if (token) {
              try {
                const res = await apiFetch('/api/rewards/chest', {
                  method: 'POST',
                  body: JSON.stringify({ tier }),
                });
                setUser(res.user);
                soundEngine.playVictory();
                return { coins: res.coins, gems: res.gems };
              } catch {
                return null;
              }
            }
            if (tier === 'silver') {
              if (user.coins < 200) return null;
              const coins = 120 + Math.floor(Math.random() * 260);
              const gems = 2 + Math.floor(Math.random() * 6);
              setUser((prev) => ({
                ...prev,
                coins: prev.coins - 200 + coins,
                gems: prev.gems + gems,
              }));
              soundEngine.playVictory();
              return { coins, gems };
            }
            if (user.gems < 15) return null;
            const coins = 450 + Math.floor(Math.random() * 550);
            const gems = 10 + Math.floor(Math.random() * 18);
            setUser((prev) => ({
              ...prev,
              coins: prev.coins + coins,
              gems: prev.gems - 15 + gems,
            }));
            soundEngine.playVictory();
            return { coins, gems };
          }}
        />
      )}

      {activeModal === 'friends' && (
        <FriendsChatModal
          lang={settings.language}
          currentUserId={user.id}
          friends={friends}
          requestsIn={requestsIn}
          blocked={blocked}
          searchResults={searchResults}
          activeRoomCode={activeRoom?.code ?? null}
          dmHistory={dmHistory}
          onClose={() => setActiveModal('none')}
          onRefreshFriends={refreshFriends}
          onSearchPlayers={async (q) => {
            try {
              const data = await apiFetch(`/api/friends/search?q=${encodeURIComponent(q)}`);
              setSearchResults(data.players || []);
            } catch {}
          }}
          onSendFriendRequest={async (targetId) => {
            try {
              await apiFetch('/api/friends/request', {
                method: 'POST',
                body: JSON.stringify({ targetId }),
              });
              refreshFriends();
            } catch {}
          }}
          onRespondRequest={async (requesterId, accept) => {
            await apiFetch('/api/friends/respond', {
              method: 'POST',
              body: JSON.stringify({ requesterId, accept }),
            });
            refreshFriends();
          }}
          onRemoveFriend={async (friendId) => {
            await apiFetch('/api/friends/remove', {
              method: 'POST',
              body: JSON.stringify({ friendId }),
            });
            refreshFriends();
          }}
          onBlockUser={async (targetId) => {
            await apiFetch('/api/friends/block', {
              method: 'POST',
              body: JSON.stringify({ targetId }),
            });
            refreshFriends();
          }}
          onUnblockUser={async (targetId) => {
            await apiFetch('/api/friends/unblock', {
              method: 'POST',
              body: JSON.stringify({ targetId }),
            });
            refreshFriends();
          }}
          onLoadDMHistory={async (friendId) => {
            try {
              const data = await apiFetch(`/api/friends/messages/${encodeURIComponent(friendId)}`);
              setDmHistory((prev) => ({ ...prev, [friendId]: data.messages || [] }));
            } catch {}
          }}
          onSendDM={(toId, text, sticker) => {
            sendWs({ type: 'dm:send', toId, text, sticker });
          }}
          onInviteToGame={(friendId) => {
            if (activeRoom) {
              sendWs({ type: 'room:invite', targetId: friendId, code: activeRoom.code });
            } else {
              sendWs({ type: 'room:create', maxPlayers: 4, isPrivate: false });
              setActiveModal('lobby');
            }
          }}
        />
      )}

      {activeModal === 'tournaments' && (
        <TournamentsModal
          lang={settings.language}
          user={user}
          leaderboard={leaderboard}
          onClose={() => setActiveModal('none')}
          onRefreshLeaderboard={async () => {
            try {
              const data = await apiFetch('/api/leaderboard');
              setLeaderboard(data.leaderboard || []);
            } catch {}
          }}
          onJoinTournament={async (kind) => {
            if (token) {
              const res = await apiFetch('/api/tournaments/join', {
                method: 'POST',
                body: JSON.stringify({ kind }),
              });
              setUser(res.user);
              soundEngine.playClick();
              return;
            }
            setUser((prev) => ({
              ...prev,
              tournaments: {
                ...prev.tournaments,
                joinedDaily: kind === 'daily' ? true : prev.tournaments.joinedDaily,
                joinedWeekly: kind === 'weekly' ? true : prev.tournaments.joinedWeekly,
              },
            }));
            soundEngine.playClick();
          }}
          onClaimQuest={async (questId) => {
            if (token) {
              const res = await apiFetch('/api/quests/claim', {
                method: 'POST',
                body: JSON.stringify({ questId }),
              });
              setUser(res.user);
              soundEngine.playHomeGoal();
              return;
            }
            setUser((prev) => {
              if (prev.dailyQuests.claimedIds.includes(questId)) return prev;
              const coins = questId === 'q_win' ? 300 : questId === 'q_cap' ? 200 : 150;
              return {
                ...prev,
                coins: prev.coins + coins,
                gems: prev.gems + (questId === 'q_win' ? 5 : 2),
                dailyQuests: {
                  ...prev.dailyQuests,
                  claimedIds: [...prev.dailyQuests.claimedIds, questId],
                },
              };
            });
            soundEngine.playHomeGoal();
          }}
        />
      )}

      {activeModal === 'music' && (
        <MusicPlayerModal
          lang={settings.language}
          tracks={audioState.tracks}
          currentIndex={audioState.currentIndex}
          isPlaying={audioState.isPlaying}
          musicVolume={settings.musicVolume}
          onClose={() => setActiveModal('none')}
          onVolumeChange={(val) =>
            setSettings((s) => ({ ...s, musicVolume: val, musicEnabled: val > 0, muted: false }))
          }
        />
      )}

      {activeModal === 'profile' && (
        <ProfileSettingsModal
          lang={settings.language}
          user={user}
          settings={settings}
          authError={authError}
          onClose={() => setActiveModal('none')}
          onUpdateSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
          onSaveProfile={async (patch) => {
            if (token) {
              const res = await apiFetch('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify(patch),
              });
              setUser(res.user);
              return;
            }
            setUser((prev) => ({
              ...prev,
              username: patch.username?.trim() || prev.username,
              privacy: { ...prev.privacy, ...(patch.privacy || {}) },
              equipped: { ...prev.equipped, ...(patch.equipped || {}) },
            }));
          }}
          onRegister={async (username, password) => {
            setAuthError(null);
            try {
              const res = await apiFetch('/api/auth/register', {
                method: 'POST',
                body: JSON.stringify({
                  username,
                  password,
                  upgradeGuestToken: user.isGuest ? token : undefined,
                }),
              });
              setToken(res.token);
              setUser(res.user);
            } catch (err: any) {
              setAuthError(err.message);
            }
          }}
          onLogin={async (username, password) => {
            setAuthError(null);
            try {
              const res = await apiFetch('/api/auth/login', {
                method: 'POST',
                body: JSON.stringify({ username, password }),
              });
              setToken(res.token);
              setUser(res.user);
            } catch (err: any) {
              setAuthError(err.message);
            }
          }}
          onSwitchGuest={async () => {
            setAuthError(null);
            if (token) {
              const res = await apiFetch('/api/auth/guest', { method: 'POST' });
              setToken(res.token);
              setUser(res.user);
            } else {
              setUser(DEFAULT_USER);
            }
          }}
        />
      )}
    </div>
  );
}
