import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';

describe('time trial', { concurrency: 3, skip: CHROME ? false : 'set CHROME' }, () => {
  before(setup); after(teardown);

  it('laps, ghosts, medal and coins; the ghost is back after a reload', async () => {
    const g = await open(), { p } = g; await g.press('[data-a=tracks]'); await g.press('[data-a=mode][data-v=trial]'); assert.match(await p.locator('.tcard').first().textContent(), /Bronze at 0:2/); await g.press('[data-v="bedroom-blitz"]'); await g.wait(300); await g.ready(); await g.started();
    assert.equal(await p.evaluate(() => game.view.race.entrants.length), 1); assert.equal(await p.locator('.pos').isVisible(), false); assert.equal(await p.evaluate(() => game.view.race.live), null);
    await p.evaluate(() => { game.view.auto = true; game.view.speedScale = 8; }); await p.waitForFunction(() => game.view.race.entrants[0].lap >= 2, null, { timeout: 30000 }); await p.waitForFunction(() => document.querySelectorAll('.split span').length === 2); assert.match(await p.locator('.split').textContent(), /You.*(Silver|Gold)/);
    await g.view('results'); const s = await g.saved(); assert.ok(s.medalPaid['bedroom-blitz'] >= 1); assert.ok(s.coins >= 20); assert.match(await p.locator('.res').textContent(), /medal, \d+ coins/); assert.equal(await p.locator('.res tr').count(), 3);
    await g.reload(); await p.evaluate(() => { game.race('bedroom-blitz', 'trial'); }); await g.wait(300); await g.ready(); await g.started(); const m = await p.evaluate(() => { const T = game.view.trial; return { time: T.mine.ghost?.time, label: T.mine.label }; }); assert.ok(Math.abs(m.time - s.best['bedroom-blitz']) < 1e-6); assert.match(m.label, /^You 0:2/);
    await p.evaluate(() => { game.view.auto = true; game.view.speedScale = 8; }); await g.view('results'); assert.equal((await g.saved()).medalPaid['bedroom-blitz'] >= s.medalPaid['bedroom-blitz'], true); await g.press('[data-a=restart]'); await g.wait(300); await g.ready(); assert.equal(await p.evaluate(() => game.view.cfg.mode), 'trial', 'going again stays in the time trial'); await g.done();
  });

  it('the ghost on screen is where the recorded lap was', async () => {
    const g = await open(), { p } = g; await p.evaluate(() => { game.race('garden-gale', 'trial'); }); await g.wait(300); await g.ready(); await g.started();
    await p.evaluate(() => { const v = game.view, T = v.trial, u = T.update; window.off = { n: 0, worst: 0, shown: 0 }; v.auto = true; v.speedScale = 4; const log = window.path = new Map(); T.update = function (dt, a) { u.call(this, dt, a); const e = v.race.entrants[0], t = v.race.time - e.lapStart; if (e.lap === 1) log.set(Math.round(t * 20), [...e.car.p]); if (e.lap === 2 && T.mine.ghost && t < T.mine.ghost.time) { const was = log.get(Math.round(t * 20)); if (T.mine.m.group.visible) off.shown++; if (was) { off.n++; off.worst = Math.max(off.worst, Math.hypot(...was.map((x, i) => x - T.mine.m.group.position.getComponent(i)))); } } }; });
    await p.waitForFunction(() => off.n > 40, null, { timeout: 40000 }); const off = await p.evaluate(() => window.off); assert.ok(off.shown > 40); assert.ok(off.worst < 8, `up to ${off.worst.toFixed(1)} units away (0.05 s is about 4)`); await g.done();
  });

  it('switching back to races gives the normal race again', async () => {
    const g = await open({ save: { coins: 5, best: { 'bedroom-blitz': 27 } } }), { p } = g; await g.press('[data-a=tracks]'); await g.press('[data-a=mode][data-v=trial]'); await g.press('[data-v="bedroom-blitz"]'); await g.wait(300); await g.ready(); await g.started(); await p.keyboard.press('Escape'); await g.view('pause'); await g.press('[data-a=quit]'); await g.view('tracks');
    await g.press('[data-a=mode][data-v=race]'); await g.press('[data-v="bedroom-blitz"]'); await g.wait(300); await g.ready(); await g.started(); const r = await p.evaluate(() => ({ n: game.view.race.entrants.length, coins: game.view.race.coins.length, live: !!game.view.race.live, trial: game.view.trial, solo: document.querySelector('.solo') })); assert.equal(r.n, 8); assert.ok(r.coins > 20 && r.live && !r.trial && !r.solo); assert.equal(await p.locator('.pos').isVisible(), true); assert.equal(await p.locator('.split').isVisible(), false); await g.done();
  });
});
