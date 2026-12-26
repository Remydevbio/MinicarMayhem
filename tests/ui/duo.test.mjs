// Split screen: two players, two pictures, two sets of controls, one garage.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';
import { audit } from './fit.mjs';

const SAVE = { coins: 100, podiums: { 'bedroom-blitz': 1 }, best: { 'bedroom-blitz': 27 }, owned: ['bolt', 'comet', 'bubble'], own: [{ id: 'own-1', name: 'Wobbly Pancake', theme: 'garden', laps: 1, pieces: [['S', 1, 1, 0], ['T', 1, 3, 1, 1, 0], ['O', 1, 1], ['J', 1, 1]] }], ownNext: 2 };
const ALONE = { ...SAVE, settings: { duo: { car: 'comet', rivals: false } } }; // nobody bumps into a parked car
const act = (g, ...a) => g.p.evaluate((a) => { game.menus.act(...a); }, a), fits = async (g, w) => assert.deepEqual((await g.p.evaluate(audit)).filter((t) => !t.includes('px high')), [], w);
const cars = (g) => g.p.evaluate(() => game.view.seats.map((s) => { const e = game.view.race.entrants[s.slot], { car } = e; return { name: e.name, d: car.d, speed: car.speed, boosting: car.boosting, camera: s.cam.mode, input: { ...game.view.race.inputs[s.slot] }, device: s.device, x: s.cam.cam.position.x }; }));
/** Two pads that only exist in the page. */
const pads = (g, n) => g.p.evaluate((n) => { window.pads ??= []; while (window.pads.length < n) window.pads.push({ index: window.pads.length, connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }); navigator.getGamepads = () => window.pads; }, n);
const btn = (g, k, i, v) => g.p.evaluate(([k, i, v]) => { window.pads[k].buttons[i] = { pressed: !!v, value: v }; }, [k, i, v]);
const race = async (g, id = 'bedroom-blitz') => { await g.p.evaluate((id) => { game.race(id, 'duo'); }, id); await g.wait(300); await g.ready(); await g.started(); };
const straight = (g) => g.p.evaluate(() => { game.view.seats.forEach((s, i) => { const { car } = game.view.race.entrants[s.slot]; car.reset(12 + i * 14, 0, 40); car.ghostT = 3; }); });

