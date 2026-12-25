import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';

const WON = Object.fromEntries(['breakfast', 'snowdrift', 'shark', 'orbit', 'arcade'].map((k) => [k, { boss: true }]));
const atBoss = (id, more = {}) => ({ coins: 10, cups: WON, cup: { id, round: 4, points: { You: 30, Zap: 20 }, places: [1, 2, 3, 4] }, ...more });
const go = async (g) => { await g.press('[data-a=cupgo]'); await g.wait(300); await g.ready(); await g.started(); };
/** Makes the rivals slow (or the player) so that the outcome is known. */
const rig = (g, win) => g.p.evaluate((win) => { const { race: r, me } = game.view; for (const e of r.entrants) if (e.kind === 'ai') e.skill = win ? 0.6 : 1.2; if (!win) r.entrants[me].car.power = 0.75; }, win);

describe('cups and bosses', { concurrency: 4, skip: CHROME ? false : 'set CHROME' }, () => {
  before(setup); after(teardown);

  it('start a cup, score, come back after a reload, race two is next', async () => {
    const g = await open(), { p } = g; await g.press('[data-a=cups]'); await g.view('cups'); assert.equal(await p.locator('.tcard.lock').count(), 5); await g.press('.tcard.lock'); assert.equal(await p.evaluate(() => game.menus.view), 'cups');
    await g.press('[data-v=breakfast]'); await g.view('cup'); assert.match(await p.locator('.quote').textContent(), /Chef Crumb/); await go(g); assert.equal((await g.me()).track, 'bedroom-blitz'); assert.equal(await p.evaluate(() => game.view.race.entrants.filter((e) => e.boss && e.look.chassis === 'toastmaster').length), 1);
    await rig(g, true); await g.finish(); let s = await g.saved(); assert.equal(s.cup.round, 1); assert.equal(s.cup.points.You, 10); assert.deepEqual(s.podiums, {}); await g.press('[data-a=quit]'); await g.view('cup'); assert.equal(await p.locator('.cupp tr').count(), 8); assert.match(await p.locator('.rounds .now').textContent(), /Garden Gale/);
    await g.reload(); await g.press('[data-a=cups]'); assert.match(await p.locator('[data-v=breakfast]').textContent(), /Race 2 of 4/); await g.press('[data-v=breakfast]'); await go(g); assert.equal((await g.me()).track, 'garden-gale'); await p.keyboard.press('Escape'); await g.view('pause'); await g.press('[data-a=quit]'); await g.view('cup'); s = await g.saved(); assert.equal(s.cup.round, 1, 'a race left early does not count'); await p.keyboard.press('Escape'); await g.view('cups'); await p.keyboard.press('Escape'); await g.view('home');
    assert.equal(await p.evaluate(() => game.showroom.look.chassis), 'bolt', 'your own car is back on the turntable'); await g.done();
  });

  it('lose to the boss, ask for a rematch, win the car on a phone and drive it', async () => {
    const g = await open({ phone: true, save: atBoss('breakfast', { cups: {} }) }), { p } = g; await g.press('[data-a=cups]'); await g.press('[data-v=breakfast]'); assert.match(await p.locator('.quote').textContent(), /Order up/); await go(g); assert.equal(await p.evaluate(() => game.view.race.entrants.length), 2);
    await rig(g, false); await g.finish(10); assert.match(await p.locator('.res').textContent(), /Still raw/); assert.equal((await g.saved()).cup.round, 4); await g.press('[data-a=restart]'); await g.wait(300); await g.ready(); await g.started(); assert.equal(await p.evaluate(() => game.view.cfg.cup.duel), true);
    await rig(g, true); await g.finish(10); let s = await g.saved(); assert.ok(s.owned.includes('toastmaster')); assert.equal(s.cup, null); assert.ok(s.cups.breakfast.boss); await g.press('[data-a=quit]'); await g.view('won'); await g.press('[data-a=drive]'); await g.view('garage'); s = await g.saved(); assert.equal(s.current, 'toastmaster');
    await g.press('[data-a=home]'); await g.race('bedroom-blitz'); assert.equal((await g.me()).car.chassis, 'toastmaster'); assert.equal(await p.evaluate(() => game.view.race.entrants.length), 8); await g.done();
  });

  it('the garage shows boss cars, but not for coins', async () => {
    const g = await open({ save: { coins: 9999 } }), { p } = g; await g.press('[data-a=garage]'); await g.press('[data-v=drake]'); assert.equal(await p.locator('.buy [data-a=buy]').count(), 0); assert.match(await p.locator('.buy').textContent(), /Beat Ember in the Mayhem Cup/); await g.press('.buy [data-a=cups]'); await g.view('cups'); assert.equal(await p.evaluate(() => game.showroom.look.chassis), 'bolt'); const s = await g.saved(); assert.ok(!s?.owned?.includes('drake')); await g.done();
  });

  for (const ids of [{ snowdrift: 'sleigher', shark: 'chomper', orbit: 'saucer' }, { arcade: 'bit', mayhem: 'drake' }]) it(`${Object.values(ids).join(', ')} load in full detail and race`, async () => {
    const g = await open({ query: 'q=high', save: { cups: WON } }), { p } = g; await g.press('[data-a=cups]');
    for (const [id, car] of Object.entries(ids)) {
      await p.evaluate((id) => { game.menus.cup(id); }, id); await go(g); await p.evaluate(() => { game.view.auto = true; }); await g.wait(600);
      assert.equal(await p.evaluate(() => game.view.race.entrants.find((e) => e.boss).look.chassis), car); await p.keyboard.press('Escape'); await g.view('pause'); await g.press('[data-a=quit]'); await g.view('cup');
    }
    await g.done();
  });
});
