export class AudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmTempo = 148;
  private starMode = false;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

    // Tire screech filtered white noise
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
    const clamped = Math.max(0, Math.min(1.5, speedRatio));
    const targetFreq = 58 + clamped * 118 + (isBoosting ? 35 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(220 + clamped * 480 + (isBoosting ? 240 : 0), now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.045 + clamped * 0.03, now, 0.06);
    this.screechGain.gain.setTargetAtTime(isDrifting && clamped > 0.35 ? 0.032 : 0, now, 0.04);
  }

  public startMusic(finalLap = false) {
    this.bgmTempo = finalLap ? 174 : 148;
    if (this.bgmTimer !== null) return;
    this.bgmStep = 0;
    this.scheduleNextBeat();
  }

  public setFinalLapMusic() {
    this.bgmTempo = 176;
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
    const stepMs = (60 / this.bgmTempo / 2) * 1000;
    this.bgmTimer = window.setTimeout(() => {
      this.playBgmNote();
      if (this.bgmTimer !== null) this.scheduleNextBeat();
    }, stepMs);
  }

  private playBgmNote() {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Upbeat Mario Kart-style bouncy major melody & bassline
    const normalMelody = [
      523.25, 0, 659.25, 783.99, 0, 659.25, 587.33, 659.25,
      698.46, 0, 880.0, 783.99, 0, 659.25, 587.33, 0,
      523.25, 587.33, 659.25, 783.99, 1046.5, 0, 880.0, 783.99,
      698.46, 659.25, 587.33, 493.88, 523.25, 0, 0, 0,
    ];
    const normalBass = [
      130.81, 196.0, 130.81, 196.0, 146.83, 220.0, 146.83, 220.0,
      174.61, 220.0, 174.61, 220.0, 196.0, 246.94, 196.0, 146.83,
    ];
    const starMelody = [
      523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1174.66, 1046.5,
      587.33, 739.99, 880.0, 1174.66, 880.0, 1174.66, 1318.5, 1174.66,
    ];

    const step = this.bgmStep++;
    const leadFreq = this.starMode
      ? starMelody[step % starMelody.length]
      : normalMelody[step % normalMelody.length];
    const bassFreq = normalBass[step % normalBass.length];

    if (leadFreq > 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = this.starMode ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(leadFreq, now);
      g.gain.setValueAtTime(this.starMode ? 0.055 : 0.045, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    if (step % 2 === 0) {
      const bOsc = this.ctx.createOscillator();
      const bG = this.ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(bassFreq, now);
      bG.gain.setValueAtTime(0.06, now);
      bG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      bOsc.connect(bG);
      bG.connect(this.ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.19);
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
    this.playTone(320, 0.28, 'sawtooth', 0.1, 920);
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
