// Is the field fair for an ordinary player at every point of the game? Plays the race list in order with a player who earns and
// spends like most: half of the coins go into tuning, half into cars. Prints the gap in seconds to the third place, which opens
// the next track, and to the first. Usage: node tools/dev/balance.mjs [part of parts]
import { TRACKS } from '../../src/sim/tracks.js';
import { Race, TICK } from '../../src/sim/race.js';
import { makeRivals } from '../../src/sim/roster.js';
import { CHASSIS, UPGRADES, UPGRADE_COST, defaultCar, prize } from '../../src/data/garage.js';

const [part = 0, parts = 1] = process.argv.slice(2).map(Number), RACES = 1.4; // some tracks take a second try
/** What the player owns on arriving at track `i`. */
export function career(i) {
  let earned = 0; for (let k = 0; k < i; k++) earned += RACES * (prize(2, TRACKS[k].stars) + 85) + 50; const lv = Object.fromEntries(UPGRADES.map((u) => [u.id, 0])); let left = earned / 2;
  for (;;) { const u = UPGRADES.reduce((a, b) => (lv[b.id] < lv[a.id] ? b : a)), cost = UPGRADE_COST[lv[u.id]]; if (!cost || cost > left) break; left -= cost; lv[u.id]++; }
  const cars = CHASSIS.filter((c) => c.price && c.price <= earned / 2).sort((a, b) => a.price - b.price); return { levels: lv, car: cars.at(-1)?.id ?? 'comet' };
}
/** A decent human: takes the racing line, drifts long bends, uses the boost, but gives away a little everywhere. */
export function finish(def, i, me, seed, hand = 0.965) {
  const mean = Object.values(me.levels).reduce((a, b) => a + b, 0) / 4, r = new Race({ trackId: def.id, seed, entrants: [...makeRivals(def, i, 7, mean), { id: 'me', name: 'me', kind: 'local', skill: 1, levels: me.levels, look: defaultCar(me.car) }] }), e = r.entrants.at(-1), inp = r.inputs.at(-1); e.car.power = hand;
  while (r.entrants.some((q) => q.finish === null) && r.time < 260) { if (e.finish === null) { e.ai.drive(e.car, inp, r.entrants.map((q) => q.car), TICK, r.hazards); const kg = e.car.track.kG[e.car.track.index(e.car.s + 12)]; if (e.car.mode === 0 && Math.abs(kg) > 0.008) { inp.drift = true; inp.steer = Math.max(-1, Math.min(1, inp.steer + Math.sign(kg) * 0.3)); } if (e.car.boost > 0.4 && e.car.mode === 0 && Math.abs(kg) < 0.012) inp.boost = true; } r.step(); r.drainEvents(); }
  const t = r.entrants.filter((q) => q !== e).map((q) => q.finish ?? 260).sort((a, b) => a - b); return { place: e.place, third: (e.finish ?? 260) - t[2], first: (e.finish ?? 260) - t[0] };
}
if (import.meta.url === `file://${process.argv[1]}`) TRACKS.forEach((d, i) => {
  if (i % parts !== part) return; const me = career(i), out = [1, 2, 3].map((s) => finish(d, i, me, s)), mean = (k) => out.reduce((a, o) => a + o[k], 0) / out.length, lv = Object.values(me.levels), rv = makeRivals(d, i).map((q) => q.levels.engine);
  console.log(`${String(i).padStart(2)} ${d.id.padEnd(19)} me ${me.car.padEnd(8)} ${lv.join(' ').padEnd(8)} rivals ${Math.min(...rv)}-${Math.max(...rv)}  place ${out.map((o) => o.place).join(' ')}  to third ${mean('third').toFixed(1).padStart(5)} s  to first ${mean('first').toFixed(1).padStart(5)} s`);
});
