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
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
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

  public unlock() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupMasterBus();
      this.setupEngineSynth();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public isUnlocked(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  public setMusicVolume(vol: number) {
    this.musicVol = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVol, this.ctx.currentTime, 0.04);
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
      } else if (this.bgmTheme === 'bowsers_castle') {
        this.playSynthVoice(leadFreq, themeData.decay * 1.15, 'sawtooth', 0.032, { cutoff: 1450, attack: 0.01, reverb: 0.45, delay, bus: 'music' });
        this.playSynthVoice(leadFreq * 1.498, themeData.decay * 0.9, 'sawtooth', 0.018, { cutoff: 1200, attack: 0.012, reverb: 0.4, delay, bus: 'music' });
      } else {
        this.playSynthVoice(leadFreq, themeData.decay, 'sawtooth', 0.034, { cutoff: 2900, attack: 0.008, detune: -5, reverb: 0.45, delay, bus: 'music' });
        this.playBellNote(leadFreq * 2, 0.11, 0.014, delay, 'music');
      }
    }

    // 2. Rhythmic Rhodes / chord stabs on off-beat accents
    if (!this.starMode && harmFreq > 0 && step % 2 === 0) {
      this.playSynthVoice(harmFreq, 0.22, 'triangle', 0.022, { cutoff: 1650, attack: 0.014, reverb: 0.3, delay, bus: 'music' });
      this.playSynthVoice(harmFreq * 1.25, 0.18, 'sine', 0.014, { cutoff: 1800, attack: 0.016, reverb: 0.25, delay, bus: 'music' });
    }

    // 3. Funky slap-bassline
    if (step % 2 === 0) {
      this.playSynthVoice(bassFreq, 0.18, 'triangle', 0.072, { cutoff: 540, attack: 0.005, delay, bus: 'music' });
      this.playSynthVoice(bassFreq * 2, 0.09, 'sawtooth', 0.018, { cutoff: 950, attack: 0.004, delay, bus: 'music' });
    } else if (step % 4 === 3) {
      this.playSynthVoice(bassFreq * 2, 0.08, 'triangle', 0.028, { cutoff: 820, attack: 0.004, delay, bus: 'music' });
    }

    // 4. Tight studio drum kit
    const beat = step % 8;
    const barEnd = step % 32 >= 28;
    if (beat === 0 || beat === 4) {
      this.playSynthVoice(130, 0.09, 'sine', 0.082, { slideTo: 42, cutoff: 260, attack: 0.003, delay, bus: 'music' });
    } else if (beat === 2 || beat === 6 || (barEnd && beat === 7)) {
      this.playSynthVoice(185, 0.05, 'triangle', 0.036, { slideTo: 95, cutoff: 650, attack: 0.002, delay, bus: 'music' });
      this.playNoiseBurst(0.072, 0.032, 'bandpass', 2100, { q: 1.3, reverb: 0.18, delay, bus: 'music' });
    } else {
      const openHat = beat === 7;
      this.playNoiseBurst(openHat ? 0.075 : 0.026, openHat ? 0.016 : 0.012, 'highpass', 6800, { delay, bus: 'music' });
    }
  }

  // ==================== PUNCHY, ICONIC MARIO KART SOUND EFFECTS ====================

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
      this.playBrassNote(523.25, 0.46, 0.105);
      this.playBrassNote(659.25, 0.46, 0.095);
      this.playBrassNote(783.99, 0.48, 0.105);
      this.playBellNote(1046.5, 0.54, 0.115);
      this.playNoiseBurst(0.32, 0.075, 'bandpass', 620, { freqEnd: 2600, q: 1.4, reverb: 0.35 });
      this.playNoiseBurst(0.75, 0.045, 'bandpass', 1100, { freqEnd: 1650, q: 0.9, reverb: 0.65, delay: 0.05 });
    } else {
      this.playBellNote(440, 0.22, 0.10);
      this.playSynthVoice(220, 0.20, 'triangle', 0.075, { cutoff: 900, attack: 0.008 });
    }
  }

  public playBoost() {
    // Punchy sub-bass thump + sweeping jet-whoosh + blowoff-valve hiss + harmonic surge
    this.playSynthVoice(142, 0.19, 'sine', 0.155, { slideTo: 48, cutoff: 310, attack: 0.003 });
    this.playNoiseBurst(0.42, 0.125, 'bandpass', 380, { freqEnd: 3900, q: 2.1, reverb: 0.38 });
    this.playNoiseBurst(0.16, 0.052, 'highpass', 4600, { delay: 0.26, reverb: 0.25 });
    this.playSynthVoice(330, 0.32, 'sawtooth', 0.072, { slideTo: 660, cutoff: 2300, attack: 0.012, reverb: 0.3 });
    this.playSynthVoice(495, 0.32, 'triangle', 0.062, { slideTo: 990, cutoff: 2900, attack: 0.012, reverb: 0.35 });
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
    this.playNoiseBurst(0.42, 0.095, 'bandpass', 500, { freqEnd: 2800, q: 2.2, reverb: 0.4 });
    this.playSynthVoice(392, 0.36, 'sine', 0.075, { slideTo: 784, cutoff: 3000, attack: 0.02, reverb: 0.45 });
  }

  public playSuperHorn() {
    this.playSynthVoice(110, 0.48, 'sine', 0.18, { slideTo: 48, cutoff: 260, attack: 0.004 });
    this.playBrassNote(261.63, 0.48, 0.13);
    this.playBrassNote(329.63, 0.48, 0.11);
    this.playBrassNote(392.0, 0.48, 0.11);
    this.playNoiseBurst(0.35, 0.09, 'bandpass', 1400, { freqEnd: 420, q: 1.5, reverb: 0.5 });
  }

  public playBulletBill() {
    this.playSynthVoice(150, 0.55, 'sine', 0.18, { slideTo: 44, cutoff: 320, attack: 0.005 });
    this.playNoiseBurst(0.65, 0.15, 'lowpass', 2200, { freqEnd: 480, reverb: 0.45 });
    this.playSynthVoice(190, 0.55, 'sawtooth', 0.09, { slideTo: 520, cutoff: 1600, attack: 0.02 });
  }

  public playShieldBlock() {
    this.playBellNote(1180, 0.14, 0.10);
    this.playSynthVoice(720, 0.12, 'triangle', 0.09, { slideTo: 340, cutoff: 2400 });
    this.playNoiseBurst(0.08, 0.07, 'bandpass', 2600, { q: 2.5 });
  }

  public playSquish() {
    this.playSynthVoice(190, 0.24, 'triangle', 0.15, { slideTo: 48, cutoff: 620, attack: 0.004 });
    this.playNoiseBurst(0.14, 0.07, 'lowpass', 720, { freqEnd: 180 });
  }

  public playHop() {
    this.playSynthVoice(165, 0.085, 'sine', 0.11, { slideTo: 370, cutoff: 1400, attack: 0.004 });
    this.playNoiseBurst(0.045, 0.04, 'bandpass', 1100, { freqEnd: 1900, q: 2.0 });
  }

  public playCoin() {
    this.playBellNote(987.77, 0.11, 0.095, 0);
    this.playBellNote(1318.51, 0.28, 0.105, 0.068);
  }

  public playItemTick() {
    const pitches = [587.33, 659.25, 783.99, 880.0, 987.77];
    const f = pitches[Math.floor(Math.random() * pitches.length)];
    this.playSynthVoice(f, 0.055, 'triangle', 0.06, { cutoff: 2200, attack: 0.003 });
  }

  public playItemReady() {
    this.playBellNote(659.25, 0.14, 0.085, 0);
    this.playBellNote(987.77, 0.18, 0.09, 0.055);
    this.playBellNote(1318.51, 0.26, 0.095, 0.11);
  }

  public playShellThrow() {
    this.playSynthVoice(280, 0.11, 'triangle', 0.11, { slideTo: 110, cutoff: 1200, attack: 0.003 });
    this.playNoiseBurst(0.14, 0.085, 'bandpass', 1600, { freqEnd: 460, q: 1.8 });
  }

  public playHit() {
    // Layered physical impact: deep sub thump + sharp chassis crunch + debris rattle!
    this.playSynthVoice(145, 0.34, 'sine', 0.22, { slideTo: 28, cutoff: 300, attack: 0.002 });
    this.playNoiseBurst(0.16, 0.18, 'bandpass', 1850, { freqEnd: 380, q: 1.6, reverb: 0.35 });
    this.playNoiseBurst(0.34, 0.14, 'lowpass', 1200, { freqEnd: 150, delay: 0.02, reverb: 0.45 });
    this.playSynthVoice(260, 0.16, 'sawtooth', 0.09, { slideTo: 58, cutoff: 820, attack: 0.003 });
  }

  public playSlip() {
    this.playSynthVoice(920, 0.28, 'sine', 0.10, { slideTo: 240, cutoff: 3000, attack: 0.006, reverb: 0.3 });
    this.playSynthVoice(1380, 0.20, 'triangle', 0.04, { slideTo: 360, cutoff: 3000, attack: 0.006 });
  }

  public playLightning() {
    this.playNoiseBurst(0.14, 0.16, 'highpass', 2400, { reverb: 0.5 });
    this.playSynthVoice(180, 0.52, 'sine', 0.18, { slideTo: 36, cutoff: 260, attack: 0.005 });
    this.playNoiseBurst(0.75, 0.16, 'lowpass', 950, { freqEnd: 120, delay: 0.06, reverb: 0.65 });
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
    // Celebratory brass & bell fanfare layered over a warm stadium crowd roar swell!
    this.playNoiseBurst(1.65, 0.07, 'bandpass', 720, { freqEnd: 1680, q: 0.75, attack: 0.22, reverb: 0.72 });
    this.playNoiseBurst(1.5, 0.045, 'bandpass', 1400, { freqEnd: 2400, q: 1.1, attack: 0.3, reverb: 0.68, delay: 0.08 });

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
}
