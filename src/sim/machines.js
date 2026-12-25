import { AIR } from './car.js';
import { strike } from './live.js';

/**
 * Moving parts that belong to a piece of track: boxing gloves and rings of fire. Unlike the room moments they are always on,
 * in time trials too. Everything follows from the race clock, so there is nothing to send to other players.
 */
export const PUNCH = { every: 2.5, warn: 0.6, out: 0.14, hold: 0.5, back: 0.55 };
const OUT = PUNCH.warn + PUNCH.out, HOLD = OUT + PUNCH.hold, END = HOLD + PUNCH.back, REACH = 1.2, RING = { d: 6.4, low: -5, high: 10 }, clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

export class Machines {
  constructor(track) {
    this.track = track; const of = (type) => track.features.filter((f) => f.type === type);
    this.gloves = of('glove').map((f, i) => ({ id: 900 + i, s: f.from, side: f.side, ph: f.ph * PUNCH.every, hw: track.hw[track.index(f.from)], what: 'glove' })); this.rings = of('ring').map((f) => f.from); this.items = [];
  }
  /** How far a glove is out at a time (0 to 1), and how far it is into its cycle. */
  static at(g, time) { const q = (((time + g.ph) % PUNCH.every) + PUNCH.every) % PUNCH.every; return { q, out: q < PUNCH.warn || q > END ? 0 : q < OUT ? clamp((q - PUNCH.warn) / PUNCH.out) : q < HOLD ? 1 : 1 - clamp((q - HOLD) / PUNCH.back) }; }
  /** The knuckles, as a distance across the road. */
  static edge(g, out) { return g.side * (g.hw + 0.6 - out * (g.hw * REACH + 0.6)); }
  step(race) {
    const { track, items } = this; items.length = 0;
    for (const g of this.gloves) {
      const { q, out } = Machines.at(g, race.time), rail = g.side * (g.hw + 2), soon = q < HOLD || q > PUNCH.every - 0.7, edge = Machines.edge(g, soon && q < OUT ? 1 : q > END ? 1 : out); // drivers see the whole punch coming
      items.push({ id: g.id, s: g.s, d: Machines.edge(g, out), lo: Math.min(rail, edge), hi: Math.max(rail, edge), hs: 1.7, hot: out > 0.3, warn: soon, vd: 0, vs: 0, what: 'glove' });
    }
    if (items.length) strike(race, track, items);
    for (const s of this.rings) for (const e of race.entrants) {
      const { car } = e; if (car.mode !== AIR || race.time - (e.ringT ?? -9) < 1) continue; const q = track.delta(car.s, s);
      if (q < 0 || q > 4 || Math.abs(car.d) > RING.d || car.h < RING.low || car.h > RING.high) continue;
      e.ringT = race.time; car.boost = Math.min(1, car.boost + 0.15); race.events.push({ t: 'ring', slot: e.slot, s }); race.move(e, 'Ring of fire');
    }
  }
}
