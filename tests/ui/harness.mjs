// Builds the game, serves the build and opens it in a real browser. Needs CHROME=<path to a Chrome or Chromium binary>.
import { chromium } from 'playwright-core';
import { build, preview } from 'vite';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const KEY = 'minicar-mayhem-v1', CHROME = process.env.CHROME;
export const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
/** iPhones lying down: [width, height, notch at the sides, line at the foot]. Safari's bar takes 50 px off the height, the installed game gets all of it. */
export const IPHONES = { se: [667, 325, 0, 0], small: [812, 325, 50, 21], usual: [852, 343, 59, 21], max: [932, 370, 59, 21], app: [852, 393, 59, 21] };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
/** What an iPhone does not have, or has instead. `app` is the game opened from the home screen. */
const likeIphone = (app) => { for (const o of [Element.prototype, Document.prototype]) for (const m of ['requestFullscreen', 'webkitRequestFullscreen', 'exitFullscreen', 'webkitExitFullscreen']) delete o[m]; for (const m of ['fullscreenEnabled', 'webkitFullscreenEnabled']) Object.defineProperty(Document.prototype, m, { value: undefined, configurable: true }); delete ScreenOrientation.prototype.lock; Object.defineProperty(Navigator.prototype, 'standalone', { value: app, configurable: true }); };
export let outDir; let server, webgl, webgpu, url;
/** `base` serves the game from a folder instead of the top of the site. */
export async function setup({ base = '/' } = {}) {
  outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'minicar-ui-')); // test files run side by side, each with its own build
  await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } }); server = await preview({ base, logLevel: 'error', build: { outDir }, preview: { port: 5300 + (process.pid % 600), host: '127.0.0.1' } }); url = server.resolvedUrls.local[0];
  webgl = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=vulkan', '--ignore-gpu-blocklist', '--disable-features=WebGPU'] });
}
export async function teardown() { await webgl?.close(); await webgpu?.close(); await server?.close(); if (outDir) fs.rmSync(outDir, { recursive: true, force: true }); }

/** Opens the game. `save` seeds the browser's storage, `query` adds url options, `gpu` asks for WebGPU, `watch` gets the page before it loads. */
export async function open({ save, query = 'q=low', phone = false, gpu = false, watch, iphone, app = false, tall, at } = {}) {
  if (iphone) phone = true; const [w, h, side, foot] = IPHONES[iphone] ?? [], shape = iphone ? { ...PHONE, viewport: { width: w, height: h }, screen: { width: w, height: tall ?? h }, userAgent: IPHONE } : phone ? PHONE : { viewport: { width: 1280, height: 720 } };
  if (gpu) webgpu ??= await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--disable-vulkan-surface', '--ignore-gpu-blocklist'] });
  const c = await (gpu ? webgpu : webgl).newContext(shape), p = await c.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.stack.slice(0, 400))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  p.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon')) errors.push(`${r.status()} ${r.url().split('/').at(-1)}`); });
  watch?.(p); if (iphone) { await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: side, right: side, bottom: foot } }); await p.addInitScript(likeIphone, app); }
  if (save) await p.addInitScript(([k, s]) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage[k] = s; } }, [KEY, JSON.stringify(save)]);
  const g = {
    p, c, errors,
    ready: () => p.waitForFunction(() => window.game && !game.busy, null, { timeout: 45000 }),
    started: () => p.waitForFunction(() => game.view?.race.time > 0, null, { timeout: 45000 }),
    view: (v) => p.waitForFunction((v) => game.menus.view === v, v, { timeout: 20000 }),
    wait: (ms) => p.waitForTimeout(ms),
    saved: () => p.evaluate((k) => JSON.parse(localStorage[k] ?? 'null'), KEY),
    me: () => p.evaluate(() => { const v = game.view, e = v?.race.entrants[v.me]; return e && { time: v.race.time, d: e.car.d, speed: e.car.speed, boost: e.car.boost, boosting: e.car.boosting, place: e.place, coins: e.coins, paused: v.paused, track: v.race.def.id, car: e.look, source: game.input.source, camera: v.cam.mode }; }),
    press: async (sel) => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded(); if (phone) await l.tap({ force: true }); else await l.click({ force: true }); await p.waitForTimeout(250); },
    /** Starts a race from the menu's own action and waits for the lights. */
    race: async (id) => { await p.evaluate((id) => { game.race(id); }, id); await g.wait(300); await g.ready(); await g.started(); },
    /** Puts the car in the middle of the first straight, out of everyone's way, to measure from a known state. */
    straight: () => p.evaluate(() => { const { car } = game.view.race.entrants[game.view.me]; car.reset(12, 0, 40); car.ghostT = 3; }),
    /** Lets the computer drive the player's car, faster than real time, to the results screen. */
    finish: async (speed = 8) => { await p.evaluate((s) => { game.view.auto = true; game.view.speedScale = s; }, speed); await g.view('results'); },
    done: async () => { assert.deepEqual(errors, [], 'errors in the page'); await c.close(); },
    reload: async () => { await p.reload(); await g.ready(); },
  };
  if (gpu) { // the graphics process of a headless browser can restart once at launch; wait until the adapter answers steadily
    await p.goto(`${url}icon.svg`);
    for (let i = 0, ok = 0; i < 30 && ok < 4; i++) { ok = await p.evaluate(async () => { try { const a = await navigator.gpu.requestAdapter(); await (await a.requestDevice()).queue.onSubmittedWorkDone(); return !a.info.isFallbackAdapter; } catch { return false; } }) ? ok + 1 : 0; await p.waitForTimeout(200); }
  }
  await p.goto(`${at ?? url}?${gpu ? '' : 'webgl&'}${query}`); await g.ready(); return g;
}
