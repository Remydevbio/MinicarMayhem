// End-to-end check with real input events. node tools/dev/flow.mjs <finish|keys|phone|shop>
import { chromium } from 'playwright-core';
const mode = process.argv[2], phone = mode === 'phone' || mode === 'shop', url = `http://localhost:${process.env.PORT ?? 5199}/`;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--use-angle=vulkan', '--ignore-gpu-blocklist', '--disable-features=WebGPU'] });
const c = await b.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }), p = await c.newPage(), errs = new Set();
p.on('pageerror', (e) => errs.add(e.stack.slice(0, 500))); p.on('console', (m) => m.type() === 'error' && errs.add(m.text().slice(0, 300)));
const shot = (n) => p.screenshot({ path: `.cache/s/${mode}-${n}.png` }), st = () => p.evaluate(() => { const v = game.view, e = v?.race.entrants[v.me]; return e && { t: +v.race.time.toFixed(1), s: Math.round(e.car.s), d: +e.car.d.toFixed(1), v: Math.round(e.car.speed), boost: +e.car.boost.toFixed(2), place: e.place, src: game.input.source, paused: v.paused }; });
const ready = () => p.waitForFunction(() => window.game && !game.busy, null, { timeout: 40000 }), started = () => p.waitForFunction(() => game.view?.race.time > 0, null, { timeout: 40000 });
await p.goto(url + '?webgl'); await ready();
if (mode === 'shop') { // a save from the first version, then buying with real taps, then racing the new car
  await p.evaluate(() => { localStorage['minicar-mayhem-v1'] = JSON.stringify({ coins: 1700, owned: ['bolt', 'comet', 'bubble'], podiums: { 'bedroom-blitz': 2 }, best: {}, current: 'bolt', last: 'bedroom-blitz', levels: { bolt: { engine: 1 } }, cars: { bolt: { chassis: 'bolt', topper: 'scoop', paint: '#2a8cff' } }, settings: {} }); });
  await p.goto(url + '?webgl&q=medium'); await ready(); const S = () => p.evaluate(() => { const s = JSON.parse(localStorage['minicar-mayhem-v1']), l = s.cars[s.current] ?? {}; return { coins: s.coins, current: s.current, parts: s.parts, owned: s.owned.length, tuned: s.tuned, engine: l.engine, exhaust: l.exhaust, topper: l.topper, trial: game.menus.trial }; }), tap = async (q) => { await p.locator(q).first().tap({ force: true }); await p.waitForTimeout(350); };
  await tap('[data-a=garage]'); await tap('[data-v=body]'); await tap('[data-v="exhaust:side"]'); console.log('trying', await S()); await shot('try'); await tap('[data-a=buy]'); console.log('bought pipes', await S());
  await tap('[data-v="engine:jet"]'); await tap('[data-v=paint]'); console.log('left without buying', await S()); await tap('[data-v=car]'); await tap('[data-v=brute]'); await tap('[data-a=buy]'); console.log('bought car', await S()); await tap('[data-v=quarter]'); await tap('[data-a=buy]'); console.log('too poor', await S()); await shot('poor');
  await tap('[data-a=untry]'); await tap('[data-a=home]'); await tap('[data-a=tracks]'); await tap('[data-v="garden-gale"]'); await p.waitForTimeout(400); await ready(); await started(); await p.waitForTimeout(2500); await shot('race'); console.log(await st(), await p.evaluate(() => game.view.race.entrants[game.view.me].look));
} else if (mode === 'finish') {
  for (const id of ['bedroom-blitz']) {
    await p.evaluate((i) => game.race(i), id); await p.evaluate(() => { game.view.auto = true; game.view.speedScale = 7; });
    await p.waitForFunction(() => game.menus.view === 'results', null, { timeout: 45000 }); await p.waitForTimeout(500); await shot('results'); console.log('save', await p.evaluate(() => localStorage['minicar-mayhem-v1'].slice(0, 200)));
    await p.click('text=Next track'); await ready(); await started(); console.log('next', await p.evaluate(() => game.view.race.def.id)); await p.keyboard.press('Escape'); await p.waitForTimeout(200); await shot('pause'); console.log('paused', await st()); await p.click('text=Leave race'); await p.waitForFunction(() => game.menus.view === 'tracks'); await p.waitForTimeout(700); await shot('tracks');
  }
} else if (mode === 'keys') {
  await p.keyboard.press('Enter'); await p.waitForFunction(() => game.menus.view === 'tracks'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150); console.log('focus', await p.evaluate(() => document.activeElement.dataset.v)); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(200); await p.keyboard.press('Enter'); await p.waitForTimeout(400); await ready(); await started();
  await p.keyboard.down('ArrowUp'); await p.waitForTimeout(1500); console.log(await st()); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(350); await p.keyboard.up('ArrowRight'); console.log('right', await st()); await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(500); console.log('boost', await st()); await p.keyboard.up('ShiftLeft'); await p.waitForTimeout(6000); console.log(await st()); await shot('drive');
  // gamepad: a mocked standard pad has to drive, pause and resume
  await p.evaluate(() => { window.pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [window.pad]; }); await p.keyboard.up('ArrowUp');
  const btn = (i, v) => p.evaluate(([i, v]) => { window.pad.buttons[i] = { pressed: !!v, value: v }; }, [i, v]), d0 = (await st()).d;
  await btn(7, 1); await p.evaluate(() => { window.pad.axes[0] = 0.9; }); await p.waitForTimeout(700); console.log('pad steer', d0, await st()); await p.evaluate(() => { window.pad.axes[0] = 0; });
  await btn(9, 1); await p.waitForTimeout(150); await btn(9, 0); console.log('pad pause', (await st()).paused); await p.waitForTimeout(200); await btn(0, 1); await p.waitForTimeout(150); await btn(0, 0); console.log('pad resume', !(await st()).paused);
} else {
  await shot('home'); await p.touchscreen.tap(120, 170); await p.waitForTimeout(500); await shot('tracks'); await p.locator('[data-v="bedroom-blitz"]').tap(); await p.waitForTimeout(500); await ready(); await started(); await p.waitForTimeout(1200); console.log(await st());
  const z = await p.locator('[data-steer]').boundingBox(); const cdp = await c.newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: z.x + z.width * 0.8, y: z.y + z.height * 0.8 }] }); await p.waitForTimeout(500); console.log('steer right', await st()); await shot('drive'); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(3000); console.log(await st(), await p.evaluate(() => [game.engine.level, game.engine.renderer.info.render.triangles])); await p.locator('.pz').tap(); await p.waitForTimeout(200); await shot('pause'); await p.locator('text=Leave race').tap(); await p.waitForTimeout(900); await p.locator('.head [data-a=garage]').tap(); await p.waitForTimeout(700); await shot('garage');
}
console.log(mode, 'errors', [...errs]); await b.close();
