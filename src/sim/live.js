import { F_GAP, F_STICKY, F_OPEN, F_BUILT } from './trackBuilder.js';
import { GROUND } from './car.js';
import { rng, hash } from './rng.js';

/**
 * Room moments: a cat's paw, flying toast, a runaway ball. They live in the simulation, in track coordinates, so every
 * peer sees the same thing and rivals can dodge. Nothing here can throw a car off the track; a hit costs speed and a combo.
 * On the last lap there is more of everything, but always in single file, so one side of the road stays open.
 *  roll  - comes in from the side and rolls ahead of you, weaving
 *  drop  - marked landing spots, then something lands and stays for a while; one side of the road always stays free
 *  swipe - reaches over one side of the road after a clear warning
 *  cross - walks from rail to rail without stopping
 */
export const MOMENTS = {
  playroom: { kind: 'roll', what: 'beachball', r: 2.4, v: 30, call: 'Runaway ball!' },
  winter: { kind: 'roll', what: 'snowball', r: 2.4, v: 34, call: 'Snowball!' },
  workshop: { kind: 'roll', what: 'tyre', r: 2.2, v: 38, call: 'Loose tyre!' },
  garden: { kind: 'swipe', what: 'cat', call: 'Mind the paw!' },
  kitchen: { kind: 'drop', what: 'slice', r: 1.9, stay: 3.2, call: 'Toast incoming!' },
  volcano: { kind: 'drop', what: 'fireball', r: 1.8, stay: 2.4, call: 'Fireballs!' },
  moon: { kind: 'drop', what: 'meteor', r: 1.8, stay: 2.6, call: 'Meteors!' },
  beach: { kind: 'cross', what: 'crab', r: 2.2, call: 'Crab crossing!' },
  arcade: { kind: 'cross', what: 'invader', r: 2.4, call: 'Invaders!' },
};
export const ROLL_LEN = 150, DROP_GAP = 15;
export const SWIPE = { warn: 1.15, strike: 1.35, hold: 2.0, end: 2.5 };
const NEED = { roll: 60, drop: 62, swipe: 12, cross: 24 }, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), tri = (x) => { const f = x - Math.floor(x); return f < 0.5 ? f * 4 - 1 : 3 - f * 4; };

/** Is there room for something big standing next to the road here? Returns the free side, or 0. */
function besides(track, s, first) {
  const o = track.index(s) * 3, { pos, T, n } = track, l = Math.hypot(T[o], T[o + 2]) || 1;
  for (const side of [first, -first]) {
    const off = side * (track.hw[o / 3] + 14), x = pos[o] - (T[o + 2] / l) * off, z = pos[o + 2] + (T[o] / l) * off; let ok = true;
    for (let i = 0; i < n && ok; i += 2) if (Math.abs(track.delta(i * track.ds, s)) > 30 && Math.hypot(pos[i * 3] - x, pos[i * 3 + 2] - z) < track.hw[i] + 14) ok = false;
    if (ok) return side;
  }
  return 0;
}

/** Calm, flat stretches with a clear view and time to recover before the next jump. */
export function findSpots(track, kind, seed, want = 3) {
  const r = rng(seed), L = track.length, bend = kind === 'roll' ? 0.012 : 0.006, list = [];
  const fine = (s, soft) => {
    for (let q = -20; q <= NEED[kind]; q += 4) { const i = track.index(s + q); if (track.flags[i] & (F_GAP | F_STICKY | F_OPEN | F_BUILT) || Math.abs(track.kG[i]) > bend || track.N[i * 3 + 1] < (kind === 'roll' ? 0.85 : 0.95)) return false; }
    if (kind !== 'roll') for (const p of track.pads) { const q = track.delta(p.s, s); if (q > -p.len - 8 && q < NEED[kind] + 8) return false; }
    for (const g of track.gaps) { const a = track.delta(g.from, s), b = track.delta(s, g.to); if ((a > 0 && a < NEED[kind] + (soft ? 45 : 110)) || (b > 0 && b < (soft ? 80 : 130))) return false; }
    return true;
  };
  for (const soft of [false, true]) for (let s = 130; s < L - 90; s += 6) {
    if (list.some((q) => q.s === s) || !fine(s, soft)) continue;
    const y = track.pos[track.index(s) * 3 + 1], big = kind === 'swipe' || kind === 'drop', side = big ? besides(track, s, r() < 0.5 ? -1 : 1) : r() < 0.5 ? -1 : 1;
    if (kind === 'swipe' && (!side || y > 24)) continue;
    list.push({ s, side: side || 1, stand: !!side, y, rank: (soft ? 10 : 0) + (big ? (side ? 0 : 4) + y / 12 : 0) + r() * 2 });
  }
  list.sort((a, b) => a.rank - b.rank); const out = [];
  for (const near of [L / 5, 130]) for (const q of list) if (out.length < want && out.every((o) => Math.abs(track.delta(o.s, q.s)) > near)) out.push(q);
  return out;
}

