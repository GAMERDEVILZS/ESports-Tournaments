export type TrackId = 'neon-grid' | 'tactical-lobby' | 'arena-hype';
export type SfxVariant = 'tap' | 'nav' | 'confirm' | 'toggle' | 'close';

export interface AudioTrackMeta {
  id: TrackId;
  title: string;
  subtitle: string;
  bpm: number;
}

export const AUDIO_TRACKS: AudioTrackMeta[] = [
  { id: 'neon-grid', title: 'Neon Grid', subtitle: 'Cyber synthwave pulse', bpm: 112 },
  { id: 'tactical-lobby', title: 'Tactical Lobby', subtitle: 'Deep ambient tension', bpm: 86 },
  { id: 'arena-hype', title: 'Arena Hype', subtitle: 'Upbeat competitive groove', bpm: 124 },
];

export interface AudioPreferences {
  sfxEnabled: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  trackId: TrackId;
}

const STORAGE_KEY = 'fraggrid_audio_prefs_v1';

const DEFAULT_PREFS: AudioPreferences = {
  sfxEnabled: true,
  sfxVolume: 0.55,
  musicEnabled: true,
  musicVolume: 0.28,
  trackId: 'neon-grid',
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function loadPrefs(): AudioPreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
    const validTrack = AUDIO_TRACKS.some((t) => t.id === parsed.trackId)
      ? (parsed.trackId as TrackId)
      : DEFAULT_PREFS.trackId;
    return {
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_PREFS.sfxEnabled,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? clamp01(parsed.sfxVolume) : DEFAULT_PREFS.sfxVolume,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULT_PREFS.musicEnabled,
      musicVolume: typeof parsed.musicVolume === 'number' ? clamp01(parsed.musicVolume) : DEFAULT_PREFS.musicVolume,
      trackId: validTrack,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs: AudioPreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface TrackPattern {
  bpm: number;
  chords: number[][]; // 4 bars of MIDI pad notes
  bass: number[]; // 4 bars root MIDI notes
  arp: number[]; // 16 steps of MIDI offsets or notes (0 = rest)
  kickSteps: number[];
  hatSteps: number[];
  snareSteps: number[];
  padCutoff: number;
  bassCutoff: number;
  arpWave: OscillatorType;
  bassWave: OscillatorType;
  delayMix: number;
}

const TRACK_PATTERNS: Record<TrackId, TrackPattern> = {
  'neon-grid': {
    bpm: 112,
    chords: [
      [50, 53, 57, 60], // Dm7
      [46, 50, 53, 57], // Bbmaj7
      [48, 52, 55, 57], // C6
      [45, 48, 52, 55], // Am7
    ],
    bass: [38, 34, 36, 33],
    arp: [62, 65, 69, 72, 69, 65, 64, 69, 62, 67, 72, 74, 72, 69, 65, 0],
    kickSteps: [0, 4, 8, 12],
    hatSteps: [2, 6, 10, 14, 15],
    snareSteps: [4, 12],
    padCutoff: 950,
    bassCutoff: 420,
    arpWave: 'triangle',
    bassWave: 'sawtooth',
    delayMix: 0.28,
  },
  'tactical-lobby': {
    bpm: 86,
    chords: [
      [45, 52, 55, 59], // Am9
      [41, 48, 52, 57], // Fmaj7
      [50, 53, 57, 64], // Dm9
      [40, 47, 50, 55], // Em7
    ],
    bass: [33, 29, 38, 28],
    arp: [76, 0, 0, 71, 0, 0, 69, 0, 72, 0, 0, 67, 0, 64, 0, 0],
    kickSteps: [0, 10],
    hatSteps: [4, 12],
    snareSteps: [],
    padCutoff: 620,
    bassCutoff: 240,
    arpWave: 'sine',
    bassWave: 'triangle',
    delayMix: 0.42,
  },
  'arena-hype': {
    bpm: 124,
    chords: [
      [40, 47, 52, 55], // Em
      [48, 52, 55, 59], // Cmaj7
      [50, 54, 57, 62], // D
      [47, 50, 54, 59], // Bm
    ],
    bass: [28, 36, 38, 35],
    arp: [64, 67, 71, 74, 71, 67, 76, 71, 64, 69, 71, 76, 74, 71, 69, 67],
    kickSteps: [0, 4, 8, 12, 14],
    hatSteps: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15],
    snareSteps: [4, 12],
    padCutoff: 1180,
    bassCutoff: 560,
    arpWave: 'sawtooth',
    bassWave: 'sawtooth',
    delayMix: 0.22,
  },
};

export interface AudioStateSnapshot {
  prefs: AudioPreferences;
  isPlaying: boolean;
  needsGesture: boolean;
}

type StateListener = (state: AudioStateSnapshot) => void;

class FragGridAudioEngine {
  private ctx: AudioContext | null = null;
  private masterMusicGain: GainNode | null = null;
  private masterSfxGain: GainNode | null = null;
  private musicDelay: DelayNode | null = null;
  private musicDelayGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private prefs: AudioPreferences = typeof window !== 'undefined' ? loadPrefs() : { ...DEFAULT_PREFS };
  private isPlaying = false;
  private needsGesture = true;
  private schedulerTimer: number | null = null;
  private nextNoteTime = 0;
  private stepIndex = 0;
  private listeners = new Set<StateListener>();
  private lastTapAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.18, ctx.currentTime);
      compressor.connect(ctx.destination);

      const musicGain = ctx.createGain();
      musicGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      musicGain.connect(compressor);

      const delay = ctx.createDelay(1.0);
      delay.delayTime.setValueAtTime(0.32, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.34, ctx.currentTime);
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.setValueAtTime(2400, ctx.currentTime);
      const delayWet = ctx.createGain();
      delayWet.gain.setValueAtTime(0.28, ctx.currentTime);

      delay.connect(delayFilter);
      delayFilter.connect(feedback);
      feedback.connect(delay);
      delayFilter.connect(delayWet);
      delayWet.connect(musicGain);

      const sfxGain = ctx.createGain();
      sfxGain.gain.setValueAtTime(this.prefs.sfxEnabled ? this.prefs.sfxVolume : 0, ctx.currentTime);
      sfxGain.connect(compressor);

      // Shared white noise buffer for tactile click transients & hi-hats
      const length = Math.floor(ctx.sampleRate * 0.25);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.ctx = ctx;
      this.masterMusicGain = musicGain;
      this.masterSfxGain = sfxGain;
      this.musicDelay = delay;
      this.musicDelayGain = delayWet;
      this.noiseBuffer = buffer;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => {
        if (this.ctx?.state === 'running') {
          this.needsGesture = false;
          this.emit();
        }
      });
    } else if (this.ctx.state === 'running') {
      this.needsGesture = false;
    }

    return this.ctx;
  }

  private emit(): void {
    const snapshot = this.getSnapshot();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  public getSnapshot(): AudioStateSnapshot {
    return {
      prefs: { ...this.prefs },
      isPlaying: this.isPlaying,
      needsGesture: this.needsGesture,
    };
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public unlockFromGesture(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'running') {
      this.needsGesture = false;
    }
    if (this.prefs.musicEnabled && !this.isPlaying && !document.hidden) {
      this.startMusic();
    } else {
      this.emit();
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.prefs = { ...this.prefs, musicEnabled: enabled };
    savePrefs(this.prefs);
    if (enabled) {
      this.startMusic();
    } else {
      this.stopMusic();
    }
    this.emit();
  }

  public setMusicVolume(volume: number): void {
    const clamped = clamp01(volume);
    this.prefs = { ...this.prefs, musicVolume: clamped };
    savePrefs(this.prefs);
    if (this.ctx && this.masterMusicGain && this.isPlaying) {
      const target = Math.max(0.0001, clamped * 0.42);
      this.masterMusicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterMusicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
    this.emit();
  }

  public setTrack(trackId: TrackId): void {
    this.prefs = { ...this.prefs, trackId };
    savePrefs(this.prefs);
    this.stepIndex = 0;
    if (this.ctx && this.musicDelay && this.musicDelayGain) {
      const pattern = TRACK_PATTERNS[trackId];
      const sixteenth = 60 / pattern.bpm / 4;
      this.musicDelay.delayTime.setTargetAtTime(sixteenth * 3, this.ctx.currentTime, 0.08);
      this.musicDelayGain.gain.setTargetAtTime(pattern.delayMix, this.ctx.currentTime, 0.08);
    }
    if (this.prefs.musicEnabled && !this.isPlaying) {
      this.startMusic();
    }
    this.emit();
  }

  public setSfxEnabled(enabled: boolean): void {
    this.prefs = { ...this.prefs, sfxEnabled: enabled };
    savePrefs(this.prefs);
    if (this.ctx && this.masterSfxGain) {
      this.masterSfxGain.gain.setTargetAtTime(enabled ? this.prefs.sfxVolume : 0, this.ctx.currentTime, 0.02);
    }
    if (enabled) {
      this.playClick('toggle');
    }
    this.emit();
  }

  public setSfxVolume(volume: number): void {
    const clamped = clamp01(volume);
    this.prefs = { ...this.prefs, sfxVolume: clamped };
    savePrefs(this.prefs);
    if (this.ctx && this.masterSfxGain && this.prefs.sfxEnabled) {
      this.masterSfxGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
    }
    this.emit();
  }

  public handleVisibilityChange(hidden: boolean): void {
    if (!this.ctx || !this.masterMusicGain) return;
    if (hidden && this.isPlaying) {
      this.masterMusicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
    } else if (!hidden && this.isPlaying && this.prefs.musicEnabled) {
      const target = Math.max(0.0001, this.prefs.musicVolume * 0.42);
      this.masterMusicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.18);
    }
  }

  public startMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterMusicGain || !this.musicDelay || !this.musicDelayGain) return;

    const pattern = TRACK_PATTERNS[this.prefs.trackId];
    const sixteenth = 60 / pattern.bpm / 4;
    this.musicDelay.delayTime.setValueAtTime(sixteenth * 3, ctx.currentTime);
    this.musicDelayGain.gain.setValueAtTime(pattern.delayMix, ctx.currentTime);

    const targetGain = Math.max(0.0001, this.prefs.musicVolume * 0.42);
    this.masterMusicGain.gain.cancelScheduledValues(ctx.currentTime);
    this.masterMusicGain.gain.setValueAtTime(Math.max(0.0001, this.masterMusicGain.gain.value), ctx.currentTime);
    this.masterMusicGain.gain.exponentialRampToValueAtTime(targetGain, ctx.currentTime + 0.45);

    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
    }

    this.nextNoteTime = ctx.currentTime + 0.06;
    this.isPlaying = true;
    this.schedulerTimer = window.setInterval(() => this.scheduleSteps(), 50);
    this.emit();
  }

  public stopMusic(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.ctx && this.masterMusicGain) {
      const now = this.ctx.currentTime;
      this.masterMusicGain.gain.cancelScheduledValues(now);
      this.masterMusicGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
    this.isPlaying = false;
    this.emit();
  }

  private scheduleSteps(): void {
    if (!this.ctx || !this.isPlaying || document.hidden) return;
    const pattern = TRACK_PATTERNS[this.prefs.trackId];
    const sixteenth = 60 / pattern.bpm / 4;
    const lookahead = 0.16;

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      const stepInBar = this.stepIndex % 16;
      const barIndex = Math.floor(this.stepIndex / 16) % pattern.chords.length;

      if (stepInBar === 0) {
        this.triggerPad(pattern.chords[barIndex], this.nextNoteTime, sixteenth * 16, pattern.padCutoff);
      }

      if (stepInBar % 2 === 0) {
        const bassMidi = pattern.bass[barIndex];
        const accent = stepInBar % 4 === 0 ? 1.0 : 0.72;
        this.triggerBass(bassMidi, this.nextNoteTime, sixteenth * 1.65, pattern.bassWave, pattern.bassCutoff, accent);
      }

      const arpMidi = pattern.arp[stepInBar];
      if (arpMidi > 0) {
        this.triggerArp(arpMidi, this.nextNoteTime, sixteenth * 1.8, pattern.arpWave);
      }

      if (pattern.kickSteps.includes(stepInBar)) {
        this.triggerKick(this.nextNoteTime);
      }

      if (pattern.snareSteps.includes(stepInBar)) {
        this.triggerSnare(this.nextNoteTime);
      }

      if (pattern.hatSteps.includes(stepInBar)) {
        this.triggerHat(this.nextNoteTime, stepInBar % 4 === 2 ? 0.065 : 0.038);
      }

      this.nextNoteTime += sixteenth;
      this.stepIndex = (this.stepIndex + 1) % (pattern.chords.length * 16);
    }
  }

  private triggerPad(notes: number[], startTime: number, duration: number, cutoff: number): void {
    if (!this.ctx || !this.masterMusicGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 0.7, startTime);
    filter.frequency.linearRampToValueAtTime(cutoff, startTime + duration * 0.5);
    filter.frequency.linearRampToValueAtTime(cutoff * 0.65, startTime + duration);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.06, startTime + duration * 0.25);
    env.gain.setValueAtTime(0.055, startTime + duration * 0.75);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration + 0.12);

    filter.connect(env);
    env.connect(this.masterMusicGain);

    notes.forEach((midi, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(midi), startTime);
      osc.detune.setValueAtTime((idx - 1.5) * 6, startTime);
      osc.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.16);
    });
  }

  private triggerBass(
    midi: number,
    startTime: number,
    duration: number,
    wave: OscillatorType,
    cutoff: number,
    accent: number
  ): void {
    if (!this.ctx || !this.masterMusicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(midiToFreq(midi), startTime);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 1.6, startTime);
    filter.frequency.exponentialRampToValueAtTime(cutoff * 0.45, startTime + duration);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.16 * accent, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterMusicGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private triggerArp(midi: number, startTime: number, duration: number, wave: OscillatorType): void {
    if (!this.ctx || !this.masterMusicGain || !this.musicDelay) return;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(midiToFreq(midi), startTime);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, startTime);
    filter.frequency.exponentialRampToValueAtTime(900, startTime + duration);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.068, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterMusicGain);
    env.connect(this.musicDelay);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }

  private triggerKick(startTime: number): void {
    if (!this.ctx || !this.masterMusicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, startTime);
    osc.frequency.exponentialRampToValueAtTime(40, startTime + 0.14);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.28, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.19);

    osc.connect(env);
    env.connect(this.masterMusicGain);
    osc.start(startTime);
    osc.stop(startTime + 0.21);
  }

  private triggerSnare(startTime: number): void {
    if (!this.ctx || !this.masterMusicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, startTime);
    filter.Q.setValueAtTime(0.85, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.085, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.12);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterMusicGain);
    src.start(startTime);
    src.stop(startTime + 0.14);
  }

  private triggerHat(startTime: number, level: number): void {
    if (!this.ctx || !this.masterMusicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6800, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(level, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterMusicGain);
    src.start(startTime);
    src.stop(startTime + 0.055);
  }

  public playClick(variant: SfxVariant = 'tap'): void {
    if (!this.prefs.sfxEnabled) return;
    const nowMs = performance.now();
    if (variant === 'tap' && nowMs - this.lastTapAt < 40) return;
    if (variant === 'tap') this.lastTapAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterSfxGain) return;
    const now = ctx.currentTime;

    if (variant === 'tap') {
      // Crisp mechanical micro-click transient
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.028);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.24, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

      osc.connect(env);
      env.connect(this.masterSfxGain);
      osc.start(now);
      osc.stop(now + 0.04);

      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.setValueAtTime(3200, now);
        hp.Q.setValueAtTime(2.0, now);
        const nEnv = ctx.createGain();
        nEnv.gain.setValueAtTime(0.11, now);
        nEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
        noise.connect(hp);
        hp.connect(nEnv);
        nEnv.connect(this.masterSfxGain);
        noise.start(now);
        noise.stop(now + 0.022);
      }
      return;
    }

    if (variant === 'nav') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.055);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.2, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(env);
      env.connect(this.masterSfxGain);
      osc.start(now);
      osc.stop(now + 0.085);
      return;
    }

    if (variant === 'toggle') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.18, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(env);
      env.connect(this.masterSfxGain);
      osc.start(now);
      osc.stop(now + 0.075);
      return;
    }

    if (variant === 'close') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.065);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.18, now);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      osc.connect(env);
      env.connect(this.masterSfxGain);
      osc.start(now);
      osc.stop(now + 0.085);
      return;
    }

    // confirm chime
    [523.25, 783.99, 1046.5].forEach((freq, idx) => {
      const start = now + idx * 0.045;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.14 - idx * 0.025, start + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(env);
      env.connect(this.masterSfxGain!);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }
}

