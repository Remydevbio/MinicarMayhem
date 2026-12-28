/**
 * Continuous vehicle/environment engine audio (single-player & split-screen)
 * and all 34 procedural sound effects (UI, racing, physics, rewards, live hazards).
 */

import { noiseBurst } from './synth.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const jitter = (amt = 0.03) => 1 + (Math.random() * 2 - 1) * amt;

/** Quick enveloped tone helper for crisp layered SFX. */
function tone(ctx, dest, f, dur, {
  type = 'triangle',
  g = 0.2,
  to = f,
  at = 0,
  a = 0.004,
  wet = null,
  wetAmt = 0,
} = {}) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const amp = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, f), t);
  if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(Math.max(0.0005, g), t + Math.min(a, dur * 0.4));
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(amp).connect(dest);
  if (wet && wetAmt > 0) {
    const wg = ctx.createGain();
    wg.gain.value = wetAmt;
    amp.connect(wg).connect(wet);
  }
  o.start(t);
  o.stop(t + dur + 0.025);
}

/**
 * Continuous car engine + wind + tire skid + boost jet + road roll controller.
 * Supports 1 or 2 local players with stereo panning.
 */
export class EngineAudio {
  constructor(ctx, assets, sfxBus, engBus) {
    this.ctx = ctx;
    this.assets = assets;
    this.sfxBus = sfxBus;
    this.engBus = engBus;
    this.motors = [];

    const makeLoop = (pink, type, f, q) => {
      const s = ctx.createBufferSource();
      const b = ctx.createBiquadFilter();
      const g = ctx.createGain();
      s.buffer = pink ? assets.pink : assets.white;
      s.loop = true;
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      g.gain.value = 0;
      s.connect(b).connect(g).connect(sfxBus);
      s.start();
      return [b, g];
    };

    this.wind = makeLoop(true, 'bandpass', 650, 0.7);
    this.skidHi = makeLoop(false, 'bandpass', 1950, 5.2);
    this.skidMid = makeLoop(true, 'bandpass', 880, 2.2);
    this.jet = makeLoop(true, 'lowpass', 950, 1.1);
    this.roll = makeLoop(true, 'lowpass', 240, 0.8);

    // Subtle turbo spool oscillator shared for boosting feedback
    const tOsc = ctx.createOscillator(), tGain = ctx.createGain();
    tOsc.type = 'sine';
    tOsc.frequency.value = 900;
    tGain.gain.value = 0;
    tOsc.connect(tGain).connect(sfxBus);
    tOsc.start();
    this.turbo = [tOsc.frequency, tGain.gain];
  }

  _makeMotor(pan) {
    const c = this.ctx;
    const out = c.createGain();
    out.gain.value = 0;

    const ws = c.createWaveShaper();
    ws.curve = this.assets.curves.warm;

    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 2.6;
    lp.frequency.value = 380;

    const side = pan && c.createStereoPanner?.();
    if (side) {
      side.pan.value = pan;
      ws.connect(lp).connect(out).connect(side).connect(this.engBus);
    } else {
      ws.connect(lp).connect(out).connect(this.engBus);
    }

    const osc = (type, gain, to) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type;
      g.gain.value = gain;
      o.connect(g).connect(to);
      o.start();
      return o.frequency;
    };

    const whineG = c.createGain();
    whineG.gain.value = 0.022;
    whineG.connect(out);
    const whineOsc = c.createOscillator();
    whineOsc.type = 'triangle';
    whineOsc.connect(whineG);
    whineOsc.start();

