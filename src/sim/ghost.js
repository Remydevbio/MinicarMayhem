import { Race, TICK } from './race.js';
import { defaultCar } from '../data/garage.js';
/**
 * Ghost laps. A lap is stored as where the car was, 20 times a second, rather than as inputs: browsers may differ in the last
 * bit of sin(), and a ghost has to look the same everywhere. Seven 16-bit numbers a sample, about 9 kB for a 30 second lap.
 */
const EVERY = 6, W = 7, P = 25, clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
function quat(f, u) { // basis left, up, forward
  const l = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], [a, b, c] = [l, u, f], tr = a[0] + b[1] + c[2]; let x, y, z, w, s;
  if (tr > 0) { s = Math.sqrt(tr + 1) * 2; w = s / 4; x = (b[2] - c[1]) / s; y = (c[0] - a[2]) / s; z = (a[1] - b[0]) / s; }
  else if (a[0] > b[1] && a[0] > c[2]) { s = Math.sqrt(1 + a[0] - b[1] - c[2]) * 2; w = (b[2] - c[1]) / s; x = s / 4; y = (b[0] + a[1]) / s; z = (c[0] + a[2]) / s; }
  else if (b[1] > c[2]) { s = Math.sqrt(1 + b[1] - a[0] - c[2]) * 2; w = (c[0] - a[2]) / s; x = (b[0] + a[1]) / s; y = s / 4; z = (c[1] + b[2]) / s; }
  else { s = Math.sqrt(1 + c[2] - a[0] - b[1]) * 2; w = (a[1] - b[0]) / s; x = (c[0] + a[2]) / s; y = (c[1] + b[2]) / s; z = s / 4; }
  const k = (w < 0 ? -1 : 1) / Math.hypot(x, y, z, w); return [x * k, y * k, z * k];
}
/** Follows one entrant and keeps its fastest lap. Call after every race.step(). */
export class Recorder {
  constructor(race, slot) { this.race = race; this.e = race.entrants[slot]; this.lap = 0; this.buf = []; this.best = null; this.L = race.track.length; }
  step() {
    const { race, e } = this; if (!race.started) return;
    const lap = race.solo ? e.lap : Math.max(1, e.lap); if (!lap) return;
    if (lap !== this.lap) {
      if (this.lap > 0) { const time = e.laps.at(-1); if (!this.best || time < this.best.time) this.best = { time, data: Int16Array.from(this.buf) }; }
      this.lap = lap; this.buf = []; this.t0 = race.tick;
    }
    if (lap > race.laps || (race.tick - this.t0) % EVERY) return;
    const { car } = e, q = quat(car.fwd, car.up), g = e.progress - (lap - 1) * this.L;
    this.buf.push(((g + 100) / (this.L + 200)) * 65535 - 32768, ...car.p.map((x) => x * P), ...q.map((x) => x * 32767));
  }
}
export class Ghost {
  constructor({ time, data, look, name }, L) { this.time = time; this.a = data; this.n = data.length / W; this.L = L; this.look = look; this.name = name; this.rate = 1; }
  /** The same line, driven in another time. */
  scaled(time) { const g = new Ghost({ time, data: this.a, look: this.look, name: this.name }, this.L); g.rate = this.time / time * this.rate; return g; }
  prog(i) { return ((this.a[i * W] + 32768) / 65535) * (this.L + 200) - 100; }
  at(t, o) {
    const x = clamp((t * this.rate) / (EVERY * TICK), 0, this.n - 1.001), i = Math.floor(x), k = x - i, a = this.a, j = i * W, m = j + W;
    for (let c = 0; c < 3; c++) o.p[c] = (a[j + 1 + c] + (a[m + 1 + c] - a[j + 1 + c]) * k) / P;
    const qa = [a[j + 4], a[j + 5], a[j + 6]].map((v) => v / 32767), qb = [a[m + 4], a[m + 5], a[m + 6]].map((v) => v / 32767), wa = Math.sqrt(Math.max(0, 1 - qa.reduce((s, v) => s + v * v, 0))), wb = Math.sqrt(Math.max(0, 1 - qb.reduce((s, v) => s + v * v, 0)));
    const sg = qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + wa * wb < 0 ? -1 : 1, q = [0, 1, 2].map((c) => qa[c] + (qb[c] * sg - qa[c]) * k); q.push(wa + (wb * sg - wa) * k); const l = Math.hypot(...q); o.q = q.map((v) => v / l);
    return o;
  }
  /** When this ghost was `g` units into its lap. */
  timeAt(g) {
    let a = 0, b = this.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.prog(m) <= g) a = m; else b = m; }
    const pa = this.prog(a), pb = this.prog(b); return ((a + clamp((g - pa) / Math.max(1e-3, pb - pa), 0, 1) * (b - a)) * EVERY * TICK) / this.rate;
  }
  toJSON() { const b = new Uint8Array(this.a.buffer, this.a.byteOffset, this.a.byteLength); let s = ''; for (const x of b) s += String.fromCharCode(x); return { v: 1, time: this.time, look: this.look, data: btoa(s) }; }
  static from(j, L) { const s = atob(j.data), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new Ghost({ ...j, data: new Int16Array(b.buffer) }, L); }
}
/** A tidy lap in a stock car. Medal times are set from it and medal ghosts drive it, a little slower or faster. */
export function referenceLap(trackId) {
  const race = new Race({ trackId, seed: 1, laps: 3, live: false, coins: false, entrants: [{ id: 'ref', name: 'ref', kind: 'ai', skill: 1, levels: {}, look: defaultCar('comet') }] }), rec = new Recorder(race, 0);
  while (race.entrants[0].finish === null && race.time < 240) { race.step(); rec.step(); }
  return new Ghost({ ...rec.best, look: defaultCar('comet') }, race.track.length);
}
