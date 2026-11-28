export interface MusicTrack {
  id: string;
  titleAr: string;
  titleEn: string;
  artistAr: string;
  artistEn: string;
  bpm: number;
  kind: 'synth' | 'audio';
  audioUrl?: string;
  scale?: number[]; // MIDI note offsets relative to root
  rootMidi?: number;
  bassPattern?: number[];
  leadPattern?: number[];
}

export const DEFAULT_TRACKS: MusicTrack[] = [
  {
    id: 'ludo_royale_theme',
    titleAr: 'لحن ليدو رويال (الأغنية الرئيسية)',
    titleEn: 'Ludo Royale (Main Theme)',
    artistAr: 'أوركسترا المجلس الحديثة',
    artistEn: 'Royale Synth Ensemble',
    bpm: 112,
    kind: 'synth',
    rootMidi: 57, // A3
    // Hijaz-inspired celebratory modern scale
    scale: [0, 1, 4, 5, 7, 8, 10, 12],
    bassPattern: [0, -1, 0, 7, 5, -1, 4, 0],
    leadPattern: [0, 4, 5, 4, 7, 5, 4, 1, 0, 4, 7, 8, 7, 5, 4, 0],
  },
  {
    id: 'majlis_nights',
    titleAr: 'ليالي المجلس',
    titleEn: 'Majlis Nights',
    artistAr: 'عود وإيقاع عصري',
    artistEn: 'Modern Oud & Groove',
    bpm: 96,
    kind: 'synth',
    rootMidi: 55, // G3
    scale: [0, 2, 3, 5, 7, 8, 10, 12],
    bassPattern: [0, -1, 7, -1, 3, -1, 5, -1],
    leadPattern: [7, 5, 3, 2, 0, 2, 3, 5, 7, 8, 7, 5, 3, 5, 2, 0],
  },
  {
    id: 'arena_pulse',
    titleAr: 'نبض البطولة',
    titleEn: 'Arena Pulse',
    artistAr: 'إيقاع التحدي السريع',
    artistEn: 'Tournament Synthwave',
    bpm: 126,
    kind: 'synth',
    rootMidi: 52, // E3
    scale: [0, 2, 4, 7, 9, 12, 14, 16],
    bassPattern: [0, 0, 7, 0, 4, 4, 9, 7],
    leadPattern: [12, 9, 7, 4, 7, 9, 12, 14, 12, 9, 7, 9, 4, 2, 0, 4],
  },
  {
    id: 'desert_star',
    titleAr: 'نجمة الصحراء',
    titleEn: 'Desert Star',
    artistAr: 'ماريمبا وإيقاع هادئ',
    artistEn: 'Starlight Marimba',
    bpm: 104,
    kind: 'synth',
    rootMidi: 60, // C4
    scale: [0, 2, 4, 7, 9, 12, 14, 16],
    bassPattern: [0, -1, 4, -1, 7, -1, 2, -1],
    leadPattern: [0, 4, 7, 9, 12, 9, 7, 4, 2, 4, 7, 9, 7, 4, 2, 0],
  },
  {
    id: 'victory_anthem',
    titleAr: 'نشيد الفوز والاحتفال',
    titleEn: 'Crown Victory Anthem',
    artistAr: 'ساحة الأبطال',
    artistEn: 'Champions Brass',
    bpm: 120,
    kind: 'synth',
    rootMidi: 58, // Bb3
    scale: [0, 2, 4, 5, 7, 9, 11, 12],
    bassPattern: [0, 0, 7, 7, 5, 5, 7, 12],
    leadPattern: [0, 4, 7, 12, 11, 9, 7, 4, 5, 7, 9, 12, 11, 7, 9, 12],
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private tracks: MusicTrack[] = [...DEFAULT_TRACKS];
  private currentTrackIdx = 0;
  private isPlaying = false;
  private musicEnabled = true;
  private sfxEnabled = true;
  private masterVolume = 0.85;
  private musicVolume = 0.45;
  private sfxVolume = 0.7;
  private muted = false;
  private stepTimer: number | null = null;
  private stepIdx = 0;
  private htmlAudio: HTMLAudioElement | null = null;
  private listeners = new Set<() => void>();

  private effectiveMusicGain(): number {
    return this.muted || !this.musicEnabled ? 0 : this.masterVolume * this.musicVolume;
  }

  private effectiveSfxGain(): number {
    return this.muted || !this.sfxEnabled ? 0 : this.masterVolume * this.sfxVolume;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = this.effectiveMusicGain();
      this.sfxGain.gain.value = this.effectiveSfxGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  public getState() {
    return {
      tracks: this.tracks,
      currentTrack: this.tracks[this.currentTrackIdx] || this.tracks[0],
      currentIndex: this.currentTrackIdx,
      isPlaying: this.isPlaying,
      musicEnabled: this.musicEnabled,
      sfxEnabled: this.sfxEnabled,
      masterVolume: this.masterVolume,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
      muted: this.muted,
    };
  }

  public applySettings(opts: {
    musicEnabled?: boolean;
    sfxEnabled?: boolean;
    masterVolume?: number;
    musicVolume?: number;
    sfxVolume?: number;
    muted?: boolean;
  }) {
    if (typeof opts.musicEnabled === 'boolean') this.musicEnabled = opts.musicEnabled;
    if (typeof opts.sfxEnabled === 'boolean') this.sfxEnabled = opts.sfxEnabled;
    if (typeof opts.masterVolume === 'number') this.masterVolume = opts.masterVolume;
    if (typeof opts.musicVolume === 'number') this.musicVolume = opts.musicVolume;
    if (typeof opts.sfxVolume === 'number') this.sfxVolume = opts.sfxVolume;
    if (typeof opts.muted === 'boolean') this.muted = opts.muted;

    const mGain = this.effectiveMusicGain();
    const sGain = this.effectiveSfxGain();

    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(mGain, this.ctx.currentTime, 0.04);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(sGain, this.ctx.currentTime, 0.04);
    }
    if (this.htmlAudio) {
      this.htmlAudio.volume = mGain;
    }
    if ((!this.musicEnabled || this.muted) && this.isPlaying) {
      this.pauseMusic();
    }
    this.emit();
  }

  public playMusic(trackIdx?: number): void {
    if (typeof trackIdx === 'number' && trackIdx >= 0 && trackIdx < this.tracks.length) {
      this.currentTrackIdx = trackIdx;
    }
    if (!this.musicEnabled || this.muted) {
      this.isPlaying = false;
      this.emit();
      return;
    }
    this.stopCurrentLoop();
    this.isPlaying = true;
    const track = this.tracks[this.currentTrackIdx];

    if (track.kind === 'audio' && track.audioUrl) {
      this.htmlAudio = new Audio(track.audioUrl);
      this.htmlAudio.loop = true;
      this.htmlAudio.volume = this.effectiveMusicGain();
      this.htmlAudio.play().catch(() => {});
      this.emit();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stepIdx = 0;
    const stepMs = (60 / track.bpm / 2) * 1000; // 8th-note groove
    this.triggerSynthStep(track);
    this.stepTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.triggerSynthStep(track);
    }, stepMs);
    this.emit();
  }

  public pauseMusic(): void {
    this.isPlaying = false;
    this.stopCurrentLoop();
    this.emit();
  }

  public toggleMusic(): void {
    if (this.isPlaying) this.pauseMusic();
    else {
      this.musicEnabled = true;
      this.muted = false;
      this.playMusic();
    }
  }

  public nextTrack(): void {
    const next = (this.currentTrackIdx + 1) % this.tracks.length;
    this.playMusic(next);
  }

  public prevTrack(): void {
    const prev = (this.currentTrackIdx - 1 + this.tracks.length) % this.tracks.length;
    this.playMusic(prev);
  }

  public addCustomTrack(opts: { title: string; audioUrl?: string; bpm?: number }): void {
    const cleanTitle = opts.title.trim() || 'Custom Track';
    const isUrl = !!opts.audioUrl && opts.audioUrl.trim().length > 0;
    const track: MusicTrack = {
      id: `custom_${Date.now()}`,
      titleAr: cleanTitle,
      titleEn: cleanTitle,
      artistAr: isUrl ? 'مقطع مخصص' : 'توليف إلكتروني مخصص',
      artistEn: isUrl ? 'Custom Audio' : 'Custom Synth',
      bpm: opts.bpm || 110,
      kind: isUrl ? 'audio' : 'synth',
      audioUrl: isUrl ? opts.audioUrl!.trim() : undefined,
      rootMidi: 57,
      scale: [0, 2, 4, 5, 7, 9, 11, 12],
      bassPattern: [0, -1, 7, 0, 5, -1, 4, 7],
      leadPattern: [0, 4, 7, 9, 7, 4, 5, 2, 0, 4, 7, 12, 9, 7, 5, 4],
    };
    this.tracks = [...this.tracks, track];
    this.playMusic(this.tracks.length - 1);
  }

  private stopCurrentLoop(): void {
    if (this.stepTimer !== null) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio = null;
    }
  }

  private triggerSynthStep(track: MusicTrack): void {
    if (!this.ctx || !this.musicGain || !this.musicEnabled || this.muted) return;
    const now = this.ctx.currentTime;
    const step = this.stepIdx++;
    const root = track.rootMidi ?? 57;
    const leadPat = track.leadPattern ?? [0, 4, 7, 4];
    const bassPat = track.bassPattern ?? [0, -1, 7, -1];

    // Kick on beats 0, 4, 8, 12
    if (step % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    // Soft hi-hat shimmer on off-beats
    if (step % 2 === 1) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(6200, now);
      g.gain.setValueAtTime(0.035, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(g).connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    // Bass pulse
    const bassOffset = bassPat[step % bassPat.length];
    if (bassOffset >= 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(root - 12 + bassOffset), now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380, now);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filter).connect(g).connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // Warm plucked lead melody
    const leadOffset = leadPat[step % leadPat.length];
    if (leadOffset >= 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(root + 12 + leadOffset), now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g).connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    // Warm pad chord every 8 steps
    if (step % 8 === 0) {
      const chordIntervals = [0, 4, 7];
      for (const iv of chordIntervals) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(midiToFreq(root + iv), now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.06, now + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
        osc.connect(g).connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.95);
      }
    }
  }

  // Procedural Game SFX
  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.sfxEnabled || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playDiceRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.sfxEnabled || this.muted) return;
    const now = ctx.currentTime;
    // 5 wooden/ivory rattle taps
    const offsets = [0, 0.06, 0.13, 0.22, 0.34];
    offsets.forEach((dt, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const base = 320 + (idx % 3) * 95 + Math.random() * 60;
      osc.frequency.setValueAtTime(base, now + dt);
      osc.frequency.exponentialRampToValueAtTime(140, now + dt + 0.045);
      g.gain.setValueAtTime(0.28 - idx * 0.03, now + dt);
      g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.055);
      osc.connect(g).connect(this.sfxGain!);
      osc.start(now + dt);
      osc.stop(now + dt + 0.06);
    });
  }

  public playTokenHop(stepIndex: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.sfxEnabled || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const freq = 440 * Math.pow(1.06, Math.min(stepIndex, 10));
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.28, now + 0.06);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playCapture(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.sfxEnabled || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.28);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public playHomeGoal(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.sfxEnabled || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.24, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.24);
      osc.connect(g).connect(this.sfxGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.26);
    });
  }

  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.sfxEnabled || this.muted) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.35, 0.52, 0.65];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + times[i]);
      g.gain.setValueAtTime(0.28, now + times[i]);
      g.gain.exponentialRampToValueAtTime(0.001, now + times[i] + 0.4);
      osc.connect(g).connect(this.sfxGain!);
      osc.start(now + times[i]);
      osc.stop(now + times[i] + 0.42);
    });
  }
}

export const soundEngine = new SoundEngine();
