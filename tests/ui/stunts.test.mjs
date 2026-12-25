import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open, CHROME } from './harness.mjs';

const kinds = (g) => g.p.evaluate(() => game.menus.builder.t.pieces.map((q) => q[0]).join('')), state = (g) => g.p.evaluate(() => { const b = game.menus.builder; return { ok: b.a.ok, problem: b.a.problem, sel: b.sel, pieces: b.t.pieces, id: b.id, name: b.t.name, tab: b.tab }; });
const add = async (g, i) => { const b = `[data-a=add][data-v="${i}"]`; if (!await g.p.locator(b).count()) await g.press(`[data-a=btab][data-v=${await g.p.locator('[data-a=btab][data-v=kit][aria-selected=true]').count() ? 'fun' : 'kit'}]`); await g.press(b); }, go = async (g, how = 'race') => { await g.press(`[data-a=ownrace][data-v=${how}]`); await g.wait(300); await g.ready(); await g.started(); };

describe('new track parts', { concurrency: 2, skip: CHROME ? false : 'set CHROME' }, () => {
  before(setup); after(teardown);

  it('stunts: every new part goes on, shows on the table and works in a race', async () => {
    const g = await open(), { p } = g; await g.press('[data-a=mine]'); await g.press('[data-a=build]'); for (const i of [10, 14, 2, 15, 16, 2, 17, 18]) await add(g, i); assert.equal(await kinds(g), 'RFTMNTKW'); assert.equal((await state(g)).ok, true); assert.ok(await p.evaluate(() => game.showroom.model.parts.group.children.length) > 12);
    await g.press('[data-a=undo]'); await g.press('[data-a=btab][data-v=fun]'); await g.press('[data-a=sel][data-v="0"]'); assert.equal((await state(g)).tab, 'fun', 'choosing a piece stays on the tab'); await g.press('[data-a=opt][data-v="1:2"]'); assert.deepEqual((await state(g)).pieces[0], ['R', 1, 2]);
    await go(g); await p.evaluate(() => { window.seen = {}; const v = game.view, was = v._events.bind(v); v._events = (l) => { for (const e of l) seen[e.t + (e.what ?? '')] = 1; was(l); }; v.auto = true; }); await p.evaluate(() => { const v = game.view, r = v.race, e = r.entrants[v.me], s = r.machines.rings[0]; e.car.reset(s - 140, 0, 78); e.progress = s - 140; }); await p.waitForFunction(() => seen.ring, null, { timeout: 20000 });
    const fist = await p.evaluate(async () => { const v = game.view, g = v.parts.gloves[0], out = new Set(); for (let i = 0; i < 200; i++) { await new Promise(requestAnimationFrame); out.add(Math.round(g.fist.position.x + g.fist.position.z)); } return out.size; }); assert.ok(fist > 3, 'the gloves move'); await g.finish(); await g.press('[data-a=quit]'); await g.view('build'); await g.done();
  });
  it('the new parts in WebGPU', async () => {
    const g = await open({ gpu: true, save: { own: [{ id: 'own-1', name: 'Stunts', theme: 'moon', laps: 1, pieces: [['R', 1, 1], ['F', 1], ['T', 1, 3, 1, 1, 2], ['N', 0, 1], ['M', 1, 0], ['U', 1, 0]] }], ownNext: 2 } }), { p } = g; await p.evaluate(() => { game.menus.act('mine'); game.menus.act('build', 'own-1'); }); await g.view('build'); await g.wait(400); await g.race('own-1'); await p.evaluate(() => { game.view.auto = true; game.view.speedScale = 3; }); await g.view('results'); await g.done();
  });
});
