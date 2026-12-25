import { Car, makeInput, GROUND } from './car.js';
import { AiDriver } from './ai.js';
import { getTrack } from './tracks.js';
import { rng, hash } from './rng.js';
import { tune, COIN, DRIFTS, COMBO_TIME, comboPay } from '../data/garage.js';
import { F_GAP, F_STICKY } from './trackBuilder.js';
import { Live } from './live.js';
import { Machines } from './machines.js';

export const TICK = 1 / 120;
export const COUNTDOWN = 3.6;
export const RUN_UP = 70;

/**
 * One race. Entrants: { id, name, kind: 'local' | 'ai' | 'remote', look, levels, skill? }.
 * Feed `inputs[slot]` for local/remote entrants, call step() at TICK. Holds no rendering state,
 * so a server or a peer can run exactly the same object. `live: false` keeps the room still.
 * `solo` is a time trial: one car, a run-up, and a clock that starts at the line.
 * `twist` is a rule of the daily race: 'coins', 'boost' or 'wild' change the simulation, the others only the field or the light.
 */
export class Race {
  constructor({ trackId, entrants, seed = 1, laps, live = true, coins = true, solo = false, twist = null }) {
    const { def, track } = getTrack(trackId);
    this.def = def; this.track = track; this.laps = laps ?? def.laps; this.seed = seed; this.solo = solo; this.twist = twist; this.tick = solo ? Math.round((COUNTDOWN - 1.7) / TICK) : 0;
    const rand = rng(seed ^ hash(trackId));
    this.entrants = entrants.map((e, i) => {
      const car = new Car(track, tune(e.look.chassis, e.levels));
      const row = Math.floor(i / 2), d = i % 2 ? 3.4 : -3.4, back = solo ? RUN_UP : 9 + row * 7.5 + (i % 2) * 3;
      car.reset(-back, solo ? 0 : d);
      const skill = e.skill ?? def.ai;
      return {
        ...e, slot: i, car, progress: -back, lap: 0, lapStart: 0, laps: [], best: null, finish: null, place: i + 1, coins: 0, drift: { q: 0, off: 0 }, combo: { n: 0, t: 0 }, start: e.launch ?? null, held: false, ahead: {}, stats: { air: 0, tricks: 0, crashes: 0, top: 0 },
        skill, ai: new AiDriver(rng(seed + i * 977 + hash(trackId)), skill),
      };
    });
    this.inputs = this.entrants.map(makeInput);
    this.events = [];
    // coins laid in short lines, seeded so every peer sees the same ones
    this.coins = []; const rush = twist === 'coins';
    if (coins) for (let s = 120; s < track.length - 80; s += rush ? 42 + rand() * 18 : 95 + rand() * 90) {
      const d = (rand() - 0.5) * 9, curve = (rand() - 0.5) * 1.2;
      for (let q = 0; q < 5; q++) {
        const cs = s + q * 7;
        if (track.flag(cs) & (F_GAP | F_STICKY) || track.flag(cs + 5) & F_GAP) continue;
        this.coins.push({ s: cs, d: d + curve * q, t: 0 });
      }
    }
    this.live = live ? new Live(track, def.theme, def.id, { laps: this.laps, wild: twist === 'wild' }) : null; this.machines = new Machines(track);
  }

  get time() { return this.tick * TICK - COUNTDOWN; }
  get started() { return this.time >= 0; }
  /** Everything on the road that a driver should avoid. */
  get hazards() { const a = this.live?.items ?? [], b = this.machines.items; return b.length ? [...a, ...b] : a; }
  get humans() { return this.entrants.filter((e) => e.kind !== 'ai'); }

  step() {
    const dt = TICK, live = this.started, room = this.hazards, cars = this.entrants.map((e) => e.car);
    this.tick++;
    const lead = Math.max(...this.humans.map((e) => e.progress), -1e9);
    for (const e of this.entrants) {
      const { car } = e, inp = this.inputs[e.slot]; this._start(e, inp);
      if (!live) continue;
      if (e.kind === 'ai' || e.finish !== null) e.ai.drive(car, inp, cars, dt, room);
      if (e.kind === 'ai') {
        // rubber band: subtle, bounded, and never on the human
        const gap = this.humans.length ? e.progress - lead : 0;
        const band = gap > 0 ? -Math.min(0.09, gap / 2600) : Math.min(0.05, -gap / 5200);
        car.power = e.skill * (1 + band) * Math.min(1, 0.8 + this.time * 0.05);
      }
      if (this.twist === 'boost') car.boost = Math.min(1, car.boost + 0.3 * dt);
      if (e.finish !== null) { inp.throttle = 0.6; inp.boost = false; }
      e.progress += car.step(inp, dt);
      e.stats.top = Math.max(e.stats.top, car.speed);
      for (const ev of car.events) {
        const o = typeof ev === 'string' ? { t: ev } : ev;
        if (o.t === 'land') this._landed(e, o);
        if (o.t === 'crash') e.stats.crashes++;
        if (e.drift.q >= 1 && (o.t === 'crash' || (o.t === 'wall' && o.v > 9))) { this.events.push({ t: 'driftLost', slot: e.slot, q: e.drift.q }); e.drift.q = 0; }
        if (o.t === 'crash' || (o.t === 'wall' && o.v > 9)) this.dropCombo(e);
        this.events.push({ ...o, slot: e.slot });
      }
      car.events.length = 0;
      if (e.finish === null) { this._drift(e); this._combo(e); }
      this._laps(e);
    }
    if (live) { this._contacts(cars); this._draft(cars); this._coins(); this._passes(); this.live?.step(this, dt); this.machines.step(this); }
    this._places();
  }

