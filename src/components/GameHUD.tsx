import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Dices,
  LogOut,
  MessageSquare,
  Music2,
  Pause,
  Play,
  Send,
  SkipForward,
  Trophy,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Language, STICKERS } from '../shared/catalog';
import { getBoardLayout, LudoMatchState } from '../shared/ludoEngine';
import { t } from '../i18n/translations';
import { CameraPreset, RoomChatMessage } from '../types/client';
import { LudoLogo, PlayerAvatar } from './LudoLogo';

interface GameHUDProps {
  lang: Language;
  matchState: LudoMatchState;
  localUserId: string;
  cameraPreset: CameraPreset;
  musicPlaying: boolean;
  muted: boolean;
  musicTitle: string;
  roomChat: RoomChatMessage[];
  onRollDice: () => void;
  onChangeCamera: (preset: CameraPreset) => void;
  onToggleMusic: () => void;
  onToggleMute: () => void;
  onNextMusic: () => void;
  onOpenMusicModal: () => void;
  onSendChat: (text: string, sticker?: string) => void;
  onExitMatch: () => void;
  onPlayAgain: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  lang,
  matchState,
  localUserId,
  cameraPreset,
  musicPlaying,
  muted,
  musicTitle,
  roomChat,
  onRollDice,
  onChangeCamera,
  onToggleMusic,
  onToggleMute,
  onNextMusic,
  onOpenMusicModal,
  onSendChat,
  onExitMatch,
  onPlayAgain,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');

  const layout = getBoardLayout(matchState.arms);
  const currentPlayer = matchState.players[matchState.currentTurnSeat];
  const canLocalRoll =
    matchState.phase === 'await_roll' &&
    !currentPlayer.isAI &&
    (matchState.mode !== 'online' || currentPlayer.userId === localUserId);

  const statusText = (() => {
    const ev = matchState.lastEvent;
    if (matchState.phase === 'await_move') {
      return `${currentPlayer.name}: ${t(lang, 'selectToken')} (${matchState.diceValue})`;
    }
    if (ev?.type === 'capture') return t(lang, 'capturedMsg');
    if (ev?.type === 'home') return t(lang, 'homeGoalMsg');
    if (ev?.type === 'skip') {
      return ev.diceValue === 6 ? t(lang, 'threeSixesSkip') : t(lang, 'noLegalMoves');
    }
    return `${currentPlayer.name} · ${canLocalRoll ? t(lang, 'yourTurn') : t(lang, 'waitingTurn')}`;
  })();

