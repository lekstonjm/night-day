// Moteur audio entièrement procédural (WebAudio) : deux ambiances musicales + bruitages.
// Jour : électro chill. Nuit : lo-fi jazz feutré (Rhodes, contrebasse, balais, vinyle).

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

class Engine {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.track = null;
    this.mode = 'day';
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);

    this.music = ctx.createGain();
    this.music.gain.value = this.musicOn ? this.musicLevel() : 0;
    // filtre global « lo-fi » (ouvert le jour, feutré la nuit)
    this.musicLP = ctx.createBiquadFilter();
    this.musicLP.type = 'lowpass';
    this.musicLP.frequency.value = 18000;
    this.music.connect(this.musicLP).connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxOn ? 0.8 : 0;
    this.sfxBus.connect(this.master);

    // Réverbération (IR générée)
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.makeIR(2.6, 2.2);
    this.revSend = ctx.createGain();
    this.revSend.gain.value = 0.35;
    this.revSend.connect(this.reverb).connect(this.music);

    // Écho (delay ping) pour les plucks du jour
    this.delay = ctx.createDelay(1.5);
    this.delayFb = ctx.createGain();
    this.delayFb.gain.value = 0.38;
    const dlp = ctx.createBiquadFilter();
    dlp.type = 'lowpass'; dlp.frequency.value = 2400;
    this.delay.connect(dlp).connect(this.delayFb).connect(this.delay);
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.3;
    this.delaySend.connect(this.delay);
    dlp.connect(this.music);

    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this.setMode(this.mode, true);
  }

  makeIR(sec, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  musicLevel() { return this.mode === 'night' ? 0.36 : 0.5; }

  setMusic(on) {
    this.musicOn = on;
    if (this.music) this.music.gain.setTargetAtTime(on ? this.musicLevel() : 0, this.ctx.currentTime, 0.2);
  }
  setSfx(on) {
    this.sfxOn = on;
    if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.05);
  }

  setMode(mode, force) {
    if (mode === this.mode && this.track && !force) return;
    this.mode = mode;
    if (!this.ctx) return;
    if (this.track) this.track.stop();
    const ctx = this.ctx;
    // délai pour un fondu propre
    this.delay.delayTime.value = mode === 'day' ? (60 / 92) * 0.75 : (60 / 126) * 0.66;
    this.track = mode === 'day' ? new DayTrack(this) : new NightTrack(this);
    this.track.start(ctx.currentTime + 0.3);
    const now = ctx.currentTime;
    this.musicLP.frequency.setTargetAtTime(mode === 'night' ? 2600 : 18000, now, 0.4);
    if (this.musicOn) this.music.gain.setTargetAtTime(this.musicLevel(), now, 0.4);
  }

  // ——— Instruments ———
  env(g, t, a, peak, dec, end = 0.0001) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(end, t + a + dec);
  }

  osc(type, f, t, dur, dest) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = f;
    o.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  noiseSrc(t, dur, dest, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise; s.playbackRate.value = rate;
    s.connect(dest);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
    return s;
  }

  ep(m, t, dur, vel = 0.12, pan = 0) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    g.connect(lp).connect(p);
    p.connect(this.music); p.connect(this.revSend);
    this.env(g, t, 0.012, vel, dur);
    const f = mtof(m);
    this.osc('sine', f, t, dur, g);
    const g2 = ctx.createGain(); g2.gain.value = 0.18; g2.connect(g);
    this.osc('sine', f * 2.002, t, dur * 0.5, g2);
    const g3 = ctx.createGain(); g3.gain.value = 0.06; g3.connect(g);
    this.osc('triangle', f * 3.99, t, 0.15, g3);
    // trémolo
    const lfo = ctx.createOscillator(); lfo.frequency.value = 4.5;
    const lg = ctx.createGain(); lg.gain.value = vel * 0.25;
    lfo.connect(lg).connect(g.gain); lfo.start(t); lfo.stop(t + dur);
  }

  pluck(m, t, vel = 0.08, pan = 0, type = 'triangle', dec = 0.35) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    g.connect(p); p.connect(this.music); p.connect(this.delaySend); p.connect(this.revSend);
    this.env(g, t, 0.004, vel, dec);
    this.osc(type, mtof(m), t, dec + 0.05, g);
  }

  harpsi(m, t, vel = 0.07, pan = 0) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 2600; pk.gain.value = 6;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(7000, t); lp.frequency.exponentialRampToValueAtTime(1500, t + 0.4);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    g.connect(hp).connect(pk).connect(lp).connect(p);
    p.connect(this.music); p.connect(this.revSend);
    this.env(g, t, 0.002, vel, 0.55);
    const f = mtof(m);
    this.osc('sawtooth', f, t, 0.6, g);
    this.osc('sawtooth', f * 1.003, t, 0.6, g);
    const g2 = ctx.createGain(); g2.gain.value = 0.4; g2.connect(g);
    this.osc('square', f * 2, t, 0.3, g2);
  }

  vibe(m, t, dur, vel = 0.05) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.connect(this.music); g.connect(this.revSend);
    this.env(g, t, 0.01, vel, dur);
    this.osc('sine', mtof(m), t, dur, g);
    const g2 = ctx.createGain(); g2.gain.value = 0.2; g2.connect(g);
    this.osc('sine', mtof(m) * 4, t, dur * 0.3, g2);
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5;
    const lg = ctx.createGain(); lg.gain.value = vel * 0.5;
    lfo.connect(lg).connect(g.gain); lfo.start(t); lfo.stop(t + dur);
  }

  bass(m, t, dur, vel = 0.25, upright = false) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = upright ? 700 : 400; lp.Q.value = upright ? 2 : 0.7;
    g.connect(lp).connect(this.music);
    if (upright) {
      this.env(g, t, 0.006, vel, dur * 1.2, 0.001);
      this.osc('triangle', mtof(m), t, dur * 1.3, g);
      const g2 = ctx.createGain(); g2.gain.value = 0.3; g2.connect(g);
      this.osc('sawtooth', mtof(m), t, 0.08, g2);
    } else {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vel, t + 0.02);
      g.gain.setValueAtTime(vel, t + dur * 0.7);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      this.osc('sine', mtof(m), t, dur, g);
      const g2 = ctx.createGain(); g2.gain.value = 0.25; g2.connect(g);
      this.osc('triangle', mtof(m), t, dur, g2);
    }
  }

  kick(t, vel = 0.5) {
    const ctx = this.ctx;
    const g = ctx.createGain(); g.connect(this.music);
    this.env(g, t, 0.002, vel, 0.35);
    const o = this.osc('sine', 120, t, 0.4, g);
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  }

  clap(t, vel = 0.12) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
    g.connect(bp); bp.connect(this.music); bp.connect(this.revSend);
    this.env(g, t, 0.003, vel, 0.18);
    this.noiseSrc(t, 0.25, g);
  }

  hat(t, vel = 0.04, open = false) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
    g.connect(hp).connect(this.music);
    this.env(g, t, 0.002, vel, open ? 0.25 : 0.05);
    this.noiseSrc(t, open ? 0.3 : 0.08, g);
  }

  ride(t, vel = 0.04) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 6000; bp.Q.value = 3;
    g.connect(bp); bp.connect(this.music); bp.connect(this.revSend);
    this.env(g, t, 0.002, vel, 0.5);
    this.noiseSrc(t, 0.6, g);
    const g2 = ctx.createGain(); g2.connect(this.music);
    this.env(g2, t, 0.002, vel * 0.25, 0.7);
    this.osc('square', 3150, t, 0.7, g2);
    this.osc('square', 4370, t, 0.7, g2);
  }

  brush(t, vel = 0.05, len = 0.18) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3000; bp.Q.value = 0.6;
    g.connect(bp); bp.connect(this.music); bp.connect(this.revSend);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + len * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    this.noiseSrc(t, len + 0.05, g);
  }

  bird(t) {
    const ctx = this.ctx;
    const n = 2 + Math.floor(Math.random() * 4);
    const base = 2600 + Math.random() * 1200;
    const p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.6 - 0.8;
    p.connect(this.music); p.connect(this.revSend);
    for (let i = 0; i < n; i++) {
      const tt = t + i * (0.11 + Math.random() * 0.05);
      const g = ctx.createGain(); g.connect(p);
      this.env(g, tt, 0.005, 0.025, 0.08);
      const o = this.osc('sine', base, tt, 0.1, g);
      o.frequency.setValueAtTime(base, tt);
      o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.4), tt + 0.06);
    }
  }

  // ——— Bruitages ———
  sfx(name) {
    if (!this.ctx || !this.sfxOn) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + 0.01;
    const out = this.sfxBus;
    const nz = (dur, type, freq, q, vel, a = 0.01, rate = 1) => {
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.connect(f).connect(out);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel, t + a);
      g.gain.setValueAtTime(vel, t + dur * 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      this.noiseSrc(t, dur, g, rate);
      return { g, f };
    };
    const tone = (f, dur, vel, type = 'sine', delay = 0) => {
      const g = ctx.createGain(); g.connect(out);
      this.env(g, t + delay, 0.004, vel, dur);
      return this.osc(type, f, t + delay, dur, g);
    };
    switch (name) {
      case 'click': tone(900, 0.05, 0.05, 'triangle'); break;
      case 'glass': tone(2400, 0.4, 0.05); tone(3620, 0.3, 0.03); break;
      case 'tick': tone(1500, 0.06, 0.05, 'triangle'); break;
      case 'beans': for (let i = 0; i < 8; i++) tone(1800 + Math.random() * 2000, 0.03, 0.03, 'triangle', i * 0.03); break;
      case 'grind': {
        const { g } = nz(1.4, 'bandpass', 900, 1.5, 0.25);
        const lfo = ctx.createOscillator(); lfo.frequency.value = 38;
        const lg = ctx.createGain(); lg.gain.value = 0.1; lfo.connect(lg).connect(g.gain); lfo.start(t); lfo.stop(t + 1.4);
        break;
      }
      case 'espresso': nz(3.5, 'bandpass', 500, 2, 0.12, 0.3); nz(3.5, 'highpass', 4000, 0.5, 0.03, 0.5); break;
      case 'steam': { const { f } = nz(3, 'highpass', 2500, 0.7, 0.14, 0.1); f.frequency.linearRampToValueAtTime(5000, t + 3); break; }
      case 'pour': { const { f } = nz(1.2, 'bandpass', 700, 4, 0.18, 0.05); f.frequency.linearRampToValueAtTime(1300, t + 1.2); break; }
      case 'boil': nz(1.4, 'lowpass', 600, 1, 0.12, 0.3); break;
      case 'whisk': for (let i = 0; i < 12; i++) { const g = ctx.createGain(); g.connect(out); this.env(g, t + i * 0.18, 0.02, 0.08, 0.12); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500; g.disconnect(); g.connect(f).connect(out); this.noiseSrc(t + i * 0.18, 0.15, g); } break;
      case 'shake': case 'dryshake': {
        const n = name === 'shake' ? 10 : 8;
        for (let i = 0; i < n; i++) {
          const tt = t + i * 0.22;
          const g = ctx.createGain(); const f = ctx.createBiquadFilter();
          f.type = 'bandpass'; f.frequency.value = name === 'shake' ? 3200 : 1200; f.Q.value = 1;
          g.connect(f).connect(out);
          this.env(g, tt, 0.01, 0.2, 0.15);
          this.noiseSrc(tt, 0.18, g);
          if (name === 'shake') { const g2 = ctx.createGain(); g2.connect(out); this.env(g2, tt, 0.002, 0.03, 0.08); this.osc('sine', 3000 + Math.random() * 2500, tt, 0.1, g2); }
        }
        break;
      }
      case 'stir': for (let i = 0; i < 10; i++) tone(4200 + Math.random() * 600, 0.05, 0.015, 'sine', i * 0.28); break;
      case 'blend': { const g = ctx.createGain(); g.connect(out); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.2); g.gain.setValueAtTime(0.06, t + 3); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4); const o = this.osc('sawtooth', 110, t, 3.4, g); o.frequency.linearRampToValueAtTime(160, t + 0.5); nz(3.4, 'bandpass', 2000, 1, 0.1, 0.2); break; }
      case 'ice': for (let i = 0; i < 4; i++) tone(2500 + Math.random() * 2500, 0.15, 0.06, 'sine', i * 0.06); break;
      case 'squeeze': nz(0.4, 'bandpass', 1600, 2, 0.12, 0.05); break;
      case 'smoke': nz(2.5, 'lowpass', 400, 0.5, 0.15, 0.5); break;
      case 'champagne': tone(400, 0.08, 0.08, 'sine'); nz(1.5, 'highpass', 6000, 0.5, 0.06, 0.1); break;
      case 'ding': [1, 2.76, 5.4].forEach((r, i) => tone(1046 * r, 1.4 - i * 0.3, 0.08 / (i + 1))); break;
      case 'coin': tone(1318, 0.12, 0.08, 'square'); tone(1760, 0.4, 0.06, 'square', 0.08); break;
      case 'fail': tone(220, 0.4, 0.08, 'sawtooth'); tone(196, 0.5, 0.06, 'sawtooth', 0.15); break;
      case 'order': tone(784, 0.25, 0.06); tone(1046, 0.4, 0.06, 'sine', 0.12); break;
      case 'leave': tone(330, 0.3, 0.05, 'triangle'); tone(262, 0.4, 0.05, 'triangle', 0.15); break;
      case 'sip': { const { f } = nz(0.35, 'bandpass', 500, 3, 0.2, 0.03); f.frequency.exponentialRampToValueAtTime(1800, t + 0.3); break; }
      case 'gulp': { const g = ctx.createGain(); g.connect(out); this.env(g, t, 0.01, 0.15, 0.12); const o = this.osc('sine', 180, t, 0.15, g); o.frequency.exponentialRampToValueAtTime(90, t + 0.12); break; }
      case 'scan': tone(1760, 0.12, 0.06, 'square'); break;
    }
  }
}