  /** Sideways time pays coins once the slide is caught; hitting the rail on the way forfeits it. */
  _drift(e) {
    const { car, drift: q } = e, slide = Math.abs(car.vy);
    if (car.mode === GROUND && car.drifting > 0.5 && slide > 3 && car.vx > 28) { q.q += TICK * Math.min(1.5, 0.55 + slide / 16); q.off = 0; return; }
    if (q.q <= 0 || (q.off += TICK) < 0.3) return; // a short straighten-up links two slides
    let r = null; for (const [need, coins, label] of DRIFTS) if (q.q >= need) r = { t: 'drift', slot: e.slot, coins, label };
    q.q = 0; if (r) { e.coins += r.coins; e.stats.drifts = (e.stats.drifts ?? 0) + 1; this.events.push(r); this.move(e, 'Drift'); }
  }

  /** Boost pressed right on GO is a perfect start. Too early and the chance is gone. The same button on every device. */
  _start(e, inp) {
    const t = this.time, press = inp.boost && !e.held; e.held = inp.boost;
    if (e.start === null && press && t > -1.1 && t < 0.4) { const q = t < -0.32 ? 0 : Math.abs(t) < 0.16 ? 2 : 1; e.start = q; if (!q) this.events.push({ t: 'start', slot: e.slot, q }); }
    if (t < 0 || !(e.start > 0) || e.kicked) return;
    e.kicked = true; const q = e.start; e.car.vx += q > 1 ? 15 : 8; e.car.padT = q > 1 ? 0.5 : 0.3; e.car.slipT = q > 1 ? 1.1 : 0.7; this.events.push({ t: 'start', slot: e.slot, q }); if (q > 1) this.move(e, 'Perfect start');
  }
  _landed(e, o) {
    e.stats.air += o.air; e.stats.tricks += o.tricks; if (e.kind === 'ai') return;
    if (o.sloppy) { e.car.vx *= 0.88; e.car.vy += e.car.trickDir * 5; this.dropCombo(e); return; } // still upside down
    if (o.tricks) this.move(e, o.tricks > 1 ? `${o.tricks} rolls` : 'Roll', o.tricks);
    if (o.clean && o.air > 0.55) { e.car.boost = Math.min(1, e.car.boost + 0.06); e.car.padT = Math.max(e.car.padT, 0.25); if (o.tricks) this.move(e, 'Clean landing'); }
  }
  /** One more move in the player's chain. */
  move(e, what, n = 1) { if (e.kind === 'ai' || e.finish !== null) return; e.combo.n += n; e.combo.t = COMBO_TIME; e.stats.combo = Math.max(e.stats.combo ?? 0, e.combo.n); this.events.push({ t: 'move', slot: e.slot, what, n: e.combo.n }); }
  _combo(e) { const c = e.combo; if (!c.n) return; if (e.car.mode === GROUND && e.car.drifting < 0.5) c.t -= TICK; if (c.t <= 0) this._bank(e); }
  _bank(e) { const { n } = e.combo, coins = comboPay(n); e.combo.n = 0; if (coins) { e.coins += coins; this.events.push({ t: 'combo', slot: e.slot, n, coins }); } }
  dropCombo(e) { if (e.combo.n > 1) this.events.push({ t: 'comboLost', slot: e.slot, n: e.combo.n }); e.combo.n = 0; }
  nearMiss(e) { if (e.kind === 'ai' || this.time - (e.nearT ?? -9) < 1) return; e.nearT = this.time; e.car.boost = Math.min(1, e.car.boost + 0.05); this.move(e, 'Near miss'); }
  /** Squeezing past a rival at speed, without touching, is a near miss. */
  _passes() {
    for (const e of this.entrants) {
      if (e.kind === 'ai' || e.finish !== null) continue;
      for (const o of this.entrants) {
        if (o === e) continue; const a = e.car, b = o.car, q = this.track.delta(b.s, a.s), was = e.ahead[o.slot]; e.ahead[o.slot] = q;
        if (was > 0 && q <= 0 && was < 8 && a.mode === GROUND && b.mode === GROUND && a.vx - b.vx > 7 && Math.abs(a.d - b.d) - (a.k.wid + b.k.wid) / 2 < 1.1) this.nearMiss(e);
      }
    }
  }

