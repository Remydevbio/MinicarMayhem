import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup, teardown, open, CHROME } from './harness.mjs';

const shelf = (n) => ({ own: Array.from({ length: n }, (_, i) => ({ id: `own-${i + 1}`, name: `Track ${i + 1}`, theme: 'beach', laps: 2, pieces: [['T', 1, 1, 1, 1, 0], ['O', 1, 1]] })), ownNext: n + 1 });
const enter = async (g) => { await g.press('[data-a=mine]'); await g.press('[data-a=files]'); await g.view('files'); }, note = (g) => g.p.locator('.note').textContent(), names = async (g) => (await g.saved()).own.map((t) => t.name);
const give = async (g, text) => { const [box] = await Promise.all([g.p.waitForEvent('filechooser'), g.press('[data-a=fload]')]); await box.setFiles({ name: 'tracks.txt', mimeType: 'text/plain', buffer: Buffer.from(text) }); await g.p.waitForFunction(() => document.querySelector('.note').textContent); };
/** Plays the part of the claude.ai frame, which saves files on behalf of the page. */
const inside = async (g, how) => { await g.p.addInitScript((how) => { window.claude = { use: async (n) => (n === 'downloads' && how !== 'none' ? { save: async (f) => { if (how === 'declined') throw Object.assign(new Error('no'), { code: 'declined' }); window.kept = f; return { status: 'saved' }; } } : null) }; }, how); await g.reload(); };

describe('tracks in a file', { concurrency: 4, skip: CHROME ? false : 'set CHROME' }, () => {
  before(setup); after(teardown);

  it('save on one device, load on another, twice changes nothing, race one', async () => {
    const a = await open({ save: shelf(3) }); await enter(a); const [d] = await Promise.all([a.p.waitForEvent('download'), a.press('[data-a=fsave]')]); assert.equal(d.suggestedFilename(), 'minicar-tracks.txt'); const text = fs.readFileSync(await d.path(), 'utf8'); assert.match(text, /Track 2 \(Beach, 2 laps\)/); await a.p.waitForFunction(() => /3 tracks saved/.test(document.querySelector('.note').textContent)); await a.done();
    const b = await open({ save: { ...shelf(1), coins: 9 }, phone: true }); await enter(b); assert.ok(await b.p.evaluate(() => { const r = document.querySelector('.box').getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && document.querySelector('.box').scrollHeight <= document.querySelector('.box').clientHeight + 1 && [...document.querySelectorAll('.box .btn')].every((e) => e.getBoundingClientRect().height >= 40); }), 'fits a phone');
    await give(b, text); assert.equal(await note(b), '2 tracks added. 1 already here.'); assert.deepEqual(await names(b), ['Track 1', 'Track 2', 'Track 3']); assert.equal((await b.saved()).coins, 9); await b.press('[data-a=mine]'); await b.press('[data-a=files]'); await give(b, text); assert.equal(await note(b), '3 already here.'); await b.press('[data-a=mine]'); await b.view('mine'); await b.press('[data-v=own-3]'); await b.view('build'); await b.press('[data-a=ownrace][data-v=race]'); await b.wait(300); await b.ready(); await b.started(); assert.equal((await b.me()).track, 'own-3'); await b.done();
  });

  it('an empty or a full shelf, wrong files, many codes at once', async () => {
    const g = await open(), { p } = g; await enter(g); assert.equal(await p.locator('[data-a=fsave]').isDisabled(), true); await give(g, 'a shopping list'); assert.equal(await note(g), 'No tracks in that file.'); await give(g, '<img src=x onerror=alert(1)> MM1/00/S1/x/zz'); assert.equal(await note(g), '1 damaged.'); await p.keyboard.press('Escape'); await g.view('mine'); await g.done();
    const f = await open({ save: shelf(40) }); await f.press('[data-a=mine]'); assert.equal(await f.p.locator('.tool.lock').count(), 3); await f.press('[data-a=files]'); await f.view('files'); assert.equal(await f.p.locator('[data-a=fsave]').isDisabled(), false, 'a full shelf can still be saved'); const all = await f.p.inputValue('.code'); assert.equal(all.split(' ').length, 40); await give(f, all.replaceAll('Track', 'Other')); assert.equal(await note(f), '40 damaged.', 'a changed code no longer fits its check'); assert.equal((await names(f)).length, 40); await f.done();
    const h = await open(); await h.press('[data-a=mine]'); await h.press('[data-a=code]'); await h.p.fill('[data-field=code]', all); await h.press('[data-a=codego]'); await h.view('files'); assert.equal(await note(h), '40 tracks added.'); await h.press('[data-a=mine]'); await h.view('mine'); assert.equal((await names(h)).length, 40); await h.done();
  });

  it('inside an artifact: saved by the host, declined, or not possible', async () => {
    const g = await open({ save: shelf(2) }); await inside(g, 'ok'); await enter(g); await g.press('[data-a=fsave]'); await g.p.waitForFunction(() => /2 tracks saved/.test(document.querySelector('.note').textContent)); const kept = await g.p.evaluate(() => window.kept); assert.equal(kept.filename, 'minicar-tracks.txt'); assert.match(kept.data, /MM1\/32\//); await g.done();
    const d = await open({ save: shelf(2) }); await inside(d, 'declined'); await enter(d); await d.press('[data-a=fsave]'); await d.p.waitForFunction(() => /Nothing was saved/.test(document.querySelector('.note').textContent)); await d.done();
    const n = await open({ save: shelf(2) }); await inside(n, 'none'); await enter(n); await n.press('[data-a=fsave]'); await n.p.waitForFunction(() => /Copy all codes instead/.test(document.querySelector('.note').textContent)); await n.press('[data-a=fcopy]'); assert.match(await n.p.locator('[data-a=fcopy]').textContent(), /Copied|Press copy/); await n.done();
  });
});
