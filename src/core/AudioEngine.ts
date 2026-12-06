import { TrackTheme } from '../data/tracks';

interface TrackMusicDef {
  tempo: number;
  lead: number[];
  harmony: number[];
  bass: number[];
  leadWave: OscillatorType;
  cutoff: number;
  decay: number;
}

const TRACK_MELODIES: Record<TrackTheme, TrackMusicDef> = {
  mario_circuit: {
    tempo: 150,
    leadWave: 'sawtooth',
    cutoff: 1950,
    decay: 0.16,
    lead: [
      523.25, 0, 659.25, 783.99, 0, 659.25, 587.33, 659.25,
      698.46, 0, 880.0, 783.99, 0, 659.25, 587.33, 0,
      523.25, 587.33, 659.25, 783.99, 1046.5, 0, 880.0, 783.99,
      698.46, 659.25, 587.33, 493.88, 523.25, 0, 0, 0,
    ],
    harmony: [
      329.63, 0, 392.0, 523.25, 0, 392.0, 349.23, 392.0,
      440.0, 0, 523.25, 493.88, 0, 392.0, 349.23, 0,
      329.63, 349.23, 392.0, 523.25, 659.25, 0, 523.25, 493.88,
      440.0, 392.0, 349.23, 293.66, 329.63, 0, 0, 0,
    ],
    bass: [
      130.81, 196.0, 130.81, 196.0, 146.83, 220.0, 146.83, 220.0,
      174.61, 220.0, 174.61, 220.0, 196.0, 246.94, 196.0, 146.83,
    ],
  },
  koopa_beach: {
    tempo: 144,
    leadWave: 'triangle',
    cutoff: 2600,
    decay: 0.14,
    lead: [
      587.33, 0, 739.99, 880.0, 739.99, 0, 659.25, 587.33,
      493.88, 587.33, 739.99, 0, 659.25, 0, 587.33, 0,
      783.99, 0, 880.0, 987.77, 880.0, 739.99, 659.25, 587.33,
      659.25, 739.99, 880.0, 0, 587.33, 0, 0, 0,
    ],
    harmony: [
      369.99, 0, 440.0, 587.33, 440.0, 0, 392.0, 369.99,
      293.66, 369.99, 440.0, 0, 392.0, 0, 369.99, 0,
      493.88, 0, 587.33, 659.25, 587.33, 440.0, 392.0, 369.99,
      392.0, 440.0, 587.33, 0, 369.99, 0, 0, 0,
    ],
    bass: [
      146.83, 220.0, 146.83, 220.0, 123.47, 185.0, 123.47, 185.0,
      196.0, 246.94, 196.0, 246.94, 164.81, 220.0, 146.83, 196.0,
    ],
  },
  bowsers_castle: {
    tempo: 158,
    leadWave: 'sawtooth',
    cutoff: 1450,
    decay: 0.18,
    lead: [
      293.66, 0, 349.23, 329.63, 293.66, 0, 440.0, 415.3,
      392.0, 0, 349.23, 329.63, 293.66, 261.63, 293.66, 0,
      440.0, 0, 466.16, 440.0, 392.0, 349.23, 329.63, 293.66,
      261.63, 293.66, 329.63, 349.23, 293.66, 0, 0, 0,
    ],
    harmony: [
      220.0, 0, 261.63, 246.94, 220.0, 0, 329.63, 311.13,
      293.66, 0, 261.63, 246.94, 220.0, 196.0, 220.0, 0,
      329.63, 0, 349.23, 329.63, 293.66, 261.63, 246.94, 220.0,
      196.0, 220.0, 246.94, 261.63, 220.0, 0, 0, 0,
    ],
    bass: [
      73.42, 73.42, 87.31, 82.41, 73.42, 73.42, 110.0, 103.83,
      98.0, 98.0, 87.31, 82.41, 73.42, 65.41, 73.42, 110.0,
    ],
  },
  rainbow_road: {
    tempo: 162,
    leadWave: 'triangle',
    cutoff: 3200,
    decay: 0.21,
    lead: [
      659.25, 783.99, 987.77, 1318.51, 987.77, 783.99, 659.25, 783.99,
      587.33, 739.99, 880.0, 1174.66, 880.0, 739.99, 587.33, 739.99,
      523.25, 659.25, 783.99, 1046.5, 1174.66, 1046.5, 987.77, 783.99,
      880.0, 987.77, 1174.66, 1318.51, 1046.5, 0, 783.99, 0,
    ],
    harmony: [
      392.0, 493.88, 659.25, 783.99, 659.25, 493.88, 392.0, 493.88,
      369.99, 440.0, 587.33, 739.99, 587.33, 440.0, 369.99, 440.0,
      329.63, 392.0, 523.25, 659.25, 739.99, 659.25, 587.33, 493.88,
      523.25, 587.33, 739.99, 783.99, 659.25, 0, 493.88, 0,
    ],
    bass: [
      164.81, 246.94, 164.81, 246.94, 146.83, 220.0, 146.83, 220.0,
      130.81, 196.0, 130.81, 196.0, 146.83, 220.0, 196.0, 246.94,
    ],
  },
  hoa_cul_de_sac: {
    tempo: 148,
    leadWave: 'triangle',
    cutoff: 2450,
    decay: 0.15,
    lead: [
      440.0, 0, 554.37, 659.25, 0, 739.99, 659.25, 554.37,
      587.33, 0, 659.25, 739.99, 880.0, 0, 739.99, 0,
      659.25, 739.99, 880.0, 0, 987.77, 880.0, 739.99, 659.25,
      554.37, 659.25, 587.33, 493.88, 440.0, 0, 0, 0,
    ],
    harmony: [
      277.18, 0, 329.63, 440.0, 0, 493.88, 440.0, 329.63,
      369.99, 0, 440.0, 493.88, 554.37, 0, 493.88, 0,
      440.0, 493.88, 554.37, 0, 659.25, 554.37, 493.88, 440.0,
      329.63, 440.0, 369.99, 329.63, 277.18, 0, 0, 0,
    ],
    bass: [
      110.0, 164.81, 110.0, 164.81, 146.83, 220.0, 146.83, 220.0,
      164.81, 246.94, 164.81, 246.94, 146.83, 164.81, 110.0, 164.81,
    ],
  },
  mega_mart: {
    tempo: 152,
    leadWave: 'square',
    cutoff: 2600,
    decay: 0.14,
    lead: [
      523.25, 0, 659.25, 783.99, 0, 880.0, 783.99, 659.25,
      587.33, 659.25, 698.46, 0, 880.0, 0, 783.99, 0,
      1046.5, 0, 880.0, 783.99, 659.25, 698.46, 783.99, 0,
      659.25, 587.33, 523.25, 659.25, 523.25, 0, 0, 0,
    ],
    harmony: [
      329.63, 0, 392.0, 523.25, 0, 587.33, 523.25, 392.0,
      349.23, 392.0, 440.0, 0, 587.33, 0, 523.25, 0,
      659.25, 0, 587.33, 523.25, 392.0, 440.0, 523.25, 0,
      392.0, 349.23, 329.63, 392.0, 329.63, 0, 0, 0,
    ],
    bass: [
      130.81, 196.0, 130.81, 196.0, 174.61, 220.0, 174.61, 220.0,
      196.0, 246.94, 196.0, 246.94, 174.61, 196.0, 130.81, 196.0,
    ],
  },
  pickleball_club: {
    tempo: 158,
    leadWave: 'triangle',
    cutoff: 3100,
    decay: 0.13,
    lead: [
      587.33, 0, 739.99, 880.0, 0, 987.77, 880.0, 739.99,
      659.25, 739.99, 880.0, 0, 1174.66, 0, 987.77, 880.0,
      739.99, 0, 880.0, 987.77, 1174.66, 987.77, 880.0, 0,
      739.99, 659.25, 587.33, 739.99, 587.33, 0, 0, 0,
    ],
    harmony: [
      369.99, 0, 440.0, 587.33, 0, 659.25, 587.33, 440.0,
      440.0, 493.88, 587.33, 0, 739.99, 0, 659.25, 587.33,
      440.0, 0, 587.33, 659.25, 739.99, 659.25, 587.33, 0,
      440.0, 369.99, 329.63, 440.0, 369.99, 0, 0, 0,
    ],
    bass: [
      146.83, 220.0, 146.83, 220.0, 196.0, 246.94, 196.0, 246.94,
      220.0, 293.66, 220.0, 293.66, 196.0, 220.0, 146.83, 220.0,
    ],
  },
  dmv_driftway: {
    tempo: 146,
    leadWave: 'sawtooth',
    cutoff: 2200,
    decay: 0.15,
    lead: [
      440.0, 0, 523.25, 587.33, 622.25, 587.33, 523.25, 0,
      392.0, 440.0, 523.25, 0, 659.25, 0, 587.33, 523.25,
      698.46, 0, 659.25, 587.33, 523.25, 587.33, 659.25, 0,
      523.25, 440.0, 392.0, 440.0, 440.0, 0, 0, 0,
    ],
    harmony: [
      261.63, 0, 329.63, 349.23, 369.99, 349.23, 329.63, 0,
      246.94, 261.63, 329.63, 0, 392.0, 0, 349.23, 329.63,
      440.0, 0, 392.0, 349.23, 329.63, 349.23, 392.0, 0,
      329.63, 261.63, 246.94, 261.63, 261.63, 0, 0, 0,
    ],
    bass: [
      110.0, 130.81, 146.83, 164.81, 174.61, 164.81, 146.83, 130.81,
      110.0, 164.81, 146.83, 196.0, 174.61, 164.81, 130.81, 110.0,
    ],
  },
};

