import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';

describe('driving moments', { concurrency: 3, skip: CHROME ? false : 'set CHROME' }, () => {
  before(setup); after(teardown);

  it('pressing boost on GO gives a perfect start, with a hint until it is learnt', async () => {
    const g = await open(), { p } = g; await p.evaluate(() => { game.race('bedroom-blitz'); }); await g.wait(300); await g.ready();
    await p.waitForFunction(() => document.querySelector('.tip.on')); assert.match(await p.locator('.tip').textContent(), /Shift on GO/); await p.keyboard.down('ArrowUp');
    await p.waitForFunction(() => game.view.race.time > -0.09, null, { polling: 5 }); await p.keyboard.down('ShiftLeft'); await g.wait(400); await p.keyboard.up('ShiftLeft');
    assert.equal(await p.evaluate(() => game.view.race.entrants[game.view.me].start), 2); assert.match(await p.locator('.say').textContent(), /Perfect start/); assert.equal((await g.saved()).perfect, 1); assert.equal(await p.locator('.tip.on').count(), 0); const { speed } = await g.me(); assert.ok(speed > 28, `only ${speed} after a perfect start`); await g.done();
  });

  it('parts pop off on a hard hit, all of them and the wheels after a fall, and all come back', async () => {
    const look = { chassis: 'bolt', spoiler: 'tall', topper: 'duck', engine: 'none' }, g = await open({ save: { cars: { bolt: look } }, query: 'q=medium' }), { p } = g; await g.race('bedroom-blitz');
    const parts = () => p.evaluate(() => { const v = game.view; return { missing: v.cars[v.me].m.missing, flying: v.debris.list.length }; }); assert.deepEqual(await parts(), { missing: 0, flying: 0 });
    await g.straight(); await p.evaluate(() => { const { car } = game.view.race.entrants[game.view.me]; car.d = 6; car.vy = 30; }); await g.wait(250); let q = await parts(); assert.equal(q.missing, 1); assert.ok(q.flying >= 1); await g.wait(4200); assert.equal((await parts()).missing, 0, 'the part clicked back on');
    await p.evaluate(() => { const { car } = game.view.race.entrants[game.view.me]; car.mode = 1; car.airT = 8; car.p[1] = 6; }); await g.wait(200); q = await parts(); await p.evaluate(() => { game.view.race.entrants[game.view.me].car.slipT = 99; }); assert.ok(q.missing >= 6, `two parts and four wheels, got ${q.missing}`); await p.waitForFunction(() => { const v = game.view; return !v.cars[v.me].m.missing && !v.debris.list.length; }, null, { timeout: 9000 }); await g.done();
  });

  it('the chain shows on screen, pays, and the last lap changes the music', async () => {
    const g = await open(), { p } = g; await g.race('bedroom-blitz'); await p.evaluate(() => { const r = game.view.race, e = r.entrants[game.view.me]; r._coins = () => {}; r.move(e, 'Drift'); r.move(e, 'Near miss'); r.move(e, 'Roll'); }); await g.wait(150);
    assert.equal(await p.locator('.chain.on .n').textContent(), '×3'); assert.equal(await p.locator('.chain.on .w').textContent(), 'Roll'); await p.waitForFunction(() => document.querySelector('.chain.paid'), null, { timeout: 8000 }); assert.match(await p.locator('.chain .w').textContent(), /\+8 coins/); assert.equal((await g.me()).coins, 8);
    assert.equal(await p.evaluate(() => !!game.audio.final), false); await p.evaluate(() => { game.view.auto = true; game.view.speedScale = 8; }); await p.waitForFunction(() => game.audio.final, null, { timeout: 30000 }); await g.view('results'); await g.press('[data-a=quit]'); await g.view('tracks'); assert.equal(await p.evaluate(() => game.audio.final), false); await g.done();
  });
});