  const winnerPlayer =
    matchState.winnerSeat !== null ? matchState.players[matchState.winnerSeat] : null;
  const localPlayer =
    matchState.players.find((p) => p.userId === localUserId) || matchState.players[0];

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText.trim());
    setChatText('');
  };

  return (
    <>
      {/* Low-Occlusion Perimeter Player Bar (Top) */}
      <div className="fixed top-3 inset-x-3 z-20 pointer-events-none flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center px-2.5 py-1.5 rounded-xl bg-white/92 dark:bg-zinc-950/92 border border-stone-200 dark:border-zinc-800">
            <LudoLogo size="sm" />
          </div>
          {matchState.players.map((p) => {
            const isActive = p.seat === matchState.currentTurnSeat && matchState.phase !== 'finished';
            const homeCount = p.tokens.filter((tk) => tk.progress >= layout.finishProgress).length;
            return (
              <div
                key={p.seat}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border transition-all ${
                  isActive
                    ? 'bg-white dark:bg-zinc-900 border-amber-500 shadow-lg scale-[1.03]'
                    : 'bg-white/85 dark:bg-zinc-950/85 border-stone-200 dark:border-zinc-800 opacity-85'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: p.colorHex }}
                />
                <PlayerAvatar
                  avatarId={p.avatarId}
                  frameId={p.frameId}
                  name={p.name}
                  size="xs"
                />
                <div className="flex flex-col leading-tight">
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100 max-w-[82px] truncate">
                    {p.name}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-stone-500 dark:text-stone-400">
                    {homeCount}/4
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Status & Exit */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden md:block px-3.5 py-2 rounded-xl bg-white/90 dark:bg-zinc-950/90 border border-stone-200 dark:border-zinc-800 text-xs font-bold text-stone-900 dark:text-stone-100">
            {statusText}
          </div>
          <button
            onClick={onExitMatch}
            className="px-3 py-2 rounded-xl bg-white/90 dark:bg-zinc-950/90 hover:bg-rose-500 hover:text-white border border-stone-200 dark:border-zinc-800 text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t(lang, 'exitMatch')}</span>
          </button>
        </div>
      </div>

      {/* Optional Slide-Out Room Chat Drawer */}
      {chatOpen && (
        <div className="fixed bottom-24 end-4 z-30 w-80 max-w-[92vw] rounded-2xl bg-white dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-stone-200 dark:border-zinc-800">
            <span className="text-xs font-bold text-stone-900 dark:text-stone-100">
              {t(lang, 'roomChat')}
            </span>
            <button
              onClick={() => setChatOpen(false)}
              className="text-xs text-stone-500 hover:text-stone-900 dark:hover:text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
          <div className="h-44 overflow-y-auto p-3 space-y-2 ludo-scroll">
            {roomChat.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-8">...</p>
            ) : (
              roomChat.map((m) => (
                <div key={m.id} className="text-xs">
                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    {m.senderName}:{' '}
                  </span>
                  {m.sticker && <span className="text-base me-1">{m.sticker}</span>}
                  <span className="text-stone-800 dark:text-stone-200">{m.text}</span>
                </div>
              ))
            )}
          </div>
          {/* Quick Stickers */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 border-t border-stone-200 dark:border-zinc-800 overflow-x-auto">
            {STICKERS.map((s) => (
              <button
                key={s.id}
                onClick={() => onSendChat(lang === 'ar' ? s.labelAr : s.labelEn, s.emoji)}
                className="px-2 py-1 rounded-lg bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/20 text-sm shrink-0 cursor-pointer"
                title={lang === 'ar' ? s.labelAr : s.labelEn}
              >
                {s.emoji}
              </button>
            ))}
          </div>
          <form
            onSubmit={handleChatSubmit}
            className="flex items-center gap-1.5 p-2 border-t border-stone-200 dark:border-zinc-800"
          >
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={t(lang, 'typeMessage')}
              className="flex-1 bg-stone-100 dark:bg-zinc-900 rounded-lg px-3 py-1.5 text-xs text-stone-900 dark:text-stone-100 outline-none"
            />
            <button
              type="submit"
              className="p-2 rounded-lg bg-amber-500 text-zinc-950 hover:bg-amber-400 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94vw]">
        <button
          onClick={() => setDockCollapsed((c) => !c)}
          className="mb-1.5 px-3 py-1 rounded-t-xl bg-white/92 dark:bg-zinc-950/92 border border-b-0 border-stone-200 dark:border-zinc-800 text-[11px] font-semibold text-stone-600 dark:text-stone-300 flex items-center gap-1 cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? t(lang, 'showHud') : t(lang, 'hideHud')}</span>
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white/95 dark:bg-zinc-950/95 border border-stone-200 dark:border-zinc-800 shadow-2xl">
            {/* Roll Dice Action */}
            <button
              onClick={onRollDice}
              disabled={!canLocalRoll}
              className={`min-h-[44px] px-5 py-2 rounded-xl font-extrabold text-sm flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                canLocalRoll
                  ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 shadow-md'
                  : 'bg-stone-200 dark:bg-zinc-800 text-stone-500 dark:text-stone-400 cursor-not-allowed'
              }`}
            >
              <Dices className="w-5 h-5" />
              <span>
                {matchState.diceValue !== null
                  ? `${t(lang, 'rollDice')} · ${matchState.diceValue}`
                  : t(lang, 'rollDice')}
              </span>
            </button>

            <div className="h-6 w-px bg-stone-200 dark:bg-zinc-800 hidden sm:block" />

            {/* Camera View Selector */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-900">
              {(['isometric', 'top', 'hero'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  onClick={() => onChangeCamera(preset)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                    cameraPreset === preset
                      ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-white shadow-sm'
                      : 'text-stone-500 hover:text-stone-900 dark:hover:text-white'
                  }`}
                >
                  {preset === 'isometric' && <Camera className="w-3.5 h-3.5" />}
                  <span>
                    {preset === 'isometric'
                      ? t(lang, 'cameraIso')
                      : preset === 'top'
                      ? t(lang, 'cameraTop')
                      : t(lang, 'cameraHero')}
                  </span>
                </button>
              ))}
            </div>

            <div className="h-6 w-px bg-stone-200 dark:bg-zinc-800 hidden sm:block" />

            {/* Compact Music & Audio Controls */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={onToggleMute}
                className={`p-2.5 rounded-xl cursor-pointer ${
                  muted
                    ? 'bg-rose-500/15 text-rose-500'
                    : 'bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/20 text-stone-800 dark:text-stone-200'
                }`}
                aria-label={muted ? t(lang, 'unmuteAllBtn') : t(lang, 'muteAllBtn')}
                title={muted ? t(lang, 'unmuteAllBtn') : t(lang, 'muteAllBtn')}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                onClick={onToggleMusic}
                className="p-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/20 text-stone-800 dark:text-stone-200 cursor-pointer"
                aria-label="Toggle music"
              >
                {musicPlaying && !muted ? <Pause className="w-4 h-4 text-amber-500" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                onClick={onNextMusic}
                className="p-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/20 text-stone-800 dark:text-stone-200 cursor-pointer"
                aria-label="Next track"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                onClick={onOpenMusicModal}
                className="hidden md:flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 hover:border-amber-500 border border-transparent text-xs font-semibold text-stone-700 dark:text-stone-300 max-w-[140px] cursor-pointer"
              >
                <Music2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">{musicTitle}</span>
              </button>
            </div>

            {/* Chat / Stickers Drawer Button */}
            <button
              onClick={() => setChatOpen((o) => !o)}
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                chatOpen
                  ? 'bg-amber-500 text-zinc-950 border-amber-500'
                  : 'bg-stone-100 dark:bg-zinc-900 text-stone-800 dark:text-stone-200 border-transparent hover:border-amber-500'
              }`}
              aria-label={t(lang, 'roomChat')}
            >
              <MessageSquare className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Victory / Match Complete Modal */}
      {matchState.phase === 'finished' && winnerPlayer && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-950 border border-amber-500/40 shadow-2xl p-6 text-center space-y-5">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 flex items-center justify-center text-amber-500">
              <Trophy className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h2 className="text-2xl font-display font-extrabold text-stone-900 dark:text-white">
                {winnerPlayer.userId === localUserId ? t(lang, 'victoryTitle') : t(lang, 'defeatTitle')}
              </h2>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                {t(lang, 'winnerLabel')}: <strong className="text-amber-500">{winnerPlayer.name}</strong>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-start">
              <div className="p-3 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
                <p className="text-[11px] text-stone-500 dark:text-stone-400">{t(lang, 'capturesLabel')}</p>
                <p className="text-lg font-mono font-bold tabular-nums text-stone-900 dark:text-white">
                  {localPlayer.captures}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800">
                <p className="text-[11px] text-stone-500 dark:text-stone-400">{t(lang, 'sixesLabel')}</p>
                <p className="text-lg font-mono font-bold tabular-nums text-stone-900 dark:text-white">
                  {localPlayer.sixesRolled}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={onPlayAgain}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t(lang, 'playAgain')}</span>
              </button>
              <button
                onClick={onExitMatch}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-stone-200 dark:bg-zinc-800 hover:bg-stone-300 dark:hover:bg-zinc-700 text-stone-900 dark:text-white font-bold text-sm cursor-pointer"
              >
                {t(lang, 'backToTitle')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