const CC0_SFX_KEYS = [
  'coin',
  'boost',
  'hit',
  'squish',
  'shield_block',
  'hop',
  'shell_throw',
  'slip',
  'item_tick',
  'item_ready',
  'countdown',
  'countdown_go',
  'finish_crowd',
  'lightning',
  'horn',
  'splash',
] as const;

type SfxKey = (typeof CC0_SFX_KEYS)[number];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private sfxBuffers = new Map<SfxKey, AudioBuffer>();
  private sfxPreloadStarted = false;
  private muted = false;
  private pauseDucked = false;
  private musicVol = 0.85;
  private sfxVol = 0.9;

  // 3-oscillator detuned kart engine + gear-shift state + turbo whine + tier-escalating tire squeal
  private engSubOsc: OscillatorNode | null = null;
  private engMidOsc: OscillatorNode | null = null;
  private engTopOsc: OscillatorNode | null = null;
  private engLfo: OscillatorNode | null = null;
  private engFilter: BiquadFilterNode | null = null;
  private engGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;
  private lastGear = 1;
  private shiftDipUntil = 0;

  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmTempo = 150;
  private bgmTheme: TrackTheme = 'mario_circuit';
  private starMode = false;
  private nextNoteTime = 0;
  private stateListeners = new Set<(unlocked: boolean) => void>();

  private notifyStateChange() {
    const unlocked = this.isUnlocked();
    this.stateListeners.forEach((fn) => fn(unlocked));
  }

  public onUnlockStateChange(fn: (unlocked: boolean) => void): () => void {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  public unlock() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.ctx.onstatechange = () => this.notifyStateChange();
      this.setupMasterBus();
      this.setupEngineSynth();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => this.notifyStateChange())
        .catch(() => this.notifyStateChange());
    }
    if (!this.sfxPreloadStarted) {
      this.preloadSfxPack();
    }
    this.notifyStateChange();
  }

  public preloadSfxPack() {
    if (this.sfxPreloadStarted || !this.ctx) return;
    this.sfxPreloadStarted = true;
    const ctx = this.ctx;
    for (const key of CC0_SFX_KEYS) {
      fetch(`./sfx/${key}.wav`)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.sfxBuffers.set(key, decoded);
        })
        .catch(() => {
          // Graceful fallback to procedural Web Audio synth if any sample is unavailable
        });
    }
  }

  public getLoadedSfxCount(): number {
    return this.sfxBuffers.size;
  }

  public isUnlocked(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  public isAutoplayBlocked(): boolean {
    return !this.muted && Boolean(this.ctx && this.ctx.state !== 'running');
  }

  private playSample(
    key: SfxKey,
    vol: number,
    opts?: { rate?: number; rateJitter?: number; delay?: number; reverb?: number },
  ): boolean {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return false;
    const buf = this.sfxBuffers.get(key);
    if (!buf) return false;

    const start = this.ctx.currentTime + (opts?.delay ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const jitter = opts?.rateJitter ? (Math.random() * 2 - 1) * opts.rateJitter : 0;
    src.playbackRate.setValueAtTime(Math.max(0.5, (opts?.rate ?? 1.0) + jitter), start);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    src.connect(g);
    g.connect(this.sfxGain);

    let send: GainNode | null = null;
    if (opts?.reverb && this.reverbSend) {
      send = this.ctx.createGain();
      send.gain.value = opts.reverb * this.sfxVol;
      g.connect(send);
      send.connect(this.reverbSend);
    }

    src.onended = () => {
      src.disconnect();
      g.disconnect();
      send?.disconnect();
    };
    src.start(start);
    return true;
  }

  public playUiClick() {
    this.unlock();
    const played = this.playSample('item_tick', 0.24, { rate: 1.15, rateJitter: 0.04 });
    if (!played) {
      this.playSynthVoice(740, 0.045, 'triangle', 0.055, { cutoff: 2600, attack: 0.002 });
    }
  }

  public playUiConfirm() {
    this.unlock();
    const played = this.playSample('hop', 0.28, { rate: 1.2 });
    this.playBellNote(783.99, 0.12, played ? 0.045 : 0.075, 0);
    this.playBellNote(1046.5, 0.18, played ? 0.055 : 0.085, 0.045);
  }

  public setPauseDuck(paused: boolean) {
    this.pauseDucked = paused;
    if (this.musicGain && this.ctx) {
      const target = paused ? this.musicVol * 0.22 : this.musicVol;
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public setMusicVolume(vol: number) {
    this.musicVol = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      const target = this.pauseDucked ? this.musicVol * 0.22 : this.musicVol;
      this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
  }

  public setSfxVolume(vol: number) {
    this.sfxVol = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.04);
    }
  }

  private setupMasterBus() {
    if (!this.ctx) return;

    // Master bus: warm gentle compressor prevents harsh clipping & glues SFX + music
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.14;

    const master = this.ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.9;
    master.connect(comp);
    comp.connect(this.ctx.destination);
    this.masterGain = master;

    const musicBus = this.ctx.createGain();
    musicBus.gain.value = this.musicVol;
    musicBus.connect(master);
    this.musicGain = musicBus;

    const sfxBus = this.ctx.createGain();
    sfxBus.gain.value = this.sfxVol;
    sfxBus.connect(master);
    this.sfxGain = sfxBus;

    // Subtle stereo room reverb impulse response for glossy arcade space!
    const irLen = Math.floor(this.ctx.sampleRate * 0.34);
    const irBuf = this.ctx.createBuffer(2, irLen, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = irBuf.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const env = Math.pow(1 - i / irLen, 3.2);
        d[i] = (Math.random() * 2 - 1) * env * 0.32;
      }
    }
    const conv = this.ctx.createConvolver();
    conv.buffer = irBuf;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.22;
    const revSend = this.ctx.createGain();
    revSend.gain.value = 1.0;
    revSend.connect(conv);
    conv.connect(wet);
    wet.connect(master);
    this.reverbSend = revSend;

    // Reusable 2-second white noise buffer for explosions, whooshes, thunder & drums
    const nLen = this.ctx.sampleRate * 2;
    const nBuf = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
    const nd = nBuf.getChannelData(0);
    for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nBuf;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
    this.notifyStateChange();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private setupEngineSynth() {
    if (!this.ctx || !this.sfxGain || !this.noiseBuf) return;

    // 3-oscillator detuned kart engine: warm triangle sub + dual detuned sawtooths + exhaust pulse LFO!
    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.value = 54;

    const midOsc = this.ctx.createOscillator();
    midOsc.type = 'sawtooth';
    midOsc.frequency.value = 108;
    midOsc.detune.value = -7;

    const topOsc = this.ctx.createOscillator();
    topOsc.type = 'sawtooth';
    topOsc.frequency.value = 108;
    topOsc.detune.value = 8;

    const subMix = this.ctx.createGain();
    subMix.gain.value = 0.7;
    const midMix = this.ctx.createGain();
    midMix.gain.value = 0.26;
    const topMix = this.ctx.createGain();
    topMix.gain.value = 0.22;

    const engFilter = this.ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 240;
    engFilter.Q.value = 2.8;

    const pulseGain = this.ctx.createGain();
    pulseGain.gain.value = 0.85;
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 19;
    const lfoAmt = this.ctx.createGain();
    lfoAmt.gain.value = 0.16;
    lfo.connect(lfoAmt);
    lfoAmt.connect(pulseGain.gain);

    const engGain = this.ctx.createGain();
    engGain.gain.value = 0;

    subOsc.connect(subMix);
    midOsc.connect(midMix);
    topOsc.connect(topMix);
    subMix.connect(engFilter);
    midMix.connect(engFilter);
    topMix.connect(engFilter);
    engFilter.connect(pulseGain);
    pulseGain.connect(engGain);
    engGain.connect(this.sfxGain);

    subOsc.start();
    midOsc.start();
    topOsc.start();
    lfo.start();

    this.engSubOsc = subOsc;
    this.engMidOsc = midOsc;
    this.engTopOsc = topOsc;
    this.engLfo = lfo;
    this.engFilter = engFilter;
    this.engGain = engGain;

    // Smooth turbocharger whine during boosts
    const turboOsc = this.ctx.createOscillator();
    turboOsc.type = 'sine';
    turboOsc.frequency.value = 520;
    const turboGain = this.ctx.createGain();
    turboGain.gain.value = 0;
    turboOsc.connect(turboGain);
    turboGain.connect(this.sfxGain);
    turboOsc.start();
    this.turboOsc = turboOsc;
    this.turboGain = turboGain;

    // Band-passed rubber tire drift squeal that rises in pitch & bite with drift tier!
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    noise.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1320;
    bp.Q.value = 4.6;

    const sGain = this.ctx.createGain();
    sGain.gain.value = 0;

    noise.connect(bp);
    bp.connect(sGain);
    sGain.connect(this.sfxGain);
    noise.start();
    this.screechFilter = bp;
    this.screechGain = sGain;
  }

  public updateEngine(
    speedRatio: number,
    isDrifting: boolean,
    isBoosting: boolean,
    active: boolean,
    driftTier = 0,
  ) {
    if (
      !this.ctx || !this.engSubOsc || !this.engMidOsc || !this.engTopOsc || !this.engLfo ||
      !this.engFilter || !this.engGain || !this.turboOsc || !this.turboGain ||
      !this.screechFilter || !this.screechGain
    ) return;

    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engGain.gain.setTargetAtTime(0, now, 0.08);
      this.turboGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
      this.lastGear = 1;
      return;
    }

    const clamped = Math.max(0, Math.min(1.8, speedRatio));
    const gear = clamped < 0.48 ? 1 : clamped < 0.86 ? 2 : 3;
    if (gear > this.lastGear && now > this.shiftDipUntil + 0.25) {
      // Simulated automatic upshift: brief RPM dip + crisp exhaust pop!
      this.shiftDipUntil = now + 0.085;
      this.playNoiseBurst(0.055, 0.036, 'bandpass', 420, { freqEnd: 160, q: 1.8 });
    }
    this.lastGear = gear;

    const shiftDip = now < this.shiftDipUntil ? 0.84 : 1.0;
    const gearMod =
      gear === 1
        ? clamped * 1.45
        : gear === 2
          ? 0.42 + (clamped - 0.48) * 1.48
          : 0.62 + (clamped - 0.86) * 0.78;
    const baseFreq = (48 + gearMod * 78 + (isBoosting ? 26 : 0)) * shiftDip;

    this.engSubOsc.frequency.setTargetAtTime(baseFreq, now, 0.048);
    this.engMidOsc.frequency.setTargetAtTime(baseFreq * 1.994, now, 0.048);
    this.engTopOsc.frequency.setTargetAtTime(baseFreq * 2.008, now, 0.048);
    this.engLfo.frequency.setTargetAtTime(17 + clamped * 24, now, 0.07);
    this.engFilter.frequency.setTargetAtTime(
      (195 + gearMod * 490 + (isBoosting ? 420 : 0)) * shiftDip,
      now,
      0.05,
    );
    this.engGain.gain.setTargetAtTime((0.056 + clamped * 0.034) * (now < this.shiftDipUntil ? 0.72 : 1.0), now, 0.05);

    // Subtle glossy turbo whine on boost
    this.turboOsc.frequency.setTargetAtTime(560 + clamped * 340, now, 0.06);
    this.turboGain.gain.setTargetAtTime(isBoosting ? 0.026 : 0, now, 0.05);

    // Band-passed tire drift squeal rising clearly with drift tier (0 -> 1 -> 2 -> 3)
    const tierPitch = driftTier * 260;
    const tierQ = 4.2 + driftTier * 1.4;
    this.screechFilter.frequency.setTargetAtTime(1220 + clamped * 380 + tierPitch, now, 0.045);
    this.screechFilter.Q.setTargetAtTime(tierQ, now, 0.06);
    this.screechGain.gain.setTargetAtTime(
      isDrifting && clamped > 0.32 ? 0.036 + driftTier * 0.01 : 0,
      now,
      0.04,
    );
  }

  // ==================== LOW-LEVEL STUDIO SYNTH BUILDING BLOCKS ====================

  private playSynthVoice(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    opts?: {
      slideTo?: number;
      cutoff?: number;
      attack?: number;
      reverb?: number;
      detune?: number;
      delay?: number;
      bus?: 'music' | 'sfx';
    },
  ) {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const targetBus = (opts?.bus === 'music' ? this.musicGain : this.sfxGain) ?? this.masterGain;
    const start = this.ctx.currentTime + (opts?.delay ?? 0);
    const attack = opts?.attack ?? 0.008;

    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), start);
    if (opts?.detune) osc.detune.setValueAtTime(opts.detune, start);
    if (opts?.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slideTo), start + dur);
    }

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts?.cutoff ?? 3600, start);
    filter.Q.value = 0.9;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(vol, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, start + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(targetBus);
    let send: GainNode | null = null;
    if (opts?.reverb && this.reverbSend) {
      send = this.ctx.createGain();
      send.gain.value = opts.reverb * (opts?.bus === 'music' ? this.musicVol : this.sfxVol);
      g.connect(send);
      send.connect(this.reverbSend);
    }

    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      g.disconnect();
      send?.disconnect();
    };
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  private playNoiseBurst(
    dur: number,
    vol: number,
    filterType: BiquadFilterType,
    freqStart: number,
    opts?: {
      freqEnd?: number;
      q?: number;
      attack?: number;
      reverb?: number;
      delay?: number;
      bus?: 'music' | 'sfx';
    },
  ) {
    if (!this.ctx || !this.masterGain || !this.noiseBuf || this.muted || this.ctx.state !== 'running') return;
    const targetBus = (opts?.bus === 'music' ? this.musicGain : this.sfxGain) ?? this.masterGain;
    const start = this.ctx.currentTime + (opts?.delay ?? 0);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(freqStart, start);
    if (opts?.freqEnd) {
      filt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), start + dur);
    }
    filt.Q.value = opts?.q ?? 1.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(vol, start + (opts?.attack ?? 0.006));
    g.gain.exponentialRampToValueAtTime(0.0008, start + dur);

    src.connect(filt);
    filt.connect(g);
    g.connect(targetBus);
    let send: GainNode | null = null;
    if (opts?.reverb && this.reverbSend) {
      send = this.ctx.createGain();
      send.gain.value = opts.reverb * (opts?.bus === 'music' ? this.musicVol : this.sfxVol);
      g.connect(send);
      send.connect(this.reverbSend);
    }

    src.onended = () => {
      src.disconnect();
      filt.disconnect();
      g.disconnect();
      send?.disconnect();
    };
    src.start(start);
    src.stop(start + dur + 0.03);
  }

  private playBellNote(freq: number, dur: number, vol: number, delay = 0, bus: 'music' | 'sfx' = 'sfx') {
    this.playSynthVoice(freq, dur, 'sine', vol, { cutoff: 6500, attack: 0.004, reverb: 0.55, delay, bus });
    this.playSynthVoice(freq * 2.0, dur * 0.65, 'triangle', vol * 0.35, { cutoff: 7000, attack: 0.003, reverb: 0.45, delay, bus });
    this.playSynthVoice(freq * 3.01, dur * 0.32, 'sine', vol * 0.14, { cutoff: 8000, attack: 0.002, delay, bus });
  }

  private playBrassNote(freq: number, dur: number, vol: number, delay = 0, bus: 'music' | 'sfx' = 'sfx') {
    this.playSynthVoice(freq, dur, 'sawtooth', vol * 0.55, { cutoff: 1900, attack: 0.018, detune: -6, reverb: 0.4, delay, bus });
    this.playSynthVoice(freq, dur, 'sawtooth', vol * 0.55, { cutoff: 2100, attack: 0.018, detune: 6, reverb: 0.4, delay, bus });
    this.playSynthVoice(freq * 0.5, dur, 'triangle', vol * 0.4, { cutoff: 1200, attack: 0.012, delay, bus });
  }

  private playFormantSyllable(
    baseFreq: number,
    slideFreq: number,
    dur: number,
    f1Start: number,
    f1End: number,
    f2Start: number,
    f2End: number,
    vol: number,
    delay = 0,
  ) {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const start = this.ctx.currentTime + delay;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(Math.max(60, baseFreq), start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, slideFreq), start + dur);

    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 5.5;
    f1.frequency.setValueAtTime(f1Start, start);
    f1.frequency.exponentialRampToValueAtTime(f1End, start + dur);

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 6.5;
    f2.frequency.setValueAtTime(f2Start, start);
    f2.frequency.exponentialRampToValueAtTime(f2End, start + dur);

    const g1 = this.ctx.createGain();
    g1.gain.value = 0.72;
    const g2 = this.ctx.createGain();
    g2.gain.value = 0.52;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(g1);
    f2.connect(g2);
    g1.connect(env);
    g2.connect(env);
    env.connect(this.sfxGain);

    let send: GainNode | null = null;
    if (this.reverbSend) {
      send = this.ctx.createGain();
      send.gain.value = 0.3 * this.sfxVol;
      env.connect(send);
      send.connect(this.reverbSend);
    }

    osc.onended = () => {
      osc.disconnect();
      f1.disconnect();
      f2.disconnect();
      g1.disconnect();
      g2.disconnect();
      env.disconnect();
      send?.disconnect();
    };
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  // ==================== SAMPLE-ACCURATE POLYPHONIC ARCADE BAND MUSIC ====================

  public startMusic(theme: TrackTheme = 'mario_circuit', finalLap = false) {
    this.bgmTheme = theme;
    const base = TRACK_MELODIES[theme].tempo;
    this.bgmTempo = finalLap ? Math.round(base * 1.15) : base;
    if (this.bgmTimer !== null) return;
    this.bgmStep = 0;
    this.nextNoteTime = this.ctx ? this.ctx.currentTime + 0.05 : 0;
    this.bgmTimer = window.setInterval(() => this.pumpBgmScheduler(), 35);
  }

  public setFinalLapMusic() {
    const base = TRACK_MELODIES[this.bgmTheme].tempo;
    this.bgmTempo = Math.round(base * 1.15);
  }

  public setStarMusic(active: boolean) {
    this.starMode = active;
  }

  public stopMusic() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.starMode = false;
  }

  private pumpBgmScheduler() {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.nextNoteTime < now - 0.15) {
      this.nextNoteTime = now + 0.03;
    }
    const lookahead = 0.14;
    while (this.nextNoteTime < now + lookahead) {
      const delay = Math.max(0, this.nextNoteTime - now);
      this.playBgmNote(delay);
      const tempo = this.starMode ? 192 : this.bgmTempo;
      const stepSec = 60 / tempo / 2;
      this.nextNoteTime += stepSec;
    }
  }

  private playBgmNote(delay = 0) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;

    const starMelody = [
      523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1174.66, 1046.5,
      587.33, 739.99, 880.0, 1174.66, 880.0, 1174.66, 1318.5, 1174.66,
    ];
    const themeData = TRACK_MELODIES[this.bgmTheme];
    const step = this.bgmStep++;

    const leadFreq = this.starMode
      ? starMelody[step % starMelody.length]
      : themeData.lead[step % themeData.lead.length];
    const harmFreq = themeData.harmony[step % themeData.harmony.length];
    const bassFreq = themeData.bass[step % themeData.bass.length];

    // 1. Expressive theme-specific lead instrument
    if (leadFreq > 0) {
      if (this.starMode) {
        this.playBellNote(leadFreq, 0.14, 0.048, delay, 'music');
      } else if (this.bgmTheme === 'mario_circuit') {
        this.playBrassNote(leadFreq, themeData.decay * 1.05, 0.036, delay, 'music');
      } else if (this.bgmTheme === 'koopa_beach') {
        this.playBellNote(leadFreq, 0.16, 0.044, delay, 'music');
      } else if (this.bgmTheme === 'hoa_cul_de_sac') {
        // Cheerful Saturday-morning suburban brass + bright backyard whistle/marimba!
        this.playBrassNote(leadFreq, themeData.decay * 0.95, 0.03, delay, 'music');
        this.playBellNote(leadFreq * 2, 0.10, 0.022, delay, 'music');
      } else if (this.bgmTheme === 'bowsers_castle') {
        this.playSynthVoice(leadFreq, themeData.decay * 1.15, 'sawtooth', 0.032, { cutoff: 1450, attack: 0.01, reverb: 0.45, delay, bus: 'music' });
        this.playSynthVoice(leadFreq * 1.498, themeData.decay * 0.9, 'sawtooth', 0.018, { cutoff: 1200, attack: 0.012, reverb: 0.4, delay, bus: 'music' });
      } else {
        this.playSynthVoice(leadFreq, themeData.decay, 'sawtooth', 0.034, { cutoff: 2900, attack: 0.008, detune: -5, reverb: 0.45, delay, bus: 'music' });
        this.playBellNote(leadFreq * 2, 0.11, 0.014, delay, 'music');
      }
    }

    // 2. MK8 Big-Band Brass Section Stabs & Rhythmic Rhodes Chords
    if (!this.starMode && harmFreq > 0 && step % 2 === 0) {
      const isBigBandHit = step % 8 === 0 || step % 16 === 6;
      if (isBigBandHit) {
        this.playBrassNote(harmFreq, 0.16, 0.024, delay, 'music');
        this.playBrassNote(harmFreq * 1.25, 0.15, 0.018, delay, 'music');
      } else {
        this.playSynthVoice(harmFreq, 0.22, 'triangle', 0.022, { cutoff: 1650, attack: 0.014, reverb: 0.3, delay, bus: 'music' });
        this.playSynthVoice(harmFreq * 1.25, 0.18, 'sine', 0.014, { cutoff: 1800, attack: 0.016, reverb: 0.25, delay, bus: 'music' });
      }
    }

    // 3. Funky MK8 Slap-Bassline with crisp thumb-slap transient!
    if (step % 2 === 0) {
      this.playSynthVoice(bassFreq, 0.19, 'triangle', 0.078, { cutoff: 620, attack: 0.004, delay, bus: 'music' });
      this.playSynthVoice(bassFreq * 2, 0.085, 'sawtooth', 0.026, { cutoff: 1350, attack: 0.002, delay, bus: 'music' });
    } else if (step % 4 === 3) {
      this.playSynthVoice(bassFreq * 2, 0.08, 'sawtooth', 0.032, { cutoff: 1450, attack: 0.002, delay, bus: 'music' });
    }

    // 4. Tight studio drum kit
    const beat = step % 8;
    const barEnd = step % 32 >= 28;
    if (beat === 0 || beat === 4) {
      this.playSynthVoice(134, 0.095, 'sine', 0.088, { slideTo: 42, cutoff: 280, attack: 0.003, delay, bus: 'music' });
    } else if (beat === 2 || beat === 6 || (barEnd && beat === 7)) {
      this.playSynthVoice(190, 0.052, 'triangle', 0.04, { slideTo: 95, cutoff: 700, attack: 0.002, delay, bus: 'music' });
      this.playNoiseBurst(0.075, 0.036, 'bandpass', 2200, { q: 1.3, reverb: 0.2, delay, bus: 'music' });
    } else {
      const openHat = beat === 7;
      this.playNoiseBurst(openHat ? 0.08 : 0.026, openHat ? 0.018 : 0.013, 'highpass', 7200, { delay, bus: 'music' });
    }
  }

  // ==================== PUNCHY CC0-1.0 RECORDED + LAYERED SYNTH SOUND EFFECTS ====================

  public playCharacterBark(pitchScale = 1.0, mood: 'cheer' | 'hit' | 'overtake' | 'win' = 'cheer') {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const base = 195 * pitchScale;
    if (mood === 'hit') {
      // Short comical "Oof / Agh!" descending formant bark
      this.playFormantSyllable(base * 1.15, base * 0.65, 0.19, 680, 380, 1220, 760, 0.14);
    } else if (mood === 'overtake') {
      // Energetic "Ha-ha! / Yeah!" rising formant bark
      this.playFormantSyllable(base * 1.05, base * 1.48, 0.13, 520, 740, 1450, 2100, 0.13);
      this.playFormantSyllable(base * 1.35, base * 1.62, 0.18, 720, 440, 1180, 1950, 0.14, 0.095);
    } else if (mood === 'win') {
      // Triumphant three-beat "Woo-hoo-hoo!" celebration bark
      this.playFormantSyllable(base * 1.1, base * 1.42, 0.13, 380, 520, 880, 1260, 0.14);
      this.playFormantSyllable(base * 1.38, base * 1.72, 0.24, 340, 680, 920, 1780, 0.15, 0.11);
      this.playBellNote(587.33 * pitchScale, 0.22, 0.045, 0.12);
    } else {
      // Playful "Woo-hoo!" two-syllable vocal-formant cheer
      this.playFormantSyllable(base * 1.05, base * 1.34, 0.12, 360, 540, 860, 1280, 0.13);
      this.playFormantSyllable(base * 1.34, base * 1.64, 0.22, 320, 620, 900, 1680, 0.14, 0.09);
    }
  }

  public playCharacterCheer(pitchScale = 1.0) {
    this.playCharacterBark(pitchScale, 'cheer');
  }

  public playCountdown(go: boolean) {
    if (go) {
      this.playSample('countdown_go', 0.34, { reverb: 0.28 });
      this.playBrassNote(523.25, 0.46, 0.095);
      this.playBrassNote(659.25, 0.46, 0.085);
      this.playBrassNote(783.99, 0.48, 0.095);
      this.playBellNote(1046.5, 0.54, 0.095);
    } else {
      const played = this.playSample('countdown', 0.32, { rate: 0.96, reverb: 0.2 });
      if (!played) {
        this.playBellNote(440, 0.22, 0.10);
      }
      this.playSynthVoice(220, 0.20, 'triangle', 0.06, { cutoff: 900, attack: 0.008 });
    }
  }

  public playBoost() {
    // CC0 fast turbo whoosh layered with sub-bass punch & rising harmonic surge!
    const played = this.playSample('boost', 0.36, { rateJitter: 0.06, reverb: 0.25 });
    this.playSynthVoice(142, 0.19, 'sine', 0.145, { slideTo: 48, cutoff: 310, attack: 0.003 });
    if (!played) {
      this.playNoiseBurst(0.42, 0.125, 'bandpass', 380, { freqEnd: 3900, q: 2.1, reverb: 0.38 });
    }
    this.playSynthVoice(330, 0.30, 'sawtooth', 0.06, { slideTo: 660, cutoff: 2300, attack: 0.012, reverb: 0.25 });
    this.playSynthVoice(495, 0.30, 'triangle', 0.052, { slideTo: 990, cutoff: 2900, attack: 0.012, reverb: 0.3 });
  }

  public playDriftTier(tier: number) {
    if (tier === 1) {
      this.playBellNote(659.25, 0.14, 0.08);
      this.playBellNote(880.0, 0.18, 0.09, 0.045);
    } else if (tier === 2) {
      this.playBellNote(783.99, 0.14, 0.085);
      this.playBellNote(1046.5, 0.20, 0.095, 0.045);
      this.playNoiseBurst(0.12, 0.045, 'highpass', 3400);
    } else {
      this.playBellNote(880.0, 0.14, 0.09);
      this.playBellNote(1174.66, 0.16, 0.095, 0.04);
      this.playBellNote(1567.98, 0.24, 0.105, 0.085);
      this.playNoiseBurst(0.18, 0.06, 'bandpass', 2800, { freqEnd: 5600 });
    }
  }

  public playTrick(pitchScale = 1.05) {
    this.playBellNote(587.33, 0.11, 0.085, 0);
    this.playBellNote(739.99, 0.11, 0.085, 0.05);
    this.playBellNote(880.0, 0.14, 0.09, 0.10);
    this.playBellNote(1174.66, 0.24, 0.10, 0.15);
    this.playCharacterBark(pitchScale, 'cheer');
  }

  public playSlipstream() {
    this.playSample('boost', 0.26, { rate: 1.18, reverb: 0.35 });
    this.playSynthVoice(392, 0.36, 'sine', 0.075, { slideTo: 784, cutoff: 3000, attack: 0.02, reverb: 0.45 });
  }

  public playSuperHorn() {
    this.playSample('horn', 0.42, { reverb: 0.35 });
    this.playBrassNote(261.63, 0.48, 0.12);
    this.playBrassNote(329.63, 0.48, 0.105);
    this.playBrassNote(392.0, 0.48, 0.105);
  }

  public playBulletBill() {
    this.playSample('horn', 0.36, { rate: 0.82, reverb: 0.32 });
    this.playNoiseBurst(0.65, 0.13, 'lowpass', 2200, { freqEnd: 480, reverb: 0.42 });
    this.playSynthVoice(190, 0.55, 'sawtooth', 0.085, { slideTo: 520, cutoff: 1600, attack: 0.02 });
  }

  public playShieldBlock() {
    const played = this.playSample('shield_block', 0.38, { rate: 1.12, rateJitter: 0.07, reverb: 0.25 });
    if (!played) {
      this.playBellNote(1180, 0.14, 0.10);
      this.playSynthVoice(720, 0.12, 'triangle', 0.09, { slideTo: 340, cutoff: 2400 });
      this.playNoiseBurst(0.08, 0.07, 'bandpass', 2600, { q: 2.5 });
    }
  }

  public playSquish() {
    const played = this.playSample('squish', 0.42, { rate: 0.88, rateJitter: 0.06 });
    this.playSynthVoice(190, 0.24, 'triangle', 0.13, { slideTo: 48, cutoff: 620, attack: 0.004 });
    if (!played) {
      this.playNoiseBurst(0.14, 0.07, 'lowpass', 720, { freqEnd: 180 });
    }
  }

  public playHop() {
    const played = this.playSample('hop', 0.32, { rate: 1.05, rateJitter: 0.08 });
    if (!played) {
      this.playSynthVoice(165, 0.085, 'sine', 0.11, { slideTo: 370, cutoff: 1400, attack: 0.004 });
      this.playNoiseBurst(0.045, 0.04, 'bandpass', 1100, { freqEnd: 1900, q: 2.0 });
    }
  }

  public playCoin() {
    const played = this.playSample('coin', 0.32, { rate: 1.08, rateJitter: 0.05, reverb: 0.22 });
    // Iconic bright two-note coin sparkle layered over the real metallic coin clink!
    this.playBellNote(987.77, 0.10, played ? 0.055 : 0.095, 0);
    this.playBellNote(1318.51, 0.24, played ? 0.065 : 0.105, 0.065);
  }

  public playItemTick() {
    const played = this.playSample('item_tick', 0.28, { rate: 0.92 + Math.random() * 0.28 });
    if (!played) {
      const pitches = [587.33, 659.25, 783.99, 880.0, 987.77];
      const f = pitches[Math.floor(Math.random() * pitches.length)];
      this.playSynthVoice(f, 0.055, 'triangle', 0.06, { cutoff: 2200, attack: 0.003 });
    }
  }

  public playItemReady() {
    const played = this.playSample('item_ready', 0.32, { reverb: 0.22 });
    if (!played) {
      this.playBellNote(659.25, 0.14, 0.085, 0);
      this.playBellNote(987.77, 0.18, 0.09, 0.055);
      this.playBellNote(1318.51, 0.26, 0.095, 0.11);
    }
  }

  public playShellThrow() {
    const played = this.playSample('shell_throw', 0.36, { rateJitter: 0.08 });
    if (!played) {
      this.playSynthVoice(280, 0.11, 'triangle', 0.11, { slideTo: 110, cutoff: 1200, attack: 0.003 });
      this.playNoiseBurst(0.14, 0.085, 'bandpass', 1600, { freqEnd: 460, q: 1.8 });
    }
  }

  public playHit() {
    // CC0 cinematic slam impact layered with tight sub-punch!
    const played = this.playSample('hit', 0.44, { rateJitter: 0.07, reverb: 0.28 });
    this.playSynthVoice(145, 0.30, 'sine', 0.18, { slideTo: 28, cutoff: 300, attack: 0.002 });
    if (!played) {
      this.playNoiseBurst(0.16, 0.18, 'bandpass', 1850, { freqEnd: 380, q: 1.6, reverb: 0.35 });
      this.playNoiseBurst(0.34, 0.14, 'lowpass', 1200, { freqEnd: 150, delay: 0.02, reverb: 0.45 });
      this.playSynthVoice(260, 0.16, 'sawtooth', 0.09, { slideTo: 58, cutoff: 820, attack: 0.003 });
    }
  }

  public playSlip() {
    const played = this.playSample('slip', 0.36, { rateJitter: 0.06, reverb: 0.22 });
    if (!played) {
      this.playSynthVoice(920, 0.28, 'sine', 0.10, { slideTo: 240, cutoff: 3000, attack: 0.006, reverb: 0.3 });
      this.playSynthVoice(1380, 0.20, 'triangle', 0.04, { slideTo: 360, cutoff: 3000, attack: 0.006 });
    }
  }

  public playSplash() {
    const played = this.playSample('splash', 0.30, { rate: 1.05, rateJitter: 0.1, reverb: 0.22 });
    if (!played) {
      this.playNoiseBurst(0.22, 0.09, 'bandpass', 1600, { freqEnd: 3400, q: 1.2, reverb: 0.3 });
    }
  }

  public playLightning() {
    const played = this.playSample('lightning', 0.46, { reverb: 0.4 });
    this.playSynthVoice(180, 0.52, 'sine', 0.16, { slideTo: 36, cutoff: 260, attack: 0.005 });
    if (!played) {
      this.playNoiseBurst(0.14, 0.16, 'highpass', 2400, { reverb: 0.5 });
      this.playNoiseBurst(0.75, 0.16, 'lowpass', 950, { freqEnd: 120, delay: 0.06, reverb: 0.65 });
    }
  }

  public playLap(isFinal: boolean) {
    const notes = isFinal
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      const delay = idx * 0.085;
      const dur = idx === notes.length - 1 ? 0.42 : 0.14;
      this.playBrassNote(n, dur, 0.095, delay);
      this.playBellNote(n * 2, dur * 0.85, 0.055, delay);
    });
  }

  public playFinish() {
    // Celebratory brass & bell fanfare layered over genuine CC0 crowd applause!
    const played = this.playSample('finish_crowd', 0.34, { reverb: 0.35 });
    if (!played) {
      this.playNoiseBurst(1.65, 0.07, 'bandpass', 720, { freqEnd: 1680, q: 0.75, attack: 0.22, reverb: 0.72 });
      this.playNoiseBurst(1.5, 0.045, 'bandpass', 1400, { freqEnd: 2400, q: 1.1, attack: 0.3, reverb: 0.68, delay: 0.08 });
    }

    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      const delay = idx * 0.11;
      const isLast = idx === notes.length - 1;
      const dur = isLast ? 0.65 : 0.15;
      this.playBrassNote(n, dur, 0.105, delay);
      this.playBellNote(n * 2, dur * 0.9, 0.065, delay);
      if (isLast) {
        this.playBrassNote(659.25, 0.65, 0.085, delay);
        this.playBrassNote(783.99, 0.65, 0.085, delay);
      }
    });
  }

  public playUltimate(voicePitch = 1.0) {
    this.playSample('boost', 0.42, { rate: 0.92, reverb: 0.42 });
    this.playBrassNote(261.63, 0.22, 0.11, 0);
    this.playBrassNote(392.0, 0.26, 0.12, 0.07);
    this.playBrassNote(523.25, 0.48, 0.13, 0.14);
    this.playBellNote(1046.5, 0.44, 0.09, 0.16);
    this.playCharacterBark(voicePitch, 'cheer');
  }

  public playGliderOpen() {
    this.playNoiseBurst(0.24, 0.11, 'bandpass', 950, { freqEnd: 2800, q: 1.4, reverb: 0.32 });
    this.playSynthVoice(330, 0.28, 'triangle', 0.08, { slideTo: 740, cutoff: 2600, attack: 0.015, reverb: 0.35 });
  }

  public playSkyRing() {
    this.playSample('coin', 0.28, { rate: 1.24, reverb: 0.32 });
    this.playBellNote(880.0, 0.14, 0.09, 0);
    this.playBellNote(1174.66, 0.16, 0.095, 0.055);
    this.playBellNote(1567.98, 0.28, 0.105, 0.11);
  }

  public playSeatSwap() {
    this.playSample('hop', 0.34, { rate: 1.22 });
    this.playSynthVoice(440, 0.14, 'triangle', 0.09, { slideTo: 880, cutoff: 2600, attack: 0.006 });
    this.playBellNote(987.77, 0.15, 0.075, 0.06);
  }

  public playMutationSiren() {
    this.playSample('horn', 0.36, { rate: 0.9, reverb: 0.45 });
    this.playSynthVoice(480, 0.32, 'sawtooth', 0.085, { slideTo: 920, cutoff: 2400, attack: 0.02, reverb: 0.45 });
    this.playSynthVoice(920, 0.36, 'sawtooth', 0.085, { slideTo: 460, cutoff: 2400, attack: 0.02, delay: 0.32, reverb: 0.45 });
  }

  public playShutter() {
    this.playNoiseBurst(0.045, 0.14, 'highpass', 2400, { reverb: 0.18 });
    this.playNoiseBurst(0.055, 0.11, 'bandpass', 1400, { delay: 0.055, q: 2.0 });
    this.playBellNote(1318.51, 0.18, 0.07, 0.08);
  }

  public playMutatorRoll() {
    this.playBellNote(523.25, 0.11, 0.08, 0);
    this.playBellNote(659.25, 0.11, 0.085, 0.07);
    this.playBellNote(783.99, 0.12, 0.09, 0.14);
    this.playBellNote(1046.5, 0.32, 0.11, 0.21);
  }

  public playBalloonPop() {
    this.playNoiseBurst(0.065, 0.24, 'bandpass', 1800, { freqEnd: 420, q: 1.4, attack: 0.002, reverb: 0.25 });
    this.playSynthVoice(520, 0.08, 'triangle', 0.16, { slideTo: 110, cutoff: 2600, attack: 0.002 });
  }

  public playAntiGravEnter() {
    this.playSynthVoice(220, 0.34, 'sine', 0.11, { slideTo: 660, cutoff: 3200, attack: 0.02, reverb: 0.45 });
    this.playSynthVoice(330, 0.28, 'triangle', 0.075, { slideTo: 880, cutoff: 3600, attack: 0.015, delay: 0.04, reverb: 0.4 });
  }

  public playSpinBoost() {
    this.playSample('boost', 0.36, { rate: 1.18, reverb: 0.35 });
    this.playBellNote(783.99, 0.12, 0.085, 0);
    this.playBellNote(1046.5, 0.15, 0.095, 0.045);
    this.playBellNote(1567.98, 0.26, 0.10, 0.09);
    this.playSynthVoice(360, 0.26, 'sawtooth', 0.08, { slideTo: 1120, cutoff: 3400, attack: 0.008, reverb: 0.3 });
  }

  public playShortcut() {
    this.playSample('boost', 0.34, { rate: 1.12, reverb: 0.3 });
    this.playBrassNote(523.25, 0.14, 0.085, 0);
    this.playBrassNote(659.25, 0.14, 0.09, 0.065);
    this.playBellNote(1046.5, 0.28, 0.105, 0.12);
    this.playBellNote(1318.51, 0.30, 0.095, 0.17);
  }

  public playWallScrape() {
    this.playNoiseBurst(0.11, 0.095, 'bandpass', 3200, { freqEnd: 1650, q: 3.4, attack: 0.004, reverb: 0.18 });
    this.playSynthVoice(1420, 0.07, 'sawtooth', 0.032, { slideTo: 860, cutoff: 3200, attack: 0.003 });
  }

  /** Plays a hilarious character-specific kart horn when pressing H / L3! */
  public playCharacterHorn(racerId: string) {
    this.unlock();
    switch (racerId) {
      case 'barb':
        // HOA Megaphone dual-tone squawk!
        this.playSynthVoice(620, 0.14, 'sawtooth', 0.11, { slideTo: 780, cutoff: 2200, attack: 0.005 });
        this.playSynthVoice(840, 0.22, 'sawtooth', 0.11, { slideTo: 690, cutoff: 2400, attack: 0.005, delay: 0.14 });
        break;
      case 'gary':
        // 2-stroke riding lawnmower rev-rev!
        this.playSynthVoice(92, 0.15, 'sawtooth', 0.13, { slideTo: 175, cutoff: 900, attack: 0.01 });
        this.playSynthVoice(110, 0.20, 'sawtooth', 0.14, { slideTo: 225, cutoff: 1200, attack: 0.01, delay: 0.16 });
        break;
      case 'brenda':
        // Espresso steam wand hiss + barista bell ding!
        this.playNoiseBurst(0.24, 0.13, 'highpass', 3200, { freqEnd: 5200, attack: 0.01, reverb: 0.22 });
        this.playBellNote(1760, 0.28, 0.10, 0.18);
        break;
      case 'rick':
        // Metallic BBQ double tong clack-clack!
        this.playNoiseBurst(0.04, 0.18, 'bandpass', 2800, { q: 4.5, attack: 0.001 });
        this.playBellNote(1280, 0.08, 0.09, 0);
        this.playNoiseBurst(0.04, 0.18, 'bandpass', 2950, { q: 4.5, attack: 0.001, delay: 0.11 });
        this.playBellNote(1360, 0.09, 0.10, 0.11);
        break;
      case 'linda':
        // Grocery barcode scanner double-beep!
        this.playSynthVoice(2100, 0.085, 'square', 0.08, { cutoff: 4200, attack: 0.002 });
        this.playSynthVoice(2100, 0.085, 'square', 0.08, { cutoff: 4200, attack: 0.002, delay: 0.12 });
        break;
      case 'vern':
        // Classic Italian convertible la-cucaracha dual airhorn!
        this.playBrassNote(523.25, 0.13, 0.10, 0);
        this.playBrassNote(659.25, 0.13, 0.10, 0.10);
        this.playBrassNote(783.99, 0.26, 0.11, 0.20);
        break;
      case 'debra':
        // 190 BPM Zumba gym whistle blast!
        this.playSynthVoice(2680, 0.26, 'sine', 0.10, { slideTo: 2820, cutoff: 6000, attack: 0.008 });
        this.playSynthVoice(2740, 0.26, 'triangle', 0.06, { slideTo: 2620, cutoff: 6000, attack: 0.008 });
        break;
      default:
        // Carl: Retro desktop calculator / spreadsheet confirmation chime!
        this.playSynthVoice(1046.5, 0.06, 'square', 0.075, { cutoff: 3200, attack: 0.002 });
        this.playSynthVoice(1318.5, 0.06, 'square', 0.075, { cutoff: 3200, attack: 0.002, delay: 0.07 });
        this.playSynthVoice(1567.98, 0.12, 'square', 0.085, { cutoff: 3200, attack: 0.002, delay: 0.14 });
        break;
    }
  }
}
