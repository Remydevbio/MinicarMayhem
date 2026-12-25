import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';

/** Drives to a room moment and compares what is drawn with what the simulation says, while it is dangerous. */
async function watch(id) {
  const g = await open({ query: 'q=low' }), { p } = g; await g.race(id);
  await p.evaluate(() => {
    const v = game.view, L = v.live, race = v.race, u = L.update; window.seen = { hot: 0, far: 0, hidden: 0, calls: [], hits: 0 }; v.auto = true; v.speedScale = 8;
    const say = game.hud.say; game.hud.say = function (t, tone) { if (tone === 'warn') seen.calls.push(t); say.call(this, t, tone); };
    L.update = function (dt, a) { u.call(this, dt, a); race.live.items.forEach((it, i) => { v.speedScale = 2; if (!it.hot) return; const f = L._at(it.s, 0, 0, v.cars[0].p.clone()), w = f.clone(); let o = L.things?.[i], want = it.d; if (!o) { const c = L.stands[race.live.spots.indexOf(it.sp)]; if (!c || it.down < 1 || it.back > 0) return; c.g.updateMatrixWorld(true); c.paw.getWorldPosition(w); want = it.sp.side * 2.8; } else { w.copy(o.position); if (!o.visible) seen.hidden++; } L._at(it.s, want, 0, f); seen.hot++; if (w.distanceTo(f) > 5) seen.far++; }); };
  });
  await p.waitForFunction(() => seen.hot > 25, null, { timeout: 40000 }); const seen = await p.evaluate(() => window.seen); assert.ok(seen.calls.length > 0, 'it is announced'); assert.equal(seen.hidden, 0, `${id}: dangerous but not drawn`); assert.equal(seen.far, 0, `${id}: drawn away from where it hits, ${seen.far} of ${seen.hot} frames`); return g;
}
describe('rooms that come alive', { concurrency: 5, skip: CHROME ? false : 'set CHROME' }, () => {
  before(setup); after(teardown);
  for (const id of ['bedroom-blitz', 'garden-gale', 'breakfast-rush', 'sandcastle-sprint', 'neon-nightmare', 'moonshot', 'frosty-flyer', 'bolt-bucket']) it(`${id}: what you see is where it hits`, async () => { const g = await watch(id); await g.done(); });
  it('magma-dash: fireballs, and the lava rises only on the last lap', async () => {
    const g = await watch('magma-dash'), { p } = g; await p.evaluate(() => { game.view.speedScale = 8; }); const y = () => p.evaluate(() => { const v = game.view; return [v.live.lava.position.y, v.race.entrants[v.me].lap, v.race.laps, v.live.lavaTop]; });
    const [y0, lap, laps] = await y(); if (lap < laps) assert.ok(y0 < -5.9, `lava at ${y0} on lap ${lap}`); await p.waitForFunction(() => game.view.live.lava.position.y > 0, null, { timeout: 40000 }); assert.ok((await y())[1] >= laps); await g.done();
  });
});
