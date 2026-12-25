import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';
import { daily, dayKey } from '../../src/sim/daily.js';

const find = (ok) => { for (let i = 0; ; i++) { const d = daily(dayKey(new Date(2027, 0, 1 + i))); if (ok(d)) return d; } };
const start = async (g) => { await g.press('[data-a=daily]'); await g.view('daily'); await g.press('[data-a=today]'); await g.wait(300); await g.ready(); await g.started(); };

describe('daily race', { concurrency: 4, skip: CHROME ? false : 'set CHROME' }, () => {
  before(setup); after(teardown);

  it('from the menu to the bonus, on a track that is still locked, once a day', async () => {
    const d = find((q) => q.twist === 'coins' && q.track.stars > 1), g = await open({ query: `q=low&day=${d.key}` }), { p } = g; assert.equal(await p.locator('[data-a=daily] .new').count(), 1); await start(g); assert.equal((await g.me()).track, d.trackId); assert.equal(await p.evaluate(() => game.view.race.entrants.length), 8);
    await p.evaluate(() => { const r = game.view.race; r.entrants.forEach((e) => { if (e.kind === 'ai') e.skill = 0.6; }); }); await g.finish(); const s = await g.saved(); assert.equal(s.daily.won, d.key); assert.equal(s.daily.streak, 1); assert.deepEqual([s.podiums, s.best, s.medalPaid], [{}, {}, {}]); assert.match(await p.locator('.res').textContent(), /120 for day 1 in a row/); assert.equal(await p.locator('text=Next track').count(), 0);
    await g.press('[data-a=quit]'); await g.view('daily'); assert.match(await p.locator('.daily').textContent(), /Done for today/); await g.press('[data-a=home]'); assert.equal(await p.locator('[data-a=daily] .new').count(), 0); await g.reload(); assert.equal(await p.locator('[data-a=daily] .new').count(), 0); await g.press('[data-a=tracks]'); assert.equal(await p.locator('.tcard:not(.lock)').count(), 3); await g.done();
  });

  it('lights out: dark room, headlights follow the car, and the next race is bright again', async () => {
    const d = find((q) => q.twist === 'dark'), g = await open({ query: `q=medium&day=${d.key}` }), { p } = g; await start(g); await p.evaluate(() => { game.view.auto = true; }); await g.wait(900);
    const look = () => p.evaluate(() => { const v = game.view; return { sun: v.world.sun.intensity, lamp: v.lamp ? v.lamp.position.distanceTo(v.cars[v.me].p) : null }; }), dark = await look(); assert.ok(dark.lamp < 6); await p.evaluate((id) => { game.race(id); }, d.trackId); await g.wait(300); await g.ready(); const day = await look(); assert.equal(day.lamp, null); assert.ok(day.sun > dark.sun * 4); await g.done();
  });

  it('loaner cars on a phone, and the way back', async () => {
    const d = find((q) => q.twist === 'loaner'), g = await open({ query: `q=low&day=${d.key}`, phone: true, save: { coins: 3 } }), { p } = g; await start(g); assert.deepEqual(await p.evaluate(() => [...new Set(game.view.race.entrants.map((e) => e.look.chassis))]), [d.loaner]); assert.equal((await g.saved()).current, 'bolt'); await g.press('.pz'); await g.view('pause'); await g.press('[data-a=restart]'); await g.wait(300); await g.ready(); assert.equal(await p.evaluate(() => game.view.cfg.mode), 'daily'); await g.started(); await g.press('.pz'); await g.view('pause'); await g.press('[data-a=quit]'); await g.view('daily');
    const box = await p.locator('.box.daily').boundingBox(); assert.ok(box.y >= 0 && box.y + box.height <= 390 && box.x >= 0 && box.x + box.width <= 844, 'fits a phone'); await g.done();
  });

  it('keys: down to the daily race, start, leave with Escape', async () => {
    const d = find((q) => q.twist === 'boost'), g = await open({ query: `q=low&day=${d.key}` }), k = g.p.keyboard; await k.press('ArrowDown'); await g.wait(150); await k.press('Enter'); await g.view('daily'); await k.press('Escape'); await g.view('home'); await k.press('ArrowDown'); await g.wait(150); await k.press('Enter'); await g.view('daily'); await k.press('Enter'); await g.wait(300); await g.ready(); await g.started(); await g.p.evaluate(() => { game.view.race.entrants[game.view.me].car.boost = 0; }); await g.wait(1200); assert.ok((await g.me()).boost > 0.2); await g.done();
  });
});
