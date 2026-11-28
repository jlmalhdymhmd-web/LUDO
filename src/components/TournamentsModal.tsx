import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Crown, Flame, Trophy, X } from 'lucide-react';
import { Language, TITLES } from '../shared/catalog';
import { t } from '../i18n/translations';
import { UserProfile } from '../types/client';
import { PlayerAvatar } from './LudoLogo';

export interface LeaderboardEntry {
  id: string;
  username: string;
  avatarId: string;
  frameId: string;
  titleId: string;
  level: number;
  wins: number;
  losses: number;
  xp: number;
  dailyPoints: number;
  weeklyPoints: number;
}

interface TournamentsModalProps {
  lang: Language;
  user: UserProfile;
  leaderboard: LeaderboardEntry[];
  onClose: () => void;
  onRefreshLeaderboard: () => void;
  onJoinTournament: (kind: 'daily' | 'weekly') => void;
  onClaimQuest: (questId: string) => void;
}

export const TournamentsModal: React.FC<TournamentsModalProps> = ({
  lang,
  user,
  leaderboard,
  onClose,
  onRefreshLeaderboard,
  onJoinTournament,
  onClaimQuest,
}) => {
  const [tab, setTab] = useState<'tournaments' | 'quests' | 'leaderboard'>('tournaments');

  useEffect(() => {
    onRefreshLeaderboard();
  }, []);

  const quests = [
    {
      id: 'q_play3',
      titleAr: 'العب 3 مباريات اليوم',
      titleEn: 'Play 3 matches today',
      current: user.dailyQuests.matchesPlayed,
      target: 3,
      coins: 220,
      gems: 3,
    },
    {
      id: 'q_win1',
      titleAr: 'حقق فوزاً واحداً اليوم',
      titleEn: 'Win 1 match today',
      current: user.dailyQuests.wins,
      target: 1,
      coins: 300,
      gems: 5,
    },
    {
      id: 'q_cap3',
      titleAr: 'أخرج 3 أحجار للخصوم',
      titleEn: 'Capture 3 opponent tokens',
      current: user.dailyQuests.captures,
      target: 3,
      coins: 250,
      gems: 4,
    },
    {
      id: 'q_six5',
      titleAr: 'ارمِ الرقم 6 خمس مرات',
      titleEn: 'Roll a 6 five times',
      current: user.dailyQuests.sixes,
      target: 5,
      coins: 200,
      gems: 3,
    },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-3xl max-h-[86vh] rounded-2xl bg-white dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-zinc-800">
          <h2 className="text-lg font-display font-extrabold text-stone-900 dark:text-white">
            {t(lang, 'tournamentsTitle')}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-900 text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-6 pt-4">
          {(
            [
              ['tournaments', t(lang, 'tabTournaments')],
              ['quests', t(lang, 'tabQuests')],
              ['leaderboard', t(lang, 'tabLeaderboard')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                tab === id
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-stone-100 dark:bg-zinc-900 text-stone-600 dark:text-stone-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto ludo-scroll space-y-5">
          {tab === 'tournaments' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Daily Cup */}
              <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                    <Flame className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900 dark:text-white">
                      {t(lang, 'dailyCupTitle')}
                    </h3>
                    <p className="text-xs font-mono text-amber-500">1,500 ¢ + 25 ◆</p>
                  </div>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                  {t(lang, 'dailyCupDesc')}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-mono font-bold tabular-nums text-stone-700 dark:text-stone-300">
                    {t(lang, 'yourPoints')}: {user.tournaments.dailyPoints}
                  </span>
                  {user.tournaments.joinedDaily ? (
                    <span className="text-xs font-bold text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      {t(lang, 'joinedBadge')}
                    </span>
                  ) : (
                    <button
                      onClick={() => onJoinTournament('daily')}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
                    >
                      {t(lang, 'joinTournament')}
                    </button>
                  )}
                </div>
              </div>

              {/* Weekly Grand Championship */}
              <div className="p-5 rounded-2xl border border-amber-500/35 bg-amber-500/5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                    <Crown className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-stone-900 dark:text-white">
                      {t(lang, 'weeklyChampTitle')}
                    </h3>
                    <p className="text-xs font-mono text-amber-500">5,000 ¢ + 80 ◆</p>
                  </div>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                  {t(lang, 'weeklyChampDesc')}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-mono font-bold tabular-nums text-stone-700 dark:text-stone-300">
                    {t(lang, 'yourPoints')}: {user.tournaments.weeklyPoints}
                  </span>
                  {user.tournaments.joinedWeekly ? (
                    <span className="text-xs font-bold text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      {t(lang, 'joinedBadge')}
                    </span>
                  ) : (
                    <button
                      onClick={() => onJoinTournament('weekly')}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
                    >
                      {t(lang, 'joinTournament')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'quests' && (
            <div className="space-y-3">
              {quests.map((q) => {
                const claimed = user.dailyQuests.claimedIds.includes(q.id);
                const done = q.current >= q.target;
                const pct = Math.min(100, Math.round((q.current / q.target) * 100));
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-4"
                  >
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-stone-900 dark:text-white">
                          {lang === 'ar' ? q.titleAr : q.titleEn}
                        </span>
                        <span className="font-mono tabular-nums text-stone-500">
                          {Math.min(q.current, q.target)} / {q.target} · +{q.coins}¢ +{q.gems}◆
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full bg-amber-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => onClaimQuest(q.id)}
                      disabled={!done || claimed}
                      className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer ${
                        claimed
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : done
                          ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950'
                          : 'bg-stone-100 dark:bg-zinc-900 text-stone-400 cursor-not-allowed'
                      }`}
                    >
                      {claimed ? t(lang, 'completed') : t(lang, 'claimReward')}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'leaderboard' && (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-stone-200 dark:border-zinc-800 text-stone-500">
                    <th className="py-2.5 px-3 text-start">{t(lang, 'rankCol')}</th>
                    <th className="py-2.5 px-3 text-start">{t(lang, 'playerCol')}</th>
                    <th className="py-2.5 px-3 text-start">{t(lang, 'levelCol')}</th>
                    <th className="py-2.5 px-3 text-start">{t(lang, 'winsCol')}</th>
                    <th className="py-2.5 px-3 text-end">{t(lang, 'pointsCol')}</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry, idx) => {
                    const title = TITLES.find((tl) => tl.id === entry.titleId);
                    const isMe = entry.id === user.id;
                    return (
                      <tr
                        key={entry.id}
                        className={`border-b border-stone-100 dark:border-zinc-900 ${
                          isMe ? 'bg-amber-500/10' : ''
                        }`}
                      >
                        <td className="py-3 px-3 font-mono font-bold tabular-nums text-amber-500">
                          #{idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <PlayerAvatar
                              avatarId={entry.avatarId}
                              frameId={entry.frameId}
                              name={entry.username}
                              size="sm"
                            />
                            <div>
                              <p className="font-bold text-stone-900 dark:text-white">
                                {entry.username}
                              </p>
                              {title && (
                                <p className="text-[11px] text-stone-500">
                                  {lang === 'ar' ? title.nameAr : title.nameEn}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-stone-700 dark:text-stone-300">
                          Lv.{entry.level}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-emerald-500 font-bold">
                          {entry.wins}
                        </td>
                        <td className="py-3 px-3 text-end font-mono font-bold tabular-nums text-stone-900 dark:text-white">
                          {entry.xp.toLocaleString()} XP
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
