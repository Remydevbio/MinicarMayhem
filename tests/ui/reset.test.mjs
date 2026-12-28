// Starting over: two warnings, a way out at each, and nothing lost by a tap too many.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';
const SAVE = { coins: 1700, steps: 10, tuned: { engine: 4 }, owned: ['bolt', 'comet', 'bubble', 'brute'], current: 'brute', podiums: { 'bedroom-blitz': 1, 'garden-gale': 2, 'breakfast-rush': 3 }, best: { 'bedroom-blitz': 27 }, settings: { quality: 'low', music: 0.2 } };

describe('reset progress', { concurrency: 4, skip: CHROME ? false : 'set CHROME' }, () => {
  before(() => setup()); after(teardown);

  it('every way out keeps everything: the buttons, the back key, a reload in between', async () => {
    const g = await open({ save: SAVE, phone: true }), same = async (what) => { const s = await g.saved(); assert.deepEqual([s.coins, s.current, s.tuned.engine, Object.keys(s.podiums).length], [1700, 'brute', 4, 3], what); };
    await g.press('[data-a=settings]'); await g.press('[data-a=reset]'); await g.view('reset'); assert.match(await g.p.locator('.reset').innerText(), /1700 coins, 4 cars and 3 podiums/); assert.equal(await g.p.locator('[data-first]').getAttribute('data-a'), 'resetno', 'the first choice is to stay'); await g.press('[data-a=resetno]'); await g.view('settings'); await same('first way out');
    await g.press('[data-a=reset]'); await g.press('[data-a=reset2]'); assert.match(await g.p.locator('.reset').innerText(), /cannot be undone/); assert.equal(await g.p.locator('[data-first]').getAttribute('data-a'), 'resetno'); await g.press('[data-a=resetno]'); await g.view('settings'); await same('second way out');
    await g.press('[data-a=reset]'); await g.press('[data-a=reset2]'); await g.p.keyboard.press('Escape'); await g.view('settings'); await same('back key'); await g.press('[data-a=reset]'); await g.press('[data-a=reset2]'); await g.reload(); await same('reload'); await g.done();
  });
  it('hammering on the spot does not get through, and no step can be skipped', async () => {
    const g = await open({ save: SAVE, phone: true }); await g.press('[data-a=settings]'); await g.press('[data-a=reset]'); const b = await g.p.locator('[data-a=reset2]').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    for (let i = 0; i < 8; i++) { await g.p.touchscreen.tap(x, y); await g.wait(60); } assert.equal((await g.saved()).coins, 1700); await g.p.evaluate(() => { game.menus.home(); game.menus.act('reset2'); game.menus.act('resetyes'); }); assert.equal((await g.saved()).coins, 1700);
    await g.p.evaluate(() => { game.menus.act('settings'); game.menus.act('reset'); game.menus.act('resetyes'); }); assert.equal((await g.saved()).coins, 1700, 'one warning is not enough'); await g.done();
  });
  it('two times yes starts the game from the first day and keeps the settings', async () => {
    const g = await open({ save: SAVE, phone: true }); await g.p.evaluate(() => localStorage.setItem('minicar-ghost-bedroom-blitz', '{"time":27}')); await g.press('[data-a=settings]'); await g.press('[data-a=reset]'); await g.press('[data-a=reset2]'); assert.ok(await g.p.locator('[data-a=resetyes]').isDisabled(), 'it waits a moment'); await g.p.locator('[data-a=resetyes]:not([disabled])').waitFor({ timeout: 5000 }); await g.press('[data-a=resetyes]'); await g.view('home');
    for (const again of [false, true]) { if (again) await g.reload(); const s = await g.saved(); assert.deepEqual([s.coins, s.current, s.tuned, s.podiums, s.best, s.settings.quality, s.settings.music], [0, 'bolt', {}, {}, {}, 'low', 0.2]); assert.equal(await g.p.evaluate(() => localStorage.getItem('minicar-ghost-bedroom-blitz')), null); assert.equal(await g.p.locator('.corner .chip').textContent(), '0'); }
    await g.press('[data-a=settings]'); assert.equal(await g.p.locator('[data-a=reset]').count(), 0, 'nothing left to reset'); await g.press('[data-a=back]'); await g.race('bedroom-blitz'); assert.equal((await g.me()).car.chassis, 'bolt'); await g.p.evaluate(() => { game.pause(true); game.menus.act('pset'); }); await g.view('settings'); assert.equal(await g.p.locator('[data-a=reset]').count(), 0, 'not during a race'); await g.done();
  });
});