  _laps(e) {
    if (e.finish !== null) return;
    const lap = Math.floor(e.progress / this.track.length) + 1;
    if (lap <= e.lap) return;
    if (e.lap > 0) {
      const t = this.time - e.lapStart; e.laps.push(t);
      if (e.best === null || t < e.best) e.best = t;
      this.events.push({ t: 'lap', slot: e.slot, lap, time: t });
    }
    e.lap = lap; e.lapStart = e.lap === 1 && !this.solo ? 0 : this.time;
    if (lap > this.laps) { this._bank(e); e.finish = this.time; this.events.push({ t: 'finish', slot: e.slot }); }
  }

  _places() {
    const o = [...this.entrants].sort((a, b) => (a.finish ?? 1e9) - (b.finish ?? 1e9) || b.progress - a.progress || a.slot - b.slot);
    o.forEach((e, i) => { e.place = i + 1; });
    this.order = o;
  }

  _contacts(cars) {
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      if (a.mode !== GROUND || b.mode !== GROUND || a.ghostT > 0 || b.ghostT > 0 || a.slipT > 0 || b.slipT > 0) continue;
      const ds = this.track.delta(b.s, a.s), dd = b.d - a.d, ox = (a.k.len + b.k.len) / 2 - Math.abs(ds), oy = (a.k.wid + b.k.wid) / 2 - Math.abs(dd);
      if (ox <= 0 || oy <= 0) continue;
      const ma = a.k.mass, mb = b.k.mass, wa = mb / (ma + mb), wb = 1 - wa;
      if (oy < ox * 0.75) {
        const s = Math.sign(dd) || 1, rel = a.vy - b.vy, push = Math.max(2.5, rel * s * 0.8);
        a.d -= s * oy * wa; b.d += s * oy * wb; a.vy -= s * push * wa; b.vy += s * push * wb;
        if (rel * s > 2) this.events.push({ t: 'bump', slot: i, other: j, v: rel * s });
      } else {
        const s = Math.sign(ds) || 1, rel = (a.vx - b.vx) * s;
        a.s = this.track.wrap(a.s - s * ox * wa); b.s = this.track.wrap(b.s + s * ox * wb);
        this.entrants[i].progress -= s * ox * wa; this.entrants[j].progress += s * ox * wb;
        if (rel > 0) { a.vx -= s * rel * wa * 1.15; b.vx += s * rel * wb * 1.15; if (rel > 3) this.events.push({ t: 'bump', slot: i, other: j, v: rel }); }
      }
      a._pose(); b._pose();
    }
  }

  _draft(cars) {
    for (const a of cars) {
      let w = 0;
      if (a.mode === GROUND && a.vx > 40) for (const b of cars) {
        if (a === b) continue;
        const q = this.track.delta(b.s, a.s);
        if (q > 4 && q < 26 && Math.abs(b.d - a.d) < 1.9) w = 1;
      }
      a.draft += (w - a.draft) * 0.02;
      if (a.draft > 0.5) a.boost = Math.min(1, a.boost + 0.06 * TICK);
    }
  }

  _coins() {
    for (const c of this.coins) {
      if (c.t > 0) { c.t -= TICK; continue; }
      for (const e of this.entrants) {
        const { car } = e;
        if (car.mode === GROUND && Math.abs(car.d - c.d) < 2.1 && Math.abs(this.track.delta(car.s, c.s)) < 2.6) {
          c.t = e.kind === 'ai' ? 1.5 : 6; e.coins += COIN; // rivals never strip the road bare
          car.boost = Math.min(1, car.boost + 0.035 * car.k.boost);
          this.events.push({ t: 'coin', slot: e.slot });
          break;
        }
      }
    }
  }

  drainEvents() { const e = this.events; this.events = []; return e; }

  /** Compact binary state, see net/protocol.js. */
  snapshot() {
    const n = this.entrants.length, stride = Car.SIZE + 3, room = this.live?.spots ?? [], a = new Float32Array(2 + n * stride + room.length * 2);
    a[0] = this.tick; a[1] = n;
    this.entrants.forEach((e, i) => { let o = e.car.write(a, 2 + i * stride); a[o++] = e.progress; a[o++] = e.lap; a[o] = e.finish ?? -1; });
    room.forEach((q, i) => a.set([q.t, q.lap], 2 + n * stride + i * 2));
    return a;
  }
  applySnapshot(a) {
    const n = a[1], stride = Car.SIZE + 3;
    this.tick = a[0];
    for (let i = 0; i < n; i++) { const e = this.entrants[i]; let o = e.car.read(a, 2 + i * stride); e.progress = a[o++]; e.lap = a[o++]; e.finish = a[o] < 0 ? null : a[o]; }
    this.live?.spots.forEach((q, i) => { q.t = a[2 + n * stride + i * 2]; q.lap = a[3 + n * stride + i * 2]; });
    this._places();
  }
}
