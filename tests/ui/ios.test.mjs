// Every screen on an iPhone, under Safari's bar and beside the notch.
// Chrome dressed up as an iPhone (size, notch, no full screen); it lays pages out like Safari, but it is not Safari.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, IPHONES, CHROME } from './harness.mjs';
import { audit } from './fit.mjs';

const SAVE = { coins: 12480, podiums: { 'bedroom-blitz': 1, 'garden-gale': 2 }, best: { 'bedroom-blitz': 27 }, own: [{ id: 'own-1', name: 'Wobbly Pancake Trail', theme: 'garden', laps: 3, pieces: [['S', 1, 1, 0], ['T', 1, 3, 1, 1, 0], ['O', 1, 1], ['J', 1, 1]] }], ownNext: 2, cup: { id: 'breakfast', round: 2, points: { You: 18, Pixel: 12, Gizmo: 9, Tango: 8, Waffle: 6, Zap: 4, Mango: 3, 'Chef Crumb': 16 }, places: [1, 2] } };
const act = (g, ...a) => g.p.evaluate((a) => { game.menus.act(...a); }, a);

describe('the game on an iPhone', { concurrency: 5, skip: CHROME ? false : 'set CHROME' }, () => {
  before(() => setup()); after(teardown);

  for (const [name, [w, h]] of Object.entries(IPHONES)) it(`${name}, ${w}×${h}: nothing is cut off, covered or too small on any screen`, async () => {
    const g = await open({ save: SAVE, iphone: name, app: name === 'app' }), bad = {}, look = async (n) => { await g.wait(260); const r = await g.p.evaluate(audit); if (r.length) bad[n] = r; };
    await look('home'); for (const [n, ...a] of [['tracks', 'tracks'], ['cups', 'cups'], ['cup', 'cup', 'breakfast'], ['daily', 'daily'], ['garage', 'garage'], ['paint', 'tab', 'paint'], ['parts', 'tab', 'body'], ['wheels', 'tab', 'wheels'], ['tuning', 'tab', 'tune'], ['buying', 'try', 'exhaust:side'], ['my tracks', 'mine'], ['builder', 'build', 'own-1'], ['builder stunts', 'btab', 'fun'], ['builder track', 'btab', 'about']]) { await act(g, ...a); await look(n); }
    await act(g, 'mine'); await act(g, 'code'); await look('enter a code'); await act(g, 'files'); await look('save or load'); await act(g, 'home'); await act(g, 'controls'); await look('controls'); await act(g, 'home'); await act(g, 'settings'); await look('settings');
    if (!await g.p.evaluate(() => { const b = document.querySelector('#ui .box'); return b.scrollHeight - b.clientHeight < 2; })) (bad.settings ??= []).push('Done is only there after scrolling'); await act(g, 'install'); await look('install'); await act(g, 'home'); await act(g, 'progress'); await look('progress'); await act(g, 'home'); await act(g, 'settings'); await act(g, 'reset'); await look('reset'); await act(g, 'reset2'); await look('last warning'); await act(g, 'resetno');
    await g.race('bedroom-blitz'); await g.wait(1300); await look('race'); await g.p.evaluate(() => game.pause(true)); await look('pause'); if (!await g.p.evaluate(() => { const b = document.querySelector('#ui .box'); return b.scrollHeight - b.clientHeight < 2; })) (bad.pause ??= []).push('needs scrolling'); await act(g, 'set', 'steer:buttons'); await g.p.evaluate(() => game.pause(false)); await look('race with buttons'); await g.p.evaluate(() => game.pause(true)); await g.p.evaluate(() => game.pause(false)); await g.finish(10); await look('results'); assert.deepEqual(bad, {}); await g.done();
  });

  it('turning the phone: the picture fits even when the window reports an old size', async () => {
    const g = await open({ save: SAVE, iphone: 'usual' }), size = () => g.p.evaluate(() => { const c = document.getElementById('view'), r = c.getBoundingClientRect(); return { box: [r.width, r.height], engine: [game.engine.w, game.engine.h], shape: c.width / c.height, camera: game.engine.aspect }; });
    await g.p.evaluate(() => { for (const [k, v] of [['innerWidth', 852], ['innerHeight', 343]]) Object.defineProperty(window, k, { get: () => v, configurable: true }); }); // what iOS does for a moment
    for (const [width, height] of [[393, 700], [852, 393], [852, 343]]) { await g.p.setViewportSize({ width, height }); await g.wait(400); const s = await size(); assert.deepEqual(s.box, [width, height]); assert.deepEqual(s.engine, [width, height]); assert.ok(Math.abs(s.shape - width / height) < 0.02, `drawn at ${s.shape}`); assert.ok(Math.abs(s.camera - width / height) < 0.001); }
    await g.done();
  });

  it('an installed game that iOS lays out too short says how to put it right', async () => {
    const g = await open({ save: SAVE, iphone: 'max', app: true, tall: 430 }); assert.ok(await g.p.locator('.foot.short').isVisible()); await g.p.evaluate(() => { Object.defineProperty(screen, 'height', { value: 370 }); dispatchEvent(new Event('resize')); }); assert.equal(await g.p.locator('.foot.short').isVisible(), false); await g.done();
    const s = await open({ save: SAVE, iphone: 'max', tall: 430 }); assert.equal(await s.p.locator('.foot.short').isVisible(), false, 'in Safari the bar is the reason'); await s.done();
  });

  it('pinching never zooms the page', async () => {
    const g = await open({ iphone: 'usual' }); assert.deepEqual(await g.p.evaluate(() => ['gesturestart', 'gesturechange', 'dblclick'].map((t) => { const e = new Event(t, { bubbles: true, cancelable: true }); document.getElementById('view').dispatchEvent(e); return e.defaultPrevented; })), [true, true, true]); await g.done();
  });
});
