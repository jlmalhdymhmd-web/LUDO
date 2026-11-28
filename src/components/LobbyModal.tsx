import React, { useState } from 'react';
import { Bot, Check, Copy, Globe, KeyRound, Play, UserPlus, Users, X } from 'lucide-react';
import { Language } from '../shared/catalog';
import { t } from '../i18n/translations';
import { OnlineRoomView, PublicPlayer } from '../types/client';
import { PlayerAvatar } from './LudoLogo';

interface LobbyModalProps {
  lang: Language;
  initialTab?: 'solo' | 'online';
  initialPlayerCount?: number;
  currentUserId: string;
  activeRoom: OnlineRoomView | null;
  friends: PublicPlayer[];
  roomError: string | null;
  onClose: () => void;
  onStartLocalOrAI: (mode: 'ai' | 'local', playerCount: number, customNames: string[]) => void;
  onQuickMatchOnline: (maxPlayers: number) => void;
  onCreatePrivateRoom: (maxPlayers: number, pin: string) => void;
  onJoinRoom: (code: string, pin: string) => void;
  onStartOnlineRoom: () => void;
  onLeaveOnlineRoom: () => void;
  onInviteFriend: (friendId: string, code: string) => void;
}

export const LobbyModal: React.FC<LobbyModalProps> = ({
  lang,
  initialTab = 'solo',
  initialPlayerCount = 4,
  currentUserId,
  activeRoom,
  friends,
  roomError,
  onClose,
  onStartLocalOrAI,
  onQuickMatchOnline,
  onCreatePrivateRoom,
  onJoinRoom,
  onStartOnlineRoom,
  onLeaveOnlineRoom,
  onInviteFriend,
}) => {
  const [tab, setTab] = useState<'solo' | 'online'>(initialTab);
  const [playerCount, setPlayerCount] = useState<number>(initialPlayerCount);
  const [localNames, setLocalNames] = useState<string[]>([
    'Player 1',
    'Player 2',
    'Player 3',
    'Player 4',
    'Player 5',
    'Player 6',
    'Player 7',
    'Player 8',
  ]);
  const [privatePin, setPrivatePin] = useState('4821');
  const [joinCode, setJoinCode] = useState('');
  const [joinPin, setJoinPin] = useState('');
  const [copied, setCopied] = useState(false);
  const [invitedIds, setInvitedIds] = useState<string[]>([]);

  const playerOptions = [
    { count: 2, label: t(lang, 'players2') },
    { count: 3, label: t(lang, 'players3') },
    { count: 4, label: t(lang, 'players4') },
    { count: 6, label: t(lang, 'players6') },
    { count: 8, label: t(lang, 'players8') },
  ];

  const handleCopyCode = () => {
    if (!activeRoom) return;
    navigator.clipboard?.writeText(
      activeRoom.pin ? `${activeRoom.code} (PIN: ${activeRoom.pin})` : activeRoom.code
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-2xl max-h-[88vh] rounded-2xl bg-white dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-zinc-800">
          <h2 className="text-lg font-display font-extrabold text-stone-900 dark:text-white">
            {activeRoom ? t(lang, 'waitingRoomTitle') : t(lang, 'lobbyTitle')}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-900 text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto ludo-scroll space-y-6">
          {activeRoom ? (
            /* Waiting Room View */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
                <div className="space-y-1">
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {t(lang, 'roomCodeLabel')}
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="text-2xl font-mono font-bold tracking-widest text-amber-500">
                      {activeRoom.code}
                    </span>
                    {activeRoom.isPrivate && activeRoom.pin && (
                      <span className="text-xs font-mono text-stone-600 dark:text-stone-300">
                        · {t(lang, 'pinCodeLabel')}: <strong>{activeRoom.pin}</strong>
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={handleCopyCode}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? t(lang, 'copied') : t(lang, 'copyCode')}</span>
                </button>
              </div>

              {/* Seats List */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Array.from({ length: activeRoom.maxPlayers }).map((_, idx) => {
                  const p = activeRoom.participants[idx];
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900/60 flex flex-col items-center text-center gap-2"
                    >
                      {p ? (
                        <>
                          <PlayerAvatar
                            avatarId={p.avatarId}
                            frameId={p.frameId}
                            name={p.name}
                            size="md"
                          />
                          <span className="text-xs font-bold text-stone-900 dark:text-white truncate max-w-full">
                            {p.name}
                          </span>
                        </>
                      ) : (
                        <div className="py-3 text-xs text-stone-400">#{idx + 1} · AI / Open</div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Invite Online Friends */}
              {friends.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-stone-600 dark:text-stone-300">
                    {t(lang, 'inviteFriendBtn')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {friends.map((f) => {
                      const alreadyInvited = invitedIds.includes(f.id);
                      return (
                        <button
                          key={f.id}
                          onClick={() => {
                            onInviteFriend(f.id, activeRoom.code);
                            setInvitedIds((prev) => [...prev, f.id]);
                          }}
                          disabled={alreadyInvited}
                          className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 hover:border-amber-500 text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <PlayerAvatar avatarId={f.avatarId} name={f.username} size="xs" online={f.online} />
                          <span>{f.username}</span>
                          <UserPlus className="w-3.5 h-3.5 text-amber-500" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-xs text-stone-500 dark:text-stone-400">{t(lang, 'fillAIHint')}</p>

              <div className="flex items-center gap-3">
                {activeRoom.hostId === currentUserId && (
                  <button
                    onClick={onStartOnlineRoom}
                    className="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{t(lang, 'startRoomMatch')}</span>
                  </button>
                )}
                <button
                  onClick={onLeaveOnlineRoom}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-stone-200 dark:bg-zinc-800 hover:bg-rose-500 hover:text-white text-stone-800 dark:text-stone-200 font-bold text-sm cursor-pointer transition-colors"
                >
                  {t(lang, 'leaveRoom')}
                </button>
              </div>
            </div>
          ) : (
            /* Mode Selection View */
            <>
              {/* Segmented Tabs */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-900">
                <button
                  onClick={() => setTab('solo')}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                    tab === 'solo'
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                      : 'text-stone-500 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {t(lang, 'tabSoloLocal')}
                </button>
                <button
                  onClick={() => setTab('online')}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
                    tab === 'online'
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                      : 'text-stone-500 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {t(lang, 'tabOnline')}
                </button>
              </div>

              {/* Player Count Selector (2, 3, 4, 6, 8) */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-stone-600 dark:text-stone-300">
                  {t(lang, 'playerCount')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {playerOptions.map((opt) => (
                    <button
                      key={opt.count}
                      onClick={() => setPlayerCount(opt.count)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-start ${
                        playerCount === opt.count
                          ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-stone-300 hover:border-stone-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {tab === 'solo' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Array.from({ length: playerCount }).map((_, idx) => (
                      <input
                        key={idx}
                        value={localNames[idx]}
                        onChange={(e) => {
                          const next = [...localNames];
                          next[idx] = e.target.value;
                          setLocalNames(next);
                        }}
                        className="px-3 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs font-semibold text-stone-900 dark:text-white outline-none focus:border-amber-500"
                        maxLength={16}
                      />
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      onClick={() => onStartLocalOrAI('ai', playerCount, localNames)}
                      className="min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Bot className="w-5 h-5" />
                      <span>{t(lang, 'startAIMatch')}</span>
                    </button>
                    <button
                      onClick={() => onStartLocalOrAI('local', playerCount, localNames)}
                      className="min-h-[48px] px-5 py-3 rounded-xl bg-stone-900 dark:bg-zinc-800 hover:bg-stone-800 dark:hover:bg-zinc-700 text-white font-bold text-sm flex items-center justify-center gap-2 border border-stone-700 cursor-pointer"
                    >
                      <Users className="w-5 h-5 text-sky-400" />
                      <span>{t(lang, 'startLocalMatch')}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {roomError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-500">
                      {roomError}
                    </div>
                  )}

                  {/* Quick Match */}
                  <button
                    onClick={() => onQuickMatchOnline(playerCount)}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Globe className="w-5 h-5" />
                    <span>{t(lang, 'quickMatchOnline')}</span>
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Create Private PIN Room */}
                    <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-3">
                      <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-amber-500" />
                        <span>{t(lang, 'createPrivateTitle')}</span>
                      </h3>
                      <input
                        value={privatePin}
                        onChange={(e) => setPrivatePin(e.target.value)}
                        placeholder={t(lang, 'secretPinLabel')}
                        maxLength={6}
                        className="w-full px-3 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs font-mono text-stone-900 dark:text-white outline-none focus:border-amber-500"
                      />
                      <button
                        onClick={() => onCreatePrivateRoom(playerCount, privatePin)}
                        className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-zinc-800 hover:bg-amber-500 hover:text-zinc-950 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        {t(lang, 'createPrivateBtn')}
                      </button>
                    </div>

                    {/* Join Room */}
                    <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-3">
                      <h3 className="text-sm font-bold text-stone-900 dark:text-white">
                        {t(lang, 'joinRoomTitle')}
                      </h3>
                      <input
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder={t(lang, 'roomCodePlaceholder')}
                        maxLength={8}
                        className="w-full px-3 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs font-mono uppercase text-stone-900 dark:text-white outline-none focus:border-amber-500"
                      />
                      <input
                        value={joinPin}
                        onChange={(e) => setJoinPin(e.target.value)}
                        placeholder={t(lang, 'pinPlaceholder')}
                        maxLength={6}
                        className="w-full px-3 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs font-mono text-stone-900 dark:text-white outline-none focus:border-amber-500"
                      />
                      <button
                        onClick={() => onJoinRoom(joinCode, joinPin)}
                        className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        {t(lang, 'joinRoomBtn')}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
