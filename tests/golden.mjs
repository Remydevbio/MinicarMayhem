// Facts about the game that must not change by accident: lap times, rivals, handling, prices, prizes.
// `npm run golden` records them again after a change that is meant to alter them.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { ALL_TRACKS, getTrack, tierOf } from '../src/sim/tracks.js';
import { Race } from '../src/sim/race.js';
import { makeRivals } from '../src/sim/roster.js';
import { CHASSIS, SLOTS, UPGRADE_COST, defaultCar, prize, tune } from '../src/data/garage.js';

export const FILE = new URL('./golden.json', import.meta.url);
const digest = (x) => createHash('sha1').update(JSON.stringify(x)).digest('hex').slice(0, 12), round = (x) => Math.round(x * 1000) / 1000;

/** A fixed driver in a fixed car, alone, with nothing optional switched on. */
export function soloLap(trackId, chassis = 'comet') {
  const race = new Race({ trackId, seed: 1, laps: 2, live: false, entrants: [{ id: 'ref', name: 'ref', kind: 'ai', skill: 1, levels: {}, look: defaultCar(chassis) }] });
  while (race.entrants[0].finish === null && race.time < 240) race.step();
  return race.entrants[0].best;
}
export function record() {
  const tracks = {}, cars = {}, parts = {};
  ALL_TRACKS.forEach((d) => { const { track: t } = getTrack(d.id); tracks[d.id] = { name: d.name, laps: d.laps, length: round(t.length), shape: digest(Array.from(t.pos, (x) => Math.round(x * 20))), lap: round(soloLap(d.id)), rivals: digest(makeRivals(d, tierOf(d))) }; });
  for (const c of CHASSIS) if (!c.prize) cars[c.id] = { name: c.name, price: c.price, handling: tune(c.id), look: defaultCar(c.id) };
  for (const [slot, list] of Object.entries(SLOTS)) for (const [id, , price = 0] of list) parts[`${slot}:${id}`] = price;
  return { tracks, cars, parts, upgrades: UPGRADE_COST, prizes: [1, 2, 3, 4, 5, 6, 7, 8].map((p) => [1, 3, 5].map((s) => prize(p, s))) };
}
if (import.meta.url === `file://${process.argv[1]}`) { fs.writeFileSync(FILE, JSON.stringify(record(), null, 1) + '\n'); console.log('recorded', FILE.pathname.split('/').at(-1)); }
