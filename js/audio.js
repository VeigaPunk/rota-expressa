// Áudio 100% sintetizado em WebAudio: compressor de saída, reverb por convolução,
// delay com feedback para a música noturna, música dinâmica Rio (maior/tropical) ↔
// NY (menor/synth-funk) que acompanha a velocidade, e SFX caprichados por ação.

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Progressões de 4 compassos (notas MIDI: [acorde, raiz do baixo])
const HARM_RIO = [
  { chord: [60, 64, 67], bass: 36 }, // C
  { chord: [57, 60, 64], bass: 33 }, // Am
  { chord: [53, 57, 60], bass: 29 }, // F
  { chord: [55, 59, 62], bass: 31 }, // G
];
const HARM_NY = [
  { chord: [57, 60, 64], bass: 33 }, // Am
  { chord: [53, 57, 60], bass: 29 }, // F
  { chord: [50, 53, 57], bass: 26 }, // Dm
  { chord: [52, 56, 59], bass: 28 }, // E
];

// Motivos melódicos de 64 semicolcheias (índices na escala; -1 = pausa)
const SCALE_RIO = [72, 74, 76, 79, 81, 84, 86, 88];
const MOTIF_RIO = [
  0, -1, 2, -1, 3, -1, 2, 0, -1, -1, 1, -1, 0, -1, -1, -1,
  2, -1, 3, -1, 5, -1, 3, 2, -1, -1, 3, -1, 2, -1, 1, -1,
  0, -1, 2, -1, 3, -1, 4, 3, -1, -1, 2, -1, 1, -1, 0, -1,
  3, -1, 2, -1, 1, -1, 2, 1, -1, -1, 0, -1, -1, -1, -1, -1,
];
const SCALE_NY = [69, 72, 74, 76, 79, 81, 84, 86];
const MOTIF_NY = [
  0, 0, -1, 3, -1, 2, -1, 1, -1, -1, 0, -1, 2, -1, -1, -1,
  4, -1, 3, -1, 2, -1, 3, 2, -1, -1, 1, -1, 2, -1, -1, -1,
  0, 0, -1, 3, -1, 4, -1, 5, -1, -1, 4, -1, 3, -1, -1, -1,
  2, -1, 1, -1, 2, -1, 0, -1, -1, -1, -1, -1, -1, -1, -1, -1,
];

const COIN_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36];
const BASS_PATTERN = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 2, 0, 0, 2, 0]; // 1 = raiz, 2 = oitava

export class AudioEngine {
  constructor(ctxFactory = null) {
    this.ctxFactory = ctxFactory;
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.playing = false;
    this.step = 0;
    this.nextTime = 0;
    this.intensity = 0;
    this.themeTarget = 0; // 0 Rio, 1 NY
    this.themeCur = 0;
    this.timer = null;
    this.noiseBuf = null;
    this.lastError = null;
    this.verb = null;
    this.delay = null;
    this.jetNodes = null;
    this.lastCoinAt = -1;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = this.ctxFactory ? this.ctxFactory() : (AC ? new AC() : null);
    if (!ctx) return;
    this.ctx = ctx;

    // Compressor evita estouro e distorção no alto-falante do celular
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    comp.connect(ctx.destination);
    this.comp = comp;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.92;
    this.master.connect(comp);

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0;
    this.musicGain.connect(this.master);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.95;
    this.sfxGain.connect(this.master);

    // Reverb (impulso estéreo gerado)
    this.verb = ctx.createConvolver();
    this.verb.buffer = this.makeImpulse(1.15, 2.8);
    this.verbGain = ctx.createGain();
    this.verbGain.gain.value = 0.3;
    this.verb.connect(this.verbGain).connect(this.master);

    // Delay com feedback (para o synth de NY e brilhos)
    this.delay = ctx.createDelay(1.0);
    this.delayFb = ctx.createGain();
    this.delayFb.gain.value = 0.32;
    this.delayOut = ctx.createGain();
    this.delayOut.gain.value = 0.24;
    this.delay.connect(this.delayFb).connect(this.delay);
    this.delay.connect(this.delayOut).connect(this.musicGain);

    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  }

