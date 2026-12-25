import test from 'node:test';
import assert from 'node:assert/strict';
import { Race, TICK } from '../src/sim/race.js';
import { makeRivals } from '../src/sim/roster.js';
import { TRACKS, getTrack } from '../src/sim/tracks.js';
import { AIR, GROUND } from '../src/sim/car.js';
import { comboPay, defaultCar } from '../src/data/garage.js';

const who = (kind = 'local', id = 'me') => ({ id, name: id, kind, levels: {}, look: defaultCar('bolt') });
const race = (...entrants) => { const r = new Race({ trackId: 'garden-gale', entrants: entrants.length ? entrants : [who()], seed: 1, live: false }); r.coins.length = 0; return r; };
const go = (r) => { while (!r.started) r.step(); r.drainEvents(); return r; };
const kinds = (r) => r.drainEvents().map((e) => e.t);

test('boost on GO: perfect, good, too early, late and mashing', () => {
  const start = (at, held = 0.1) => { const r = race(), i = r.inputs[0]; i.throttle = 1; while (r.time < 0.6) { i.boost = r.time >= at && r.time < at + held; r.step(); } return { q: r.drainEvents().find((e) => e.t === 'start')?.q, v: r.entrants[0].car.vx }; };
  const none = start(9), perfect = start(0), good = start(-0.25), early = start(-0.6), late = start(0.5);
  assert.equal(perfect.q, 2); assert.equal(good.q, 1); assert.equal(start(0.25).q, 1); assert.equal(early.q, 0); assert.equal(late.q, undefined); assert.equal(none.q, undefined);
  assert.ok(perfect.v > good.v + 4 && good.v > none.v + 4, `${perfect.v} ${good.v} ${none.v}`); assert.ok(Math.abs(early.v - none.v) < 1, 'too early costs nothing but the chance');
  assert.equal(start(-3, 5).q, undefined, 'holding it down all along is not a perfect start');
});
test('a chain pays by its length once it ends, a single move does not', () => {
  for (const [n, want] of [[1, 0], [2, 4], [3, 8], [6, 32], [30, 60]]) { const r = go(race()), e = r.entrants[0]; r.move(e, 'Drift', n); for (let t = 0; t < 3.2; t += TICK) r._combo(e); assert.equal(e.coins, want, `${n} moves`); assert.equal(comboPay(n), want); assert.equal(e.combo.n, 0); }
});
test('the chain waits while drifting or in the air, and breaks on a hard hit', () => {
  const r = go(race()), e = r.entrants[0]; r.move(e, 'Drift', 3); e.car.drifting = 1; for (let i = 0; i < 1200; i++) r._combo(e); assert.equal(e.combo.n, 3);
  e.car.drifting = 0; e.car.mode = AIR; for (let i = 0; i < 1200; i++) r._combo(e); assert.equal(e.combo.n, 3); e.car.mode = GROUND;
  e.car.step = () => { e.car.events.push({ t: 'wall', v: 12, side: 1 }); return 0; }; r.step(); assert.equal(e.combo.n, 0); assert.equal(e.coins, 0); assert.ok(kinds(r).includes('comboLost'));
});
test('rolls count when finished, landing upside down breaks the chain and costs speed', () => {
  const land = (o) => { const r = go(race()), e = r.entrants[0]; e.car.vx = 80; e.car.trickDir = 1; r.move(e, 'Drift'); r._landed(e, { air: 1, tricks: 0, sloppy: false, clean: false, ...o }); return { n: e.combo.n, v: e.car.vx, boost: e.car.boost }; };
  assert.equal(land({ tricks: 2, clean: true }).n, 4); assert.equal(land({ tricks: 1 }).n, 2); assert.equal(land({ clean: true }).n, 1, 'a plain clean landing is thanked with boost, not a chain'); assert.ok(land({ clean: true }).boost > land({}).boost);
  const bad = land({ sloppy: true }); assert.equal(bad.n, 0); assert.ok(bad.v < 72);
});
test('passing close is a near miss, passing wide or slowly is not', () => {
  const pass = (gap, faster) => { const r = go(race(who(), who('ai', 'other'))), [a, b] = r.entrants.map((e) => e.car); a.reset(50, 0, 60 + faster); b.reset(54, 2.3 + gap, 60); r.inputs[0].throttle = 1; for (let i = 0; i < 90; i++) { a.s = r.track.wrap(a.s + faster * TICK); r._passes(); } return r.entrants[0].combo.n; };
  assert.equal(pass(0.6, 15), 1); assert.equal(pass(2.5, 15), 0); assert.equal(pass(0.6, 3), 0);
});
test('rivals neither chain nor earn from it', () => { const r = go(race(who('ai'))), e = r.entrants[0]; r.move(e, 'Drift', 5); r.nearMiss(e); assert.equal(e.combo.n, 0); });
test('a perfect start slips through the grid instead of ramming it', () => {
  for (const i of [0, 5, 15, 29]) {
    const run = (press) => { const r = new Race({ trackId: TRACKS[i].id, seed: 7, live: false, entrants: [...makeRivals(TRACKS[i], i), who()] }), e = r.entrants.at(-1), inp = r.inputs[e.slot]; let hits = 0; inp.throttle = 1; while (r.time < 1) { inp.boost = press && r.time > -0.02 && r.time < 0.1; r.step(); hits += r.drainEvents().filter((x) => x.t === 'bump' && (x.slot === e.slot || x.other === e.slot)).length; } return { hits, s: e.car.s, start: e.start }; };
    const a = run(true), b = run(false), gain = getTrack(TRACKS[i].id).track.delta(a.s, b.s); assert.equal(a.start, 2); assert.equal(a.hits, 0, TRACKS[i].id); assert.ok(gain > 12 && gain < 30, `${TRACKS[i].id}: ${gain} units gained in the first second`);
  }
});
