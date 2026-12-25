import type { GameSettings } from './types';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private settings: GameSettings = {
    sfxVolume: 0.7,
    musicVolume: 0.35,
    muted: false,
    reducedMotion: false,
    dayNightMode: 'auto',
    weatherEnabled: true,
  };
  private ambientTimer: number | null = null;
  private ambientMode: 'city' | 'puzzle' | 'none' = 'none';
  private chordStep = 0;

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    if (settings.muted || settings.musicVolume <= 0.01) {
      this.stopAmbient();
    } else if (this.ambientMode !== 'none' && this.ambientTimer === null) {
      this.startAmbientLoop();
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.settings.muted) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx || volume <= 0.001) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public click() {
    this.playTone(520, 0.06, 'triangle', 0.1 * this.settings.sfxVolume, 0, 620);
  }

  public drawStep(index = 0) {
    const scale = [392, 440, 494, 523, 587, 659, 784];
    const freq = scale[index % scale.length];
    this.playTone(freq, 0.075, 'sine', 0.075 * this.settings.sfxVolume);
  }

  public pairConnect() {
    const v = 0.12 * this.settings.sfxVolume;
    this.playTone(523.25, 0.14, 'triangle', v, 0);
    this.playTone(659.25, 0.18, 'triangle', v * 0.9, 0.06);
  }

  public invalid() {
    this.playTone(170, 0.14, 'sawtooth', 0.055 * this.settings.sfxVolume, 0, 120);
  }

  public undo() {
    this.playTone(440, 0.08, 'sine', 0.08 * this.settings.sfxVolume, 0, 320);
  }

  public hint() {
    const v = 0.1 * this.settings.sfxVolume;
    this.playTone(587.33, 0.12, 'sine', v, 0);
    this.playTone(880, 0.22, 'sine', v, 0.08);
  }

  public puzzleWin() {
    const v = 0.13 * this.settings.sfxVolume;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.playTone(n, 0.34, 'triangle', v, i * 0.085));
  }

  public coinCollect() {
    const v = 0.11 * this.settings.sfxVolume;
    this.playTone(987.77, 0.09, 'sine', v, 0);
    this.playTone(1318.51, 0.18, 'sine', v, 0.055);
  }

  public buildPlace() {
    const v = 0.14 * this.settings.sfxVolume;
    this.playTone(165, 0.12, 'triangle', v, 0, 95);
    this.playTone(392, 0.15, 'sine', v * 0.65, 0.05);
  }

  public upgrade() {
    const v = 0.12 * this.settings.sfxVolume;
    [440, 554.37, 659.25, 880].forEach((n, i) =>
      this.playTone(n, 0.24, 'triangle', v, i * 0.065)
    );
  }

  public districtUnlock() {
    const v = 0.14 * this.settings.sfxVolume;
    [392, 493.88, 587.33, 783.99, 987.77].forEach((n, i) =>
      this.playTone(n, 0.42, 'triangle', v, i * 0.09)
    );
  }

  public setAmbientMode(mode: 'city' | 'puzzle' | 'none') {
    if (this.ambientMode === mode) return;
    this.ambientMode = mode;
    this.stopAmbient();
    if (mode !== 'none' && !this.settings.muted && this.settings.musicVolume > 0.01) {
      this.startAmbientLoop();
    }
  }

  private startAmbientLoop() {
    if (this.ambientTimer !== null) return;
    const playStep = () => {
      if (this.settings.muted || this.settings.musicVolume <= 0.01 || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      const v = 0.022 * this.settings.musicVolume;
      if (this.ambientMode === 'city') {
        const chords = [
          [261.63, 329.63, 392.0],
          [220.0, 261.63, 329.63],
          [174.61, 220.0, 261.63],
          [196.0, 246.94, 293.66],
        ];
        const chord = chords[this.chordStep % chords.length];
        chord.forEach((f, idx) => {
          this.playTone(f, 2.2, 'sine', v, idx * 0.28);
        });
      } else if (this.ambientMode === 'puzzle') {
        const notes = [293.66, 349.23, 440, 392, 329.63, 440, 523.25, 392];
        const f = notes[this.chordStep % notes.length];
        this.playTone(f, 1.5, 'sine', v * 1.15, 0);
      }
      this.chordStep++;
    };
    this.ambientTimer = window.setInterval(playStep, 2600);
  }

  public stopAmbient() {
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }
}

export const audio = new AudioEngine();
