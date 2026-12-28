import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ALL_TRACKS, getTrack, tierOf } from '../src/sim/tracks.js';
import { Race } from '../src/sim/race.js';
import { makeRivals } from '../src/sim/roster.js';
import { defaultCar, CHASSIS } from '../src/data/garage.js';
import { outline } from '../src/ui/hud.js';
import { clearance } from '../tools/dev/check-tracks.mjs';

const me = (kind = 'ai', car = 'bolt') => ({ id: 'me', name: 'me', kind, levels: {}, look: defaultCar(car) });
const OUT = JSON.parse(fs.readFileSync(new URL('../src/data/outlines.json', import.meta.url)));

/** Every sixth track, so that six files share the work and run side by side. */
export function checkTracks(shard, of = 6) {
  for (const [i, d] of ALL_TRACKS.entries()) {
    if (i % of !== shard) continue;
    test(`${d.id}: closed, smooth, no overlapping deck, menu outline up to date`, () => {
      const { track: t } = getTrack(d.id);
      assert.equal(clearance(t).length, 0);
      for (let k = 0; k < t.n; k++) {
        const a = k * 3, b = ((k + 1) % t.n) * 3;
        assert.ok(t.T[a] * t.T[b] + t.T[a + 1] * t.T[b + 1] + t.T[a + 2] * t.T[b + 2] > 0.97, `tangent kink at ${k * t.ds}`);
        assert.ok(t.N[a] * t.N[b] + t.N[a + 1] * t.N[b + 1] + t.N[a + 2] * t.N[b + 2] > 0.96, `normal kink at ${k * t.ds}`);
      }
      assert.equal(OUT[d.id], outline(t).d, 'run: npm run bake');
    });
    test(`${d.id}: full grid finishes`, () => {
      const r = new Race({ trackId: d.id, entrants: [...makeRivals(d, tierOf(d)), me()], seed: 5 });
      while (r.time < 300 && r.entrants.some((e) => e.finish === null)) r.step();
      assert.ok(r.entrants.every((e) => e.finish !== null));
      assert.ok(r.entrants.reduce((n, e) => n + e.stats.crashes, 0) <= 8);
    });
    test(`${d.id}: stock car without boost or steering skill still gets round`, () => {
      const r = new Race({ trackId: d.id, entrants: [me('local')], seed: 5, laps: 1 });
      const { car } = r.entrants[0], open = getTrack(d.id).track.flags.some((f) => (f & 4) && !(f & 1));
      r.inputs[0].throttle = 1;
      // hands off everywhere, except that tracks without rails need a crude nudge back to the middle
      while (r.time < 200 && r.entrants[0].finish === null) { if (open) r.inputs[0].steer = Math.max(-1, Math.min(1, -car.d * 0.12 - car.psi * 3)); r.step(); }
      assert.ok(r.entrants[0].finish !== null, 'never finished');
    });
    test(`${d.id}: every kind of car finishes, stock and fully upgraded`, () => {
      const max = { engine: 10, gears: 10, tyres: 10, turbo: 10 };
      for (const levels of [{}, max]) for (let k = 0; k < CHASSIS.length; k += 7) {
        const r = new Race({ trackId: d.id, entrants: CHASSIS.slice(k, k + 7).map((c) => ({ ...me('ai', c.id), id: c.id, levels, skill: 1 })), seed: 9, laps: 1 });
        while (r.time < 150 && r.entrants.some((e) => e.finish === null)) r.step();
        for (const e of r.entrants) { assert.ok(e.finish !== null, `${e.id} never finished`); assert.ok(e.stats.crashes <= 2, `${e.id} crashed ${e.stats.crashes} times`); }
      }
    });
  }
}