describe('split screen', { concurrency: 5, skip: CHROME ? false : 'set CHROME' }, () => {
  before(() => setup()); after(teardown);

  it('is offered on a PC, not on a phone', async () => {
    const g = await open(); assert.equal(await g.p.locator('[data-a=duo]').count(), 1); await fits(g, 'home'); await g.done(); const h = await open({ phone: true }); assert.equal(await h.p.locator('[data-a=duo]').count(), 0); await h.done();
  });

  it('lobby: each picks a car, controls follow what is plugged in', async () => {
    const g = await open({ save: SAVE }), names = () => g.p.locator('.pickcar b').allTextContents(); await g.press('[data-a=duo]'); await g.view('duo'); assert.deepEqual(await names(), ['Bolt', 'Comet']); await fits(g, 'lobby');
    await g.press('[data-v="1:1"]'); assert.deepEqual(await names(), ['Bolt', 'Bubble']); await g.press('[data-v="0:1"]'); assert.deepEqual(await names(), ['Comet', 'Bubble']); assert.equal((await g.saved()).current, 'comet'); assert.equal((await g.saved()).settings.duo.car, 'bubble');
    const how = () => g.p.evaluate(() => game.menus.pair.devices()); assert.deepEqual(await how(), ['left', 'right']); await g.press('[data-a=duoswap]'); assert.deepEqual(await how(), ['right', 'left']); await g.press('[data-a=duoswap]');
    await pads(g, 1); await g.p.waitForFunction(() => document.querySelectorAll('[data-a=duohow]').length === 2); assert.deepEqual(await how(), ['keys', 'pad0']); await pads(g, 2); await g.p.waitForFunction(() => document.querySelectorAll('[data-a=duohow]').length === 3); assert.deepEqual(await how(), ['pad0', 'pad1']); await fits(g, 'lobby with gamepads');
    await g.press('[data-a=duohow][data-v=keys]'); assert.deepEqual(await how(), ['left', 'right']); await g.press('[data-a=duorivals][data-v=false]'); await g.press('[data-a=duotracks]'); await g.view('tracks'); assert.equal(await g.p.locator('[data-a=mode]').count(), 0, 'no time trial for two'); await g.press('[data-a=group][data-v=own]'); assert.equal(await g.p.locator('.tcard').count(), 1);
    await g.p.keyboard.press('Escape'); await g.view('duo'); await g.p.keyboard.press('Escape'); await g.view('home'); assert.equal(await g.p.evaluate(() => game.input.duo || game.showroom.two), false); await g.done();
  });

  it('one keyboard: each half drives its own car', async () => {
    const g = await open({ save: ALONE }), k = g.p.keyboard; await act(g, 'duo'); await race(g); let [a, b] = await cars(g); assert.deepEqual([a.name, a.device, b.name, b.device], ['Player 1', 'left', 'Player 2', 'right']);
    await k.down('KeyW'); await g.wait(1200); [a, b] = await cars(g); assert.ok(a.speed > 25 && b.speed < 5, `${a.speed} ${b.speed}`); await k.up('KeyW'); await k.down('ArrowUp'); await g.wait(1200); [, b] = await cars(g); assert.ok(b.speed > 25); await k.up('ArrowUp');
    for (const [key, who, sign] of [['KeyA', 0, -1], ['KeyD', 0, 1], ['ArrowLeft', 1, -1], ['ArrowRight', 1, 1]]) { await straight(g); await k.down(key); await g.wait(450); await k.up(key); const c = await cars(g); assert.ok(c[who].d * sign > 0.4, `${key} moved it to ${c[who].d}`); assert.ok(Math.abs(c[1 - who].d) < 0.2, `${key} moved the other car`); }
    await straight(g); for (const q of ['KeyA', 'KeyW', 'ArrowRight', 'ArrowUp', 'ShiftLeft']) await k.down(q); await g.wait(400); [a, b] = await cars(g); assert.ok(a.d < -0.3 && b.d > 0.3, 'both at once'); assert.ok(a.boosting && !b.boosting); await k.up('ShiftLeft'); await k.down('Enter'); await g.wait(250); [a, b] = await cars(g); assert.ok(b.boosting && !a.boosting);
    for (const q of ['KeyA', 'KeyW', 'ArrowRight', 'ArrowUp', 'Enter']) await k.up(q); await k.down('Slash'); await g.wait(120); [a, b] = await cars(g); assert.ok(b.input.drift && !a.input.drift); await k.up('Slash');
    await k.press('KeyC'); assert.deepEqual((await cars(g)).map((c) => c.camera), [1, 0]); await k.press('KeyO'); await k.press('KeyO'); assert.deepEqual((await cars(g)).map((c) => c.camera), [1, 2]);
    await k.press('Escape'); await g.view('pause'); const t = await g.p.evaluate(() => game.view.race.time); await g.wait(300); assert.equal(await g.p.evaluate(() => game.view.race.time), t); await k.press('Escape'); await g.wait(200); assert.equal(await g.p.evaluate(() => game.view.paused), false); await g.done();
  });

  it('keyboard and gamepad, and two gamepads', async () => {
    const g = await open({ save: ALONE }); await pads(g, 1); await g.wait(100); await act(g, 'duo'); await race(g); await btn(g, 0, 7, 1); await g.wait(1000); let [a, b] = await cars(g); assert.deepEqual([a.device, b.device], ['keys', 'pad0']); assert.ok(b.speed > 25 && a.speed < 5); await btn(g, 0, 7, 0); for (const q of ['ArrowUp', 'KeyW']) { await straight(g); await g.p.keyboard.down(q); await g.wait(100); assert.equal((await cars(g))[0].input.throttle, 1, 'either side of the keyboard'); await g.p.keyboard.up(q); }
    await btn(g, 0, 3, 1); await g.wait(120); await btn(g, 0, 3, 0); assert.deepEqual((await cars(g)).map((c) => c.camera), [0, 1]); await g.p.evaluate(() => game.quit()); await g.view('tracks');
    await pads(g, 2); await g.wait(100); await race(g); [a, b] = await cars(g); assert.deepEqual([a.device, b.device], ['pad0', 'pad1']); await btn(g, 1, 7, 1); await g.wait(900); [a, b] = await cars(g); assert.ok(b.speed > 20 && a.speed < 5); await btn(g, 1, 9, 1); await g.wait(150); await btn(g, 1, 9, 0); assert.equal(await g.p.evaluate(() => game.view.paused), true, 'player 2 can pause'); await g.done();
  });

  it('two pictures, each with its own display, then results for both and one garage', async () => {
    const g = await open({ save: SAVE }); await act(g, 'duo'); await g.p.evaluate(() => { game.menus.pair.front = 1; }); await race(g); await g.p.evaluate(() => { game.view.auto = true; }); await g.wait(2500); await fits(g, 'race');
    const s = await g.p.evaluate(() => ({ halves: game.engine.halves.length, aspect: game.engine.halves.map((h) => h.camera.aspect), huds: ['hud', 'hud2'].map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return [r.left, r.right]; }), speeds: [...document.querySelectorAll('.dash .v')].map((e) => +e.textContent) })); assert.deepEqual(s.aspect, [640 / 720, 640 / 720]); assert.deepEqual(s.huds, [[0, 640], [640, 1280]]); assert.ok(s.speeds.every((v) => v > 50));
    const [l, r] = await Promise.all([0, 640].map((x) => g.p.screenshot({ clip: { x: x + 40, y: 200, width: 560, height: 380 } }))); assert.ok(l.length > 60000 && r.length > 60000, `pictures of ${l.length} and ${r.length} bytes`); assert.ok(!l.equals(r));
    await g.finish(8); const v = await g.p.evaluate(() => { const { race, seats } = game.view, e = seats.map((s) => race.entrants[s.slot]); return { done: e.every((q) => q.finish !== null), names: e.map((q) => q.name), first: e[0].place < e[1].place ? 0 : 1, coins: e[0].coins + e[1].coins, best: Math.min(...e.map((q) => q.best)), place: Math.min(...e.map((q) => q.place)), score: game.menus.pair.score, front: game.menus.pair.front }; });
    assert.ok(v.done); assert.deepEqual(v.names, ['Player 1', 'Player 2'], 'player 1 keeps the left side when starting behind'); assert.deepEqual(v.score, v.first ? [0, 1] : [1, 0]); assert.equal(v.front, 1 - v.first, 'the loser starts ahead next time'); assert.match(await g.p.locator('.big').textContent(), new RegExp(`Player ${v.first + 1} wins`)); assert.equal(await g.p.locator('.res tr.p1,.res tr.p2').count(), 2); await fits(g, 'results');
    const d = await g.saved(); assert.ok(d.coins >= 100 + v.coins); assert.equal(d.podiums['bedroom-blitz'], 1); assert.ok(Math.abs(d.best['bedroom-blitz'] - Math.min(27, v.best)) < 1e-6); if (v.best < 27) assert.ok(await g.p.evaluate(() => !!localStorage['minicar-ghost-bedroom-blitz']));
    await g.press('[data-a=quit]'); await g.view('tracks'); assert.ok(await g.p.evaluate(() => game.menus.duo && !document.body.classList.contains('duo'))); await act(g, 'home'); await g.race('bedroom-blitz'); assert.deepEqual(await g.p.evaluate(() => [game.view.seats.length, game.engine.halves, game.engine.aspect === game.view.cam.cam.aspect, document.getElementById('hud2').hidden, game.view.seats[0].device]), [1, null, true, true, null], 'one player is as before'); await g.done();
  });

  it('own tracks, just the two of them; the race waits for both', async () => {
    const g = await open({ save: SAVE }); await act(g, 'duo'); await act(g, 'duorivals', 'false'); await race(g, 'own-1'); assert.equal(await g.p.evaluate(() => game.view.race.entrants.length), 2);
    await g.p.evaluate(() => { const e = game.view.race.entrants[game.view.seats[0].slot]; e.progress = game.view.race.track.length * 2 - 40; e.lap = 1; e.car.reset(game.view.race.track.length - 40, 0, 50); }); await g.p.waitForFunction(() => game.view.seats[0].done); await g.wait(2500); assert.equal(await g.p.evaluate(() => game.view.done ?? false), false); assert.match(await g.p.locator('#hud .tip').textContent(), /Waiting/); await g.finish(8); assert.match(await g.p.locator('.big').textContent(), /Player 1 wins/); await g.press('[data-a=quit]'); await g.view('tracks'); await g.done();
  });

  it('countdown and messages have no box behind them', async () => {
    const g = await open(); await g.race('bedroom-blitz'); await g.p.evaluate(() => { game.hud.say('Test', 'hot'); game.hud.count(1); }); assert.deepEqual(await g.p.evaluate(() => ['.say.go', '.cnt.go'].map((s) => getComputedStyle(document.querySelector(s)).backgroundColor)), ['rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0)']); await g.done();
  });

  it('runs on WebGPU, and on every graphics level', async () => {
    const g = await open({ save: SAVE, gpu: true, query: 'q=high' }); await act(g, 'duo'); await race(g); await g.p.evaluate(() => { game.view.auto = true; }); await g.wait(1500); for (const q of ['medium', 'low']) { await g.p.evaluate((q) => game.engine.setQuality(q), q); await g.wait(700); } const n = await g.p.evaluate(() => game.frames); await g.wait(500); assert.ok(await g.p.evaluate(() => game.frames) > n + 5); await g.done();
  });
});
