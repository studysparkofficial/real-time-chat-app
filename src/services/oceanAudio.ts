export type ExperienceMode = 'immersive' | 'balanced' | 'lite';

export interface OceanAudioPreferences {
  enabled: boolean;
  ambienceVolume: number; // 0 to 1
  sfxEnabled: boolean;
  sfxVolume: number; // 0 to 1
}

const AUDIO_PREFS_KEY = 'jnu_ocean_audio_prefs_v1';
const MODE_PREF_KEY = 'jnu_ocean_experience_mode_v1';

const DEFAULT_AUDIO_PREFS: OceanAudioPreferences = {
  enabled: false, // Disabled by default per accessibility & UX guidelines
  ambienceVolume: 0.35,
  sfxEnabled: true,
  sfxVolume: 0.4
};

export function loadAudioPreferences(): OceanAudioPreferences {
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_PREFS };
    const parsed = JSON.parse(raw) as Partial<OceanAudioPreferences>;
    return {
      enabled: Boolean(parsed.enabled),
      ambienceVolume: typeof parsed.ambienceVolume === 'number' ? Math.min(1, Math.max(0, parsed.ambienceVolume)) : 0.35,
      sfxEnabled: parsed.sfxEnabled !== false,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.min(1, Math.max(0, parsed.sfxVolume)) : 0.4
    };
  } catch {
    return { ...DEFAULT_AUDIO_PREFS };
  }
}

export function saveAudioPreferences(prefs: OceanAudioPreferences): void {
  try {
    localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function recommendExperienceMode(): ExperienceMode {
  if (typeof window === 'undefined') return 'balanced';
  try {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return 'lite';
    }
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    if (nav.connection?.saveData) return 'lite';
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return 'lite';
    if (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2) return 'lite';
    if (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency >= 8 && window.innerWidth >= 1024) {
      return 'immersive';
    }
  } catch {
    // Fallback safely
  }
  return 'balanced';
}

export function loadExperienceMode(): ExperienceMode {
  try {
    const saved = localStorage.getItem(MODE_PREF_KEY);
    if (saved === 'immersive' || saved === 'balanced' || saved === 'lite') {
      return saved;
    }
  } catch {
    // Ignore
  }
  return recommendExperienceMode();
}

export function saveExperienceMode(mode: ExperienceMode): void {
  try {
    localStorage.setItem(MODE_PREF_KEY, mode);
  } catch {
    // Ignore
  }
}

class OceanAudioEngine {
  private ctx: AudioContext | null = null;
  private ambienceGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private prefs: OceanAudioPreferences = loadAudioPreferences();
  private isPlayingAmbience = false;

  public getPreferences(): OceanAudioPreferences {
    return { ...this.prefs };
  }

  public updatePreferences(next: Partial<OceanAudioPreferences>): OceanAudioPreferences {
    this.prefs = { ...this.prefs, ...next };
    saveAudioPreferences(this.prefs);
    if (this.prefs.enabled) {
      this.startAmbience();
    } else {
      this.stopAmbience();
    }
    if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(this.prefs.ambienceVolume * 0.22, this.ctx.currentTime, 0.25);
    }
    return this.getPreferences();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public startAmbience(): void {
    if (!this.prefs.enabled || this.isPlayingAmbience) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;

      // Procedural brown-noise underwater current
      const bufferSize = ctx.sampleRate * 4;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;

      // Slow wave swell LFO
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 95;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;
      masterGain.gain.setTargetAtTime(this.prefs.ambienceVolume * 0.22, ctx.currentTime, 0.8);

      source.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      source.start();
      lfo.start();

      this.noiseSource = source;
      this.lfoOsc = lfo;
      this.ambienceGain = masterGain;
      this.isPlayingAmbience = true;
    } catch {
      this.isPlayingAmbience = false;
    }
  }

  public stopAmbience(): void {
    try {
      this.noiseSource?.stop();
      this.lfoOsc?.stop();
    } catch {
      // Ignore already stopped
    }
    this.noiseSource = null;
    this.lfoOsc = null;
    this.ambienceGain = null;
    this.isPlayingAmbience = false;
  }

  public playBubbleSend(): void {
    if (!this.prefs.enabled || !this.prefs.sfxEnabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.14);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.prefs.sfxVolume * 0.12, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch {
      // Non-critical SFX
    }
  }

  public playWaterRipple(): void {
    if (!this.prefs.enabled || !this.prefs.sfxEnabled) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.18);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.prefs.sfxVolume * 0.08, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    } catch {
      // Non-critical SFX
    }
  }
}

export const oceanAudio = new OceanAudioEngine();
