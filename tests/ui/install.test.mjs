// The installed game: how to get it, taking progress along, starting without a connection, and never an old version.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { setup, teardown, open, outDir, CHROME } from './harness.mjs';

const SAVE = { coins: 12480, podiums: { 'bedroom-blitz': 1, 'garden-gale': 2 }, best: { 'bedroom-blitz': 27 }, own: [{ id: 'own-1', name: 'Wobbly Pancake Trail', theme: 'garden', laps: 3, pieces: [['S', 1, 1, 0], ['T', 1, 3, 1, 1, 0], ['O', 1, 1], ['J', 1, 1]] }], ownNext: 2, cup: { id: 'breakfast', round: 2, points: { You: 18, Pixel: 12, Gizmo: 9, Tango: 8, Waffle: 6, Zap: 4, Mango: 3, 'Chef Crumb': 16 }, places: [1, 2] } };
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json', glb: 'model/gltf-binary', jpg: 'image/jpeg' };
/** A web server that can be switched off or get a new version, in a folder like on GitHub Pages. */
async function host() {
  const h = { off: false, swap: {}, asked: [] }, s = http.createServer((q, r) => {
    const f = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/game\//, '') || 'index.html'; h.asked.push(f); if (h.off) return q.socket.destroy();
    const file = path.join(outDir, h.swap[f]?.from ?? f); if (h.swap[f] === null || !fs.existsSync(file)) { r.writeHead(404); return r.end(); }
    let body = fs.readFileSync(file); if (h.swap[f]?.edit) body = h.swap[f].edit(body.toString()); r.writeHead(200, { 'content-type': TYPES[f.split('.').at(-1)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(body);
  });
  await new Promise((ok) => { s.listen(0, '127.0.0.1', ok); }); h.at = `http://127.0.0.1:${s.address().port}/game/`; h.close = () => { s.closeAllConnections(); s.close(); }; return h;
}
const act = (g, ...a) => g.p.evaluate((a) => { game.menus.act(...a); }, a), keptFiles = (g) => g.p.evaluate(async () => (await (await caches.open('minicar-1')).keys()).map((r) => r.url.split('/game/')[1]));

describe('the installed game', { concurrency: 5, skip: CHROME ? false : 'set CHROME' }, () => {
  before(() => setup()); after(teardown);

  it('"Full screen" explains the home screen, because an iPhone page cannot fill the screen', async () => {
    const g = await open({ save: SAVE, iphone: 'usual' }); assert.equal(await g.p.locator('.corner .btn').textContent(), 'Full screen'); await g.press('.corner .btn'); await g.view('install');
    const text = await g.p.locator('.install').innerText(); for (const w of ['Share', 'Add to Home Screen', 'Copy my progress']) assert.ok(text.includes(w), w); await g.press('[data-a=carryback]'); await g.view('home');
    await g.press('[data-a=settings]'); await g.press('[data-a=install]'); await g.press('[data-a=carryback]'); await g.view('settings'); await g.done();
  });

  it('elsewhere the button fills the screen, and an installed game has none', async () => {
    const g = await open({ save: SAVE }); await g.press('[data-a=full]'); await g.p.waitForFunction(() => document.fullscreenElement); await g.press('[data-a=full]'); await g.p.waitForFunction(() => !document.fullscreenElement); await g.done();
    const a = await open({ save: SAVE, iphone: 'app', app: true }); assert.equal(await a.p.locator('.corner .btn').count(), 0); await act(a, 'settings'); assert.equal(await a.p.locator('[data-a=install]').count(), 0); assert.equal(await a.p.locator('[data-a=progress]').count(), 1); await a.done();
  });

  it('progress moves from Safari into the installed game', async () => {
    const g = await open({ save: SAVE, iphone: 'usual' }); await act(g, 'progress'); const code = await g.p.locator('.code[readonly]').inputValue(); await g.done();
    const a = await open({ iphone: 'app', app: true }), field = a.p.locator('[data-field=progress]'); assert.match(await a.p.locator('.foot2').textContent(), /Bring your progress/); await a.press('.foot2'); await a.view('progress');
    await field.fill(code.slice(0, -4)); assert.match(await a.p.locator('.note.warn').textContent(), /does not work/); assert.equal((await a.saved())?.coins ?? 0, 0);
    await field.fill(`Mine: ${code}`); assert.match(await a.p.locator('.install').innerText(), /12480 coins, 3 cars, 2 podiums and 1 track/); await a.press('[data-a=progressyes]'); await a.view('home');
    assert.equal(await a.p.locator('.chip').first().textContent(), '12480'); assert.equal(await a.p.locator('.foot2').count(), 0); const s = await a.saved(); assert.deepEqual(s.podiums, SAVE.podiums); assert.equal(s.own[0].name, SAVE.own[0].name); assert.equal(s.cup.round, 2); await a.race('own-1'); await a.reload(); assert.equal((await a.saved()).coins >= 12480, true); await a.done();
  });

  it('progress that is there is only replaced after a yes', async () => {
    const g = await open({ save: SAVE, iphone: 'usual' }); await act(g, 'progress'); const code = await g.p.locator('.code[readonly]').inputValue(); await g.done();
    const b = await open({ save: { coins: 77, podiums: { 'bedroom-blitz': 3 } } }); await act(b, 'progress'); await b.p.locator('[data-field=progress]').fill(code); assert.match(await b.p.locator('.install').innerText(), /replaces what is here: 77 coins/); await b.press('[data-a=progressno]'); assert.equal((await b.saved()).coins, 77);
    await b.p.locator('[data-field=progress]').fill(code); await b.press('[data-a=progressyes]'); assert.equal((await b.saved()).coins, 12480); await b.done();
  });

  it('can be installed: name, start page and icons are right', async () => {
    const g = await open(), m = await g.p.evaluate(async () => { const u = document.querySelector('[rel=manifest]').href, m = await (await fetch(u)).json(), size = async (src) => { const i = new Image(); i.src = new URL(src, u); await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 1, 1, 0, 0, 1, 1); return [i.naturalWidth, i.naturalHeight, x.getImageData(0, 0, 1, 1).data[3]]; }; return { ...m, sizes: Object.fromEntries(await Promise.all(m.icons.filter((i) => i.type === 'image/png').map(async (i) => [i.src, [i.sizes, ...await size(i.src)]]))), apple: await size(document.querySelector('[rel=apple-touch-icon]').href), start: new URL(m.start_url, u).href, page: location.href.split('?')[0] }; });
    assert.equal(m.start, m.page); assert.equal(m.short_name, 'Minicar'); assert.deepEqual(m.apple, [180, 180, 255]); for (const [k, [said, w, h, solid]] of Object.entries(m.sizes)) { assert.equal(said, `${w}x${h}`, k); assert.equal(solid, 255, k); } assert.ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.purpose === 'maskable'));
    const cdp = await g.c.newCDPSession(g.p), { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors'); assert.deepEqual(installabilityErrors.filter((e) => e.errorId !== 'in-incognito'), []); await g.done();
  });

  it('starts and races without a connection once it has been played', async () => {
    const h = await host(), g = await open({ save: SAVE, at: h.at }); await g.race('bedroom-blitz'); await g.wait(500); await g.p.waitForFunction(() => navigator.serviceWorker.controller); await g.reload(); await g.race('bedroom-blitz'); await g.wait(800); h.off = true; h.asked.length = 0;
    await g.reload(); assert.ok(h.asked.length > 0, 'the network is asked first'); assert.equal(await g.p.locator('.chip').first().textContent(), String((await g.saved()).coins)); await g.race('bedroom-blitz'); await g.p.keyboard.down('ArrowUp'); await g.wait(1200); assert.ok((await g.me()).speed > 5); assert.deepEqual(g.errors.filter((e) => !/ERR_|Failed to load/.test(e)), []); await g.c.close(); h.close();
  });

  it('a new version is there at the next start, and the old one is thrown away', async () => {
    const h = await host(), g = await open({ save: SAVE, at: h.at }), old = fs.readdirSync(path.join(outDir, 'assets')).find((f) => /^index-.*\.js$/.test(f)), next = 'index-NEWNEW12.js';
    await g.p.waitForFunction(() => navigator.serviceWorker.controller); await g.reload(); await g.p.waitForFunction(async (f) => !!await (await caches.open('minicar-1')).match(new URL(`assets/${f}`, location.href.split('?')[0])), old);
    h.swap = { [`assets/${old}`]: null, [`assets/${next}`]: { from: `assets/${old}` }, 'index.html': { edit: (t) => t.replaceAll(old, next).replace('<title>', '<title>New ') } };
    await g.reload(); assert.match(await g.p.title(), /^New /); assert.ok(await g.p.evaluate((f) => [...document.scripts].some((s) => s.src.endsWith(f)), next)); await g.p.waitForFunction(async (f) => !await (await caches.open('minicar-1')).match(new URL(`assets/${f}`, location.href.split('?')[0])), old, { timeout: 8000 });
    const files = await keptFiles(g); assert.ok(files.includes(`assets/${next}`)); h.off = true; await g.reload(); assert.match(await g.p.title(), /^New /); await g.c.close(); h.close();
  });
});