  makeImpulse(dur, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      try { this.ctx.resume().catch(() => {}); } catch (e) { /* offline ou negado */ }
    }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.92, t, 0.03);
    }
  }

  // ---------- blocos de síntese ----------
  tone(type, f0, f1, t, dur, peak, dest, opts = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    if (opts.detune) o.detune.setValueAtTime(opts.detune, t);

    let node = o;
    if (opts.cutoff) {
      const f = ctx.createBiquadFilter();
      f.type = opts.filterType || 'lowpass';
      f.frequency.setValueAtTime(opts.cutoff, t);
      if (opts.cutoffEnd) f.frequency.exponentialRampToValueAtTime(Math.max(30, opts.cutoffEnd), t + dur);
      f.Q.value = opts.q || 1;
      node.connect(f);
      node = f;
    }
    const atk = opts.attack !== undefined ? opts.attack : 0.006;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.min(atk, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g);

    const target = dest || this.sfxGain;
    g.connect(target);
    if (opts.verb && this.verb) g.connect(this.verb);
    if (opts.delay && this.delay) g.connect(this.delay);
    if (opts.pan && ctx.createStereoPanner) {
      // conecta via panner mantendo envio de reverb/delay em estéreo também
      g.disconnect(target);
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      g.connect(p).connect(target);
    }
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  noise(t, dur, peak, type = 'highpass', f0 = 2000, f1 = null, q = 1, dest = null, opts = {}) {
    if (!this.ctx || !this.noiseBuf) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    const atk = opts.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g);

    const target = dest || this.sfxGain;
    if (opts.pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, opts.pan));
      g.connect(p).connect(target);
    } else {
      g.connect(target);
    }
    if (opts.verb && this.verb) g.connect(this.verb);
    src.start(t, Math.random() * 0.6);
    src.stop(t + dur + 0.03);
  }

  bell(midi, t, dur, peak, dest = null, pan = 0) {
    const f = mtof(midi);
    this.tone('sine', f, f, t, dur, peak, dest, { attack: 0.003, verb: true, pan });
    this.tone('sine', f * 2, f * 2, t, dur * 0.65, peak * 0.38, dest, { attack: 0.002, verb: true });
    this.tone('sine', f * 2.76, f * 2.76, t, dur * 0.32, peak * 0.2, dest, { attack: 0.002 });
  }

  // ---------- efeitos ----------
  sfxCoin(chain = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // limita polifonia quando muitas moedas são capturadas juntas
    if (this.lastCoinAt >= 0 && t - this.lastCoinAt < 0.015) return;
    this.lastCoinAt = t;
    const idx = Math.min(COIN_SCALE.length - 1, Math.max(0, chain | 0));
    const n = 79 + COIN_SCALE[idx];
    this.bell(n, t, 0.2, 0.22);
    if (chain > 0 && chain % 12 === 0) this.bell(n + 7, t + 0.06, 0.26, 0.18);
  }

  sfxSwipe(dir = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.15, 0.85, 'bandpass', 650, 2800, 1.1, this.sfxGain, { pan: (dir || 1) * 0.55 });
    this.tone('sine', 175, 95, t + 0.04, 0.07, 0.09, this.sfxGain, { pan: (dir || 1) * 0.35 });
  }

  sfxJump() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone('sine', 250, 880, t, 0.17, 0.36);
    this.tone('triangle', 500, 1250, t, 0.11, 0.14);
    this.noise(t, 0.1, 0.3, 'bandpass', 1400, 3200, 1.1);
  }

  sfxDive() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.2, 0.7, 'bandpass', 2800, 500, 1.1);
    this.tone('sine', 620, 170, t, 0.17, 0.2);
  }

  sfxRoll() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.25, 0.75, 'bandpass', 480, 980, 1.0, this.sfxGain, { verb: true });
    this.noise(t + 0.07, 0.16, 0.4, 'lowpass', 600, 300, 0.8);
    this.tone('triangle', 135, 65, t, 0.22, 0.22);
  }

  sfxLand(power = 1, metal = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const p = Math.min(1.4, Math.max(0.4, power));
    this.tone('sine', 155, 46, t, 0.14, 0.16 + p * 0.16);
    this.noise(t, 0.1, 0.25 + p * 0.2, 'lowpass', 750, 260, 0.8);
    if (metal) {
      this.tone('triangle', 320, 275, t, 0.2, 0.14, this.sfxGain, { verb: true });
      this.tone('sine', 890, 860, t, 0.13, 0.08, this.sfxGain, { verb: true });
    }
  }

  sfxNearMiss(pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.19, 1.0, 'bandpass', 3000, 700, 1.8, this.sfxGain, { pan: pan || 0, verb: true });
    this.tone('sawtooth', 680, 1950, t, 0.12, 0.1, this.sfxGain, { cutoff: 3200, pan: pan || 0, verb: true });
    this.bell(88, t + 0.045, 0.2, 0.15, this.sfxGain, pan);
  }

  sfxRamp() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone('triangle', 220, 1180, t, 0.26, 0.3, this.sfxGain, { verb: true });
    this.noise(t, 0.24, 0.55, 'bandpass', 900, 3400, 1.3);
  }

  sfxPower(type = 'shield') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (type === 'magnet') {
      this.tone('sine', 180, 560, t, 0.3, 0.25);
      [64, 67, 71, 76].forEach((n, i) => this.bell(n, t + i * 0.05, 0.2, 0.14));
    } else if (type === 'shield') {
      [72, 79, 84, 88].forEach((n, i) => this.bell(n, t + i * 0.035, 0.42, 0.15));
      this.tone('sine', 320, 640, t, 0.3, 0.14, this.sfxGain, { verb: true });
    } else if (type === 'double') {
      [76, 80, 83, 88, 92].forEach((n, i) => {
        this.tone('square', mtof(n), mtof(n), t + i * 0.045, 0.16, 0.13, this.sfxGain, { cutoff: 3400, verb: true });
      });
    } else if (type === 'jet') {
      this.tone('sawtooth', 75, 360, t, 0.5, 0.22, this.sfxGain, { cutoff: 260, cutoffEnd: 1800 });
      this.noise(t, 0.55, 0.85, 'lowpass', 500, 2400, 1);
      [67, 71, 74, 79].forEach((n, i) => this.bell(n, t + 0.08 + i * 0.05, 0.2, 0.12));
    } else {
      [72, 76, 79, 84].forEach((n, i) => this.bell(n, t + i * 0.06, 0.24, 0.15));
    }
  }

  sfxShield() { this.sfxShieldBreak(); }

  sfxShieldBreak() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 7; i++) {
      const f = 1700 + Math.random() * 2600;
      this.tone('sine', f, f * 0.92, t + i * 0.014, 0.08, 0.09, this.sfxGain, { verb: true });
    }
    this.noise(t, 0.26, 0.75, 'highpass', 2400, 5000, 1, this.sfxGain, { verb: true });
    this.tone('sine', 190, 44, t, 0.34, 0.42);
    this.tone('sawtooth', 520, 130, t, 0.24, 0.14, this.sfxGain, { cutoff: 1200 });
  }

  sfxHit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone('sine', 180, 29, t, 0.6, 0.6, this.sfxGain, { verb: true });
    [238, 354, 517].forEach((f, i) => {
      this.tone(i === 1 ? 'square' : 'sawtooth', f, f * 0.55, t, 0.28, 0.16, this.sfxGain, { cutoff: 1800, cutoffEnd: 400, q: 2 });
    });
    this.noise(t, 0.36, 1.2, 'lowpass', 2600, 280, 1.1, this.sfxGain, { verb: true });
    this.noise(t + 0.03, 0.2, 0.8, 'bandpass', 1200, 500, 2);
    // 4) queda de energia no fim
    this.tone('sawtooth', 320, 60, t + 0.12, 0.4, 0.08, this.sfxGain, { cutoff: 900, cutoffEnd: 200 });
  }

  sfxTick() {
    if (!this.ctx) return;
    this.tone('sine', 1120, 1050, this.ctx.currentTime, 0.065, 0.09);
  }

  sfxUi() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone('sine', 540, 780, t, 0.065, 0.16);
  }

  sfxWin() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84, 88].forEach((n, i) => this.bell(n, t + i * 0.075, 0.4, 0.13));
    [76, 79, 84].forEach((n) => this.tone('triangle', mtof(n), mtof(n), t + 0.38, 0.55, 0.09, this.sfxGain, { verb: true }));
  }

  // ---------------- motor da mochila a jato em loop ----------------
  sfxJetLoop(on) {
    if (!this.ctx) return;
    if (on) {
      if (this.jetNodes) return;
      const ctx = this.ctx, t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 780; f.Q.value = 0.7;
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = 68;
      const of = ctx.createBiquadFilter();
      of.type = 'lowpass'; of.frequency.value = 240;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.2);
      const og = ctx.createGain();
      og.gain.value = 0.3;
      src.connect(f).connect(g);
      o.connect(of).connect(og).connect(g);
      g.connect(this.sfxGain);
      src.start(t);
      o.start(t);
      this.jetNodes = { src, o, g };
    } else if (this.jetNodes) {
      const { src, o, g } = this.jetNodes;
      this.jetNodes = null;
      const t = this.ctx.currentTime;
      try {
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        src.stop(t + 0.26);
        o.stop(t + 0.26);
      } catch (e) { /* já parado */ }
    }
  }

  // ---------- música dinâmica ----------
  startMusic() {
    this.resume();
    if (!this.ctx || this.playing) return;
    this.playing = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.08;
    this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.musicGain.gain.linearRampToValueAtTime(0.36, this.ctx.currentTime + 1.2);
    this.timer = setInterval(() => this.schedule(), 28);
  }

  stopMusic(crash = false) {
    this.sfxJetLoop(false);
    if (!this.ctx || !this.playing) return;
    this.playing = false;
    clearInterval(this.timer);
    this.timer = null;
    const t = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(t);
    this.musicGain.gain.setValueAtTime(Math.max(0.0001, this.musicGain.gain.value), t);
    this.musicGain.gain.exponentialRampToValueAtTime(0.0001, t + (crash ? 0.14 : 0.4));
  }

  setIntensity(v) { this.intensity = Math.max(0, Math.min(1, v)); }
  setTheme(night) { this.themeTarget = night > 0.5 ? 1 : 0; }

  schedule() {
    if (!this.playing || !this.ctx) return;
    const bpm = 120 + this.intensity * 26; // 120 → 146 BPM
    const stepDur = 60 / bpm / 4;
    if (this.delay) this.delay.delayTime.setTargetAtTime(stepDur * 3, this.ctx.currentTime, 0.12);
    let guard = 0;
    while (this.nextTime < this.ctx.currentTime + 0.18 && guard++ < 16) {
      if (this.nextTime < this.ctx.currentTime - 0.05) this.nextTime = this.ctx.currentTime + 0.02;
      this.playStep(this.step, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step++;
    }
  }

  playStep(step, t, stepDur) {
    const s = step % 16;
    const bar = Math.floor(step / 16);
    const phraseBar = bar % 4;
    const mg = this.musicGain;
    const inten = this.intensity;

    // muda a harmonia Rio ↔ NY apenas na fronteira de frase de 4 compassos (sem dissonância)
    if (bar % 4 === 0) this.themeCur = this.themeTarget;
    const rio = this.themeCur === 0;
    const harm = rio ? HARM_RIO[phraseBar] : HARM_NY[phraseBar];

    // bumbo (house/samba-funk marcante)
    if (s === 0 || s === 8 || (s === 6 && rio) || (s === 10 && inten > 0.3) || (s === 14 && inten > 0.55)) {
      this.tone('sine', 148, 44, t, 0.18, 0.95, mg, { attack: 0.002 });
      this.tone('triangle', 210, 90, t, 0.03, 0.25, mg, { attack: 0.001 });
    }
    // caixa / palma (beats 2 e 4 + fantasma em alta velocidade)
    if (s === 4 || s === 12) {
      this.noise(t, 0.13, 0.28, 'bandpass', 1550, 900, 0.9, mg);
      this.tone('triangle', 190, 120, t, 0.08, 0.22, mg);
    } else if (inten > 0.5 && s === 15 && bar % 2 === 1) {
      this.noise(t, 0.07, 0.11, 'bandpass', 1800, 1200, 1.2, mg);
    }
    // chimbal e chocalho (o chocalho samba fica forte no Rio)
    const hatVel = s % 4 === 2 ? 0.13 : 0.07;
    this.noise(t, s === 14 && inten > 0.4 ? 0.12 : 0.04, hatVel, 'highpass', 8200, null, 0.8, mg);
    this.noise(t, 0.05, rio ? 0.055 : 0.03, 'highpass', 10500, null, 1.4, mg);

    // baixo synth-funk com filtro abrindo conforme a velocidade
    const bp = BASS_PATTERN[s];
    if (bp) {
      const root = harm.bass + (bp === 2 ? 12 : 0) + 12; // região C2..C3 audível no celular
      this.tone('sawtooth', mtof(root), mtof(root), t, stepDur * 1.7, 0.28, mg, {
        cutoff: 340 + inten * 1500, cutoffEnd: 200, q: 2.2, attack: 0.004,
      });
      this.tone('sine', mtof(root - 12), mtof(root - 12), t, stepDur * 1.6, 0.22, mg, { attack: 0.004 });
    }

    // acordes: piano elétrico quente no Rio, synth neon em NY (nos contratempos)
    if (s === 2 || s === 7 || (rio && s === 10)) {
      harm.chord.forEach((n) => {
        if (rio) {
          this.tone('triangle', mtof(n), mtof(n), t, stepDur * 2.4, 0.055, mg, { verb: true, attack: 0.006 });
        } else {
          this.tone('sawtooth', mtof(n), mtof(n), t, stepDur * 2.2, 0.03, mg, {
            cutoff: 900 + inten * 1200, detune: 8, verb: true, attack: 0.01,
          });
        }
      });
    }

    // melodia principal conforme intensidade
    if (inten > 0.12) {
      const scale = rio ? SCALE_RIO : SCALE_NY;
      const motif = rio ? MOTIF_RIO : MOTIF_NY;
      const m = motif[step % 64];
      if (m >= 0) {
        const note = scale[m];
        if (rio) {
          this.tone('triangle', mtof(note), mtof(note), t, stepDur * 2.3, 0.11, mg, { verb: true, attack: 0.005 });
          this.tone('sine', mtof(note + 12), mtof(note + 12), t, stepDur * 1.2, 0.035, mg, { verb: true });
        } else {
          this.tone('sawtooth', mtof(note), mtof(note), t, stepDur * 2.0, 0.065, mg, {
            cutoff: 1700 + inten * 2200, q: 1.5, delay: true, verb: true, attack: 0.004,
          });
        }
      }
    }
  }
}

// Blindagem na fronteira pública: som nunca derruba física, UI ou tela de fim.
// (Métodos internos de síntese propagam para este catch, que registra lastError.)
for (const name of Object.getOwnPropertyNames(AudioEngine.prototype)) {
  if (!/^(sfx|startMusic|stopMusic|schedule|setIntensity|setTheme|init|resume)/.test(name)) continue;
  const fn = AudioEngine.prototype[name];
  if (typeof fn !== 'function') continue;
  AudioEngine.prototype[name] = function (...args) {
    try { return fn.apply(this, args); } catch (e) { this.lastError = e; return undefined; }
  };
}