class Track {
  constructor(e, bpm, stepsPerBeat) {
    this.e = e; this.bpm = bpm; this.spb = stepsPerBeat;
    this.stepDur = 60 / bpm / stepsPerBeat;
    this.step = 0; this.timer = null;
    this.out = e.ctx.createGain();
  }
  start(t0) {
    this.next = t0;
    const ctx = this.e.ctx;
    this.timer = setInterval(() => {
      while (this.next < ctx.currentTime + 0.15) {
        this.play(this.step, this.next);
        this.step++;
        this.next += this.stepDur;
      }
    }, 30);
  }
  stop() { clearInterval(this.timer); this.onStop && this.onStop(); }
}

class DayTrack extends Track {
  constructor(e) {
    super(e, 92, 4); // doubles-croches
    this.chords = [
      [41, [53, 57, 60, 64, 67]], // Fmaj9
      [40, [52, 55, 59, 62]], // Em7
      [38, [53, 57, 60, 64]], // Dm9
      [36, [52, 55, 59, 62]], // Cmaj9
      [34, [50, 53, 57, 60]], // Bbmaj7
      [33, [48, 52, 55, 60]], // Am7
      [31, [50, 53, 57, 58]], // Gm9
      [36, [53, 55, 58, 62]], // C9sus
    ];
    this.scale = [72, 74, 76, 79, 81, 84, 86];
  }
  play(s, t) {
    const e = this.e;
    const bar = Math.floor(s / 16), st = s % 16;
    const [root, ch] = this.chords[bar % 8];
    const sw = st % 2 === 1 ? this.stepDur * 0.18 : 0; // léger shuffle
    const tt = t + sw;
    const section = Math.floor(bar / 8) % 4; // intro sans batterie au début
    // Accords Rhodes
    if (st === 0) ch.forEach((m, i) => e.ep(m, t + i * 0.012, this.stepDur * 14, 0.05, (i % 2 ? 0.25 : -0.25)));
    if (st === 10 && bar % 2 === 1) ch.slice(1).forEach((m, i) => e.ep(m, tt + i * 0.01, this.stepDur * 6, 0.035));
    // Batterie
    if (bar >= 2 || section > 0) {
      if (st % 4 === 0) e.kick(t, 0.45);
      if (st === 4 || st === 12) e.clap(t, 0.08);
      if (st % 4 === 2) e.hat(tt, 0.035, st === 14);
      else if (st % 2 === 1) e.hat(tt, 0.012);
    }
    // Basse
    if ([0, 3, 6, 10, 12].includes(st) && bar >= 1) {
      const m = st === 6 ? root + 12 : st === 10 ? root + 7 : root;
      e.bass(m, tt, this.stepDur * (st === 0 ? 2.6 : 1.6), 0.22);
    }
    // Mélodie pluck pentatonique (graine par mesure)
    if (st % 2 === 0 && bar >= 4) {
      const r = rng(bar * 7919 + st)();
      if (r < 0.32) {
        const idx = Math.floor(rng(bar * 31 + st * 3)() * this.scale.length);
        e.pluck(this.scale[idx], tt, 0.05, Math.sin(s) * 0.5, 'triangle', 0.4);
      }
    }

  }
}