    return {
      out: out.gain,
      lp: lp.frequency,
      f: [
        [osc('sawtooth', 0.14, ws), 1],
        [osc('sawtooth', 0.1, ws), 1.503],
        [osc('triangle', 0.14, ws), 0.5],
      ],
      whine: whineOsc.frequency,
      whineG: whineG.gain,
      lastGear: 0,
      shiftT: 0,
    };
  }

  update(...cars) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    const set = (p, v, k = 0.045) => p.setTargetAtTime(v, t, k);
    const duo = cars.length > 1;
    const on = cars.filter(Boolean);

    cars.forEach((car, i) => {
      const idx = duo ? i + 1 : 0;
      const m = car ? (this.motors[idx] ??= this._makeMotor(duo ? (i ? 0.72 : -0.72) : 0)) : null;
      if (!m) return;

      const v = Math.max(0, car.speed);
      const gears = [0, 22, 40, 58, 76, 400];
      let g = 0;
      while (v > gears[g + 1]) g++;

      // Subtle exhaust/shift pop when upshifting at speed
      if (g > m.lastGear && v > 20 && !car.air && t - m.shiftT > 0.25) {
        m.shiftT = t;
        noiseBurst(c, this.assets, this.engBus, t, 0.055, {
          pink: true, type: 'bandpass', f: 420 + g * 80, to: 180, q: 1.5, g: duo ? 0.08 : 0.12,
        });
      }
      m.lastGear = g;

      const span = g === 4 ? 45 : gears[g + 1] - gears[g];
      const r = clamp((v - gears[g]) / span, 0, 1.2);
      const baseF = 50 + r * 64 + g * 11.5 + (car.air ? 20 : 0) + (car.boosting ? 15 : 0) + (duo ? i * 5 : 0);
      for (const [p, k] of m.f) set(p, baseF * k, 0.03);
      set(m.whine, 280 + v * 16 + (car.boosting ? 260 : 0), 0.05);
      set(m.whineG, 0.015 + clamp(v / 140, 0, 1) * 0.018 + (car.boosting ? 0.015 : 0), 0.06);
      set(m.lp, 300 + r * 880 + car.throttle * 720 + (car.boosting ? 950 : 0), 0.045);
      set(m.out, (0.34 + car.throttle * 0.22) * (duo ? 0.76 : 1), 0.045);
    });

    this.motors.forEach((m, i) => {
      if (!m) return;
      if (!(duo ? cars[i - 1] : i === 0 && cars[0])) set(m.out, 0, 0.04);
    });

    if (!on.length) {
      for (const [, g] of [this.wind, this.skidHi, this.skidMid, this.jet, this.roll]) set(g.gain, 0, 0.04);
      set(this.turbo[1], 0, 0.04);
      return;
    }

    const v = Math.max(0, ...on.map((q) => q.speed));
    const k = clamp(v / 100, 0, 1.4);
    const down = on.filter((q) => !q.air);
    const slide = down.length ? Math.max(0, ...down.map((q) => q.slide)) : 0;
    const boosting = on.some((q) => q.boosting);

    set(this.wind[1].gain, Math.min(0.45, k * k * 0.34));
    set(this.wind[0].frequency, 440 + k * 1450);

    const skidAmt = clamp(slide * 0.032, 0, 0.28);
    set(this.skidHi[1].gain, skidAmt);
    set(this.skidHi[0].frequency, 1550 + v * 7.5);
    set(this.skidMid[1].gain, skidAmt * 0.65);
    set(this.skidMid[0].frequency, 720 + v * 3.5);

    set(this.jet[1].gain, boosting ? 0.44 : 0);
    set(this.jet[0].frequency, boosting ? 1250 + v * 5 : 600);
    set(this.turbo[0], boosting ? 1150 + v * 7 : 700, 0.08);
    set(this.turbo[1], boosting ? 0.042 : 0, 0.05);

    set(this.roll[1].gain, down.length ? Math.min(0.38, k * 0.4) : 0);
    set(this.roll[0].frequency, 180 + k * 210);
  }
}

/**
 * Trigger any of the game's 34 sound effects with multi-layered synthesis.
 */
