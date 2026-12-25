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

  it('touch: adult thumbs steer the way they press, buttons reach the car', async () => {
    const g = await open({ phone: true }); await g.race('bedroom-blitz'); const cdp = await g.c.newCDPSession(g.p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, r = 32], id) => ({ x: Math.max(1, x), y: Math.min(389, y), radiusX: r, radiusY: r * 1.25, id })) }), read = () => g.p.evaluate(() => game.input.read({}));
    const box = (sel, i = 0) => g.p.locator(sel).nth(i).boundingBox(); let wrong = 0;
    for (const side of [0, 1]) { const b = await box('.steer .tb', side); for (const [ox, oy, r] of [[0, 0, 12], [-12, 8, 32]]) for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { await touch('touchStart', [[b.x + b.width * (0.05 + 0.15 * i) + ox, b.y + b.height * (0.2 + 0.3 * j) + oy, r]]); const s = (await read()).steer; await touch('touchEnd', []); if (side ? s <= 0 : s >= 0) wrong++; } }
    assert.equal(wrong, 0, `${wrong} presses steered the wrong way`); assert.equal((await read()).steer, 0); assert.equal((await read()).throttle, 1, 'automatic throttle');
    for (const [name, key] of [['brake', 'brake'], ['boost', 'boost'], ['drift', 'drift']]) { const b = await box(`[data-touch=${name}]`); await touch('touchStart', [[b.x + b.width / 2, b.y + b.height / 2]]); assert.ok((await read())[key], name); await touch('touchEnd', []); assert.ok(!(await read())[key], `${name} released`); }
    await g.press('.pz'); await g.view('pause'); await g.done();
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
    await g.press('[data-v="exhaust:side"]'); await g.press('[data-a=buy]'); let s = await g.saved(); assert.equal(s.coins, 1440); assert.deepEqual(s.parts, ['exhaust:side']); assert.equal(s.cars.bolt.exhaust, 'side'); assert.equal(s.cars.bolt.engine, 'blower', 'the old scoop became the blower'); assert.equal(s.tuned.engine, 1);
    await g.press('[data-v=car]'); await g.press('[data-v=brute]'); await g.press('[data-a=buy]'); s = await g.saved(); assert.equal(s.coins, 240); assert.equal(s.current, 'brute'); await g.press('[data-v=quarter]'); await g.press('[data-a=buy]'); assert.equal((await g.saved()).coins, 240);
    await g.press('[data-a=untry]'); await g.press('[data-a=home]'); await g.press('[data-a=tracks]'); await g.press('[data-v="garden-gale"]'); await g.wait(300); await g.ready(); await g.started(); const m = await g.me(); assert.equal(m.car.chassis, 'brute'); assert.equal(m.car.engine, 'bigblock'); await g.done();
  });

  it('garage and settings: paint, number, sliders, tuning and options survive a reload', async () => {
    const g = await open({ save: { coins: 900 } }); await g.press('[data-a=garage]'); await g.press('[data-v=paint]'); await g.press('[data-v="paint:#5fce1d"]'); await g.press('[data-v="decal:flames"]'); await g.press('[data-a=num][data-v="1"]');
    await g.press('[data-v=wheels]'); await g.press('[data-v="wheels:mesh"]'); await g.p.locator('[data-range=ride]').evaluate((e) => { e.value = 0.9; e.dispatchEvent(new Event('input', { bubbles: true })); }); await g.press('[data-v=tune]'); await g.press('[data-a=up][data-v=tyres]'); await g.press('[data-a=home]');
    await g.press('[data-a=settings]'); await g.press('[data-v="quality:medium"]'); await g.press('[data-v="autoGas:true"]'); await g.press('[data-a=back]'); await g.reload(); const s = await g.saved(), l = s.cars.bolt;
    assert.deepEqual([l.paint, l.decal, l.number, l.wheels, l.ride, s.tuned.tyres, s.coins, s.settings.quality, s.settings.autoGas], ['#5fce1d', 'flames', 8, 'mesh', 0.9, 1, 700, 'medium', true]); await g.done();
  });

  for (const [i, worlds] of [['bedroom-blitz', 'garden-gale', 'breakfast-rush'], ['sandcastle-sprint', 'neon-nightmare', 'moonshot'], ['frosty-flyer', 'bolt-bucket', 'magma-dash']].entries()) it(`worlds ${i * 3 + 1} to ${i * 3 + 3} load and draw`, async () => {
    const g = await open({ query: 'q=medium' }); for (const id of worlds) { await g.race(id); await g.p.evaluate(() => { game.view.auto = true; }); await g.wait(500); const f = await g.p.evaluate(() => ({ n: game.frames, tris: game.engine.renderer.info.render.triangles })); assert.ok(f.tris > 50000, `${id} draws ${f.tris} triangles`); } await g.done();
  });

  it('WebGPU, best quality: a race starts and runs', async (t) => {
    const g = await open({ gpu: true, query: 'q=high' }); if (await g.p.evaluate(() => game.engine.backend) !== 'WebGPU') { await g.c.close(); return t.skip('no WebGPU on this machine'); }
    await g.race('bedroom-blitz'); await g.p.evaluate(() => { game.view.auto = true; }); await g.wait(1500); assert.ok((await g.me()).speed > 20); await g.done();
  });
});
