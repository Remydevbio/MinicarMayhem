// What the game could already do before each new feature. If one of these fails, something old broke.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';

const OLD_SAVE = { coins: 1700, owned: ['bolt', 'comet', 'bubble'], podiums: { 'bedroom-blitz': 2 }, best: { 'bedroom-blitz': 31 }, current: 'bolt', last: 'bedroom-blitz', levels: { bolt: { engine: 1 } }, cars: { bolt: { chassis: 'bolt', topper: 'scoop', paint: '#2a8cff' } }, settings: {} };
const skip = CHROME ? false : 'set CHROME to a browser binary to run these';

describe('the game in a browser', { concurrency: 4, skip }, () => {
  before(setup); after(teardown);

  it('first start: three tracks open, the rest locked, no coins', async () => {
    const g = await open(); await g.press('[data-a=tracks]'); await g.view('tracks');
    assert.equal(await g.p.locator('.tcard:not(.lock)').count(), 3); assert.equal(await g.p.locator('.tcard.lock').count(), 27);
    await g.press('.tcard.lock'); assert.equal(await g.p.evaluate(() => game.menus.view), 'tracks', 'a locked track must not start'); await g.done();
  });

  it('keyboard: menus, throttle, steering both ways, boost, camera, pause, leave', async () => {
    const g = await open(), k = g.p.keyboard; await k.press('Enter'); await g.view('tracks');
    await k.press('ArrowRight'); await g.wait(150); assert.equal(await g.p.evaluate(() => document.activeElement.dataset.v), 'garden-gale');
    await k.press('ArrowLeft'); await g.wait(150); await k.press('Enter'); await g.wait(400); await g.ready(); await g.started();
    await k.down('ArrowUp'); await g.wait(1300); const a = await g.me(); assert.ok(a.speed > 25, 'throttle'); assert.equal(a.track, 'bedroom-blitz');
    for (const [key, sign] of [['ArrowLeft', -1], ['ArrowRight', 1], ['KeyA', -1], ['KeyD', 1]]) { await g.straight(); await k.down(key); await g.wait(450); await k.up(key); const { d } = await g.me(); assert.ok(d * sign > 0.4, `${key} moved the car to ${d}`); }
    await k.down('ShiftLeft'); await g.wait(250); assert.ok((await g.me()).boosting, 'boost'); await k.up('ShiftLeft');
    await k.press('KeyC'); assert.equal((await g.me()).camera, 1); await k.press('Escape'); await g.view('pause'); const t = (await g.me()).time; await g.wait(400); assert.equal((await g.me()).time, t, 'time stands still while paused');
    await k.press('Escape'); await g.wait(300); assert.equal((await g.me()).paused, false); await k.press('Escape'); await g.view('pause'); await g.press('[data-a=quit]'); await g.view('tracks'); await g.done();
  });

  it('gamepad: drives, steers, pauses and resumes', async () => {
    const g = await open(); await g.p.evaluate(() => { window.pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.pad]; });
    const btn = (i, v) => g.p.evaluate(([i, v]) => { window.pad.buttons[i] = { pressed: !!v, value: v }; }, [i, v]), axis = (v) => g.p.evaluate((v) => { window.pad.axes[0] = v; }, v), tap = async (i) => { await btn(i, 1); await g.wait(150); await btn(i, 0); await g.wait(200); };
    await g.race('bedroom-blitz'); await btn(7, 1); await g.wait(1200); const v = await g.me(); assert.equal(v.source, 'pad'); assert.ok(v.speed > 25);
    for (const x of [-0.9, 0.9]) { await g.straight(); await axis(x); await g.wait(450); await axis(0); const { d } = await g.me(); assert.ok(d * x > 0.3, `stick at ${x} moved the car to ${d}`); }
    await tap(9); assert.equal((await g.me()).paused, true); await tap(0); assert.equal((await g.me()).paused, false); await g.done();
  });

  it('touch: a stick under the thumb wherever it lands, and buttons reach the car', async () => {
    const g = await open({ phone: true }); await g.race('bedroom-blitz'); const cdp = await g.c.newCDPSession(g.p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, r = 32], id) => ({ x: Math.max(1, x), y: Math.min(389, y), radiusX: r, radiusY: r * 1.25, id })) }), read = () => g.p.evaluate(async () => { for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r)); return game.input.read({}); }), steer = async () => (await read()).steer;
    const box = (sel, i = 0) => g.p.locator(sel).nth(i).boundingBox(), ring = () => g.p.evaluate(() => { const r = document.querySelector('.stick').getBoundingClientRect(); return [r.x, r.y]; }), home = await ring(); assert.ok(home[0] > 40 && home[0] < 200 && home[1] > 250 && home[1] < 380, `waits at ${home}`);
    for (const [x, y] of [[70, 300], [210, 180], [390, 340], [30, 250], [120, 60]]) {
      await touch('touchStart', [[x, y]]); assert.equal(await steer(), 0, `landing at ${x} ${y} does not steer`); const at = await ring(); assert.ok(Math.hypot(at[0] - x, at[1] - y) < 2, `stick at ${at}, thumb at ${x} ${y}`);
      await touch('touchMove', [[x + 20, y]]); const some = await steer(); await touch('touchMove', [[x + 70, y + 12]]); assert.ok(some > 0.05 && some < 0.6, `a little: ${some}`); assert.equal(await steer(), 1); await touch('touchMove', [[x + 50, y]]); assert.ok(await steer() < 0.75, 'easing off counts at once');
      await touch('touchMove', [[Math.max(4, x - 110), y]]); assert.ok(await steer() < -0.95, `hard left from ${x}: ${await steer()}`); await touch('touchEnd', []); assert.equal(await steer(), 0); assert.deepEqual(await ring(), home);
    }
    const boost = await box('[data-touch=boost]'), b = [boost.x + boost.width / 2, boost.y + boost.height / 2]; await touch('touchStart', [[100, 300]]); await touch('touchMove', [[160, 300]]); await touch('touchStart', [[160, 300], b]); const both = await read(); assert.ok(both.steer === 1 && both.boost, 'steering and boost together'); await touch('touchStart', [[160, 300], b, [260, 300]]); assert.equal(await steer(), 1, 'a third finger changes nothing'); await touch('touchEnd', []); assert.equal(await steer(), 0); assert.equal((await read()).throttle, 1, 'automatic throttle');
    await touch('touchStart', [[100, 300]]); await touch('touchMove', [[170, 300]]); await g.p.evaluate(() => game.pause(true)); assert.equal(await steer(), 0, 'a pause lets go'); await touch('touchEnd', []); await g.p.evaluate(() => game.pause(false));
    for (const [name, key] of [['brake', 'brake'], ['boost', 'boost'], ['drift', 'drift']]) { const b = await box(`[data-touch=${name}]`); await touch('touchStart', [[b.x + b.width / 2, b.y + b.height / 2]]); assert.ok((await read())[key], name); await touch('touchEnd', []); assert.ok(!(await read())[key], `${name} released`); }
    await g.press('.pz'); await g.view('pause'); await g.done();
  });

  it('touch: buttons instead of the stick, chosen in the pause menu, kept, and changed back in the settings', async () => {
    const g = await open({ phone: true }); await g.race('bedroom-blitz'); const cdp = await g.c.newCDPSession(g.p), box = (sel, i = 0) => g.p.locator(sel).nth(i).boundingBox();
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, r = 32], id) => ({ x: Math.max(1, x), y: Math.min(389, y), radiusX: r, radiusY: r * 1.25, id })) }), steer = () => g.p.evaluate(async () => { for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r)); return game.input.read({}).steer; });
    const stick = () => g.p.locator('.stick').evaluate((e) => getComputedStyle(e).display !== 'none'); assert.equal(await stick(), true, 'the stick is the first choice'); assert.equal(await g.p.locator('.pair .tb').first().isVisible(), false);
    await g.press('.pz'); await g.view('pause'); assert.equal(await g.p.locator('.opt.on').textContent(), 'Stick'); await g.press('[data-v="steer:buttons"]'); await g.view('pause'); assert.equal(await g.p.locator('.opt.on').textContent(), 'Buttons'); await g.press('[data-a=resume]'); assert.equal(await stick(), false);
    let wrong = 0; for (const side of [0, 1]) { const b = await box('.pair .tb', side); for (const [ox, oy, r] of [[0, 0, 12], [-12, 8, 32]]) for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { await touch('touchStart', [[b.x + b.width * (0.05 + 0.15 * i) + ox, b.y + b.height * (0.2 + 0.3 * j) + oy, r]]); const s = await g.p.evaluate(() => game.input.read({}).steer); await touch('touchEnd', []); if (side ? s <= 0 : s >= 0) wrong++; } }
    assert.equal(wrong, 0, `${wrong} presses steered the wrong way`); assert.equal(await steer(), 0); const [l, r] = [await box('.pair .tb', 0), await box('.pair .tb', 1)], mid = (b) => [b.x + b.width / 2, b.y + b.height / 2];
    await touch('touchStart', [mid(l)]); assert.ok(await steer() < -0.6); await touch('touchMove', [mid(r)]); assert.ok(await steer() > 0.6, 'sliding across changes sides'); await g.p.evaluate(() => game.pause(true)); assert.equal(await steer(), 0, 'a pause lets go'); await touch('touchEnd', []);
    await g.press('[data-a=quit]'); await g.view('tracks'); await g.reload(); assert.equal((await g.saved()).settings.steer, 'buttons'); assert.equal(await g.p.locator('.steer.pads').count(), 1, 'kept'); await g.press('[data-a=controls]'); assert.match(await g.p.locator('table').innerText(), /Arrow buttons/); await g.press('[data-a=back]');
    await g.press('[data-a=settings]'); await g.press('[data-v="steer:stick"]'); await g.press('[data-a=back]'); assert.equal((await g.saved()).settings.steer, 'stick'); assert.equal(await g.p.locator('.steer.pads').count(), 0); await g.race('bedroom-blitz'); assert.equal(await stick(), true); await touch('touchStart', [[150, 250]]); await touch('touchMove', [[230, 250]]); assert.equal(await steer(), 1); await touch('touchEnd', []); await g.done();
  });
  it('a finished race pays out, saves, opens the next track and leads on', async () => {
    const g = await open(); await g.race('bedroom-blitz'); await g.finish(); const s = await g.saved(), place = (await g.me()).place;
    assert.ok(s.coins > 0); assert.ok(s.best['bedroom-blitz'] > 15); assert.equal(s.podiums['bedroom-blitz'], place); assert.ok(place <= 3, `the computer driver came ${place}`);
    await g.press('text=Next track'); await g.ready(); await g.started(); assert.equal((await g.me()).track, 'garden-gale'); await g.p.keyboard.press('Escape'); await g.view('pause'); await g.press('[data-a=restart]'); await g.wait(300); await g.ready(); assert.equal((await g.me()).track, 'garden-gale');
    await g.reload(); assert.equal((await g.saved()).coins, s.coins); await g.press('[data-a=tracks]'); assert.equal(await g.p.locator('.tcard:not(.lock)').count(), 4); await g.done();
  });

  it('shop on a phone: old saves work, try on, cancel, buy, too poor, race the new car', async () => {
    const g = await open({ phone: true, save: OLD_SAVE }); await g.press('[data-a=garage]'); await g.press('[data-v=body]');
    await g.press('[data-v="exhaust:side"]'); assert.equal((await g.p.evaluate(() => game.menus.trial)).id, 'side'); await g.press('[data-a=untry]'); assert.equal(await g.p.evaluate(() => game.menus.trial), null);
    await g.press('[data-v="exhaust:side"]'); await g.press('[data-a=buy]'); let s = await g.saved(); assert.equal(s.coins, 1440); assert.deepEqual(s.parts, ['exhaust:side']); assert.equal(s.cars.bolt.exhaust, 'side'); assert.equal(s.cars.bolt.engine, 'blower', 'the old scoop became the blower'); assert.equal(s.tuned.engine, 3, 'one of three big steps is three of ten');
    await g.press('[data-v=car]'); await g.press('[data-v=brute]'); await g.press('[data-a=buy]'); s = await g.saved(); assert.equal(s.coins, 240); assert.equal(s.current, 'brute'); await g.press('[data-v=quarter]'); await g.press('[data-a=buy]'); assert.equal((await g.saved()).coins, 240);
    await g.press('[data-a=untry]'); await g.press('[data-a=home]'); await g.press('[data-a=tracks]'); await g.press('[data-v="garden-gale"]'); await g.wait(300); await g.ready(); await g.started(); const m = await g.me(); assert.equal(m.car.chassis, 'brute'); assert.equal(m.car.engine, 'bigblock'); await g.done();
  });

  it('garage and settings: paint, number, sliders, tuning and options survive a reload', async () => {
    const g = await open({ save: { coins: 900 } }); await g.press('[data-a=garage]'); await g.press('[data-v=paint]'); await g.press('[data-v="paint:#5fce1d"]'); await g.press('[data-v="decal:flames"]'); await g.press('[data-a=num][data-v="1"]');
    await g.press('[data-v=wheels]'); await g.press('[data-v="wheels:mesh"]'); await g.p.locator('[data-range=ride]').evaluate((e) => { e.value = 0.9; e.dispatchEvent(new Event('input', { bubbles: true })); }); await g.press('[data-v=tune]'); await g.press('[data-a=up][data-v=tyres]'); await g.press('[data-a=home]');
    await g.press('[data-a=settings]'); await g.press('[data-v="quality:medium"]'); await g.press('[data-v="autoGas:true"]'); await g.press('[data-a=back]'); await g.reload(); const s = await g.saved(), l = s.cars.bolt;
    assert.deepEqual([l.paint, l.decal, l.number, l.wheels, l.ride, s.tuned.tyres, s.coins, s.settings.quality, s.settings.autoGas], ['#5fce1d', 'flames', 8, 'mesh', 0.9, 1, 800, 'medium', true]); await g.done();
  });

  for (const [i, worlds] of [['bedroom-blitz', 'garden-gale', 'breakfast-rush'], ['sandcastle-sprint', 'neon-nightmare', 'moonshot'], ['frosty-flyer', 'bolt-bucket', 'magma-dash']].entries()) it(`worlds ${i * 3 + 1} to ${i * 3 + 3} load and draw`, async () => {
    const g = await open({ query: 'q=medium' }); for (const id of worlds) { await g.race(id); await g.p.evaluate(() => { game.view.auto = true; }); await g.wait(500); const f = await g.p.evaluate(() => ({ n: game.frames, tris: game.engine.renderer.info.render.triangles })); assert.ok(f.tris > 50000, `${id} draws ${f.tris} triangles`); } await g.done();
  });

  it('WebGPU, best quality: a race starts and runs', async (t) => {
    const g = await open({ gpu: true, query: 'q=high' }); if (await g.p.evaluate(() => game.engine.backend) !== 'WebGPU') { await g.c.close(); return t.skip('no WebGPU on this machine'); }
    await g.race('bedroom-blitz'); await g.p.evaluate(() => { game.view.auto = true; }); await g.wait(1500); assert.ok((await g.me()).speed > 20); await g.done();
  });
});