export function playSfx(ctx, assets, dry, wet, name, v = 1) {
  const t = ctx.currentTime;
  const T = (f, d, opts) => tone(ctx, dry, f, d, { wet, ...opts });
  const B = (d, opts) => noiseBurst(ctx, assets, dry, t + (opts?.at ?? 0), d, opts);

  switch (name) {
    // ---- UI & Menu ----
    case 'nav':
      T(660 * jitter(0.02), 0.045, { type: 'sine', g: 0.13, to: 740 });
      T(1320, 0.028, { type: 'triangle', g: 0.05 });
      return;

    case 'ok':
      T(587.3, 0.065, { type: 'triangle', g: 0.14, wetAmt: 0.18 });
      T(880, 0.09, { type: 'sine', g: 0.15, at: 0.042, wetAmt: 0.25 });
      T(1760, 0.06, { type: 'sine', g: 0.05, at: 0.042 });
      return;

    case 'deny':
      T(210, 0.09, { type: 'sawtooth', g: 0.11, to: 165 });
      T(165, 0.14, { type: 'sawtooth', g: 0.12, to: 115, at: 0.08 });
      T(110, 0.15, { type: 'triangle', g: 0.12, to: 85, at: 0.08 });
      return;

    case 'clunk':
      // Satisfying mechanical part latch in garage
      B(0.06, { pink: true, f: 2200, to: 650, q: 1.8, g: 0.34 });
      T(220 * jitter(0.03), 0.09, { type: 'triangle', g: 0.24, to: 88 });
      T(780, 0.045, { type: 'square', g: 0.05, to: 520, at: 0.02 });
      return;

    case 'unlock': {
      // Sparkling celebratory unlock flourish
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((f, i) => {
        const at = 0.25 + i * 0.075;
        T(f, i === notes.length - 1 ? 0.55 : 0.22, { type: 'triangle', g: 0.15, at, wetAmt: 0.4 });
        T(f * 2, 0.16, { type: 'sine', g: 0.055, at, wetAmt: 0.5 });
      });
      return;
    }

    // ---- Rewards & Scoring ----
    case 'coin': {
      const p = jitter(0.02);
      T(1318.5 * p, 0.07, { type: 'sine', g: 0.15, wetAmt: 0.25 });
      T(2637 * p, 0.045, { type: 'triangle', g: 0.06 });
      T(1975.5 * p, 0.22, { type: 'sine', g: 0.15, at: 0.055, wetAmt: 0.35 });
      T(3951 * p, 0.12, { type: 'sine', g: 0.045, at: 0.055, wetAmt: 0.35 });
      return;
    }

    case 'cash': {
      // Drift/shop golden coin cascade
      [987.8, 1318.5, 1568, 1975.5, 2637].forEach((f, i) => {
        T(f, 0.14, { type: 'triangle', g: 0.1, at: i * 0.042, wetAmt: 0.3 });
        T(f * 2, 0.08, { type: 'sine', g: 0.035, at: i * 0.042 });
      });
      return;
    }

    case 'move': {
      const step = clamp(v, 0, 12);
      const base = 480 * 1.09 ** step;
      T(base, 0.11, { type: 'triangle', g: 0.16, to: base * 1.28, wetAmt: 0.22 });
      T(base * 2, 0.07, { type: 'sine', g: 0.06, to: base * 2.5, at: 0.015 });
      return;
    }

    case 'combo': {
      const n = clamp(Math.round(v), 1, 5);
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].slice(0, 2 + n);
      chord.forEach((f, i) => {
        T(f, 0.22, { type: 'triangle', g: 0.11, at: i * 0.045, wetAmt: 0.35 });
        T(f * 2, 0.12, { type: 'sine', g: 0.045, at: i * 0.045, wetAmt: 0.4 });
      });
      return;
    }

    // ---- Driving & Physics ----
    case 'pad':
      // High-energy boost pad surge
      B(0.55, { pink: true, type: 'bandpass', f: 380, to: 3600, q: 1.4, g: 0.52 });
      T(150, 0.42, { type: 'sawtooth', g: 0.16, to: 980, wetAmt: 0.25 });
      T(300, 0.35, { type: 'triangle', g: 0.14, to: 1450, at: 0.03, wetAmt: 0.3 });
      T(95, 0.16, { type: 'sine', g: 0.32, to: 44 });
      return;

    case 'boost':
      // Nitro flame ignition + turbo lift
      T(110, 0.16, { type: 'sine', g: 0.35, to: 42 });
      B(0.48, { pink: true, type: 'lowpass', f: 280, to: 2100, q: 1.2, g: 0.62 });
      T(360, 0.38, { type: 'sine', g: 0.09, to: 1120, at: 0.02, wetAmt: 0.2 });
      return;

    case 'perfect':
      // Heroic green-light perfect launch!
      T(105, 0.25, { type: 'sine', g: 0.42, to: 42 });
      B(0.75, { pink: true, type: 'bandpass', f: 320, to: 4800, q: 1.1, g: 0.55 });
      [523.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        T(f, 0.36, { type: 'sawtooth', g: 0.075, at: i * 0.055, wetAmt: 0.35 });
        T(f, 0.38, { type: 'triangle', g: 0.09, at: i * 0.055, wetAmt: 0.35 });
      });
      return;

    case 'wall': {
      const k = clamp(v / 14, 0.2, 1);
      B(0.16, { pink: true, type: 'bandpass', f: (1400 + Math.random() * 600), to: 420, q: 1.2, g: 0.52 * k });
      T(155 * jitter(0.06), 0.13, { type: 'triangle', g: 0.3 * k, to: 52 });
      T(95, 0.1, { type: 'sine', g: 0.24 * k, to: 40 });
      return;
    }

    case 'bump':
      // Car-to-car bumper bash
      B(0.11, { pink: true, type: 'bandpass', f: 980 * jitter(0.06), to: 380, q: 1.3, g: 0.42 });
      T(135 * jitter(0.05), 0.14, { type: 'triangle', g: 0.36, to: 52 });
      T(85, 0.12, { type: 'sine', g: 0.3, to: 42 });
      return;

    case 'land': {
      const k = clamp(v / 18, 0.18, 1);
      T(105, 0.22, { type: 'sine', g: 0.52 * k, to: 34 });
      T(185, 0.11, { type: 'triangle', g: 0.18 * k, to: 65 });
      B(0.13, { pink: true, type: 'lowpass', f: 850, to: 220, g: 0.38 * k });
      return;
    }

    case 'trick':
      B(0.42, { pink: true, type: 'bandpass', f: 450, to: 2900, q: 3.2, g: 0.36 });
      T(420, 0.3, { type: 'sine', g: 0.1, to: 980, wetAmt: 0.3 });
      return;

    case 'trickDone':
      [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
        T(f, 0.18, { type: 'triangle', g: 0.12, at: i * 0.045, wetAmt: 0.35 });
        T(f * 2, 0.1, { type: 'sine', g: 0.04, at: i * 0.045, wetAmt: 0.4 });
      });
      return;

    case 'crash':
      // Dramatic smash + debris burst + power-down groan
      T(130, 0.32, { type: 'sine', g: 0.55, to: 28 });
      B(0.65, { pink: true, type: 'lowpass', f: 2800, to: 140, q: 0.9, g: 0.8 });
      B(0.32, { type: 'bandpass', f: 2200, to: 600, q: 1.5, g: 0.42, at: 0.04 });
      T(260, 0.48, { type: 'sawtooth', g: 0.16, to: 44, wetAmt: 0.25 });
      return;

    case 'respawn':
      T(280, 0.28, { type: 'triangle', g: 0.18, to: 880, wetAmt: 0.35 });
      T(560, 0.24, { type: 'sine', g: 0.12, to: 1320, at: 0.06, wetAmt: 0.4 });
      B(0.22, { type: 'bandpass', f: 1600, to: 4400, q: 2.5, g: 0.14 });
      return;

    case 'snap':
      B(0.032, { f: 3800 * jitter(0.05), q: 1.8, g: 0.24 });
      T(1150, 0.04, { type: 'triangle', g: 0.09, to: 520 });
      return;

    case 'pop':
      // Toy part popping off
      T(320 * jitter(0.06), 0.075, { type: 'sine', g: 0.26, to: 680 });
      T(480, 0.09, { type: 'triangle', g: 0.14, to: 140, at: 0.04 });
      B(0.07, { pink: true, f: 1700, to: 450, g: 0.28, at: 0.02 });
      return;

    case 'thud': {
      const k = clamp(v, 0.12, 1.1);
      T(115, 0.26, { type: 'sine', g: 0.58 * k, to: 30, wetAmt: 0.22 });
      B(0.18, { pink: true, type: 'lowpass', f: 520, to: 130, g: 0.44 * k });
      return;
    }

    case 'hit':
      // Hazard smack + comic impact buzz
      T(150, 0.18, { type: 'sine', g: 0.45, to: 44 });
      B(0.24, { pink: true, type: 'bandpass', f: 1450, to: 240, q: 1.1, g: 0.6 });
      T(340, 0.26, { type: 'sawtooth', g: 0.14, to: 72, wetAmt: 0.2 });
      return;

    // ---- Race Flow & Jingles ----
    case 'count':
      T(440, 0.24, { type: 'triangle', g: 0.24, wetAmt: 0.22 });
      T(440, 0.22, { type: 'square', g: 0.07 });
      T(220, 0.2, { type: 'sine', g: 0.18 });
      return;

    case 'go':
      T(880, 0.58, { type: 'triangle', g: 0.24, wetAmt: 0.35 });
      T(880, 0.52, { type: 'sawtooth', g: 0.075, wetAmt: 0.3 });
      T(1108.7, 0.58, { type: 'triangle', g: 0.16, wetAmt: 0.35 });
      T(1318.5, 0.55, { type: 'sine', g: 0.12, wetAmt: 0.4 });
      T(440, 0.35, { type: 'sine', g: 0.2 });
      return;

    case 'lap':
      [659.25, 880, 1318.5].forEach((f, i) => {
        T(f, i === 2 ? 0.28 : 0.14, { type: 'triangle', g: 0.18, at: i * 0.075, wetAmt: 0.3 });
        T(f * 2, 0.1, { type: 'sine', g: 0.05, at: i * 0.075 });
      });
      return;

    case 'final': {
      // Classic urgent arcade final-lap alert fanfare
      const notes = [659.25, 659.25, 659.25, 880, 1174.66, 1318.5];
      const times = [0, 0.095, 0.19, 0.29, 0.41, 0.53];
      notes.forEach((f, i) => {
        const dur = i < 3 ? 0.08 : (i === 5 ? 0.38 : 0.16);
        T(f, dur, { type: 'sawtooth', g: 0.09, at: times[i], wetAmt: 0.28 });
        T(f, dur, { type: 'triangle', g: 0.15, at: times[i], wetAmt: 0.28 });
      });
      return;
    }

    case 'place':
      T(620, 0.11, { type: 'triangle', g: 0.14, to: 1046.5, wetAmt: 0.25 });
      T(1240, 0.09, { type: 'sine', g: 0.06, to: 1568, at: 0.03 });
      return;

    case 'win': {
      // Triumphant brass + bell victory fanfare
      const mel = [
        [523.25, 0.0, 0.14], [659.25, 0.12, 0.14], [783.99, 0.24, 0.14],
        [1046.5, 0.36, 0.28], [783.99, 0.62, 0.14], [1046.5, 0.75, 0.18],
        [1318.5, 0.92, 0.62],
      ];
      for (const [f, at, d] of mel) {
        T(f, d, { type: 'triangle', g: 0.17, at, wetAmt: 0.38 });
        T(f, d * 0.9, { type: 'sawtooth', g: 0.06, at, wetAmt: 0.3 });
        T(f * 2, d * 0.55, { type: 'sine', g: 0.045, at, wetAmt: 0.45 });
      }
      // Final chord bass + fifth
      T(261.63, 0.65, { type: 'triangle', g: 0.2, at: 0.92 });
      T(783.99, 0.6, { type: 'triangle', g: 0.12, at: 0.92, wetAmt: 0.4 });
      return;
    }

    case 'lose': {
      // Playful descending wah cadence
      const mel = [[493.88, 0.0, 0.22], [466.16, 0.2, 0.22], [440, 0.4, 0.22], [392, 0.6, 0.55]];
      for (const [f, at, d] of mel) {
        T(f, d, { type: 'triangle', g: 0.17, to: f * 0.96, at, wetAmt: 0.3 });
        T(f * 0.5, d, { type: 'sine', g: 0.14, at });
      }
      return;
    }

    // ---- Live World Hazards (all 9 themed room moments!) ----
    case 'cat': {
      // Expressive formant-swept cat meow (Garden)
      const o = ctx.createOscillator();
      const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(510, t);
      o.frequency.exponentialRampToValueAtTime(860, t + 0.17);
      o.frequency.exponentialRampToValueAtTime(410, t + 0.52);
      f1.type = 'bandpass'; f1.Q.value = 4.2;
      f1.frequency.setValueAtTime(1100, t);
      f1.frequency.exponentialRampToValueAtTime(2100, t + 0.18);
      f1.frequency.exponentialRampToValueAtTime(920, t + 0.52);
      f2.type = 'peaking'; f2.frequency.value = 2600; f2.gain.value = 6;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.05);
      g.gain.setValueAtTime(0.24, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.54);
      o.connect(f1).connect(f2).connect(g).connect(dry);
      o.start(t); o.stop(t + 0.56);
      return;
    }

    case 'slice':
      // Toaster spring pop + whistling toast launch + metallic ding (Kitchen)
      B(0.055, { f: 3400, q: 2, g: 0.35 });
      T(260, 0.18, { type: 'triangle', g: 0.25, to: 1180, at: 0.03 });
      T(1760, 0.45, { type: 'sine', g: 0.15, at: 0.09, wetAmt: 0.45 });
      T(3520, 0.28, { type: 'sine', g: 0.05, at: 0.09, wetAmt: 0.45 });
      return;

    case 'beachball':
      // Hollow inflated rubber boing-boing-boing (Playroom)
      [0, 0.2, 0.36].forEach((at, i) => {
        const f = 175 + i * 38;
        T(f, 0.18, { type: 'sine', g: 0.36, to: f * 2.35, at, wetAmt: 0.2 });
        T(f * 1.5, 0.12, { type: 'triangle', g: 0.11, to: f * 3.1, at });
      });
      return;

    case 'snowball':
      // Heavy rolling snow rumble + frosty wind rush (Winter)
      B(0.88, { pink: true, type: 'lowpass', f: 180, to: 760, q: 1.1, g: 0.56 });
      B(0.7, { type: 'bandpass', f: 3800, to: 1800, q: 2.2, g: 0.12, at: 0.05 });
      T(68, 0.85, { type: 'sine', g: 0.32, to: 118 });
      return;

    case 'tyre':
      // Heavy hollow rubber bounce (Workshop)
      [0, 0.19, 0.34].forEach((at, i) => {
        const k = 1 - i * 0.18;
        T(135, 0.15, { type: 'triangle', g: 0.36 * k, to: 58, at });
        T(88, 0.14, { type: 'sine', g: 0.3 * k, to: 42, at });
        B(0.06, { pink: true, f: 950, to: 380, g: 0.24 * k, at });
      });
      return;

    case 'fireball':
      // Fiery volcanic whoosh + ember crackle (Volcano)
      B(1.05, { pink: true, type: 'bandpass', f: 2400, to: 210, q: 0.9, g: 0.62 });
      B(0.45, { type: 'highpass', f: 3500, g: 0.16, at: 0.12 });
      T(310, 0.95, { type: 'sawtooth', g: 0.085, to: 52, wetAmt: 0.3 });
      return;

    case 'meteor':
      // Sci-fi descending shriek + cosmic shimmer (Moon)
      B(1.0, { type: 'bandpass', f: 4400, to: 420, q: 2.2, g: 0.36 });
      T(1850, 0.95, { type: 'sine', g: 0.13, to: 170, wetAmt: 0.45 });
      T(2775, 0.8, { type: 'triangle', g: 0.05, to: 260, wetAmt: 0.5 });
      return;

    case 'crab':
      // Snappy pincer clack-clack bursts (Beach)
      [0, 0.085, 0.23, 0.315].forEach((at, i) => {
        B(0.032, { f: 3100 + (i % 2) * 500, q: 4.5, g: 0.44, at });
        T(1450 + (i % 2) * 240, 0.03, { type: 'triangle', g: 0.12, to: 720, at });
      });
      return;

    case 'invader':
      // Classic 8-bit descending 4-step alien march (Arcade)
      [146.83, 130.81, 116.54, 110].forEach((f, i) => {
        T(f, 0.14, { type: 'square', g: 0.18, at: i * 0.165 });
        T(f * 2, 0.08, { type: 'square', g: 0.06, at: i * 0.165 });
      });
      return;
  }
}