export const audioEngine = new FragGridAudioEngine();

export function attachGlobalAudioListeners(): () => void {
  const onFirstGesture = () => {
    audioEngine.unlockFromGesture();
  };

  const onPointerDown = (event: PointerEvent) => {
    audioEngine.unlockFromGesture();
    const target = event.target as HTMLElement | null;
    if (!target) return;
    const interactive = target.closest(
      'button, a[href], [role="button"], [role="tab"], [role="switch"], input[type="checkbox"], input[type="radio"], select'
    ) as HTMLElement | null;
    if (!interactive) return;
    if (interactive.dataset.noSfx === 'true') return;
    if (interactive instanceof HTMLButtonElement && interactive.disabled) return;
    if (interactive.getAttribute('aria-disabled') === 'true') return;

    const customVariant = interactive.dataset.sfx as SfxVariant | undefined;
    const role = interactive.getAttribute('role');
    if (customVariant) {
      audioEngine.playClick(customVariant);
    } else if (role === 'tab') {
      audioEngine.playClick('nav');
    } else if (role === 'switch' || interactive.matches('input[type="checkbox"], input[type="radio"]')) {
      audioEngine.playClick('toggle');
    } else {
      audioEngine.playClick('tap');
    }
  };

  const onVisibilityChange = () => {
    audioEngine.handleVisibilityChange(document.hidden);
  };

  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('keydown', onFirstGesture, { once: true, capture: true });
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('keydown', onFirstGesture, true);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
