import type { RealmId } from "../data/realms";

export interface AudioMixSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
}

const REALM_SCALES: Record<RealmId, { pad: number[]; melody: number[]; intervalMs: number }> = {
  elysium: {
    pad: [146.83, 220.0, 261.63, 329.63],
    melody: [293.66, 329.63, 349.23, 440.0, 523.25, 659.25, 880.0],
    intervalMs: 2500,
  },
  animora: {
    pad: [164.81, 246.94, 293.66, 392.0],
    melody: [392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
    intervalMs: 1900,
  },
  aurelith: {
    pad: [130.81, 196.0, 246.94, 329.63],
    melody: [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51],
    intervalMs: 2200,
  },
  melodia: {
    pad: [174.61, 261.63, 329.63, 440.0],
    melody: [349.23, 440.0, 523.25, 587.33, 659.25, 880.0],
    intervalMs: 1700,
  },
  wanderia: {
    pad: [196.0, 293.66, 349.23, 440.0],
    melody: [392.0, 440.0, 523.25, 587.33, 783.99],
    intervalMs: 2100,
  },
  memoria: {
    pad: [110.0, 164.81, 220.0, 261.63],
    melody: [440.0, 523.25, 659.25, 783.99, 880.0],
    intervalMs: 2800,
  },
  infinity: {
    pad: [98.0, 146.83, 196.0, 293.66],
    melody: [293.66, 440.0, 587.33, 659.25, 880.0, 1174.66],
    intervalMs: 2400,
  },
};

export const COMPOSER_PENTATONIC = [880.0, 783.99, 659.25, 587.33, 440.0];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private padGains: GainNode[] = [];
  private currentRealm: RealmId = "elysium";
  private ambientTimer: number | null = null;
  private stepCooldown = 0;

  private settings: AudioMixSettings = {
    masterVolume: 0.82,
    musicVolume: 0.72,
    sfxVolume: 0.88,
    muted: false,
  };

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyMix();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
  }

  public updateMix(next: AudioMixSettings): void {
    this.settings = next;
    this.applyMix();
  }

  private applyMix(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.42, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.65, now, 0.05);
  }

  public setRealm(realm: RealmId): void {
    this.currentRealm = realm;
    if (!this.ctx || !this.musicGain) return;
    const scale = REALM_SCALES[realm];
    const now = this.ctx.currentTime;
    this.padOscs.forEach((osc, i) => {
      osc.frequency.setTargetAtTime(scale.pad[i % scale.pad.length], now, 0.85);
    });
    this.restartAmbientLoop();
  }

  public startAmbient(): void {
    this.unlock();
    if (!this.ctx || !this.musicGain) return;
    if (this.padOscs.length === 0) {
      const scale = REALM_SCALES[this.currentRealm];
      for (const freq of scale.pad) {
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        filter.type = "lowpass";
        filter.frequency.value = 640;
        gain.gain.value = 0.045;
        osc.connect(filter).connect(gain).connect(this.musicGain);
        osc.start();
        this.padOscs.push(osc);
        this.padGains.push(gain);
      }
    }
    this.restartAmbientLoop();
  }

  private restartAmbientLoop(): void {
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    const scale = REALM_SCALES[this.currentRealm];
    let step = 0;
    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== "running") return;
      const hz = scale.melody[(step * 3 + (step % 2)) % scale.melody.length];
      step += 1;
      this.playPluck(hz, 0.075, 2.3, this.musicGain);
    }, scale.intervalMs);
  }

  public playUiClick(): void {
    this.unlock();
    if (this.sfxGain) this.playPluck(784, 0.13, 0.25, this.sfxGain);
  }

  public playStarChime(): void {
    this.unlock();
    if (!this.sfxGain) return;
    [587.33, 880.0, 1046.5, 1318.51].forEach((hz, idx) => {
      window.setTimeout(() => {
        if (this.sfxGain) this.playPluck(hz, 0.22, 1.9, this.sfxGain);
      }, idx * 95);
    });
  }

  public playTabletChime(): void {
    this.unlock();
    if (!this.sfxGain) return;
    [440.0, 523.25, 659.25, 987.77].forEach((hz, idx) => {
      window.setTimeout(() => {
        if (this.sfxGain) this.playPluck(hz, 0.18, 1.5, this.sfxGain);
      }, idx * 110);
    });
  }

  public playLuminChirp(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(1480, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.18);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playShutter(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    this.playPluck(1568, 0.15, 0.14, this.sfxGain);
    window.setTimeout(() => {
      if (this.sfxGain) this.playPluck(1174.66, 0.12, 0.18, this.sfxGain);
    }, 60);
  }

  public playPortalWhoosh(): void {
    this.unlock();
    if (!this.sfxGain) return;
    [293.66, 440.0, 659.25, 880.0, 1174.66].forEach((hz, idx) => {
      window.setTimeout(() => {
        if (this.sfxGain) this.playPluck(hz, 0.16, 1.4, this.sfxGain);
      }, idx * 75);
    });
  }

  public playMelodyGrid(grid: boolean[][], bpm: number): void {
    this.unlock();
    if (!this.sfxGain) return;
    const stepMs = (60 / Math.max(60, bpm)) * 500;
    const cols = grid[0]?.length ?? 8;
    for (let c = 0; c < cols; c += 1) {
      window.setTimeout(() => {
        if (!this.sfxGain) return;
        for (let r = 0; r < grid.length; r += 1) {
          if (grid[r]?.[c]) {
            this.playPluck(COMPOSER_PENTATONIC[r] ?? 523.25, 0.16, 1.2, this.sfxGain);
          }
        }
      }, c * stepMs);
    }
  }

  public playFootstep(sprinting: boolean): void {
    const nowMs = performance.now();
    const interval = sprinting ? 295 : 435;
    if (nowMs - this.stepCooldown < interval) return;
    this.stepCooldown = nowMs;

    if (!this.ctx || !this.sfxGain || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(112 + Math.random() * 24, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.07);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  private playPluck(hz: number, peak: number, decay: number, target: AudioNode): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz, now);
    overtone.type = "triangle";
    overtone.frequency.setValueAtTime(hz * 2, now);

    const overGain = this.ctx.createGain();
    overGain.gain.value = 0.22;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    osc.connect(gain);
    overtone.connect(overGain).connect(gain);
    gain.connect(target);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + decay + 0.03);
    overtone.stop(now + decay + 0.03);
  }

  public dispose(): void {
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    this.padOscs.forEach((o) => o.stop());
    this.padOscs = [];
    this.padGains = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const soundEngine = new SoundEngine();
