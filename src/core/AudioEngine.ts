import { TrackTheme } from '../data/tracks';

const TRACK_MELODIES: Record<TrackTheme, { lead: number[]; bass: number[]; tempo: number; wave: OscillatorType }> = {
  mario_circuit: {
    tempo: 152,
    wave: 'triangle',
    lead: [
      523.25, 0, 659.25, 783.99, 0, 659.25, 587.33, 659.25,
      698.46, 0, 880.0, 783.99, 0, 659.25, 587.33, 0,
      523.25, 587.33, 659.25, 783.99, 1046.5, 0, 880.0, 783.99,
      698.46, 659.25, 587.33, 493.88, 523.25, 0, 0, 0,
    ],
    bass: [
      130.81, 196.0, 130.81, 196.0, 146.83, 220.0, 146.83, 220.0,
      174.61, 220.0, 174.61, 220.0, 196.0, 246.94, 196.0, 146.83,
    ],
  },
  koopa_beach: {
    tempo: 146,
    wave: 'sine',
    lead: [
      587.33, 0, 739.99, 880.0, 739.99, 0, 659.25, 587.33,
      493.88, 587.33, 739.99, 0, 659.25, 0, 587.33, 0,
      783.99, 0, 880.0, 987.77, 880.0, 739.99, 659.25, 587.33,
      659.25, 739.99, 880.0, 0, 587.33, 0, 0, 0,
    ],
    bass: [
      146.83, 220.0, 146.83, 220.0, 123.47, 185.0, 123.47, 185.0,
      196.0, 246.94, 196.0, 246.94, 164.81, 220.0, 146.83, 196.0,
    ],
  },
  bowsers_castle: {
    tempo: 160,
    wave: 'sawtooth',
    lead: [
      293.66, 0, 349.23, 329.63, 293.66, 0, 440.0, 415.3,
      392.0, 0, 349.23, 329.63, 293.66, 261.63, 293.66, 0,
      440.0, 0, 466.16, 440.0, 392.0, 349.23, 329.63, 293.66,
      261.63, 293.66, 329.63, 349.23, 293.66, 0, 0, 0,
    ],
    bass: [
      73.42, 73.42, 87.31, 82.41, 73.42, 73.42, 110.0, 103.83,
      98.0, 98.0, 87.31, 82.41, 73.42, 65.41, 73.42, 110.0,
    ],
  },
  rainbow_road: {
    tempo: 164,
    wave: 'square',
    lead: [
      659.25, 783.99, 987.77, 1318.51, 987.77, 783.99, 659.25, 783.99,
      587.33, 739.99, 880.0, 1174.66, 880.0, 739.99, 587.33, 739.99,
      523.25, 659.25, 783.99, 1046.5, 1174.66, 1046.5, 987.77, 783.99,
      880.0, 987.77, 1174.66, 1318.51, 1046.5, 0, 783.99, 0,
    ],
    bass: [
      164.81, 246.94, 164.81, 246.94, 146.83, 220.0, 146.83, 220.0,
      130.81, 196.0, 130.81, 196.0, 146.83, 220.0, 196.0, 246.94,
    ],
  },
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmTempo = 152;
  private bgmTheme: TrackTheme = 'mario_circuit';
  private starMode = false;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupEngineSynth();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    if (this.screechGain && this.ctx) {
      this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private setupEngineSynth() {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 65;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();

    this.engineOsc = osc;
    this.engineFilter = filter;
    this.engineGain = gain;

    const bufSize = this.ctx.sampleRate * 1;
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 6;

    const sGain = this.ctx.createGain();
    sGain.gain.value = 0;

    noise.connect(bp);
    bp.connect(sGain);
    sGain.connect(this.ctx.destination);
    noise.start();
    this.screechGain = sGain;
  }

  public updateEngine(speedRatio: number, isDrifting: boolean, isBoosting: boolean, active: boolean) {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.engineFilter || !this.screechGain) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }
    const clamped = Math.max(0, Math.min(1.8, speedRatio));
    const targetFreq = 58 + clamped * 118 + (isBoosting ? 38 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(220 + clamped * 500 + (isBoosting ? 260 : 0), now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.042 + clamped * 0.028, now, 0.06);
    this.screechGain.gain.setTargetAtTime(isDrifting && clamped > 0.35 ? 0.03 : 0, now, 0.04);
  }

  public startMusic(theme: TrackTheme = 'mario_circuit', finalLap = false) {
    this.bgmTheme = theme;
    const base = TRACK_MELODIES[theme].tempo;
    this.bgmTempo = finalLap ? Math.round(base * 1.18) : base;
    if (this.bgmTimer !== null) return;
    this.bgmStep = 0;
    this.scheduleNextBeat();
  }

  public setFinalLapMusic() {
    const base = TRACK_MELODIES[this.bgmTheme].tempo;
    this.bgmTempo = Math.round(base * 1.18);
  }

  public setStarMusic(active: boolean) {
    this.starMode = active;
  }

  public stopMusic() {
    if (this.bgmTimer !== null) {
      window.clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.starMode = false;
  }

  private scheduleNextBeat() {
    const tempo = this.starMode ? 196 : this.bgmTempo;
    const stepMs = (60 / tempo / 2) * 1000;
    this.bgmTimer = window.setTimeout(() => {
      this.playBgmNote();
      if (this.bgmTimer !== null) this.scheduleNextBeat();
    }, stepMs);
  }

  private playBgmNote() {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const starMelody = [
      523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1174.66, 1046.5,
      587.33, 739.99, 880.0, 1174.66, 880.0, 1174.66, 1318.5, 1174.66,
    ];
    const themeData = TRACK_MELODIES[this.bgmTheme];

    const step = this.bgmStep++;
    const leadFreq = this.starMode
      ? starMelody[step % starMelody.length]
      : themeData.lead[step % themeData.lead.length];
    const bassFreq = themeData.bass[step % themeData.bass.length];

    if (leadFreq > 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = this.starMode ? 'square' : themeData.wave;
      osc.frequency.setValueAtTime(leadFreq, now);
      const vol = this.starMode ? 0.05 : themeData.wave === 'sawtooth' ? 0.032 : 0.044;
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    if (step % 2 === 0) {
      const bOsc = this.ctx.createOscillator();
      const bG = this.ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(bassFreq, now);
      bG.gain.setValueAtTime(0.055, now);
      bG.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      bOsc.connect(bG);
      bG.connect(this.ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.18);
    }
  }

  public playTone(freq: number, dur = 0.14, type: OscillatorType = 'square', vol = 0.09, slideTo?: number) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  public playCountdown(go: boolean) {
    if (go) {
      this.playTone(880, 0.38, 'square', 0.11, 1046.5);
    } else {
      this.playTone(440, 0.18, 'square', 0.09);
    }
  }

  public playBoost() {
    this.playTone(320, 0.28, 'sawtooth', 0.1, 960);
  }

  public playDriftTier(tier: number) {
    const f = tier === 1 ? 660 : tier === 2 ? 880 : 1175;
    this.playTone(f, 0.12, 'triangle', 0.09, f * 1.25);
  }

  public playTrick() {
    this.playTone(587.33, 0.08, 'square', 0.08);
    window.setTimeout(() => this.playTone(880, 0.16, 'square', 0.09, 1174.66), 65);
  }

  public playSlipstream() {
    this.playTone(280, 0.32, 'sine', 0.09, 780);
  }

  public playSuperHorn() {
    this.playTone(261.63, 0.42, 'sawtooth', 0.13, 392);
    this.playTone(329.63, 0.42, 'square', 0.1, 523.25);
  }

  public playBulletBill() {
    this.playTone(140, 0.48, 'sawtooth', 0.13, 420);
  }

  public playShieldBlock() {
    this.playTone(920, 0.1, 'triangle', 0.1, 420);
  }

  public playSquish() {
    this.playTone(150, 0.25, 'sawtooth', 0.14, 48);
  }

  public playHop() {
    this.playTone(220, 0.09, 'triangle', 0.08, 460);
  }

  public playCoin() {
    this.playTone(987.77, 0.07, 'square', 0.07);
    window.setTimeout(() => this.playTone(1318.51, 0.15, 'square', 0.07), 65);
  }

  public playItemTick() {
    this.playTone(620 + Math.random() * 240, 0.04, 'triangle', 0.05);
  }

  public playItemReady() {
    this.playTone(659.25, 0.08, 'square', 0.08);
    window.setTimeout(() => this.playTone(987.77, 0.16, 'square', 0.09), 75);
  }

  public playShellThrow() {
    this.playTone(540, 0.16, 'sawtooth', 0.09, 220);
  }

  public playHit() {
    this.playTone(190, 0.32, 'sawtooth', 0.13, 55);
  }

  public playSlip() {
    this.playTone(720, 0.25, 'sine', 0.1, 180);
  }

  public playLightning() {
    this.playTone(1200, 0.12, 'sawtooth', 0.12, 160);
    window.setTimeout(() => this.playTone(900, 0.28, 'sawtooth', 0.12, 90), 110);
  }

  public playLap(isFinal: boolean) {
    const notes = isFinal ? [523, 659, 784, 1046] : [523, 659, 784];
    notes.forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, 0.14, 'square', 0.09), idx * 90);
    });
  }

  public playFinish() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      window.setTimeout(() => this.playTone(n, idx === notes.length - 1 ? 0.45 : 0.12, 'square', 0.1), idx * 105);
    });
  }
}
