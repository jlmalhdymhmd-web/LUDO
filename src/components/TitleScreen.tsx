import React from 'react';
import {
  Bot,
  Crown,
  Globe,
  KeyRound,
  Music2,
  Play,
  Settings,
  ShoppingBag,
  Trophy,
  Users,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Language } from '../shared/catalog';
import { t } from '../i18n/translations';
import { UserProfile } from '../types/client';
import { LudoLogo, PlayerAvatar } from './LudoLogo';

interface TitleScreenProps {
  lang: Language;
  user: UserProfile;
  musicPlaying: boolean;
  muted: boolean;
  pendingRequestsCount: number;
  onQuickStartAI: () => void;
  onOpenLobby: (initialTab?: 'solo' | 'online', presetPlayers?: number) => void;
  onOpenShop: () => void;
  onOpenFriends: () => void;
  onOpenTournaments: () => void;
  onOpenMusic: () => void;
  onOpenProfile: () => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  lang,
  user,
  musicPlaying,
  muted,
  pendingRequestsCount,
  onQuickStartAI,
  onOpenLobby,
  onOpenShop,
  onOpenFriends,
  onOpenTournaments,
  onOpenMusic,
  onOpenProfile,
  onToggleLanguage,
  onToggleMute,
}) => {
  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between pointer-events-none p-4 sm:p-6">
      {/* Top 3-Zone Bar */}
      <header className="pointer-events-auto flex items-center justify-between gap-6 px-5 py-3 rounded-2xl bg-white/92 dark:bg-zinc-950/88 border border-stone-200 dark:border-zinc-800 shadow-lg">
        {/* Zone 1: Brand wordmark */}
        <LudoLogo size="sm" />

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-stone-700 dark:text-stone-300">
          <button
            onClick={() => onOpenLobby('solo')}
            className="hover:text-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t(lang, 'navLobby')}
          </button>
          <button
            onClick={onOpenShop}
            className="hover:text-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t(lang, 'navShop')}
          </button>
          <button
            onClick={onOpenFriends}
            className="hover:text-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t(lang, 'navFriends')}
            {pendingRequestsCount > 0 ? ` (${pendingRequestsCount})` : ''}
          </button>
          <button
            onClick={onOpenTournaments}
            className="hover:text-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t(lang, 'navTournaments')}
          </button>
          <button
            onClick={onOpenMusic}
            className="hover:text-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Music2 className="w-4 h-4 text-amber-500" />
            <span>{t(lang, 'navMusic')}</span>
            {musicPlaying && !muted && <span className="text-xs text-emerald-500">♪</span>}
          </button>
        </nav>

        {/* Zone 3: Mute, Language & Player Profile */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onToggleMute}
            className={`p-2 rounded-lg border transition-colors cursor-pointer ${
              muted
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                : 'border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-stone-200 hover:border-amber-500'
            }`}
            title={muted ? t(lang, 'unmuteAllBtn') : t(lang, 'muteAllBtn')}
            aria-label={muted ? t(lang, 'unmuteAllBtn') : t(lang, 'muteAllBtn')}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onToggleLanguage}
            className="px-3 py-2 rounded-lg text-xs font-bold border border-stone-300 dark:border-zinc-700 text-stone-800 dark:text-stone-200 hover:border-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'ar' ? 'EN' : 'عربي'}
          </button>
          <button
            onClick={onOpenProfile}
            className="flex items-center gap-2.5 ps-2 pe-3 py-1.5 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 hover:border-amber-500 transition-colors cursor-pointer"
          >
            <PlayerAvatar
              avatarId={user.avatarId}
              frameId={user.frameId}
              name={user.username}
              size="sm"
            />
            <div className="hidden sm:flex flex-col items-start text-xs leading-tight">
              <span className="font-bold text-stone-900 dark:text-stone-100 max-w-[110px] truncate">
                {user.username}
              </span>
              <span className="text-amber-600 dark:text-amber-400 font-mono tabular-nums">
                {user.coins.toLocaleString()} ¢ · {user.gems} ◆
              </span>
            </div>
            <Settings className="w-4 h-4 text-stone-500 dark:text-stone-400" />
          </button>
        </div>
      </header>

      {/* Center-Left / Side Title Lockup leaving center-right 3D board visible */}
      <div className="flex-1 flex flex-col justify-end lg:justify-center items-start max-w-xl my-auto py-4">
        <div className="pointer-events-auto p-6 sm:p-7 rounded-2xl bg-white/92 dark:bg-zinc-950/88 border border-stone-200 dark:border-zinc-800 shadow-2xl space-y-5 w-full">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wide text-amber-600 dark:text-amber-400">
              {t(lang, 'brandSub')} · 2–8 {t(lang, 'playerCount')}
            </p>
            <LudoLogo size="lg" />
          </div>

          {/* Primary Play CTA */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={onQuickStartAI}
              className="flex-1 min-w-[180px] min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-zinc-950 font-extrabold text-base flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{t(lang, 'playNow')}</span>
            </button>
            <button
              onClick={() => onOpenLobby('online')}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-stone-900 dark:bg-zinc-800 hover:bg-stone-800 dark:hover:bg-zinc-700 text-white font-bold text-sm flex items-center justify-center gap-2 border border-stone-700 dark:border-zinc-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-4 h-4 text-amber-400" />
              <span>{t(lang, 'onlineQuick')}</span>
            </button>
          </div>

          {/* Mode Quick Launch Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            <button
              onClick={() => onOpenLobby('solo', 4)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/15 border border-stone-200 dark:border-zinc-800 text-xs font-bold text-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
            >
              <Bot className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="truncate">{t(lang, 'quickAI')}</span>
            </button>
            <button
              onClick={() => onOpenLobby('solo', 4)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/15 border border-stone-200 dark:border-zinc-800 text-xs font-bold text-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-sky-500 shrink-0" />
              <span className="truncate">{t(lang, 'passAndPlay')}</span>
            </button>
            <button
              onClick={() => onOpenLobby('online', 4)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/15 border border-stone-200 dark:border-zinc-800 text-xs font-bold text-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="truncate">{t(lang, 'privateRoom')}</span>
            </button>
            <button
              onClick={() => onOpenLobby('solo', 6)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/15 border border-stone-200 dark:border-zinc-800 text-xs font-bold text-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-purple-500 shrink-0" />
              <span className="truncate">{t(lang, 'sixPlayerMode')}</span>
            </button>
            <button
              onClick={() => onOpenLobby('solo', 8)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/15 border border-stone-200 dark:border-zinc-800 text-xs font-bold text-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
            >
              <Crown className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="truncate">{t(lang, 'eightPlayerMode')}</span>
            </button>
            <button
              onClick={onOpenShop}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/15 border border-stone-200 dark:border-zinc-800 text-xs font-bold text-stone-800 dark:text-stone-200 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="truncate">{t(lang, 'navShop')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Mobile Action Row + Control Hint */}
      <footer className="flex flex-col gap-2 items-center">
        <div className="pointer-events-auto flex lg:hidden items-center gap-2 px-3 py-2 rounded-2xl bg-white/92 dark:bg-zinc-950/90 border border-stone-200 dark:border-zinc-800 shadow-lg overflow-x-auto max-w-full">
          <button onClick={onOpenShop} className="p-2.5 rounded-xl hover:bg-stone-100 dark:hover:bg-zinc-800 text-amber-500 cursor-pointer" aria-label={t(lang, 'navShop')}>
            <ShoppingBag className="w-5 h-5" />
          </button>
          <button onClick={onOpenFriends} className="p-2.5 rounded-xl hover:bg-stone-100 dark:hover:bg-zinc-800 text-sky-500 cursor-pointer" aria-label={t(lang, 'navFriends')}>
            <Users className="w-5 h-5" />
          </button>
          <button onClick={onOpenTournaments} className="p-2.5 rounded-xl hover:bg-stone-100 dark:hover:bg-zinc-800 text-emerald-500 cursor-pointer" aria-label={t(lang, 'navTournaments')}>
            <Trophy className="w-5 h-5" />
          </button>
          <button onClick={onOpenMusic} className="p-2.5 rounded-xl hover:bg-stone-100 dark:hover:bg-zinc-800 text-purple-500 cursor-pointer" aria-label={t(lang, 'navMusic')}>
            <Music2 className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[11px] sm:text-xs font-medium text-stone-600 dark:text-stone-400 bg-white/80 dark:bg-zinc-950/80 px-4 py-1.5 rounded-lg border border-stone-200/70 dark:border-zinc-800/70">
          {t(lang, 'controlHint')}
        </p>
      </footer>
    </div>
  );
};
