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
  private reverbSend: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;

  // Multi-harmonic 2-cylinder kart engine + turbo whine + tire drift squeal
  private engSubOsc: OscillatorNode | null = null;
  private engMidOsc: OscillatorNode | null = null;
  private engLfo: OscillatorNode | null = null;
  private engFilter: BiquadFilterNode | null = null;
  private engGain: GainNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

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
    master.gain.value = 0.88;
    master.connect(comp);
    comp.connect(this.ctx.destination);
    this.masterGain = master;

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
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.88, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private setupEngineSynth() {
    if (!this.ctx || !this.masterGain || !this.noiseBuf) return;

    // Warm 2-cylinder kart engine: fundamental triangle + filtered throaty sawtooth + exhaust pulse LFO!
    const subOsc = this.ctx.createOscillator();
    subOsc.type = 'triangle';
    subOsc.frequency.value = 54;

    const midOsc = this.ctx.createOscillator();
    midOsc.type = 'sawtooth';
    midOsc.frequency.value = 108;

    const subMix = this.ctx.createGain();
    subMix.gain.value = 0.72;
    const midMix = this.ctx.createGain();
    midMix.gain.value = 0.38;

    const engFilter = this.ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 240;
    engFilter.Q.value = 2.4;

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
    subMix.connect(engFilter);
    midMix.connect(engFilter);
    engFilter.connect(pulseGain);
    pulseGain.connect(engGain);
    engGain.connect(this.masterGain);

    subOsc.start();
    midOsc.start();
    lfo.start();

    this.engSubOsc = subOsc;
    this.engMidOsc = midOsc;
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
    turboGain.connect(this.masterGain);
    turboOsc.start();
    this.turboOsc = turboOsc;
    this.turboGain = turboGain;

    // Realistic rubber tire drift screech (warm dual-band filtered noise)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    noise.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1480;
    bp.Q.value = 4.2;

    const sGain = this.ctx.createGain();
    sGain.gain.value = 0;

    noise.connect(bp);
    bp.connect(sGain);
    sGain.connect(this.masterGain);
    noise.start();
    this.screechFilter = bp;
    this.screechGain = sGain;
  }

  public updateEngine(speedRatio: number, isDrifting: boolean, isBoosting: boolean, active: boolean) {
    if (
      !this.ctx || !this.engSubOsc || !this.engMidOsc || !this.engLfo ||
      !this.engFilter || !this.engGain || !this.turboOsc || !this.turboGain ||
      !this.screechFilter || !this.screechGain
    ) return;

    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engGain.gain.setTargetAtTime(0, now, 0.08);
      this.turboGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const clamped = Math.max(0, Math.min(1.8, speedRatio));
    // Smooth simulated 3-gear automatic shift pitch curve so engine purrs rather than shrieks
    const gearMod = clamped < 0.55 ? clamped * 1.15 : clamped < 1.0 ? 0.45 + (clamped - 0.55) * 1.05 : 0.82 + (clamped - 1.0) * 0.52;
    const baseFreq = 46 + gearMod * 76 + (isBoosting ? 24 : 0);

    this.engSubOsc.frequency.setTargetAtTime(baseFreq, now, 0.055);
    this.engMidOsc.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.055);
    this.engLfo.frequency.setTargetAtTime(16 + clamped * 22, now, 0.07);
    this.engFilter.frequency.setTargetAtTime(190 + clamped * 440 + (isBoosting ? 360 : 0), now, 0.06);
    this.engGain.gain.setTargetAtTime(0.052 + clamped * 0.032, now, 0.06);

    // Subtle glossy turbo whine on boost
    this.turboOsc.frequency.setTargetAtTime(540 + clamped * 320, now, 0.07);
    this.turboGain.gain.setTargetAtTime(isBoosting ? 0.022 : 0, now, 0.06);

    // Tire screech swept by speed
    this.screechFilter.frequency.setTargetAtTime(1280 + clamped * 520, now, 0.05);
    this.screechGain.gain.setTargetAtTime(isDrifting && clamped > 0.35 ? 0.038 : 0, now, 0.045);
  }

  // ==================== LOW-LEVEL STUDIO SYNTH BUILDING BLOCKS ====================

  private playSynthVoice(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    opts?: { slideTo?: number; cutoff?: number; attack?: number; reverb?: number; detune?: number; delay?: number },
  ) {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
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
    g.connect(this.masterGain);
    let send: GainNode | null = null;
    if (opts?.reverb && this.reverbSend) {
      send = this.ctx.createGain();
      send.gain.value = opts.reverb;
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
    opts?: { freqEnd?: number; q?: number; attack?: number; reverb?: number; delay?: number },
  ) {
    if (!this.ctx || !this.masterGain || !this.noiseBuf || this.muted || this.ctx.state !== 'running') return;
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
    g.connect(this.masterGain);
    let send: GainNode | null = null;
    if (opts?.reverb && this.reverbSend) {
      send = this.ctx.createGain();
      send.gain.value = opts.reverb;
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

  private playBellNote(freq: number, dur: number, vol: number, delay = 0) {
    // Pure crystalline metallic chime (fundamental + shimmering 2x & 3x bell overtones)
    this.playSynthVoice(freq, dur, 'sine', vol, { cutoff: 6500, attack: 0.004, reverb: 0.55, delay });
    this.playSynthVoice(freq * 2.0, dur * 0.65, 'triangle', vol * 0.35, { cutoff: 7000, attack: 0.003, reverb: 0.45, delay });
    this.playSynthVoice(freq * 3.01, dur * 0.32, 'sine', vol * 0.14, { cutoff: 8000, attack: 0.002, delay });
  }

  private playBrassNote(freq: number, dur: number, vol: number, delay = 0) {
    // Warm detuned Nintendo-style stereo synth brass
    this.playSynthVoice(freq, dur, 'sawtooth', vol * 0.55, { cutoff: 1900, attack: 0.018, detune: -6, reverb: 0.4, delay });
    this.playSynthVoice(freq, dur, 'sawtooth', vol * 0.55, { cutoff: 2100, attack: 0.018, detune: 6, reverb: 0.4, delay });
    this.playSynthVoice(freq * 0.5, dur, 'triangle', vol * 0.4, { cutoff: 1200, attack: 0.012, delay });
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
        this.playBellNote(leadFreq, 0.14, 0.048, delay);
      } else if (this.bgmTheme === 'mario_circuit') {
        // Punchy Mario Kart big-band synth brass lead!
        this.playBrassNote(leadFreq, themeData.decay * 1.05, 0.036, delay);
      } else if (this.bgmTheme === 'koopa_beach') {
        // Bright tropical steel-pan marimba lead!
        this.playBellNote(leadFreq, 0.16, 0.044, delay);
      } else if (this.bgmTheme === 'bowsers_castle') {
        // Heavy gothic cathedral organ + power-fifth distortion!
        this.playSynthVoice(leadFreq, themeData.decay * 1.15, 'sawtooth', 0.032, { cutoff: 1450, attack: 0.01, reverb: 0.45, delay });
        this.playSynthVoice(leadFreq * 1.498, themeData.decay * 0.9, 'sawtooth', 0.018, { cutoff: 1200, attack: 0.012, reverb: 0.4, delay });
      } else {
        // Shimmering Rainbow Road eurobeat starlight synth + octave sparkle!
        this.playSynthVoice(leadFreq, themeData.decay, 'sawtooth', 0.034, { cutoff: 2900, attack: 0.008, detune: -5, reverb: 0.45, delay });
        this.playBellNote(leadFreq * 2, 0.11, 0.014, delay);
      }
    }

    // 2. Rhythmic Rhodes / chord stabs on off-beat accents
    if (!this.starMode && harmFreq > 0 && step % 2 === 0) {
      this.playSynthVoice(harmFreq, 0.22, 'triangle', 0.022, { cutoff: 1650, attack: 0.014, reverb: 0.3, delay });
      this.playSynthVoice(harmFreq * 1.25, 0.18, 'sine', 0.014, { cutoff: 1800, attack: 0.016, reverb: 0.25, delay });
    }

    // 3. Funky slap-bassline (root on downbeat + playful octave pop on offbeat)
    if (step % 2 === 0) {
      this.playSynthVoice(bassFreq, 0.18, 'triangle', 0.072, { cutoff: 540, attack: 0.005, delay });
      this.playSynthVoice(bassFreq * 2, 0.09, 'sawtooth', 0.018, { cutoff: 950, attack: 0.004, delay });
    } else if (step % 4 === 3) {
      this.playSynthVoice(bassFreq * 2, 0.08, 'triangle', 0.028, { cutoff: 820, attack: 0.004, delay });
    }

    // 4. Tight studio drum kit with snare body & bar-end open hi-hat fill!
    const beat = step % 8;
    const barEnd = step % 32 >= 28;
    if (beat === 0 || beat === 4) {
      this.playSynthVoice(130, 0.09, 'sine', 0.082, { slideTo: 42, cutoff: 260, attack: 0.003, delay });
    } else if (beat === 2 || beat === 6 || (barEnd && beat === 7)) {
      this.playSynthVoice(185, 0.05, 'triangle', 0.036, { slideTo: 95, cutoff: 650, attack: 0.002, delay });
      this.playNoiseBurst(0.072, 0.032, 'bandpass', 2100, { q: 1.3, reverb: 0.18, delay });
    } else {
      const openHat = beat === 7;
      this.playNoiseBurst(openHat ? 0.075 : 0.026, openHat ? 0.016 : 0.012, 'highpass', 6800, { delay });
    }
  }

  // ==================== PUNCHY, ICONIC MARIO KART SOUND EFFECTS ====================

  public playCharacterCheer(pitchScale = 1.0) {
    // Playful stylized "Woo-hoo!" two-syllable vocal-formant celebration chirp!
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const f1 = 440 * pitchScale;
    const f2 = 660 * pitchScale;
    this.playSynthVoice(f1, 0.12, 'triangle', 0.065, { slideTo: f1 * 1.28, cutoff: 1900, attack: 0.012, reverb: 0.35 });
    this.playSynthVoice(f2, 0.24, 'triangle', 0.075, { slideTo: f2 * 1.32, cutoff: 2400, attack: 0.015, reverb: 0.42, delay: 0.09 });
    this.playBellNote(f2 * 1.5, 0.2, 0.04, 0.09);
  }

  public playCountdown(go: boolean) {
    if (go) {
      // Triumphant GO! bright major chord fanfare + stadium crowd roar + turbo launch whoosh!
      this.playBrassNote(523.25, 0.46, 0.105);
      this.playBrassNote(659.25, 0.46, 0.095);
      this.playBrassNote(783.99, 0.48, 0.105);
      this.playBellNote(1046.5, 0.54, 0.115);
      this.playNoiseBurst(0.32, 0.075, 'bandpass', 620, { freqEnd: 2600, q: 1.4, reverb: 0.35 });
      this.playNoiseBurst(0.75, 0.045, 'bandpass', 1100, { freqEnd: 1650, q: 0.9, reverb: 0.65, delay: 0.05 });
    } else {
      // Clean warm resonant starting-light chime (3.. 2.. 1..)
      this.playBellNote(440, 0.22, 0.10);
      this.playSynthVoice(220, 0.20, 'triangle', 0.075, { cutoff: 900, attack: 0.008 });
    }
  }

  public playBoost() {
    // Punchy sub-bass thump + sweeping turbo jet whoosh + blowoff-valve hiss + rising power chord!
    this.playSynthVoice(135, 0.18, 'sine', 0.145, { slideTo: 52, cutoff: 300, attack: 0.004 });
    this.playNoiseBurst(0.38, 0.11, 'bandpass', 420, { freqEnd: 3600, q: 1.8, reverb: 0.35 });
    this.playNoiseBurst(0.14, 0.045, 'highpass', 4800, { delay: 0.28, reverb: 0.25 });
    this.playSynthVoice(330, 0.32, 'sawtooth', 0.075, { slideTo: 660, cutoff: 2300, attack: 0.012, reverb: 0.3 });
    this.playSynthVoice(495, 0.32, 'triangle', 0.065, { slideTo: 990, cutoff: 2900, attack: 0.012, reverb: 0.35 });
  }

  public playDriftTier(tier: number) {
    // Shimmering escalating mini-turbo spark chimes (Blue -> Orange -> Purple Ultra!)
    if (tier === 1) {
      this.playBellNote(659.25, 0.14, 0.08);
      this.playBellNote(880.0, 0.18, 0.09, 0.045);
    } else if (tier === 2) {
      this.playBellNote(783.99, 0.14, 0.085);
      this.playBellNote(1046.5, 0.20, 0.095, 0.045);
      this.playNoiseBurst(0.12, 0.042, 'highpass', 3400);
    } else {
      this.playBellNote(880.0, 0.14, 0.09);
      this.playBellNote(1174.66, 0.16, 0.095, 0.04);
      this.playBellNote(1567.98, 0.24, 0.105, 0.085);
      this.playNoiseBurst(0.16, 0.055, 'bandpass', 2800, { freqEnd: 5600 });
    }
  }

  public playTrick() {
    // Cheerful Mario Kart ramp trick flip chime + playful character cheer!
    this.playBellNote(587.33, 0.11, 0.085, 0);
    this.playBellNote(739.99, 0.11, 0.085, 0.05);
    this.playBellNote(880.0, 0.14, 0.09, 0.10);
    this.playBellNote(1174.66, 0.24, 0.10, 0.15);
    this.playCharacterCheer(1.08);
  }

  public playSlipstream() {
    // Airy wind-tunnel draft lock-in whoosh + shimmering harmonic lift!
    this.playNoiseBurst(0.42, 0.095, 'bandpass', 500, { freqEnd: 2800, q: 2.2, reverb: 0.4 });
    this.playSynthVoice(392, 0.36, 'sine', 0.075, { slideTo: 784, cutoff: 3000, attack: 0.02, reverb: 0.45 });
  }

  public playSuperHorn() {
    // Massive resonant Mario Kart stadium shockwave horn blast + bass boom!
    this.playSynthVoice(110, 0.48, 'sine', 0.18, { slideTo: 48, cutoff: 260, attack: 0.004 });
    this.playBrassNote(261.63, 0.48, 0.13);
    this.playBrassNote(329.63, 0.48, 0.11);
    this.playBrassNote(392.0, 0.48, 0.11);
    this.playNoiseBurst(0.35, 0.09, 'bandpass', 1400, { freqEnd: 420, q: 1.5, reverb: 0.5 });
  }

  public playBulletBill() {
    // Deep jet-turbine sonic boom ignition!
    this.playSynthVoice(150, 0.55, 'sine', 0.18, { slideTo: 44, cutoff: 320, attack: 0.005 });
    this.playNoiseBurst(0.65, 0.15, 'lowpass', 2200, { freqEnd: 480, reverb: 0.45 });
    this.playSynthVoice(190, 0.55, 'sawtooth', 0.09, { slideTo: 520, cutoff: 1600, attack: 0.02 });
  }

  public playShieldBlock() {
    // Crisp metallic shell-ricochet clank!
    this.playBellNote(1180, 0.14, 0.10);
    this.playSynthVoice(720, 0.12, 'triangle', 0.09, { slideTo: 340, cutoff: 2400 });
    this.playNoiseBurst(0.08, 0.07, 'bandpass', 2600, { q: 2.5 });
  }

  public playSquish() {
    // Comedic bassy rubber squish thump!
    this.playSynthVoice(190, 0.24, 'triangle', 0.15, { slideTo: 48, cutoff: 620, attack: 0.004 });
    this.playNoiseBurst(0.14, 0.07, 'lowpass', 720, { freqEnd: 180 });
  }

  public playHop() {
    // Tight springy pneumatic hop pop (feels super tactile!)
    this.playSynthVoice(165, 0.085, 'sine', 0.11, { slideTo: 370, cutoff: 1400, attack: 0.004 });
    this.playNoiseBurst(0.045, 0.04, 'bandpass', 1100, { freqEnd: 1900, q: 2.0 });
  }

  public playCoin() {
    // Iconic crystalline bright Mario Kart gold coin ding (B5 -> E6 bell shimmer!)
    this.playBellNote(987.77, 0.11, 0.095, 0);
    this.playBellNote(1318.51, 0.28, 0.105, 0.068);
  }

  public playItemTick() {
    // Clean woody marimba/roulette tick (snappy, zero harsh buzz!)
    const pitches = [587.33, 659.25, 783.99, 880.0, 987.77];
    const f = pitches[Math.floor(Math.random() * pitches.length)];
    this.playSynthVoice(f, 0.055, 'triangle', 0.06, { cutoff: 2200, attack: 0.003 });
  }

  public playItemReady() {
    // Joyful sparkling item lock-in chord!
    this.playBellNote(659.25, 0.14, 0.085, 0);
    this.playBellNote(987.77, 0.18, 0.09, 0.055);
    this.playBellNote(1318.51, 0.26, 0.095, 0.11);
  }

  public playShellThrow() {
    // Crisp percussive shell launch punch + aerodynamic whip!
    this.playSynthVoice(280, 0.11, 'triangle', 0.11, { slideTo: 110, cutoff: 1200, attack: 0.003 });
    this.playNoiseBurst(0.14, 0.085, 'bandpass', 1600, { freqEnd: 460, q: 1.8 });
  }

  public playHit() {
    // Cinematic impact boom + debris crunch!
    this.playSynthVoice(135, 0.34, 'sine', 0.20, { slideTo: 30, cutoff: 320, attack: 0.003 });
    this.playNoiseBurst(0.36, 0.16, 'lowpass', 1350, { freqEnd: 160, reverb: 0.45 });
    this.playSynthVoice(240, 0.18, 'sawtooth', 0.08, { slideTo: 65, cutoff: 800, attack: 0.004 });
  }

  public playSlip() {
    // Classic playful downward banana slip whistle!
    this.playSynthVoice(920, 0.28, 'sine', 0.10, { slideTo: 240, cutoff: 3000, attack: 0.006, reverb: 0.3 });
    this.playSynthVoice(1380, 0.20, 'triangle', 0.04, { slideTo: 360, cutoff: 3000, attack: 0.006 });
  }

  public playLightning() {
    // Authentic electric crackle snap + rolling deep thunderclap!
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
