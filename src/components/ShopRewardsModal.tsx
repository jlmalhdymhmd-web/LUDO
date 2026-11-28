import React, { useState } from 'react';
import { Check, Gift, PackageOpen, Sparkles, X } from 'lucide-react';
import {
  AVATARS,
  DAILY_REWARDS,
  Language,
  SHOP_ITEMS,
  WHEEL_PRIZES,
} from '../shared/catalog';
import { t } from '../i18n/translations';
import { UserProfile } from '../types/client';
import { PlayerAvatar } from './LudoLogo';

interface ShopRewardsModalProps {
  lang: Language;
  user: UserProfile;
  onClose: () => void;
  onBuyItem: (itemId: string, kind: 'shop' | 'avatar') => Promise<void>;
  onEquipItem: (category: string, itemId: string) => Promise<void>;
  onClaimDaily: () => Promise<void>;
  onSpinWheel: () => Promise<{ prizeIndex: number; label: string } | null>;
  onOpenChest: (tier: 'silver' | 'royal') => Promise<{ coins: number; gems: number } | null>;
}

export const ShopRewardsModal: React.FC<ShopRewardsModalProps> = ({
  lang,
  user,
  onClose,
  onBuyItem,
  onEquipItem,
  onClaimDaily,
  onSpinWheel,
  onOpenChest,
}) => {
  const [tab, setTab] = useState<'dice' | 'token' | 'board' | 'avatar' | 'rewards'>('dice');
  const [wheelDeg, setWheelDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [rewardBanner, setRewardBanner] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);
  const dailyClaimedToday = user.lastDailyClaim === today;
  const freeSpinReady = user.lastWheelSpin !== today;

  const handleWheelSpin = async () => {
    if (spinning) return;
    setSpinning(true);
    setRewardBanner(null);
    const res = await onSpinWheel();
    if (!res) {
      setSpinning(false);
      return;
    }
    const sliceDeg = 360 / WHEEL_PRIZES.length;
    const targetOffset = 360 - (res.prizeIndex * sliceDeg + sliceDeg / 2);
    setWheelDeg((prev) => prev + 1440 + targetOffset - (prev % 360));
    setTimeout(() => {
      setSpinning(false);
      setRewardBanner(res.label);
    }, 3100);
  };

  const handleChest = async (tier: 'silver' | 'royal') => {
    const res = await onOpenChest(tier);
    if (res) {
      setRewardBanner(`+${res.coins} ¢ · +${res.gems} ◆`);
    }
  };

  const filteredItems = SHOP_ITEMS.filter((i) => i.category === tab);

  const isEquipped = (cat: string, id: string) => {
    if (cat === 'dice') return user.equipped.dice === id;
    if (cat === 'token') return user.equipped.token === id;
    if (cat === 'board') return user.equipped.board === id;
    if (cat === 'frame') return user.equipped.frame === id;
    return false;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-4xl max-h-[88vh] rounded-2xl bg-white dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-zinc-800">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-display font-extrabold text-stone-900 dark:text-white">
              {t(lang, 'shopTitle')}
            </h2>
            <span className="text-xs font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {user.coins.toLocaleString()} ¢ · {user.gems} ◆
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-900 text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 px-6 pt-4 overflow-x-auto">
          {(
            [
              ['dice', t(lang, 'tabShopDice')],
              ['token', t(lang, 'tabShopTokens')],
              ['board', t(lang, 'tabShopBoards')],
              ['avatar', t(lang, 'tabShopAvatars')],
              ['rewards', t(lang, 'tabDailyWheel')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-stone-100 dark:bg-zinc-900 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto ludo-scroll space-y-6">
          {rewardBanner && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-center text-sm font-extrabold text-emerald-500">
              {rewardBanner}
            </div>
          )}

          {tab === 'rewards' ? (
            <div className="space-y-8">
              {/* Daily Login Calendar */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-2">
                    <Gift className="w-4 h-4 text-amber-500" />
                    <span>{t(lang, 'dailyLoginTitle')}</span>
                  </h3>
                  <button
                    onClick={onClaimDaily}
                    disabled={dailyClaimedToday}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-stone-200 dark:disabled:bg-zinc-800 disabled:text-stone-500 text-zinc-950 text-xs font-bold cursor-pointer"
                  >
                    {dailyClaimedToday ? t(lang, 'claimedToday') : t(lang, 'claimDaily')}
                  </button>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                  {DAILY_REWARDS.map((d) => {
                    const claimed = user.dailyStreak >= d.day;
                    return (
                      <div
                        key={d.day}
                        className={`p-3 rounded-xl border text-center space-y-1 ${
                          claimed
                            ? 'border-emerald-500/40 bg-emerald-500/10'
                            : 'border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900/50'
                        }`}
                      >
                        <p className="text-[11px] font-bold text-stone-500">D{d.day}</p>
                        <p className="text-xs font-mono font-bold tabular-nums text-amber-500">
                          +{d.coins}¢
                        </p>
                        <p className="text-[11px] font-mono text-sky-500">+{d.gems}◆</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Lucky Wheel & Mystery Chests */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Lucky Wheel */}
                <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 flex flex-col items-center gap-4">
                  <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>{t(lang, 'luckyWheelTitle')}</span>
                  </h3>
                  <div className="relative w-52 h-52">
                    {/* Pointer */}
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[14px] border-l-transparent border-r-transparent border-t-amber-400" />
                    <svg
                      viewBox="0 0 200 200"
                      className="w-full h-full transition-transform duration-[3000ms] ease-out"
                      style={{ transform: `rotate(${wheelDeg}deg)` }}
                    >
                      {WHEEL_PRIZES.map((p, idx) => {
                        const angle = (360 / WHEEL_PRIZES.length) * idx - 90;
                        const rad1 = (angle * Math.PI) / 180;
                        const rad2 = ((angle + 360 / WHEEL_PRIZES.length) * Math.PI) / 180;
                        const x1 = 100 + 95 * Math.cos(rad1);
                        const y1 = 100 + 95 * Math.sin(rad1);
                        const x2 = 100 + 95 * Math.cos(rad2);
                        const y2 = 100 + 95 * Math.sin(rad2);
                        const mid = ((angle + 180 / WHEEL_PRIZES.length) * Math.PI) / 180;
                        const tx = 100 + 62 * Math.cos(mid);
                        const ty = 100 + 62 * Math.sin(mid);
                        return (
                          <g key={p.id}>
                            <path
                              d={`M100,100 L${x1},${y1} A95,95 0 0,1 ${x2},${y2} Z`}
                              fill={p.color}
                              stroke="#18181b"
                              strokeWidth="1.5"
                            />
                            <text
                              x={tx}
                              y={ty}
                              fill="#ffffff"
                              fontSize="10"
                              fontWeight="bold"
                              textAnchor="middle"
                              dominantBaseline="middle"
                            >
                              {p.amount}
                              {p.type === 'coins' ? '¢' : '◆'}
                            </text>
                          </g>
                        );
                      })}
                      <circle cx="100" cy="100" r="14" fill="#18181b" stroke="#f59e0b" strokeWidth="3" />
                    </svg>
                  </div>
                  <button
                    onClick={handleWheelSpin}
                    disabled={spinning}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold text-xs cursor-pointer"
                  >
                    {spinning
                      ? t(lang, 'spinning')
                      : freeSpinReady
                      ? t(lang, 'spinFree')
                      : t(lang, 'spinPaid')}
                  </button>
                </div>

                {/* Mystery Chests */}
                <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 space-y-4">
                  <h3 className="text-sm font-bold text-stone-900 dark:text-white flex items-center gap-2">
                    <PackageOpen className="w-4 h-4 text-amber-500" />
                    <span>{t(lang, 'mysteryChestsTitle')}</span>
                  </h3>
                  <div className="space-y-3">
                    <div className="p-4 rounded-xl bg-stone-100 dark:bg-zinc-900 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-stone-900 dark:text-white">
                          {t(lang, 'silverChest')}
                        </p>
                        <p className="text-xs font-mono text-stone-500">150–430 ¢ + 1–6 ◆</p>
                      </div>
                      <button
                        onClick={() => handleChest('silver')}
                        className="px-4 py-2 rounded-xl bg-stone-900 dark:bg-zinc-800 hover:bg-amber-500 hover:text-zinc-950 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        200 ¢ · {t(lang, 'openChest')}
                      </button>
                    </div>
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-stone-900 dark:text-white">
                          {t(lang, 'royalChest')}
                        </p>
                        <p className="text-xs font-mono text-amber-500">450–1100 ¢ + 10–32 ◆</p>
                      </div>
                      <button
                        onClick={() => handleChest('royal')}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        15 ◆ · {t(lang, 'openChest')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : tab === 'avatar' ? (
            /* Avatars + Frames */
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {AVATARS.map((av) => {
                  const owned =
                    (av.priceCoins === 0 && av.priceGems === 0) || user.ownedItems.includes(av.id);
                  const active = user.avatarId === av.id;
                  return (
                    <div
                      key={av.id}
                      className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar avatarId={av.id} frameId={user.frameId} name={av.nameEn} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-stone-900 dark:text-white truncate">
                            {lang === 'ar' ? av.nameAr : av.nameEn}
                          </p>
                          <p className="text-xs font-mono text-stone-500">
                            {owned ? t(lang, 'owned') : av.priceGems > 0 ? `${av.priceGems} ◆` : `${av.priceCoins} ¢`}
                          </p>
                        </div>
                      </div>
                      {owned ? (
                        <button
                          onClick={() => onEquipItem('avatar', av.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                            active
                              ? 'bg-emerald-500 text-white'
                              : 'bg-stone-100 dark:bg-zinc-900 text-stone-800 dark:text-stone-200'
                          }`}
                        >
                          {active ? t(lang, 'equipped') : t(lang, 'equip')}
                        </button>
                      ) : (
                        <button
                          onClick={() => onBuyItem(av.id, 'avatar')}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer shrink-0"
                        >
                          {t(lang, 'buy')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Frames */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {SHOP_ITEMS.filter((i) => i.category === 'frame').map((item) => {
                  const owned = user.ownedItems.includes(item.id);
                  const active = isEquipped('frame', item.id);
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-8 h-8 rounded-full border-4 shrink-0"
                          style={{ borderColor: item.accentColor, backgroundColor: item.previewColor }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-stone-900 dark:text-white truncate">
                            {lang === 'ar' ? item.nameAr : item.nameEn}
                          </p>
                          <p className="text-xs font-mono text-stone-500">
                            {owned ? t(lang, 'owned') : item.priceGems > 0 ? `${item.priceGems} ◆` : `${item.priceCoins} ¢`}
                          </p>
                        </div>
                      </div>
                      {owned ? (
                        <button
                          onClick={() => onEquipItem('frame', item.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                            active
                              ? 'bg-emerald-500 text-white'
                              : 'bg-stone-100 dark:bg-zinc-900 text-stone-800 dark:text-stone-200'
                          }`}
                        >
                          {active ? t(lang, 'equipped') : t(lang, 'equip')}
                        </button>
                      ) : (
                        <button
                          onClick={() => onBuyItem(item.id, 'shop')}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold cursor-pointer shrink-0"
                        >
                          {t(lang, 'buy')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Dice, Token, Board Shop Items */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {filteredItems.map((item) => {
                const owned = user.ownedItems.includes(item.id);
                const active = isEquipped(item.category, item.id);
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="w-12 h-12 rounded-xl border border-white/15 flex items-center justify-center shrink-0 shadow-inner"
                        style={{ backgroundColor: item.previewColor }}
                      >
                        <span
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: item.accentColor }}
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-stone-900 dark:text-white truncate">
                          {lang === 'ar' ? item.nameAr : item.nameEn}
                        </h3>
                        <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                          {lang === 'ar' ? item.descAr : item.descEn}
                        </p>
                      </div>
                    </div>

                    {owned ? (
                      <button
                        onClick={() => onEquipItem(item.category, item.id)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                          active
                            ? 'bg-emerald-500 text-white'
                            : 'bg-stone-100 dark:bg-zinc-900 hover:bg-stone-200 dark:hover:bg-zinc-800 text-stone-900 dark:text-white'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                        <span>{active ? t(lang, 'equipped') : t(lang, 'equip')}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => onBuyItem(item.id, 'shop')}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        {item.priceGems > 0 ? `${item.priceGems} ◆` : `${item.priceCoins} ¢`} · {t(lang, 'buy')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
