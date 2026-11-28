import React, { useEffect, useState } from 'react';
import { Ban, Check, MessageSquare, Search, Send, ShieldOff, UserPlus, UserX, X, Gamepad2 } from 'lucide-react';
import { Language, STICKERS } from '../shared/catalog';
import { t } from '../i18n/translations';
import { DirectMessageView, PublicPlayer } from '../types/client';
import { PlayerAvatar } from './LudoLogo';

interface FriendsChatModalProps {
  lang: Language;
  currentUserId: string;
  friends: PublicPlayer[];
  requestsIn: PublicPlayer[];
  blocked: PublicPlayer[];
  searchResults: PublicPlayer[];
  activeRoomCode: string | null;
  dmHistory: Record<string, DirectMessageView[]>;
  onClose: () => void;
  onRefreshFriends: () => void;
  onSearchPlayers: (q: string) => void;
  onSendFriendRequest: (targetId: string) => void;
  onRespondRequest: (requesterId: string, accept: boolean) => void;
  onRemoveFriend: (friendId: string) => void;
  onBlockUser: (targetId: string) => void;
  onUnblockUser: (targetId: string) => void;
  onLoadDMHistory: (friendId: string) => void;
  onSendDM: (toId: string, text: string, sticker?: string) => void;
  onInviteToGame: (friendId: string) => void;
}

