// Procedural tabletop card-foley + Warm Casino Lounge Jazz engine via Web Audio API
// Zero external asset failures, seamless loop, independent SFX & Music controls.

interface LoungeChord {
  bass: number[];   // 4-beat walking upright bass notes (MIDI)
  voicing: number[]; // Rhodes jazz chord voicing (MIDI)
  melody?: number;  // Occasional soft lounge bell note (MIDI)
}

// Classic warm late-night casino jazz progression in F Major (8 bars, ~74 BPM)
const LOUNGE_PROGRESSION: LoungeChord[] = [
  { bass: [41, 45, 48, 52], voicing: [53, 57, 60, 64, 67], melody: 72 }, // Fmaj9
  { bass: [38, 41, 45, 48], voicing: [50, 53, 57, 60, 64] },              // Dm9
  { bass: [43, 46, 50, 49], voicing: [55, 58, 62, 65, 69], melody: 74 }, // Gm9
  { bass: [48, 46, 45, 43], voicing: [52, 58, 62, 69] },                  // C13
  { bass: [45, 48, 52, 50], voicing: [57, 60, 64, 67, 71], melody: 76 }, // Am9
  { bass: [38, 42, 45, 48], voicing: [54, 60, 64, 69] },                  // D9
  { bass: [43, 46, 50, 53], voicing: [55, 58, 62, 65, 69], melody: 72 }, // Gm9
  { bass: [48, 43, 46, 40], voicing: [52, 58, 62, 67] },                  // C9 turnaround
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public enabled = true;

  // Lounge music state
  public musicEnabled = true;
  private musicMaster: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicRunning = false;
  private nextBeatTime = 0;
  private beatIndex = 0; // 0..31 (8 bars * 4 beats)

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const len = Math.floor(this.ctx.sampleRate * 1.2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  private ensureSfx(): AudioContext | null {
    if (!this.enabled) return null;
    return this.ensureContext();
  }

  // =========================================================================
  // WARM CASINO LOUNGE JAZZ BACKGROUND MUSIC
  // =========================================================================

  /** Call on first user click or when toggling music ON */
  startLoungeMusic() {
    if (!this.musicEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.musicMaster) {
      this.musicMaster = ctx.createGain();
      this.musicMaster.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.musicMaster.connect(ctx.destination);
    }

    // Smooth warm fade-in
    const now = ctx.currentTime;
    this.musicMaster.gain.cancelScheduledValues(now);
    this.musicMaster.gain.setValueAtTime(Math.max(0.0001, this.musicMaster.gain.value), now);
    this.musicMaster.gain.linearRampToValueAtTime(0.32, now + 1.4);

    if (this.musicRunning) return;
    this.musicRunning = true;
    this.nextBeatTime = ctx.currentTime + 0.08;

    const scheduleAheadSec = 0.25;
    const bpm = 74;
    const beatDur = 60 / bpm;

    const tick = () => {
      if (!this.musicRunning || !this.ctx || !this.musicMaster) return;
      while (this.nextBeatTime < this.ctx.currentTime + scheduleAheadSec) {
        this.scheduleLoungeBeat(this.ctx, this.musicMaster, this.beatIndex, this.nextBeatTime, beatDur);
        this.nextBeatTime += beatDur;
        this.beatIndex = (this.beatIndex + 1) % (LOUNGE_PROGRESSION.length * 4);
      }
    };

    tick();
    this.musicTimer = window.setInterval(tick, 90);
  }

  stopLoungeMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicRunning = false;
    if (this.ctx && this.musicMaster) {
      const now = this.ctx.currentTime;
      this.musicMaster.gain.cancelScheduledValues(now);
      this.musicMaster.gain.setValueAtTime(Math.max(0.0001, this.musicMaster.gain.value), now);
      this.musicMaster.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    }
  }

  setMusicEnabled(on: boolean) {
    this.musicEnabled = on;
    if (on) {
      this.startLoungeMusic();
    } else {
      this.stopLoungeMusic();
    }
  }

  private scheduleLoungeBeat(
    ctx: AudioContext,
    dest: AudioNode,
    globalBeat: number,
    time: number,
    beatDur: number
  ) {
    const barIdx = Math.floor(globalBeat / 4);
    const beatInBar = globalBeat % 4;
    const chord = LOUNGE_PROGRESSION[barIdx];

    // 1. Warm Acoustic Upright Walking Bass on every quarter note
    const bassMidi = chord.bass[beatInBar];
    this.playUprightBassNote(ctx, dest, midiToFreq(bassMidi), time, beatDur * 0.92);

    // 2. Soft Fender Rhodes Chord Comping on Beat 1 and gentle syncopation on the swung "and" of 2
    if (beatInBar === 0) {
      this.playRhodesChord(ctx, dest, chord.voicing, time, beatDur * 2.6, 0.085);
    } else if (beatInBar === 2) {
      // Softly re-voice chord on beat 3 (slightly quieter for breathing space)
      this.playRhodesChord(ctx, dest, chord.voicing.slice(0, 4), time + beatDur * 0.64, beatDur * 1.45, 0.048);
    }

    // 3. Occasional delicate high lounge bell note on Beat 3 of selected bars
    if (beatInBar === 2 && chord.melody) {
      this.playLoungeBell(ctx, dest, midiToFreq(chord.melody), time + beatDur * 0.12, beatDur * 2.0);
    }

    // 4. Silky Jazz Brush Swing Rhythm (beats 1..4 + swung skip note on 2 & 4)
    if (beatInBar === 0 || beatInBar === 2) {
      this.playJazzBrush(ctx, dest, time, 0.055, 0.022, 4800);
    } else {
      // Accentuated soft brush chick on 2 & 4 + swung skip note
      this.playJazzBrush(ctx, dest, time, 0.075, 0.036, 5600);
      this.playJazzBrush(ctx, dest, time + beatDur * 0.66, 0.045, 0.018, 6200);
    }
  }

  private playRhodesChord(
    ctx: AudioContext,
    dest: AudioNode,
    midis: number[],
    startTime: number,
    duration: number,
    volume: number
  ) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1050, startTime);
    filter.Q.value = 0.6;
    filter.connect(dest);

    const perVoice = volume / Math.max(1, midis.length);

    midis.forEach((m, idx) => {
      // Gentle pianist roll across keys (22ms stagger)
      const t = startTime + idx * 0.022;
      const freq = midiToFreq(m);

      const osc1 = ctx.createOscillator();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, t);

      // Subtle warm bell overtone
      const osc2 = ctx.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 2, t);

      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.0001, t);
      g1.gain.linearRampToValueAtTime(perVoice, t + 0.032);
      g1.gain.exponentialRampToValueAtTime(perVoice * 0.45, t + duration * 0.45);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.linearRampToValueAtTime(perVoice * 0.14, t + 0.015);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.45, duration * 0.4));

      osc1.connect(g1).connect(filter);
      osc2.connect(g2).connect(filter);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + duration + 0.04);
      osc2.stop(t + duration + 0.04);
    });
  }

  private playUprightBassNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    startTime: number,
    duration: number
  ) {
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(340, startTime);
    filter.frequency.exponentialRampToValueAtTime(140, startTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.16, startTime + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter).connect(gain).connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private playLoungeBell(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    startTime: number,
    duration: number
  ) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.028, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain).connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private playJazzBrush(
    ctx: AudioContext,
    dest: AudioNode,
    startTime: number,
    duration: number,
    peakGain: number,
    centerFreq: number
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(centerFreq, startTime);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter).connect(gain).connect(dest);
    const maxOff = Math.max(0, this.noiseBuffer.duration - duration - 0.05);
    src.start(startTime, Math.random() * maxOff, duration + 0.02);
  }

  // =========================================================================
  // TABLETOP CARD FOLEY SOUND EFFECTS
  // =========================================================================

  private triggerNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    attack = 0.003
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter).connect(gain).connect(ctx.destination);
    const maxOffset = Math.max(0, this.noiseBuffer.duration - duration - 0.05);
    src.start(startTime, Math.random() * maxOffset, duration + 0.02);
  }

  private triggerTableThump(
    ctx: AudioContext,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    peakGain: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain).connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  /** Authentic riffle shuffle + deck square-up tap */
  playCardShuffle() {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const flickCount = 15;

    for (let i = 0; i < flickCount; i++) {
      const t = now + i * 0.022 + Math.sin(i * 0.4) * 0.004;
      const pitch = 2100 + ((i * 193) % 950);
      this.triggerNoiseBurst(ctx, t, 0.026, "bandpass", pitch, pitch * 0.65, 2.2, 0.14, 0.002);
    }

    const tapTime = now + flickCount * 0.022 + 0.06;
    this.triggerTableThump(ctx, tapTime, 125, 52, 0.075, 0.16);
    this.triggerNoiseBurst(ctx, tapTime, 0.045, "lowpass", 950, 350, 0.9, 0.12, 0.003);
  }

  /** Crisp card slap onto padded baize felt */
  playCardSnap() {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.triggerNoiseBurst(ctx, now, 0.045, "bandpass", 1100, 1800, 1.1, 0.09, 0.006);
    this.triggerNoiseBurst(ctx, now + 0.018, 0.042, "bandpass", 2500, 1100, 1.8, 0.25, 0.002);
    this.triggerTableThump(ctx, now + 0.018, 130, 56, 0.065, 0.18);
  }

  /** Stiff cardstock flick when cards flip face-up */
  playCardFlip() {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.024, 0.046].forEach((offset, idx) => {
      const f = 1900 + idx * 280;
      this.triggerNoiseBurst(ctx, now + offset, 0.055, "bandpass", f, f * 1.45, 1.6, 0.16, 0.004);
    });
  }

  /** Multi-card sweep across baize cloth into winner's vault */
  playCardSweep(isHuman = true) {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.065, 0.125].forEach((offset, i) => {
      this.triggerNoiseBurst(
        ctx,
        now + offset,
        0.13,
        "bandpass",
        850 + i * 160,
        1750 + i * 140,
        1.15,
        0.13,
        0.018
      );
    });

    const pat = now + 0.22;
    this.triggerTableThump(ctx, pat, 118, 50, 0.07, 0.17);
    this.triggerNoiseBurst(ctx, pat, 0.038, "bandpass", 1800, 900, 1.5, 0.15, 0.002);

    if (isHuman) {
      const accent = now + 0.23;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, accent);
      g.gain.setValueAtTime(0.0001, accent);
      g.gain.linearRampToValueAtTime(0.042, accent + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, accent + 0.22);
      osc.connect(g).connect(ctx.destination);
      osc.start(accent);
      osc.stop(accent + 0.24);
    }
  }

  /** Subtle paper edge brush when hovering cards */
  playCardHover() {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.triggerNoiseBurst(ctx, now, 0.025, "highpass", 2800, 2200, 1.0, 0.032, 0.003);
  }

  /** Mechanical brass detent click for stat compass */
  playCompassTick() {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.triggerNoiseBurst(ctx, now, 0.018, "bandpass", 3400, 1900, 4.5, 0.16, 0.001);
    this.triggerTableThump(ctx, now, 240, 110, 0.025, 0.07);
  }

  /** Metallic brass coin flip & clink for Stat Swap */
  playSwapCoin() {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;

    [2680, 4120, 5890].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055 / (i + 1), now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26 - i * 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    });

    this.triggerNoiseBurst(ctx, now + 0.075, 0.022, "bandpass", 3200, 2100, 3.0, 0.1, 0.001);
    this.triggerTableThump(ctx, now + 0.075, 190, 90, 0.03, 0.08);
  }


  /** Heavy clay casino chip clack onto baize felt for 2x Double Down */
  playDoubleChip() {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Two crisp ceramic/clay chip clicks
    [0, 0.055].forEach((offset, i) => {
      const f = 3100 + i * 380;
      this.triggerNoiseBurst(ctx, now + offset, 0.024, "bandpass", f, f * 0.72, 4.2, 0.22, 0.001);
      this.triggerTableThump(ctx, now + offset, 210 - i * 25, 85, 0.045, 0.14);
    });
  }

  /** Heavy double card slap + wooden knock for WAR */
  playWarSlam() {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.09].forEach((offset, i) => {
      this.triggerTableThump(ctx, now + offset, 110 - i * 12, 38, 0.14, 0.28);
      this.triggerNoiseBurst(ctx, now + offset, 0.055, "bandpass", 1700, 650, 1.3, 0.24, 0.002);
    });
  }

  /** Soft card gather + warm chord for Set / Match end */
  playSetOrMatchEnd(isHumanWinner: boolean) {
    const ctx = this.ensureSfx();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (let i = 0; i < 6; i++) {
      this.triggerNoiseBurst(ctx, now + i * 0.028, 0.028, "bandpass", 2000 + i * 140, 1200, 1.8, 0.1, 0.002);
    }

    const freqs = isHumanWinner ? [392.0, 493.88, 587.33] : [329.63, 293.66];
    freqs.forEach((f, i) => {
      const t = now + 0.12 + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.052, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }
}

export const sfx = new SoundEngine();
