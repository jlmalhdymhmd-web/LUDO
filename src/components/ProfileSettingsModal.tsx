import React, { useState } from 'react';
import {
  Award,
  Check,
  Info,
  Lock,
  Minus,
  Moon,
  Plus,
  Smartphone,
  Sun,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BADGES, GraphicsQuality, Language, ThemeMode, TITLES } from '../shared/catalog';
import { t } from '../i18n/translations';
import { AppSettings, UserProfile } from '../types/client';
import { LudoLogo, PlayerAvatar } from './LudoLogo';

interface ProfileSettingsModalProps {
  lang: Language;
  user: UserProfile;
  settings: AppSettings;
  authError: string | null;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSaveProfile: (patch: {
    username?: string;
    privacy?: Partial<UserProfile['privacy']>;
    equipped?: Partial<UserProfile['equipped']>;
  }) => Promise<void>;
  onRegister: (username: string, password: string) => Promise<void>;
  onLogin: (username: string, password: string) => Promise<void>;
  onSwitchGuest: () => Promise<void>;
}

const SudanEmblemSVG: React.FC = () => (
  <svg
    width="76"
    height="52"
    viewBox="0 0 76 52"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="rounded-lg shadow-md border border-white/20 shrink-0"
    aria-label="Sudan Flag"
  >
    {/* Red top stripe */}
    <rect x="0" y="0" width="76" height="17.34" fill="#D21034" />
    {/* White middle stripe */}
    <rect x="0" y="17.34" width="76" height="17.33" fill="#FFFFFF" />
    {/* Black bottom stripe */}
    <rect x="0" y="34.67" width="76" height="17.33" fill="#000000" />
    {/* Green hoist triangle */}
    <polygon points="0,0 32,26 0,52" fill="#007229" />
  </svg>
);

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  lang,
  user,
  settings,
  authError,
  onClose,
  onUpdateSettings,
  onSaveProfile,
  onRegister,
  onLogin,
  onSwitchGuest,
}) => {
  const [tab, setTab] = useState<'profile' | 'settings' | 'developer' | 'appinfo' | 'account'>('settings');
  const [editUsername, setEditUsername] = useState(user.username);
  const [privacy, setPrivacy] = useState(user.privacy);
  const [authUser, setAuthUser] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const xpNext = Math.pow(user.level, 2) * 100;
  const xpPct = Math.min(100, Math.round((user.xp / Math.max(100, xpNext)) * 100));

  const handleSave = async () => {
    await onSaveProfile({ username: editUsername, privacy });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const adjustMaster = (delta: number) => {
    const next = Math.min(1, Math.max(0, Math.round((settings.masterVolume + delta) * 20) / 20));
    onUpdateSettings({ masterVolume: next, muted: next === 0 ? true : false });
  };

  const masterPct = settings.muted ? 0 : Math.round(settings.masterVolume * 100);
  const musicPct = settings.muted || !settings.musicEnabled ? 0 : Math.round(settings.musicVolume * 100);
  const sfxPct = settings.muted || !settings.sfxEnabled ? 0 : Math.round(settings.sfxVolume * 100);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-2xl max-h-[88vh] rounded-2xl bg-white dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-zinc-800">
          <h2 className="text-lg font-display font-extrabold text-stone-900 dark:text-white">
            {t(lang, 'profileSettingsTitle')}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-900 text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-6 pt-4 overflow-x-auto pb-1">
          {(
            [
              ['settings', t(lang, 'tabSettings')],
              ['profile', t(lang, 'tabProfile')],
              ['developer', t(lang, 'tabDeveloper')],
              ['appinfo', t(lang, 'tabAppInfo')],
              ['account', t(lang, 'tabAccount')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === id
                  ? id === 'developer'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-amber-500 text-zinc-950'
                  : 'bg-stone-100 dark:bg-zinc-900 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto ludo-scroll space-y-6">
          {tab === 'profile' && (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 flex flex-wrap items-center gap-5">
                <PlayerAvatar
                  avatarId={user.avatarId}
                  frameId={user.frameId}
                  name={user.username}
                  size="lg"
                  online
                />
                <div className="flex-1 min-w-[200px] space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-display font-extrabold text-stone-900 dark:text-white">
                      {user.username}
                    </h3>
                    <span className="text-xs font-mono font-bold text-amber-500">
                      {t(lang, 'levelLabel')} {user.level}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-200 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-amber-500" style={{ width: `${xpPct}%` }} />
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-stone-600 dark:text-stone-300 pt-1">
                    <span>
                      {t(lang, 'winsLossesLabel')}: <strong className="text-emerald-500">{user.wins}</strong> /{' '}
                      <strong className="text-rose-500">{user.losses}</strong>
                    </span>
                    <span>
                      {t(lang, 'capturesLabel')}: <strong>{user.captures}</strong>
                    </span>
                    <span>{user.xp} XP</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-stone-600 dark:text-stone-300">
                  {t(lang, 'titlesLabel')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {TITLES.map((tl) => {
                    const unlocked = user.wins >= tl.reqWins;
                    const active = user.equipped.title === tl.id;
                    return (
                      <button
                        key={tl.id}
                        disabled={!unlocked}
                        onClick={() => onSaveProfile({ equipped: { title: tl.id } })}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-40 ${
                          active
                            ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                            : 'border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {lang === 'ar' ? tl.nameAr : tl.nameEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-stone-600 dark:text-stone-300">
                  {t(lang, 'achievementsTitle')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {BADGES.map((b) => {
                    const unlocked = user.achievements.includes(b.id);
                    return (
                      <div
                        key={b.id}
                        className={`p-3 rounded-xl border flex items-center gap-3 ${
                          unlocked
                            ? 'border-emerald-500/40 bg-emerald-500/10'
                            : 'border-stone-200 dark:border-zinc-800 opacity-55'
                        }`}
                      >
                        <Award
                          className={`w-5 h-5 shrink-0 ${
                            unlocked ? 'text-amber-500' : 'text-stone-400'
                          }`}
                        />
                        <div>
                          <p className="text-xs font-bold text-stone-900 dark:text-white">
                            {lang === 'ar' ? b.nameAr : b.nameEn}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {lang === 'ar' ? b.descAr : b.descEn}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="space-y-5">
              {/* Comprehensive Audio Settings */}
              <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                      {settings.muted ? (
                        <VolumeX className="w-4 h-4 text-rose-500" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-amber-500" />
                      )}
                      <span>{t(lang, 'audioSectionTitle')}</span>
                    </p>
                    <p className="text-[11px] text-stone-500">{t(lang, 'autoSavedAudio')}</p>
                  </div>
                  <button
                    onClick={() => onUpdateSettings({ muted: !settings.muted })}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      settings.muted
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-rose-500/15 hover:bg-rose-500 hover:text-white text-rose-500'
                    }`}
                  >
                    {settings.muted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    <span>{settings.muted ? t(lang, 'unmuteAllBtn') : t(lang, 'muteAllBtn')}</span>
                  </button>
                </div>

                {/* Master Volume Counter + Stepper + Slider */}
                <div className="p-3 rounded-xl bg-stone-100 dark:bg-zinc-900 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
                      {t(lang, 'masterVolumeLabel')}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => adjustMaster(-0.1)}
                        className="w-7 h-7 rounded-lg bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 flex items-center justify-center cursor-pointer"
                        aria-label="Decrease volume"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-12 text-center text-xs font-mono font-bold tabular-nums text-amber-500">
                        {masterPct}%
                      </span>
                      <button
                        onClick={() => adjustMaster(0.1)}
                        className="w-7 h-7 rounded-lg bg-white dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 flex items-center justify-center cursor-pointer"
                        aria-label="Increase volume"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.muted ? 0 : settings.masterVolume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      onUpdateSettings({ masterVolume: val, muted: val === 0 });
                    }}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* Independent Music Volume */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-bold text-stone-700 dark:text-stone-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.musicEnabled}
                        onChange={(e) =>
                          onUpdateSettings({ musicEnabled: e.target.checked, muted: false })
                        }
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                      />
                      <span>{t(lang, 'musicToggle')}</span>
                    </label>
                    <span className="text-xs font-mono font-bold tabular-nums text-stone-500">
                      {musicPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.musicVolume}
                    onChange={(e) =>
                      onUpdateSettings({
                        musicVolume: Number(e.target.value),
                        musicEnabled: Number(e.target.value) > 0,
                      })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                {/* Independent SFX Volume */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-bold text-stone-700 dark:text-stone-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.sfxEnabled}
                        onChange={(e) =>
                          onUpdateSettings({ sfxEnabled: e.target.checked, muted: false })
                        }
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                      />
                      <span>{t(lang, 'sfxToggle')}</span>
                    </label>
                    <span className="text-xs font-mono font-bold tabular-nums text-stone-500">
                      {sfxPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.sfxVolume}
                    onChange={(e) =>
                      onUpdateSettings({
                        sfxVolume: Number(e.target.value),
                        sfxEnabled: Number(e.target.value) > 0,
                      })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Language & Theme */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-2">
                  <p className="text-xs font-bold text-stone-600 dark:text-stone-300">
                    {t(lang, 'languageLabel')}
                  </p>
                  <div className="flex gap-2">
                    {(['ar', 'en'] as Language[]).map((l) => (
                      <button
                        key={l}
                        onClick={() => onUpdateSettings({ language: l })}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                          settings.language === l
                            ? 'bg-amber-500 text-zinc-950'
                            : 'bg-stone-100 dark:bg-zinc-900 text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {l === 'ar' ? 'العربية' : 'English'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-2">
                  <p className="text-xs font-bold text-stone-600 dark:text-stone-300">
                    {t(lang, 'themeLabel')}
                  </p>
                  <div className="flex gap-2">
                    {(['dark', 'light'] as ThemeMode[]).map((tm) => (
                      <button
                        key={tm}
                        onClick={() => onUpdateSettings({ theme: tm })}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                          settings.theme === tm
                            ? 'bg-amber-500 text-zinc-950'
                            : 'bg-stone-100 dark:bg-zinc-900 text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {tm === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                        <span>{tm === 'dark' ? t(lang, 'darkMode') : t(lang, 'lightMode')}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3D Graphics Quality */}
              <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-2">
                <p className="text-xs font-bold text-stone-600 dark:text-stone-300">
                  {t(lang, 'graphicsLabel')}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['low', t(lang, 'gfxLow')],
                      ['medium', t(lang, 'gfxMedium')],
                      ['high', t(lang, 'gfxHigh')],
                    ] as Array<[GraphicsQuality, string]>
                  ).map(([gq, label]) => (
                    <button
                      key={gq}
                      onClick={() => onUpdateSettings({ graphics: gq })}
                      className={`py-2 px-2 rounded-xl text-xs font-bold cursor-pointer ${
                        settings.graphics === gq
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-stone-100 dark:bg-zinc-900 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Privacy & Username */}
              <div className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-3">
                <p className="text-xs font-bold text-stone-600 dark:text-stone-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>{t(lang, 'privacyTitle')}</span>
                </p>
                <label className="flex items-center justify-between text-xs text-stone-700 dark:text-stone-300 cursor-pointer">
                  <span>{t(lang, 'allowRequests')}</span>
                  <input
                    type="checkbox"
                    checked={privacy.allowFriendRequests}
                    onChange={(e) =>
                      setPrivacy({ ...privacy, allowFriendRequests: e.target.checked })
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-stone-700 dark:text-stone-300 cursor-pointer">
                  <span>{t(lang, 'showOnlineStatus')}</span>
                  <input
                    type="checkbox"
                    checked={privacy.showOnline}
                    onChange={(e) => setPrivacy({ ...privacy, showOnline: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-stone-700 dark:text-stone-300 cursor-pointer">
                  <span>{t(lang, 'allowStrangerInvites')}</span>
                  <input
                    type="checkbox"
                    checked={privacy.allowStrangersInvite}
                    onChange={(e) =>
                      setPrivacy({ ...privacy, allowStrangersInvite: e.target.checked })
                    }
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
                <div className="pt-2 flex items-center gap-2">
                  <input
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    maxLength={20}
                    className="flex-1 px-3 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs text-stone-900 dark:text-white outline-none"
                  />
                  <button
                    onClick={handleSave}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    {savedNotice && <Check className="w-3.5 h-3.5" />}
                    <span>{t(lang, 'saveProfile')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Standalone Developer Credits Section (Green, Black & White Sudanese Styling) */}
          {tab === 'developer' && (
            <div className="rounded-2xl overflow-hidden border border-emerald-700/60 bg-zinc-950 text-white shadow-xl">
              {/* Top Sudanese Green & White Banner */}
              <div className="h-2 w-full bg-gradient-to-r from-[#007229] via-white to-[#000000]" />
              <div className="p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <SudanEmblemSVG />
                    <div>
                      <p className="text-xs font-bold tracking-wide text-emerald-400">
                        {t(lang, 'tabDeveloper')} · LUDO
                      </p>
                      <h3 className="text-xl sm:text-2xl font-display font-extrabold text-white">
                        جمال علم الهدى
                      </h3>
                    </div>
                  </div>
                  <LudoLogo size="sm" />
                </div>

                {/* Exact Requested Developer Credits */}
                <div className="p-5 rounded-xl bg-white text-zinc-950 border-2 border-[#007229] space-y-3">
                  <div className="space-y-1">
                    <p className="text-base sm:text-lg font-extrabold text-zinc-950">
                      تم التطوير بواسطة المطوّر جمال علم الهدى
                    </p>
                    <p className="text-sm font-bold text-[#007229]">
                      🇸🇩 مطوّر سوداني
                    </p>
                  </div>
                  <div className="h-px bg-zinc-200" />
                  <div className="space-y-1" dir="ltr">
                    <p className="text-sm sm:text-base font-bold text-zinc-900">
                      Developer: Jamal Alam Al-Huda
                    </p>
                    <p className="text-sm font-bold text-[#007229]">
                      Sudanese Developer 🇸🇩
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>{t(lang, 'appNameField')}: LUDO</span>
                  <span>{t(lang, 'appCountryVal')} 🇸🇩</span>
                </div>
              </div>
              <div className="h-2 w-full bg-[#007229]" />
            </div>
          )}

          {/* App Information Page */}
          {tab === 'appinfo' && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-900/60 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Info className="w-6 h-6 text-amber-500 shrink-0" />
                  <div>
                    <h3 className="text-base font-extrabold text-stone-900 dark:text-white">
                      {t(lang, 'appInfoTitle')}
                    </h3>
                    <p className="text-xs text-stone-500">Android APK & Web Edition</p>
                  </div>
                </div>
                <LudoLogo size="sm" />
              </div>

              <div className="divide-y divide-stone-200 dark:divide-zinc-800 rounded-2xl border border-stone-200 dark:border-zinc-800 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 text-xs">
                  <span className="text-stone-500 font-semibold">{t(lang, 'appNameField')}</span>
                  <span className="font-extrabold text-stone-900 dark:text-white">LUDO</span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-xs">
                  <span className="text-stone-500 font-semibold">{t(lang, 'appDevField')}</span>
                  <span className="font-bold text-stone-900 dark:text-white">
                    جمال علم الهدى · Jamal Alam Al-Huda
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-xs">
                  <span className="text-stone-500 font-semibold">{t(lang, 'appCountryField')}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {t(lang, 'appCountryVal')} 🇸🇩
                  </span>
                </div>
                <div className="flex items-center justify-between px-4 py-3 text-xs">
                  <span className="text-stone-500 font-semibold">{t(lang, 'appVersionField')}</span>
                  <span className="font-mono font-bold tabular-nums text-amber-500">
                    v1.0.0 (Build 100)
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-stone-700 dark:text-stone-200 flex items-start gap-3">
                <Smartphone className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">{t(lang, 'androidBuildNote')}</p>
                  <p className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
                    .github/workflows/android-apk.yml · android/app/build.gradle
                  </p>
                </div>
              </div>

              <p className="text-center text-xs font-bold text-stone-600 dark:text-stone-400 pt-1">
                {t(lang, 'appCopyright')}
              </p>
            </div>
          )}

          {tab === 'account' && (
            <div className="space-y-5">
              {user.isGuest ? (
                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-600 dark:text-amber-400">
                  {t(lang, 'upgradeGuestHint')}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-500">
                    <UserCheck className="w-4 h-4" />
                    <span>
                      {t(lang, 'signedInAs')}: {user.username}
                    </span>
                  </div>
                  <button
                    onClick={onSwitchGuest}
                    className="px-3 py-1.5 rounded-lg bg-stone-200 dark:bg-zinc-800 text-xs font-bold cursor-pointer"
                  >
                    {t(lang, 'switchToGuest')}
                  </button>
                </div>
              )}

              {authError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-bold text-rose-500">
                  {authError}
                </div>
              )}

              <div className="space-y-3 p-4 rounded-xl border border-stone-200 dark:border-zinc-800">
                <input
                  value={authUser}
                  onChange={(e) => setAuthUser(e.target.value)}
                  placeholder={t(lang, 'usernameLabel')}
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs text-stone-900 dark:text-white outline-none"
                />
                <input
                  type="password"
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  placeholder={t(lang, 'passwordLabel')}
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs text-stone-900 dark:text-white outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    onClick={() => onRegister(authUser, authPass)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold cursor-pointer"
                  >
                    {t(lang, 'registerBtn')}
                  </button>
                  <button
                    onClick={() => onLogin(authUser, authPass)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-stone-900 dark:bg-zinc-800 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
                  >
                    {t(lang, 'loginBtn')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
