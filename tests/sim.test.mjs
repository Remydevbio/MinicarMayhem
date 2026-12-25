import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, unlockedCount } from '../src/sim/tracks.js';
import { Race } from '../src/sim/race.js';
import { makeRivals } from '../src/sim/roster.js';
import { defaultCar } from '../src/data/garage.js';
import { packInput, unpackInput } from '../src/net/protocol.js';

const me = (kind = 'ai') => ({ id: 'me', name: 'me', kind, levels: {}, look: defaultCar('bolt') });

test('thirty tracks, three open, podiums unlock the rest', () => {
  assert.equal(TRACKS.length, 30); assert.equal(new Set(TRACKS.map((t) => t.id)).size, 30);
  assert.equal(unlockedCount({}), 3);
  assert.equal(unlockedCount({ [TRACKS[0].id]: 2 }), 4);
  assert.equal(unlockedCount(Object.fromEntries(TRACKS.map((t) => [t.id, 1]))), 30);
});

test('a caught slide pays coins, a slide into the rail does not', () => {
  const run = (hit) => {
    const r = new Race({ trackId: 'garden-gale', entrants: [me('local')], seed: 1 }), e = r.entrants[0], seen = [];
    while (!r.started) r.step(); r.drainEvents(); r.coins.length = 0;
    const slide = (on, ticks) => { for (let i = 0; i < ticks; i++) { Object.assign(e.car, { mode: 0, drifting: on ? 1 : 0, vy: on ? 9 : 0, vx: 60 }); r._drift(e); } };
    slide(true, 200); if (hit) { e.car.step = () => { e.car.events.push({ t: 'wall', v: 12, side: 1 }); return 0; }; r.step(); } slide(false, 60);
    seen.push(...r.drainEvents().map((v) => v.t)); return { coins: e.coins, seen };
  };
  const good = run(false), bad = run(true);
  assert.ok(good.coins >= 4 && good.seen.includes('drift')); assert.equal(bad.coins, 0); assert.ok(bad.seen.includes('driftLost'));
});

test('same seed and inputs give bit-identical races; snapshots restore state', () => {
  const mk = () => new Race({ trackId: 'garden-gale', entrants: [me('local'), ...makeRivals(TRACKS[1], 1)], seed: 42 });
  const a = mk(), b = mk();
  for (let i = 0; i < 6000; i++) { for (const r of [a, b]) { r.inputs[0].throttle = 1; r.inputs[0].steer = Math.sin(i / 90); r.step(); } }
  assert.deepEqual(a.snapshot(), b.snapshot());
  const c = mk(); c.applySnapshot(a.snapshot());
  assert.deepEqual(c.snapshot(), a.snapshot());
});

test('input packet round trip', () => {
  const o = unpackInput(packInput(70000, { steer: -1, throttle: 1, brake: 0, drift: true, boost: false }));
  assert.deepEqual(o, { tick: 70000 & 0xffff, steer: -1, throttle: 1, brake: 0, drift: true, boost: false });
});
