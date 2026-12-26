import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';

const cards = (g) => g.p.evaluate(() => ({ all: document.querySelectorAll('.tcard').length, open: document.querySelectorAll('.tcard:not(.lock)').length, on: document.querySelector('[data-a=group][aria-selected=true]').dataset.v, tag: document.querySelector('.head .tag').textContent }));
/** Every button of the header is on the screen, thumb-sized and on top of nothing else. */
const head = (g) => g.p.evaluate(() => { const r = [...document.querySelectorAll('.head button')].map((b) => b.getBoundingClientRect()); return r.filter((a, i) => a.left < 0 || a.right > innerWidth || a.height < 36 || r.some((b, k) => k > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)).length; });

describe('stunt tracks', { concurrency: 2, skip: CHROME ? false : 'set CHROME' }, () => {
  before(() => setup()); after(teardown);

  it('their own tab: one open, a podium opens the next and leads on to it', async () => {
    const g = await open(); await g.press('[data-a=tracks]'); assert.deepEqual(await cards(g), { all: 30, open: 3, on: 'all', tag: '3 of 30 open' }); assert.equal(await g.p.locator('[data-a=group] .new').count(), 1, 'a dot points at the stunts');
    await g.press('[data-a=group][data-v=fun]'); assert.deepEqual(await cards(g), { all: 6, open: 1, on: 'fun', tag: '1 of 6 open' }); await g.press('.tcard.lock'); assert.equal(await g.p.evaluate(() => game.menus.view), 'tracks');
    await g.press('[data-v="barrel-of-fun"]'); await g.wait(300); await g.ready(); await g.started(); await g.finish(); const s = await g.saved(), place = (await g.me()).place; assert.ok(place <= 3, `the computer driver came ${place}`); assert.equal(s.podiums['barrel-of-fun'], place); assert.match(await g.p.locator('.open').textContent(), /Ring Leader/);
    await g.press('text=Next track'); await g.ready(); await g.started(); assert.equal((await g.me()).track, 'ring-leader');
    await g.reload(); await g.press('[data-a=tracks]'); assert.deepEqual(await cards(g), { all: 6, open: 2, on: 'fun', tag: '2 of 6 open' }, 'opens where you left off'); await g.press('[data-a=group][data-v=all]'); assert.equal((await cards(g)).open, 3, 'circuits are not affected'); await g.done();
  });
  it('fits on a phone, and the time trial knows them', async () => {
    const g = await open({ phone: true }); await g.press('[data-a=tracks]'); assert.equal(await head(g), 0); await g.press('[data-a=group][data-v=fun]'); assert.equal(await head(g), 0); await g.press('[data-a=mode][data-v=trial]'); assert.equal(await head(g), 0); assert.match(await g.p.locator('.tcard').first().textContent(), /Bronze at 0:/);
    await g.press('[data-v="barrel-of-fun"]'); await g.wait(300); await g.ready(); await g.started(); assert.equal(await g.p.evaluate(() => game.view.race.entrants.length), 1); await g.done();
  });
  it('the biggest one runs in WebGPU', async () => { const g = await open({ gpu: true, query: 'q=high' }); await g.race('inferno-drop'); await g.finish(); await g.done(); });
});