export class Live {
  constructor(track, theme, id, { laps, wild = false } = {}) {
    this.track = track; this.def = MOMENTS[theme]; this.laps = laps; const r = rng(hash('live' + id));
    // the first lap is for learning the track, one moment joins on lap two, everything on the last lap
    this.spots = findSpots(track, this.def.kind, hash('spot' + id)).map((q, i) => ({ s: q.s, side: q.side, stand: q.stand, t: -1, lap: 0, from: wild ? 1 : i === 0 ? 2 : Math.max(2, laps), ph: r(), alt: r() }));
    this.items = []; this.was = new Map();
  }
  final(sp) { return sp.lap >= this.laps; }
  step(race, dt) {
    const { def, track, spots, items } = this, humans = race.humans, refs = (humans.length ? humans : race.entrants).filter((e) => e.finish === null);
    for (const sp of spots) {
      if (sp.t >= 0) sp.t += dt;
      for (const e of refs) {
        if (e.lap < sp.from || e.lap <= sp.lap) continue;
        const q = track.delta(sp.s, e.car.s), v = clamp(e.car.speed, 40, 110);
        if (q <= 0 || q > (def.kind === 'cross' ? 230 : v * (def.kind === 'swipe' ? 1.75 : 1.6))) continue;
        if (sp.t < 0 || def.kind !== 'cross') sp.t = 0; // once out, crabs keep walking
        sp.lap = e.lap; race.events.push({ t: 'live', slot: e.slot, what: def.what, call: def.call, side: sp.side }); break;
      }
    }
    const { was } = this; was.clear(); for (const it of items) was.set(it.id, it.d);
    items.length = 0; for (const [i, sp] of spots.entries()) if (sp.t >= 0) this._place(sp, i, race.time);
    for (const it of items) { it.vd ??= was.has(it.id) && def.kind !== 'swipe' ? clamp((it.d - was.get(it.id)) / dt, -14, 14) : 0; it.vs = def.kind === 'roll' ? def.v : 0; }
    if (items.length) strike(race, track, items);
  }
  _add(sp, i, k, s, d, r, hs, hot, x = {}) { this.items.push({ id: i * 8 + k, sp, s: this.track.wrap(s), d, lo: d - r * 0.82, hi: d + r * 0.82, hs, hot, what: this.def.what, ...x }); }
  _place(sp, i, time) {
    const { def, track } = this, hw = track.hw[track.index(sp.s)], t = sp.t, more = this.final(sp);
    if (def.kind === 'roll') for (let k = 0; k < (more ? 2 : 1); k++) {
      const q = t - k * 0.9, side = sp.side, end = ROLL_LEN / def.v, A = hw - def.r - 0.8; if (q < 0 || q > end + 1.4) continue;
      const s = sp.s + def.v * Math.min(q, end + 0.5), c = Math.cos(Math.max(0, t - 0.55) * 1.15), into = clamp(q / 0.55, 0, 1), out = Math.max(0, q - end);
      const d = side * A * c + (1 - into) * side * 9 + Math.sign(side * c || 1) * out * 16; // in over one rail, out over the other
      this._add(sp, i, k, s, d, def.r, def.r * 0.8, q > 0.5 && !out, { h: (1 - into) ** 2 * 12 + Math.abs(Math.sin(q * 5)) * Math.exp(-q * 1.6) * 5 - out * out * 14, roll: (def.v * q) / def.r, q, warn: q > 0.2 && !out });
    }
    if (def.kind === 'drop') for (let k = 0; k < (more ? 5 : 3); k++) {
      const land = 1.3 + k * 0.17, d = sp.side * (hw - def.r - 0.3 - [0.2, 3.4, 0.6, 3.8, 0][k]) + (sp.ph - 0.5) * 0.6, age = t - land; if (age > def.stay + 0.5) continue;
      this._add(sp, i, k, sp.s + k * DROP_GAP, d, def.r, def.r, age > -0.05 && age < def.stay, { age, fall: clamp(1 + age / Math.min(land, 1.1), 0, 1), warn: age < def.stay, gone: clamp((age - def.stay) / 0.5, 0, 1) });
    }
    if (def.kind === 'swipe') {
      const cyc = more ? 2 : 1, n = Math.min(cyc - 1, Math.floor(t / 2.6)), q = t - n * 2.6; if (q > SWIPE.end) return;
      const down = clamp((q - SWIPE.warn) / (SWIPE.strike - SWIPE.warn), 0, 1), back = clamp((q - SWIPE.hold) / (SWIPE.end - SWIPE.hold), 0, 1), reach = hw - down * (1 - back) * hw * 0.95; // how far the near edge is still free
      const a = sp.side * (hw + 2), b = sp.side * reach; this._add(sp, i, 0, sp.s, b, 0, 2.2, down > 0.35 && back < 0.4, { q, down, back }); const it = this.items.at(-1); it.lo = Math.min(a, b); it.hi = Math.max(a, b); it.warn = back < 0.5; if (q < SWIPE.strike) { it.lo = Math.min(a, sp.side * hw * 0.05); it.hi = Math.max(a, sp.side * hw * 0.05); }
    }
    if (def.kind === 'cross') for (let k = 0; k < (more ? 2 : 1); k++) {
      const A = hw - def.r, ph = time / (def.what === 'invader' ? 5.2 : 4.4) + sp.ph + k * 0.04, step = def.what === 'invader' ? 7 : 0, w = tri(ph), d = A * (step ? Math.round(w * step) / step : w);
      this._add(sp, i, k, sp.s + k * 18, d, def.r, 1.5, t > 0.4, { grow: clamp(t / 0.4, 0, 1), warn: true, dir: ph - Math.floor(ph) < 0.5 ? 1 : -1, vd: (ph - Math.floor(ph) < 0.5 ? 4 : -4) * A / (step ? 5.2 : 4.4) });
    }
  }
}
/** Cars that touch something hot lose speed and their combo; a narrow miss counts for the player. */
export function strike(race, track, items) {
  for (const e of race.entrants) {
    const { car } = e; if (car.mode !== GROUND) continue;
    for (const it of items) {
      if (!it.hot) continue;
      const q = track.delta(it.s, car.s), near = Math.max(it.lo - car.d, car.d - it.hi) - car.k.wid / 2;
      if (Math.abs(q) > it.hs + car.k.len / 2) continue;
      if (near > 0) { if (near < 1.3 && e.brush !== it.id && car.vx > 45) { e.brush = it.id; race.nearMiss(e); } continue; }
      if (car.ghostT > 0) continue;
      const away = Math.sign(car.d - (it.lo + it.hi) / 2) || 1; e.brush = it.id;
      race.events.push({ t: 'hit', slot: e.slot, what: it.what, v: car.vx }); race.dropCombo(e);
      car.vx = Math.max(24, car.vx * 0.52); car.vy += away * 11; car.ghostT = 1.1; e.stats.hits = (e.stats.hits ?? 0) + 1; break;
    }
  }
}
