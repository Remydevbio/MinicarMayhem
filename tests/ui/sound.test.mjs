import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, teardown, open } from './harness.mjs';

/** Counts the nodes built for live sound: a phone's audio thread crackles when there are too many. */
const count = (p) => p.evaluate(() => { window.made = 0; const P = BaseAudioContext.prototype; for (const k of Object.getOwnPropertyNames(P).filter((k) => /^create(Osc|Gain|Biq|BufferS|Wave|Stereo|Conv)/.test(k))) { const f = P[k]; P[k] = function (...a) { if (this instanceof AudioContext) made++; return f.apply(this, a); }; } });
const heard = (p, k) => p.evaluate(async (k) => { const { audio } = game, an = audio.ctx.createAnalyser(), d = new Float32Array(an.fftSize = 8192); audio[k].connect(an); let top = 0; for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 120)); an.getFloatTimeDomainData(d); top = Math.max(top, ...d.map(Math.abs)); } audio[k].disconnect(an); return top; }, k);

describe('sound', { concurrency: true }, () => {
  before(() => setup()); after(teardown);

  it('music is light enough for a phone: notes are drawn before they are played', async () => {
    const g = await open({ phone: true }), { p } = g; await count(p); await p.touchscreen.tap(3, 3); await g.race('magma-dash'); assert.ok(await p.evaluate(() => game.audio.bank.ready), 'the notes are there when the race starts');
    await p.evaluate(() => game.audio.bank.done); await g.wait(1000);
    for (const final of [false, true]) {
      const r = await p.evaluate(async (final) => { const { audio } = game; audio.engine = () => {}; audio.play = () => {}; audio.final = final; await new Promise((r) => setTimeout(r, 500)); const [n, s, t] = [made, audio.step, audio.ctx.currentTime]; await new Promise((r) => setTimeout(r, 4000)); return { nodes: (made - n) / (audio.ctx.currentTime - t), steps: audio.step - s }; }, final);
      assert.ok(r.steps > 30, `the song goes on: ${r.steps} steps`); assert.ok(r.nodes > 10 && r.nodes < 100, `${r.nodes.toFixed()} new nodes a second`);
    }
    assert.ok(await heard(p, 'mus') > 0.02, 'and it can be heard'); assert.ok(await p.evaluate(() => game.audio.ctx.baseLatency) > 0.03, 'a phone gets a bigger buffer'); await g.done();
  });

  it('every note of all 46 songs is drawn, for the last lap too', async () => {
    const g = await open(), { p } = g; await p.keyboard.press('Shift'); await g.wait(200);
    const r = await p.evaluate(async () => {
      const { audio } = game, songs = new Map(); const Bank = audio.bank.constructor; audio._load = () => {}; for (let u = 0; u < 10; u++) for (let i = 0; i < 300; i++) { audio.song(u); songs.set(audio.track.id, audio.track); } delete audio._load;
      const bad = []; let most = 0;
      for (const s of songs.values()) { const b = new Bank(audio.ctx, audio.assets, s, audio.ctx.createGain(), audio.ctx.createGain()); await b.done; let miss = 0; const get = b.slots.get.bind(b.slots); b.slots.get = (k) => { const x = get(k); if (!x) miss++; return x; }; const play = b._play; b._play = function (k) { this.slots.get(k); }; for (const f of [false, true]) for (let i = 0; i < 256; i++) b.step(i, 0, 0.1, f); b._play = play; const secs = [...new Set([...b.slots.values()].map((x) => x.buf))].reduce((a, x) => a + x.duration, 0); most = Math.max(most, secs); if (miss) bad.push([s.id, miss]); b.close(); }
      return { n: songs.size, bad, most };
    });
    assert.equal(r.n, 46); assert.deepEqual(r.bad, [], 'missing notes'); assert.ok(r.most < 60, `${r.most.toFixed()} s of notes, at 0.2 MB a second`); await g.done();
  });

  it('a hitch skips notes instead of piling them up; a new song silences the last; an interrupted phone wakes up', async () => {
    const g = await open(), { p } = g; await p.keyboard.press('Shift'); await g.wait(1200);
    const r = await p.evaluate(async () => {
      const { audio } = game, { ctx } = audio, out = {}, start = AudioBufferSourceNode.prototype.start; let late = 0, n = 0; AudioBufferSourceNode.prototype.start = function (t, ...a) { n++; if (t < ctx.currentTime - 0.01) late++; return start.call(this, t, ...a); };
      const end = performance.now() + 900; while (performance.now() < end); await new Promise((r) => setTimeout(r, 400)); out.late = late; out.n = n; AudioBufferSourceNode.prototype.start = start;
      const old = audio.bank; audio.song(4); await new Promise((r) => setTimeout(r, 500)); out.fresh = audio.bank !== old && audio.bank.song === audio.track; out.old = old.out.gain.value; out.closed = old.closed;
      let woken = 0; const resume = ctx.resume; ctx.resume = () => { woken++; return Promise.resolve(); }; for (const s of ['interrupted', 'suspended', 'running']) { Object.defineProperty(ctx, 'state', { configurable: true, get: () => s }); audio.start(); } delete ctx.state; ctx.resume = resume; out.woken = woken; return out;
    });
    assert.ok(r.n > 0, 'it plays on'); assert.equal(r.late, 0, 'no note starts in the past'); assert.ok(r.fresh && r.closed && r.old < 0.01, JSON.stringify(r)); assert.equal(r.woken, 2); await g.done();
  });
});
