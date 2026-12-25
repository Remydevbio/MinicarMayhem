import { AIR, GROUND } from './car.js';
import { F_GAP, F_OPEN } from './trackBuilder.js';
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Rival driver. Produces the same input struct a human does, so the sim cannot tell them apart. */
export class AiDriver {
  constructor(rand, skill) {
    this.rand = rand; this.skill = skill;
    this.bias = (rand() - 0.5) * 7; this.t = rand() * 10; this.nerve = 0.4 + rand() * 0.6; this.boostHold = 0;
  }
  drive(car, inp, cars, dt, hazards) {
    const tr = car.track; this.t += dt;
    inp.throttle = 1; inp.brake = 0; inp.drift = false; inp.boost = false;
    const v = Math.max(5, car.speed), i = tr.index(car.s), at = (q) => tr.index(car.s + q);
    if (car.mode === AIR) {
      inp.steer = clamp((this.bias * 0.4 - car.d) * 0.12, -1, 1);
      inp.drift = this.nerve > 0.75 && car.airT > 0.2 && car.airT < 0.45;
      return inp;
    }
    if (car.mode !== GROUND) return inp;
    // racing line: aim inside of the curvature coming up
    let kg = 0, peak = 0, open = false, gap = false;
    for (let q = 0; q <= 5; q++) { const j = at(v * 0.17 * q + 4); kg += tr.kG[j] / 6; peak = Math.max(peak, Math.abs(tr.kG[j])); open ||= tr.flags[j] & F_OPEN; gap ||= tr.flags[j] & F_GAP; }
    const hw = tr.hw[i];
    let want = clamp(kg * 420, -hw * 0.55, hw * 0.55) + this.bias * (open || gap ? 0.25 : 0.7) + Math.sin(this.t * 0.6) * 0.8;
    // grab boost pads that are near, and go around slower cars
    for (const p of tr.pads) { const q = tr.delta(p.s, car.s); if (q > 0 && q < 90) want = p.d + this.bias * 0.3; }
    for (const o of cars) {
      if (o === car || o.mode !== GROUND) continue;
      const q = tr.delta(o.s, car.s);
      if (q > 1 && q < 16 && Math.abs(o.d - car.d) < 3.2 && o.vx < car.vx + 2) want = o.d + (o.d > 0 ? -3.8 : 3.8);
    }
    let edge = 2.4, quick = 1.7;
    // keep out of whatever the room throws in; calm drivers see it coming, nervous ones late
    if (hazards?.length) {
      const no = [];
      for (const h of hazards) {
        const q = tr.delta(h.s, car.s), meet = (q - 3) / Math.max(12, v - h.vs); if (!h.warn || q < -4 || meet > 0.35 + 0.85 * this.nerve) continue;
        const m = h.vd * clamp(meet, 0, 0.9); no.push([h.lo + m - 1.9, h.hi + m + 1.9]); // where it will be when we get there
      }
      const free = (d) => Math.abs(d) < hw - 1.4 && no.every(([a, b]) => d <= a || d >= b);
      if (no.length && !free(want)) { let best = 1e9; for (const d of no.flat()) if (free(d) && Math.abs(d - car.d) < best) { best = Math.abs(d - car.d); want = d; } edge = 1.6; quick = 4.5; }
    }
    want = clamp(want, -hw + edge, hw - edge);
    const vR = clamp((want - car.d) * quick, -13, 13), psi = (vR - car.vy) / v;
    const avail = Math.min(2.7, car.k.grip / v);
    inp.steer = clamp(((psi - car.psi) * 5 + 0.4 * tr.kG[i] * v) / avail, -1, 1);
    const limit = Math.sqrt((car.k.grip * (0.8 + 0.25 * this.skill)) / Math.max(1e-4, peak * 0.42));
    if (v > limit * 1.08) { inp.throttle = 0; if (v > limit * 1.25) inp.brake = 0.5; }
    // spend boost on calm stretches
    this.boostHold -= dt;
    if (car.boost > 0.55 && peak < 0.012 && !gap) this.boostHold = 0.9 + this.nerve;
    inp.boost = this.boostHold > 0 && !gap;
    return inp;
  }
}
