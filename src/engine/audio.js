// Sintetizador procedural Web Audio API — Abyss Deck
// Inspirado no áudio tátil de Balatro: cliques mecânicos de ficha/carta com escala musical ascendente no combo!

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicEnabled = false;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 6;
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.86;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(val) {
    this.muted = Boolean(val);
    if (this.muted) this.stopMusicLoop();
    else if (this.musicEnabled) this.startMusicLoop();
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  setMusic(val) {
    this.musicEnabled = Boolean(val);
    if (this.musicEnabled && !this.muted) {
      this.ensure();
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
    return this.musicEnabled;
  }

  toggleMusic() {
    return this.setMusic(!this.musicEnabled);
  }

  startMusicLoop() {
    if (this.musicTimer) return;
    // Loop hipnótico dark-jazz / dark-fantasy em Ré menor (estilo chill Balatro contrastando com impactos!)
    const notes = [146.83, 220.0, 261.63, 329.63, 293.66, 220.0, 174.61, 164.81];
    const bass = [73.42, 73.42, 65.41, 65.41, 58.27, 58.27, 65.41, 82.41];
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.musicEnabled) return;
      const ctx = this.ensure();
      if (!ctx || ctx.state !== 'running') return;
      const idx = this.musicStep % notes.length;
      const f = notes[idx];
      this.tone(f, 0.85, 'triangle', 0.024, f * 0.996, 0);
      if (idx % 2 === 0) {
        const b = bass[idx];
        this.tone(b, 1.45, 'sine', 0.038, b, 0);
      }
      this.musicStep++;
    }, 580);
  }

  stopMusicLoop() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  tone(freq, dur = 0.12, type = 'triangle', gain = 0.12, slideTo = null, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur = 0.12, gain = 0.08, cutoff = 1200, delay = 0, filterType = 'bandpass') {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(cutoff, now);
    filter.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  // Balatro-style escalating chip & mult chimes!
  playChipTick(step = 0) {
    if (this.muted) return;
    const mult = Math.pow(1.075, Math.min(step, 14));
    this.noise(0.032, 0.09, 3400 * mult, 0, 'bandpass');
    this.tone(420 * mult, 0.085, 'triangle', 0.11, 560 * mult);
  }

  playMultHit(step = 0) {
    if (this.muted) return;
    const mult = Math.pow(1.09, Math.min(step, 14));
    this.tone(330 * mult, 0.14, 'sawtooth', 0.09, 660 * mult);
    this.tone(660 * mult, 0.18, 'triangle', 0.12, 990 * mult, 0.02);
    this.noise(0.06, 0.08, 2200, 0, 'bandpass');
  }

  play(kind, comboStep = 0) {
    if (this.muted) return;
    const pitchMult = Math.pow(1.07, Math.min(comboStep, 8));
    switch (kind) {
      case 'hover':
        this.noise(0.022, 0.04, 4200, 0, 'highpass');
        this.tone(820, 0.028, 'sine', 0.022, 980);
        break;
      case 'cardDraw':
        this.noise(0.065, 0.06, 3200, 0, 'highpass');
        this.tone(390, 0.055, 'triangle', 0.035, 620);
        break;
      case 'cardSnap':
        this.noise(0.045, 0.11, 2400);
        this.tone(260, 0.07, 'triangle', 0.09, 140);
        break;
      case 'mapStep':
        this.tone(310, 0.09, 'triangle', 0.09, 465);
        this.tone(465, 0.12, 'sine', 0.07, 620, 0.04);
        break;
      case 'click':
        this.tone(540, 0.045, 'triangle', 0.07, 740);
        break;
      case 'error':
        this.tone(175, 0.12, 'sawtooth', 0.07, 120);
        break;
      case 'gold':
        this.tone(1240, 0.08, 'sine', 0.08, 1320);
        this.tone(1680, 0.14, 'triangle', 0.08, 1740, 0.045);
        break;
      case 'potion':
        this.tone(480, 0.09, 'sine', 0.08, 720);
        this.tone(720, 0.11, 'sine', 0.08, 1080, 0.055);
        this.tone(1080, 0.18, 'triangle', 0.07, 1480, 0.11);
        break;
      case 'slash':
        this.noise(0.11, 0.14, 2800 * pitchMult);
        this.tone(580 * pitchMult, 0.1, 'sawtooth', 0.09, 130);
        this.tone(130, 0.09, 'sine', 0.12, 50);
        break;
      case 'fire':
        this.noise(0.25, 0.16, 480, 0, 'lowpass');
        this.tone(240 * pitchMult, 0.22, 'sawtooth', 0.1, 75);
        this.tone(105, 0.2, 'sine', 0.13, 46);
        break;
      case 'ice':
        this.tone(1320 * pitchMult, 0.15, 'sine', 0.08, 740);
        this.tone(1920 * pitchMult, 0.17, 'triangle', 0.07, 1060, 0.028);
        this.noise(0.1, 0.08, 5400, 0.02, 'highpass');
        break;
      case 'lightning':
        this.noise(0.19, 0.17, 3800);
        this.tone(980 * pitchMult, 0.07, 'square', 0.08, 190);
        this.tone(620 * pitchMult, 0.1, 'sawtooth', 0.07, 110, 0.05);
        this.tone(115, 0.19, 'sine', 0.14, 44, 0.03);
        break;
      case 'arcane':
        this.tone(440 * pitchMult, 0.22, 'sine', 0.09, 880 * pitchMult);
        this.tone(660 * pitchMult, 0.24, 'triangle', 0.07, 1320 * pitchMult, 0.04);
        break;
      case 'shield':
        this.tone(310, 0.15, 'triangle', 0.12, 460);
        this.tone(620, 0.14, 'sine', 0.09, 640, 0.04);
        this.noise(0.055, 0.07, 3400, 0, 'highpass');
        break;
      case 'heal':
        this.tone(523, 0.15, 'sine', 0.08, 523);
        this.tone(659, 0.15, 'sine', 0.08, 659, 0.065);
        this.tone(784, 0.24, 'sine', 0.09, 1046, 0.13);
        break;
      case 'buff':
        this.tone(330, 0.11, 'triangle', 0.08, 440);
        this.tone(440, 0.11, 'triangle', 0.08, 660, 0.065);
        this.tone(660, 0.22, 'sine', 0.09, 880, 0.13);
        break;
      case 'break':
        this.noise(0.32, 0.22, 2400);
        this.tone(145, 0.42, 'sawtooth', 0.18, 40);
        this.tone(1174, 0.22, 'square', 0.09, 587, 0.02);
        this.tone(1568, 0.26, 'triangle', 0.09, 784, 0.06);
        break;
      case 'bossPhase2':
        this.tone(105, 0.58, 'sawtooth', 0.15, 76);
        this.tone(158, 0.58, 'sawtooth', 0.11, 118, 0.05);
        this.noise(0.45, 0.13, 600, 0.08, 'lowpass');
        break;
      case 'ult':
        this.tone(220, 0.35, 'sawtooth', 0.13, 440);
        this.tone(440, 0.35, 'square', 0.09, 880, 0.08);
        this.noise(0.45, 0.18, 1600, 0.18);
        this.tone(125, 0.52, 'sawtooth', 0.17, 38, 0.2);
        break;
      case 'enemyHit':
        this.tone(170, 0.15, 'sawtooth', 0.13, 60);
        this.noise(0.13, 0.11, 900);
        break;
      case 'victory':
        [523, 659, 784, 1046].forEach((f, i) => {
          this.tone(f, 0.3, 'triangle', 0.1, f, i * 0.095);
        });
        break;
      case 'defeat':
        [330, 294, 247, 196].forEach((f, i) => {
          this.tone(f, 0.34, 'sawtooth', 0.08, f * 0.9, i * 0.15);
        });
        break;
      default:
        break;
    }
  }
}

export const sound = new SoundEngine();
