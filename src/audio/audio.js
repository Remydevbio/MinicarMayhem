import { save } from '../save.js';
// [bpm, root midi, scale, chord roots per bar, lead wave]
const SONGS = [
  [138, 45, [0, 2, 4, 7, 9], [0, 0, 5, 7], 'square'], [132, 43, [0, 2, 4, 7, 9], [0, 9, 5, 7], 'triangle'], [144, 48, [0, 3, 5, 7, 10], [0, 0, 3, 5], 'square'],
  [124, 41, [0, 2, 4, 7, 9], [0, 5, 9, 7], 'triangle'], [150, 40, [0, 3, 5, 7, 10], [0, 0, 8, 10], 'sawtooth'], [128, 38, [0, 2, 3, 7, 8], [0, 8, 3, 10], 'sawtooth'], [108, 45, [0, 2, 4, 7, 9], [0, 9, 5, 7], 'triangle'],
  [140, 47, [0, 2, 4, 7, 11], [0, 5, 9, 7], 'triangle'], [136, 40, [0, 3, 5, 6, 10], [0, 0, 5, 3], 'square'], [152, 37, [0, 1, 5, 7, 8], [0, 0, 1, 8], 'sawtooth'],
];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** Everything you hear is synthesised here: motors, wind, tyres, stings and a small step sequencer. */
export class Audio {
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(), comp = c.createDynamicsCompressor(); comp.connect(c.destination);
    this.sfx = c.createGain(); this.mus = c.createGain(); this.eng = c.createGain(); this.motors = []; this.sfx.connect(comp); const mf = this.mf = c.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 18000; this.mus.connect(mf).connect(comp); this.eng.connect(this.sfx);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = nb;
    const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.sfx); s.start(); return [b, g]; };
    this.wind = loop('bandpass', 700, 0.6); this.skid = loop('bandpass', 1900, 3.5); this.jet = loop('lowpass', 900, 1); this.roll = loop('lowpass', 260, 0.8);
    this.volumes(); this.step = 0; this.next = c.currentTime + 0.1; setInterval(() => this._music(), 60);
  }
  volumes() { if (!this.ctx) return; this.sfx.gain.value = save.settings.sfx * 0.9; this.mus.gain.value = save.settings.music * 0.5; }
  song(i) { this.track = SONGS[i]; this.step = 0; this.final = false; this.mood(1); }
  /** 1 is the full mix, 0 is heard through a pillow: in the air, after a crash, while paused. */
  mood(open) { if (this.ctx && open !== this.open) { this.open = open; this.mf.frequency.setTargetAtTime(500 * 36 ** open, this.ctx.currentTime, open === 1 ? 0.12 : 0.05); } }
  /** One motor: two saws and a sub through a low-pass, plus the whine of a small electric can motor. `pan` puts it on one side. */
  _motor(pan) {
    const c = this.ctx, out = c.createGain(), lp = c.createBiquadFilter(), side = pan && c.createStereoPanner?.(); out.gain.value = 0; if (side) { side.pan.value = pan; out.connect(side).connect(this.eng); } else out.connect(this.eng); lp.type = 'lowpass'; lp.Q.value = 3; lp.connect(out);
    const osc = (type, gain, to) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; g.gain.value = gain; o.connect(g).connect(to); o.start(); return o.frequency; };
    return { out: out.gain, lp: lp.frequency, f: [[osc('sawtooth', 0.16, lp), 1], [osc('sawtooth', 0.12, lp), 1.505], [osc('square', 0.1, lp), 0.5]], whine: osc('triangle', 0.025, out) };
  }
  /** One car per player: { speed, throttle, boosting, slide, air }, or null for silence. Two players hear their own motor on their own side. */
  engine(...cars) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, set = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k), duo = cars.length > 1, on = cars.filter(Boolean);
    cars.forEach((car, i) => {
      const m = car ? (this.motors[duo ? i + 1 : 0] ??= this._motor(duo ? (i ? 0.7 : -0.7) : 0)) : null; if (!m) return;
      const v = Math.max(0, car.speed), gears = [0, 22, 40, 58, 76, 400]; let g = 0; while (v > gears[g + 1]) g++; const span = g === 4 ? 45 : gears[g + 1] - gears[g], r = Math.min(1.2, (v - gears[g]) / span);
      const f = 52 + r * 62 + g * 11 + (car.air ? 22 : 0) + (car.boosting ? 14 : 0) + (duo ? i * 5 : 0);
      for (const [p, k] of m.f) set(p, f * k, 0.03); set(m.whine, 300 + v * 17, 0.05); set(m.lp, 320 + r * 900 + car.throttle * 700 + (car.boosting ? 900 : 0)); set(m.out, (0.42 + car.throttle * 0.25) * (duo ? 0.8 : 1));
    });
    this.motors.forEach((m, i) => { if (!(duo ? cars[i - 1] : i === 0 && cars[0])) set(m.out, 0); });
    if (!on.length) { for (const [, g] of [this.wind, this.skid, this.jet, this.roll]) set(g.gain, 0); return; }
    const v = Math.max(0, ...on.map((q) => q.speed)), k = v / 100, down = on.filter((q) => !q.air), slide = Math.max(0, ...down.map((q) => q.slide)); // the road and the wind are shared
    set(this.wind[1].gain, k * k * 0.42); set(this.wind[0].frequency, 500 + k * 1300); set(this.skid[1].gain, Math.min(0.32, slide * 0.035)); set(this.skid[0].frequency, 1500 + v * 7);
    set(this.jet[1].gain, on.some((q) => q.boosting) ? 0.5 : 0); set(this.roll[1].gain, down.length ? Math.min(0.4, k * 0.45) : 0);
  }
  tone(f, d, { type = 'square', g = 0.2, to = f, at = 0, out = this.sfx } = {}) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(a).connect(out); o.start(t); o.stop(t + d + 0.02);
  }
  burst(d, { f = 1000, type = 'bandpass', g = 0.4, to = f, at = 0, q = 1, out = this.sfx } = {}) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(b).connect(a).connect(out); s.start(t, Math.random()); s.stop(t + d + 0.02);
  }
  play(n, v = 1) {
    if (!this.ctx) return; const T = (...a) => this.tone(...a), B = (...a) => this.burst(...a);
    ({
      nav: () => T(620, 0.05, { type: 'triangle', g: 0.14 }), ok: () => { T(520, 0.08, { g: 0.12, type: 'triangle' }); T(1040, 0.12, { g: 0.12, at: 0.05, type: 'triangle' }); }, deny: () => T(160, 0.18, { g: 0.16, to: 110 }), clunk: () => { B(0.08, { f: 2400, g: 0.35, to: 500 }); T(190, 0.09, { g: 0.2, to: 90, type: 'triangle' }); },
      cash: () => [988, 1319, 1568, 2093].forEach((f, i) => T(f, 0.12, { type: 'square', g: 0.06, at: i * 0.05 })), coin: () => { T(1319, 0.07, { type: 'square', g: 0.07 }); T(1976, 0.22, { type: 'square', g: 0.07, at: 0.06 }); }, pad: () => { B(0.6, { f: 400, to: 3800, g: 0.55 }); T(180, 0.45, { type: 'sawtooth', g: 0.2, to: 900 }); }, boost: () => { B(0.5, { f: 250, to: 1800, g: 0.7, type: 'lowpass' }); },
      wall: () => { B(0.16, { f: 1700 + Math.random() * 600, to: 500, g: Math.min(0.6, 0.12 * v) }); T(140, 0.12, { type: 'triangle', g: 0.25, to: 60 }); }, bump: () => { B(0.1, { f: 900, g: 0.45 }); T(110, 0.13, { type: 'triangle', g: 0.4, to: 55 }); }, land: () => { T(95, 0.2, { type: 'sine', g: Math.min(0.8, 0.05 * v), to: 38 }); B(0.12, { f: 700, to: 200, g: Math.min(0.5, 0.03 * v) }); },
      trick: () => B(0.45, { f: 500, to: 2600, g: 0.4, q: 3 }), trickDone: () => [784, 988, 1319].forEach((f, i) => T(f, 0.14, { g: 0.1, at: i * 0.05 })), crash: () => { B(0.6, { f: 2500, to: 120, type: 'lowpass', g: 0.9 }); T(220, 0.5, { type: 'sawtooth', g: 0.2, to: 40 }); }, respawn: () => T(300, 0.3, { type: 'triangle', g: 0.2, to: 900 }),
      move: () => T(520 * 1.122 ** Math.min(12, v), 0.12, { type: 'triangle', g: 0.16, to: 640 * 1.122 ** Math.min(12, v) }), combo: () => [1047, 1319, 1568, 2093, 2637].slice(0, 2 + Math.min(3, v)).forEach((f, i) => T(f, 0.16, { type: 'square', g: 0.07, at: i * 0.06 })), snap: () => { B(0.03, { f: 3800, g: 0.25 }); T(1250, 0.04, { type: 'square', g: 0.07, to: 700 }); }, pop: () => { B(0.09, { f: 1500, to: 400, g: 0.4 }); T(420, 0.12, { type: 'triangle', g: 0.2, to: 150 }); },
      perfect: () => { B(0.8, { f: 300, to: 5200, g: 0.6 }); [659, 988, 1319].forEach((f, i) => T(f, 0.3, { type: 'sawtooth', g: 0.08, at: i * 0.07 })); }, final: () => [659, 659, 659, 880, 1175, 1319].forEach((f, i) => T(f, i < 3 ? 0.08 : 0.24, { type: 'square', g: 0.1, at: [0, 0.1, 0.2, 0.3, 0.42, 0.54][i] })),
      thud: () => { T(120, 0.22, { type: 'sine', g: 0.7 * v, to: 34 }); B(0.16, { f: 600, to: 160, g: 0.5 * v }); }, hit: () => { B(0.22, { f: 1300, to: 260, g: 0.7 }); T(260, 0.24, { type: 'square', g: 0.16, to: 70 }); },
      cat: () => { T(520, 0.16, { type: 'sawtooth', g: 0.12, to: 880 }); T(880, 0.34, { type: 'sawtooth', g: 0.12, to: 420, at: 0.15 }); T(1760, 0.3, { type: 'sine', g: 0.05, to: 840, at: 0.15 }); }, slice: () => { B(0.05, { f: 3200, g: 0.4 }); T(300, 0.2, { type: 'triangle', g: 0.3, to: 1200, at: 0.04 }); T(1568, 0.5, { type: 'sine', g: 0.16, at: 0.1 }); },
      beachball: () => [0, 0.22, 0.38].forEach((at, i) => T(190 + i * 40, 0.18, { type: 'sine', g: 0.4, to: 460 + i * 60, at })), snowball: () => { B(0.9, { f: 200, to: 700, g: 0.6, type: 'lowpass' }); T(70, 0.9, { type: 'sine', g: 0.35, to: 120 }); }, tyre: () => [0, 0.2, 0.34].forEach((at) => { T(130, 0.14, { type: 'triangle', g: 0.4, to: 65, at }); B(0.06, { f: 900, g: 0.25, at }); }),
      fireball: () => { B(1.1, { f: 2600, to: 240, g: 0.6 }); T(320, 1, { type: 'sawtooth', g: 0.07, to: 60 }); }, meteor: () => { B(1.1, { f: 4200, to: 500, g: 0.4 }); T(1600, 1, { type: 'sine', g: 0.1, to: 180 }); }, crab: () => [0, 0.09, 0.24, 0.33].forEach((at) => B(0.035, { f: 3300, g: 0.45, at, q: 5 })), invader: () => [147, 131, 117, 110].forEach((f, i) => T(f, 0.15, { type: 'square', g: 0.2, at: i * 0.17 })),
      count: () => T(440, 0.28, { g: 0.22 }), go: () => { T(880, 0.7, { g: 0.25 }); T(1108, 0.7, { g: 0.15 }); }, lap: () => [659, 880, 1175].forEach((f, i) => T(f, 0.16, { type: 'triangle', g: 0.2, at: i * 0.08 })), place: () => T(700, 0.12, { type: 'triangle', g: 0.13, to: 1050 }),
      win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => T(f, 0.3, { g: 0.13, at: i * 0.13 })), lose: () => [523, 494, 440, 392].forEach((f, i) => T(f, 0.3, { type: 'triangle', g: 0.18, at: i * 0.18 })), unlock: () => [784, 988, 1175, 1568].forEach((f, i) => T(f, 0.35, { type: 'triangle', g: 0.18, at: 0.5 + i * 0.1 })),
    })[n]?.();
  }
  _music() {
    const c = this.ctx, s = this.track; if (!s || c.state !== 'running' || document.hidden) { this.next = c.currentTime + 0.1; return; }
    // the last lap plays faster, a tone higher, with every voice in
    const F = this.final, [bpm, base, sc, bars, wave] = s, root = base + (F ? 2 : 0), dt = 60 / (bpm * (F ? 1.09 : 1)) / 4, out = this.mus;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.18) {
      const n = this.step++, q = n % 16, bar = Math.floor(n / 16), ch = root + bars[bar % 4], at = this.next - c.currentTime, sec = F ? 1 + (Math.floor(bar / 4) % 2) : Math.floor(bar / 8) % 3;
      if (q % 4 === 0) this.tone(150, 0.16, { type: 'sine', g: 0.75, to: 42, at, out }); if (q % 8 === 4) this.burst(0.14, { f: 1900, g: 0.4, at, out, q: 0.7 }); if (F && (q === 15 || (bar % 4 === 3 && q > 11))) this.burst(0.07, { f: 2300, g: 0.22, at, out, q: 0.7 }); if (F && q % 2) this.tone(hz(ch + 24 + sc[(q * 3 + bar) % 5]), dt * 0.9, { type: 'triangle', g: 0.06, at, out });
      if (F || q % 2 === 0 || (sec && q % 4 === 3)) this.burst(0.035, { f: 9000, type: 'highpass', g: q % 4 === 2 ? 0.22 : 0.09, at, out });
      if ([0, 3, 6, 8, 11, 14].includes(q)) this.tone(hz(ch - 12 + (q === 14 ? 7 : 0)), dt * 1.7, { type: 'sawtooth', g: 0.26, at, out });
      if (q % 4 === 2) for (const i of [0, 2, 3]) this.tone(hz(ch + 12 + sc[i]), dt * 1.4, { type: 'triangle', g: 0.09, at, out });
      if (sec > 0) { const h = Math.imul(bar % 4 * 16 + q + 7 + sec * 91, 2654435761) >>> 0; if (h % 100 < 56 || q === 0) this.tone(hz(root + 24 + sc[(h >>> 8) % 5] + ((h >>> 12) % 3 === 0 ? 12 : 0)), dt * 1.8, { type: wave, g: 0.075, at, out }); }
      this.next += dt;
    }
  }
}