// Nuit : lo-fi jazz feutré — Rhodes, contrebasse, batterie aux balais, craquement de vinyle
class NightTrack extends Track {
  constructor(e) {
    super(e, 74, 4); // doubles-croches, swing appuyé
    this.chords = [
      [38, [53, 57, 60, 64]], // Dm9
      [43, [53, 57, 59, 64]], // G13
      [36, [52, 55, 59, 62]], // Cmaj9
      [45, [55, 59, 60, 64]], // Am9
      [41, [52, 55, 57, 60]], // Fmaj9
      [40, [55, 59, 62, 65]], // E7(#9)
      [45, [55, 60, 64, 67]], // Am9
      [43, [53, 57, 59, 62]], // G9 → retour
    ];
    this.scale = [69, 72, 74, 76, 79, 81]; // la mineur pentatonique
    this.startVinyl();
  }

  startVinyl() {
    const e = this.e, ctx = e.ctx;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * 0.04; // souffle
      if (Math.random() < 0.0004) d[i] += (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.6); // craquements
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2500; bp.Q.value = 0.4;
    const g = ctx.createGain(); g.gain.value = 0;
    g.gain.setTargetAtTime(0.16, ctx.currentTime, 1);
    src.connect(bp).connect(g).connect(e.music);
    src.start();
    this.onStop = () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.3); src.stop(ctx.currentTime + 1.5); };
  }

  play(s, t) {
    const e = this.e;
    const bar = Math.floor(s / 16), st = s % 16;
    const [root, ch] = this.chords[bar % 8];
    const sw = st % 2 === 1 ? this.stepDur * 0.33 : 0; // swing lourd
    const lazy = (Math.random() - 0.5) * 0.012; // jeu « derrière le temps »
    const tt = t + sw + lazy;
    // Rhodes : accord tenu + petite relance syncopée
    if (st === 0) ch.forEach((m, i) => e.ep(m, t + 0.02 + i * 0.018, this.stepDur * 15, 0.032, i % 2 ? 0.3 : -0.3));
    if (st === 11 && bar % 2 === 0) ch.slice(2).forEach((m, i) => e.ep(m + 12, tt + i * 0.015, this.stepDur * 4, 0.014));
    // Batterie feutrée (à partir de la 2e mesure)
    if (bar >= 1) {
      if (st === 0 || st === 7 || (st === 10 && bar % 2)) e.kick(tt, 0.28);
      if (st === 4 || st === 12) { e.brush(tt, 0.05, 0.22); e.clap(tt, 0.025); }
      if (st % 2 === 0) e.hat(tt, st % 4 === 2 ? 0.014 : 0.008);
    }
    // Contrebasse tranquille
    if (bar >= 1 && (st === 0 || st === 7 || st === 8)) {
      const m = st === 8 ? root + 7 : root;
      e.bass(m - 12 < 28 ? m : m - 12, tt, this.stepDur * (st === 0 ? 6 : 3), 0.22, true);
    }
    // Vibraphone : quelques notes rares, beaucoup de silence
    if (bar >= 4 && (st === 6 || st === 14)) {
      const r = rng(bar * 4099 + st)();
      if (r < 0.28) e.vibe(this.scale[Math.floor(rng(bar * 17 + st)() * this.scale.length)], tt, this.stepDur * 6, 0.022);
    }
  }
}

export const audio = new Engine();
