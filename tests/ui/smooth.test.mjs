// What a race costs to draw. A phone in "Best" dropped frames because everything in the room was drawn twice, and shaders were built while driving.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open } from './harness.mjs';

/** Counts what is sent to the graphics card, and the programs built once the lights are out. */
const count = () => { const S = window.GPU = { on: false, draws: 0, tris: 0, built: 0 }, D = GPURenderPassEncoder.prototype; for (const k of ['draw', 'drawIndexed']) { const f = D[k]; D[k] = function (n, i = 1, ...r) { if (S.on) { S.draws++; S.tris += (n / 3) * i; } return f.call(this, n, i, ...r); }; } for (const k of ['createRenderPipeline', 'createRenderPipelineAsync']) { const f = GPUDevice.prototype[k]; GPUDevice.prototype[k] = function (d) { if (S.on) S.built++; return f.call(this, d); }; } };

describe('smooth driving', { concurrency: true }, () => {
  before(() => setup()); after(teardown);

  it('Best on a phone draws what is in view, and builds nothing during the race', async () => {
    const g = await open({ phone: true, gpu: true, query: 'q=high', watch: (p) => p.addInitScript(count) }), { p } = g; await p.evaluate(() => { game.race('garden-gale'); }); await g.wait(300); await g.ready(); assert.equal(await p.evaluate(() => game.engine.backend), 'WebGPU');
    const r = await p.evaluate(async () => {
      const v = game.view, f0 = game.frames; v.auto = true; GPU.on = true; await new Promise((r) => setTimeout(r, 4500)); const frames = game.frames - f0, out = { draws: GPU.draws / frames, tris: GPU.tris / frames };
      const me = v.cars[v.me], { car } = v.race.entrants[v.me]; v._pop(me, car, true, 20); car.boost = 1; me.trail.mesh.visible = true; for (const c of v.cars) c.m.group.visible = true; await new Promise((r) => setTimeout(r, 1500)); return { ...out, built: GPU.built }; // the first boost, the first knock
    });
    assert.ok(r.draws < 190, `${r.draws.toFixed()} draws a picture`); assert.ok(r.tris < 950000, `${r.tris.toFixed()} triangles a picture`); assert.equal(r.built, 0, 'shaders built while driving'); await g.done();
  });

  it('rivals far away are one light model, near ones and damaged ones are complete', async () => {
    const g = await open({ query: 'q=medium' }), { p } = g; await g.race('bedroom-blitz');
    const r = await p.evaluate(() => {
      const v = game.view, c = v.cars.find((_, i) => i !== v.me), parts = (d) => { c.m.seen(d); let n = 0, tris = 0; c.m.group.traverse((o) => { let on = o.isMesh && o.layers.mask === 1 && !o.material.isMeshBasicNodeMaterial; for (let q = o; q && q !== c.m.group; q = q.parent) on &&= q.visible; if (on) { n++; tris += o.geometry.index.count / 3; } }); return [n, tris]; };
      const near = parts(10), far = parts(100), back = parts(23), again = parts(12), all = c.m.pop(true).length, hurt = parts(100); return { near, far, back, again, all, hurt };
    });
    assert.equal(r.near[0], 5); assert.equal(r.far[0], 1); assert.equal(r.back[0], 1, 'no flicker at the border'); assert.equal(r.again[0], 5); assert.ok(r.all >= 4); assert.equal(r.hurt[0], 5); await g.done();
  });

  it('toys out of sight are left out, and all come back when you look', async () => {
    const g = await open({ query: 'q=medium' }), { p } = g; await g.race('garden-gale');
    const r = await p.evaluate(() => {
      const v = game.view, { toys } = v, cam = v.cam.cam, sum = () => toys.kinds.reduce((s, k) => s + k.mesh.count, 0), all = toys.kinds.reduce((s, k) => s + k.balls.length, 0), out = { all }; v.paused = true;
      toys.cull([cam], [v.cars[v.me].p]); out.now = sum(); const ok = toys.kinds.every((k) => { let n = 0; return k.on.every((on, i) => !on || k.mesh.instanceMatrix.array[16 * n++ + 12] === k.all[i * 16 + 12]); }); out.placed = ok;
      const wide = cam.clone(); wide.fov = 100; wide.position.set(0, 900, 0); wide.up.set(1, 0, 0); wide.lookAt(0, 0, 0); wide.updateProjectionMatrix(); toys.cull([wide], []); out.above = sum(); toys.cull([], []); out.none = sum(); return out;
    });
    assert.ok(r.now < r.all * 0.8, `${r.now} of ${r.all}`); assert.ok(r.now > 0 && r.placed); assert.ok(r.above > r.all * 0.95, `${r.above} of ${r.all} from above`); assert.equal(r.none, 0); await g.done();
  });

  it('the resolution goes down when frames run long, and the race goes on', async () => {
    const g = await open({ query: 'q=medium', phone: true }), { p } = g; await g.race('bedroom-blitz');
    const r = await p.evaluate(async () => { const E = game.engine, size = () => E.passes[0].renderTarget.width; E.pace.reset(); E.pace.tick = 1 / 60; E.pace.gaps = []; const a = size(); for (let i = 0; i < 60; i++) E.render(1 / 30); await new Promise((r) => setTimeout(r, 200)); return { a, b: size(), scale: E.pace.scale, css: E.renderer.domElement.clientWidth }; });
    assert.ok(r.scale < 1 && r.b < r.a, JSON.stringify(r)); assert.ok(await p.evaluate(() => !game.view.done && game.view.race.time > 0)); await g.done();
  });
});