export const FriendsChatModal: React.FC<FriendsChatModalProps> = ({
  lang,
  currentUserId,
  friends,
  requestsIn,
  blocked,
  searchResults,
  activeRoomCode,
  dmHistory,
  onClose,
  onRefreshFriends,
  onSearchPlayers,
  onSendFriendRequest,
  onRespondRequest,
  onRemoveFriend,
  onBlockUser,
  onUnblockUser,
  onLoadDMHistory,
  onSendDM,
  onInviteToGame,
}) => {
  const [tab, setTab] = useState<'friends' | 'search' | 'requests' | 'blocked'>('friends');
  const [query, setQuery] = useState('');
  const [selectedFriend, setSelectedFriend] = useState<PublicPlayer | null>(null);
  const [dmText, setDmText] = useState('');
  const [sentIds, setSentIds] = useState<string[]>([]);

  useEffect(() => {
    onRefreshFriends();
    onSearchPlayers('');
  }, []);

  const openChatWith = (friend: PublicPlayer) => {
    setSelectedFriend(friend);
    onLoadDMHistory(friend.id);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFriend || !dmText.trim()) return;
    onSendDM(selectedFriend.id, dmText.trim());
    setDmText('');
  };

  const messages = selectedFriend ? dmHistory[selectedFriend.id] || [] : [];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-4xl h-[82vh] rounded-2xl bg-white dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-zinc-800">
          <h2 className="text-lg font-display font-extrabold text-stone-900 dark:text-white">
            {t(lang, 'friendsTitle')}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-900 text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 px-6 pt-3 pb-3 border-b border-stone-200 dark:border-zinc-800 overflow-x-auto">
          {(
            [
              ['friends', `${t(lang, 'tabMyFriends')} (${friends.length})`],
              ['search', t(lang, 'tabFindPlayers')],
              ['requests', `${t(lang, 'tabRequests')} (${requestsIn.length})`],
              ['blocked', `${t(lang, 'tabBlocked')} (${blocked.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-stone-100 dark:bg-zinc-900 text-stone-600 dark:text-stone-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Split Content */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0">
          {/* Left List */}
          <div className="w-full md:w-1/2 border-b md:border-b-0 md:border-e border-stone-200 dark:border-zinc-800 overflow-y-auto ludo-scroll p-4 space-y-2.5">
            {tab === 'friends' &&
              (friends.length === 0 ? (
                <p className="text-xs text-stone-400 text-center py-10">
                  {t(lang, 'tabFindPlayers')}
                </p>
              ) : (
                friends.map((f) => (
                  <div
                    key={f.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                      selectedFriend?.id === f.id
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-stone-200 dark:border-zinc-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar
                        avatarId={f.avatarId}
                        frameId={f.frameId}
                        name={f.username}
                        size="sm"
                        online={f.online}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-stone-900 dark:text-white truncate">
                          {f.username}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {f.online ? t(lang, 'onlineNow') : t(lang, 'offline')} · Lv.{f.level}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => openChatWith(f)}
                        className="p-2 rounded-lg bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500 hover:text-zinc-950 text-stone-700 dark:text-stone-300 cursor-pointer"
                        title={t(lang, 'chatBtn')}
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onInviteToGame(f.id)}
                        className="p-2 rounded-lg bg-stone-100 dark:bg-zinc-900 hover:bg-emerald-500 hover:text-white text-emerald-500 cursor-pointer"
                        title={activeRoomCode ? `${t(lang, 'inviteBtn')} (${activeRoomCode})` : t(lang, 'inviteBtn')}
                      >
                        <Gamepad2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onRemoveFriend(f.id)}
                        className="p-2 rounded-lg bg-stone-100 dark:bg-zinc-900 hover:bg-rose-500 hover:text-white text-stone-500 cursor-pointer"
                        title={t(lang, 'removeBtn')}
                      >
                        <UserX className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onBlockUser(f.id)}
                        className="p-2 rounded-lg bg-stone-100 dark:bg-zinc-900 hover:bg-rose-600 hover:text-white text-stone-500 cursor-pointer"
                        title={t(lang, 'blockBtn')}
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              ))}

            {tab === 'search' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
                  <Search className="w-4 h-4 text-stone-400" />
                  <input
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      onSearchPlayers(e.target.value);
                    }}
                    placeholder={t(lang, 'searchPlaceholder')}
                    className="flex-1 bg-transparent text-xs text-stone-900 dark:text-white outline-none"
                  />
                </div>
                {searchResults.map((p) => {
                  const isFriend = friends.some((f) => f.id === p.id);
                  const sent = sentIds.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar avatarId={p.avatarId} name={p.username} size="sm" online={p.online} />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-stone-900 dark:text-white truncate">
                            {p.username}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            Lv.{p.level} · {p.wins} {t(lang, 'winsCol')}
                          </p>
                        </div>
                      </div>
                      {!isFriend && (
                        <button
                          onClick={() => {
                            onSendFriendRequest(p.id);
                            setSentIds((prev) => [...prev, p.id]);
                          }}
                          disabled={sent}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-stone-200 dark:disabled:bg-zinc-800 text-zinc-950 disabled:text-stone-500 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{sent ? t(lang, 'requestSent') : t(lang, 'sendRequest')}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'requests' &&
              requestsIn.map((r) => (
                <div
                  key={r.id}
                  className="p-3 rounded-xl border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar avatarId={r.avatarId} name={r.username} size="sm" />
                    <span className="text-sm font-bold text-stone-900 dark:text-white truncate">
                      {r.username}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onRespondRequest(r.id, true)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{t(lang, 'accept')}</span>
                    </button>
                    <button
                      onClick={() => onRespondRequest(r.id, false)}
                      className="px-3 py-1.5 rounded-lg bg-stone-200 dark:bg-zinc-800 text-stone-700 dark:text-stone-300 text-xs font-bold cursor-pointer"
                    >
                      {t(lang, 'decline')}
                    </button>
                  </div>
                </div>
              ))}

            {tab === 'blocked' &&
              blocked.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-2"
                >
                  <span className="text-sm font-bold text-stone-900 dark:text-white">
                    {b.username}
                  </span>
                  <button
                    onClick={() => onUnblockUser(b.id)}
                    className="px-3 py-1.5 rounded-lg bg-stone-200 dark:bg-zinc-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    <span>{t(lang, 'unblockBtn')}</span>
                  </button>
                </div>
              ))}
          </div>

          {/* Right Direct Chat Pane */}
          <div className="w-full md:w-1/2 flex flex-col min-h-0 bg-stone-50 dark:bg-zinc-900/40">
            {selectedFriend ? (
              <>
                <div className="px-4 py-3 border-b border-stone-200 dark:border-zinc-800 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <PlayerAvatar
                      avatarId={selectedFriend.avatarId}
                      name={selectedFriend.username}
                      size="sm"
                      online={selectedFriend.online}
                    />
                    <span className="text-sm font-bold text-stone-900 dark:text-white">
                      {selectedFriend.username}
                    </span>
                  </div>
                  <button
                    onClick={() => onInviteToGame(selectedFriend.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    {t(lang, 'inviteBtn')}
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 ludo-scroll">
                  {messages.map((m) => {
                    const isMine = m.fromId === currentUserId;
                    return (
                      <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-xs ${
                            isMine
                              ? 'bg-amber-500 text-zinc-950 font-semibold'
                              : 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white border border-stone-200 dark:border-zinc-700'
                          }`}
                        >
                          {m.sticker && <span className="text-lg me-1">{m.sticker}</span>}
                          <span>{m.text}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Stickers */}
                <div className="flex items-center gap-1.5 px-3 py-1.5 border-t border-stone-200 dark:border-zinc-800 overflow-x-auto">
                  {STICKERS.map((s) => (
                    <button
                      key={s.id}
                      onClick={() =>
                        onSendDM(
                          selectedFriend.id,
                          lang === 'ar' ? s.labelAr : s.labelEn,
                          s.emoji
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-800 text-sm cursor-pointer shrink-0"
                    >
                      {s.emoji}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-2 p-3 border-t border-stone-200 dark:border-zinc-800"
                >
                  <input
                    value={dmText}
                    onChange={(e) => setDmText(e.target.value)}
                    placeholder={t(lang, 'typeMessage')}
                    className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs text-stone-900 dark:text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{t(lang, 'send')}</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-stone-400">
                {t(lang, 'chatBtn')} · {t(lang, 'stickersLabel')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
