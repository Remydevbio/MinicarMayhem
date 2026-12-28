import test from 'node:test';
import assert from 'node:assert/strict';
import { PIECES, assemble } from '../src/sim/kit.js';
import { TRACKS, addTrack, getTrack } from '../src/sim/tracks.js';
import { Race } from '../src/sim/race.js';
import { rng } from '../src/sim/rng.js';
import { makeRivals } from '../src/sim/roster.js';
import { defaultCar } from '../src/data/garage.js';

const KINDS = Object.keys(PIECES), show = (l) => l.map((p) => p.join('')).join(' ') || '(empty)';
const random = (r, n) => Array.from({ length: n }, () => { const k = KINDS[Math.floor(r() * KINDS.length)]; return [k, ...PIECES[k].opts.map((o) => Math.floor(r() * o.of.length))]; });
const some = (seed, count, fit = true) => { const r = rng(seed), out = []; while (out.length < count) { const l = random(r, 1 + Math.floor(r() * 11)), a = assemble(l); if (a.ok === fit) out.push([l, a]); } return out; };
const who = (kind, car = 'bolt', levels = {}) => ({ id: 'me', name: 'me', kind, levels, look: defaultCar(car), skill: 1 }), def = (id, theme = 'garden', laps = 1) => ({ id, name: id, theme, laps, ai: 0.95, stars: 1, own: true });
test('home-made tracks can be driven: beginner with hands off, stock car, tuned car', () => {
  const max = { engine: 10, gears: 10, tyres: 10, turbo: 10 }; let crashes = 0;
  for (const [n, [l, a]] of some(77, 36).entries()) {
    const id = `own-t${n}`; addTrack(def(id), a.track); const open = a.track.flags.some((f) => (f & 4) && !(f & 1));
    for (const e of [who('local'), who('ai', 'comet'), who('ai', 'apex', max)]) { const r = new Race({ trackId: id, seed: 3, laps: 1, live: false, entrants: [e] }), { car } = r.entrants[0]; r.inputs[0].throttle = 1; while (r.time < 200 && r.entrants[0].finish === null) { if (e.kind === 'local' && open) r.inputs[0].steer = Math.max(-1, Math.min(1, -car.d * 0.12 - car.psi * 3)); r.step(); } assert.ok(r.entrants[0].finish !== null, `${show(l)}: ${e.look.chassis} never finished`); assert.ok(r.entrants[0].stats.crashes <= 3, show(l)); crashes += r.entrants[0].stats.crashes; }
  }
  assert.ok(crashes <= 12, `${crashes} crashes in 108 laps`);
});
test('a full grid with everything in the room races on them in every world', () => {
  const worlds = [...new Set(TRACKS.map((t) => t.theme))]; for (const [n, [l, a]] of some(5, worlds.length).entries()) { const d = def(`own-g${n}`, worlds[n], 2); addTrack(d, a.track); const r = new Race({ trackId: d.id, seed: 4, entrants: [...makeRivals(d, 6), who('ai')] }); while (r.time < 400 && r.entrants.some((e) => e.finish === null)) r.step(); assert.ok(r.entrants.every((e) => e.finish !== null), `${worlds[n]} ${show(l)}`); }
});
test('a home-made track cannot take the place of a built-in one', () => { const { track } = assemble([]); assert.throws(() => addTrack(def('bedroom-blitz'), track)); assert.equal(getTrack('bedroom-blitz').def.name, 'Bedroom Blitz'); assert.throws(() => getTrack('own-nope')); });
