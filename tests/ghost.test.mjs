import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TRACKS, getTrack } from '../src/sim/tracks.js';
import { Race, TICK, RUN_UP } from '../src/sim/race.js';
import { Ghost, Recorder } from '../src/sim/ghost.js';
import { MEDALS, medalFor, medalTimes, defaultCar } from '../src/data/garage.js';
import { medalRefs } from '../tools/dev/bake-medals.mjs';

const REFS = JSON.parse(fs.readFileSync(new URL('../src/data/medals.json', import.meta.url))), me = { id: 'me', name: 'me', kind: 'local', skill: 1, levels: {}, look: defaultCar('comet') };
const solo = (id, each = () => {}) => { const r = new Race({ trackId: id, solo: true, live: false, coins: false, laps: 2, entrants: [me] }), e = r.entrants[0], rec = new Recorder(r, 0); while (e.finish === null && r.time < 200) { e.ai.drive(e.car, r.inputs[0], [e.car], TICK); r.step(); rec.step(); each(r, e, rec); } return { r, e, rec }; };
let store; const fakeStorage = (data) => { store = new Map(data ? [['minicar-mayhem-v1', JSON.stringify(data)]] : []); globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }; globalThis.matchMedia = () => ({ matches: false }); };
const load = async (data) => { fakeStorage(data); return new (await import('../src/save.js')).Save(); };

test('the baked reference laps are up to date', () => { const now = medalRefs(); for (const d of TRACKS) assert.ok(Math.abs(now[d.id] - REFS[d.id]) < 0.02, `${d.id}: ${REFS[d.id]} is now ${now[d.id]}. Run: npm run bake`); });

test('a time trial starts with a run-up and the clock starts at the line', () => {
  const r = new Race({ trackId: 'garden-gale', solo: true, live: false, coins: false, entrants: [me] }); assert.equal(r.coins.length, 0); assert.ok(r.time > -1.8 && r.time < -1.6); assert.equal(r.entrants[0].progress, -RUN_UP);
  const { e } = solo('garden-gale'); assert.equal(e.laps.length, 2); assert.ok(Math.abs(e.laps[0] - e.laps[1]) < 2.5, `laps ${e.laps}`); assert.ok(e.finish > e.laps[0] + e.laps[1] + 1, 'the run-up is not on the clock');
});

test('a ghost drives where the car drove, also after saving', () => {
  for (const id of ['bedroom-blitz', 'grand-mayhem']) {
    const path = []; const { e, rec } = solo(id, (r, e) => { if (e.lap >= 1 && r.tick % 40 === 0) path.push([e.lap, r.time - e.lapStart, [...e.car.p], e.progress - (e.lap - 1) * r.track.length]); });
    assert.equal(rec.best.time, Math.min(...e.laps)); const L = getTrack(id).track.length, text = JSON.stringify(new Ghost({ ...rec.best, look: me.look }, L)), g = Ghost.from(JSON.parse(text), L), lap = e.laps.indexOf(rec.best.time) + 1; assert.ok(text.length < 26000, `${text.length} characters`);
    for (const [n, t, p, prog] of path) if (n === lap && t < g.time - 0.1) { const o = g.at(t, { p: [0, 0, 0], q: [0, 0, 0, 1] }); assert.ok(Math.hypot(...p.map((x, i) => x - o.p[i])) < 1.2, `${id} at ${t.toFixed(1)} s`); assert.ok(Math.abs(g.timeAt(prog) - t) < 0.06, `gap at ${t.toFixed(1)} s`); assert.ok(Math.abs(Math.hypot(...o.q) - 1) < 1e-6); }
    const fast = g.scaled(g.time * 0.9); assert.ok(Math.abs(fast.timeAt(L / 2) - g.timeAt(L / 2) * 0.9) < 0.02);
  }
});

test('medals: slower gets none, faster gets more', () => {
  const t = medalTimes(30); assert.ok(t[0] > t[1] && t[1] > t[2]); assert.equal(medalFor(30, null), 0); assert.equal(medalFor(30, t[0] + 0.01), 0); assert.deepEqual(t.map((x) => medalFor(30, x)), [1, 2, 3]);
});
test('medal coins are paid once per track, skipped medals included', async () => {
  const s = await load(), id = 'garden-gale', [b, , g] = medalTimes(REFS[id]), def = TRACKS.find((d) => d.id === id);
  assert.deepEqual(s.trial(def, b + 1), { record: true, medal: null, medalCoins: 0, earned: 0 }); assert.equal(s.trial(def, b).medalCoins, MEDALS[0][2]); assert.equal(s.trial(def, b - 0.01).medalCoins, 0);
  const all = s.trial(def, g); assert.equal(all.medal, 'Gold'); assert.equal(all.medalCoins, MEDALS[1][2] + MEDALS[2][2]); assert.equal(s.trial(def, g - 1).medalCoins, 0); assert.equal(s.coins, 140); assert.equal(s.trial(def, g + 5).record, false); assert.equal(s.best[id], g - 1);
});
test('a race pays medals too, and saves from before medals still load', async () => {
  const id = 'garden-gale', s = await load({ coins: 50, best: { [id]: REFS[id] * 0.96 }, podiums: { [id]: 2 }, owned: ['bolt'] }); assert.equal(s.medal(id), 2);
  const out = s.result(TRACKS.find((d) => d.id === id), 8, 999, 0); assert.equal(out.record, false); assert.equal(out.medalCoins, 60); assert.equal(s.coins, 50 + out.earned); assert.equal(s.result(TRACKS.find((d) => d.id === id), 8, 999, 0).medalCoins, 0);
});
test('only a faster ghost replaces the stored one, and full storage is no disaster', async () => {
  const s = await load(); assert.equal(s.ghost('garden-gale'), null); assert.ok(s.keepGhost('garden-gale', { time: 40, data: 'a' })); assert.equal(s.keepGhost('garden-gale', { time: 41, data: 'b' }), false); assert.ok(s.keepGhost('garden-gale', { time: 39, data: 'c' })); assert.equal(s.ghost('garden-gale').data, 'c');
  localStorage.setItem = () => { throw new Error('full'); }; assert.equal(s.keepGhost('garden-gale', { time: 30, data: 'd' }), false);
});
