import React, { useState } from 'react';
import {
  Disc3,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { MusicTrack, soundEngine } from '../audio/soundEngine';
import { Language } from '../shared/catalog';
import { t } from '../i18n/translations';

interface MusicPlayerModalProps {
  lang: Language;
  tracks: MusicTrack[];
  currentIndex: number;
  isPlaying: boolean;
  musicVolume: number;
  onClose: () => void;
  onVolumeChange: (val: number) => void;
}

export const MusicPlayerModal: React.FC<MusicPlayerModalProps> = ({
  lang,
  tracks,
  currentIndex,
  isPlaying,
  musicVolume,
  onClose,
  onVolumeChange,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newBpm, setNewBpm] = useState(112);

  const current = tracks[currentIndex] || tracks[0];

  const handleAddTrack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    soundEngine.addCustomTrack({
      title: newTitle.trim(),
      audioUrl: newUrl.trim() || undefined,
      bpm: newBpm,
    });
    setNewTitle('');
    setNewUrl('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    soundEngine.addCustomTrack({
      title: cleanName,
      audioUrl: objectUrl,
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65">
      <div className="w-full max-w-xl max-h-[86vh] rounded-2xl bg-white dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 dark:border-zinc-800">
          <h2 className="text-lg font-display font-extrabold text-stone-900 dark:text-white">
            {t(lang, 'musicTitle')}
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-stone-100 dark:hover:bg-zinc-900 text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto ludo-scroll space-y-6">
          {/* Now Playing Deck */}
          <div className="p-5 rounded-2xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 space-y-4">
            <div className="flex items-center gap-4">
              <div
                className={`w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0 ${
                  isPlaying ? 'animate-spin' : ''
                }`}
                style={{ animationDuration: '6s' }}
              >
                <Disc3 className="w-8 h-8" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold text-amber-500">
                  {isPlaying ? t(lang, 'nowPlaying') : t(lang, 'pausedLabel')} · {current.bpm} BPM
                </p>
                <h3 className="text-base font-extrabold text-stone-900 dark:text-white truncate">
                  {lang === 'ar' ? current.titleAr : current.titleEn}
                </h3>
                <p className="text-xs text-stone-500 truncate">
                  {lang === 'ar' ? current.artistAr : current.artistEn}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => soundEngine.prevTrack()}
                  className="p-2.5 rounded-xl bg-white dark:bg-zinc-800 hover:border-amber-500 border border-stone-200 dark:border-zinc-700 cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  onClick={() => soundEngine.toggleMusic()}
                  className="p-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-current" />}
                </button>
                <button
                  onClick={() => soundEngine.nextTrack()}
                  className="p-2.5 rounded-xl bg-white dark:bg-zinc-800 hover:border-amber-500 border border-stone-200 dark:border-zinc-700 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 flex-1 max-w-[180px]">
                <Volume2 className="w-4 h-4 text-stone-500 shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={musicVolume}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Playlist */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-stone-500 dark:text-stone-400">
              {t(lang, 'playlistTitle')}
            </p>
            <div className="space-y-2">
              {tracks.map((tr, idx) => {
                const active = idx === currentIndex;
                return (
                  <button
                    key={tr.id}
                    onClick={() => soundEngine.playMusic(idx)}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between gap-3 text-start transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-stone-200 dark:border-zinc-800 hover:border-stone-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-900 dark:text-white truncate">
                        {lang === 'ar' ? tr.titleAr : tr.titleEn}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {lang === 'ar' ? tr.artistAr : tr.artistEn} · {tr.bpm} BPM
                      </p>
                    </div>
                    {active && isPlaying ? (
                      <Pause className="w-4 h-4 text-amber-500 shrink-0" />
                    ) : (
                      <Play className="w-4 h-4 text-stone-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add Custom Song */}
          <form
            onSubmit={handleAddTrack}
            className="p-4 rounded-xl border border-stone-200 dark:border-zinc-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-stone-900 dark:text-white">
                {t(lang, 'addCustomSong')}
              </h3>
              <label className="px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-zinc-900 hover:bg-amber-500/20 text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{t(lang, 'uploadAudioFile')}</span>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t(lang, 'songNamePlaceholder')}
                className="sm:col-span-2 px-3 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs text-stone-900 dark:text-white outline-none"
              />
              <input
                type="number"
                min={70}
                max={160}
                value={newBpm}
                onChange={(e) => setNewBpm(Number(e.target.value))}
                className="px-3 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs font-mono text-stone-900 dark:text-white outline-none"
              />
            </div>
            <input
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder={t(lang, 'songUrlPlaceholder')}
              className="w-full px-3 py-2 rounded-xl bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-xs text-stone-900 dark:text-white outline-none"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t(lang, 'createSynthTrack')}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
