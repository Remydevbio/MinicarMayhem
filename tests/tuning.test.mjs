// Tuning takes most of the game, and the field keeps up without running away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../src/sim/tracks.js';
import { makeRivals, rivalLevel } from '../src/sim/roster.js';
import { CUPS, cupField } from '../src/data/cups.js';
import { CHASSIS, MAX_LEVEL, UPGRADES, UPGRADE_COST, chassis, evenLevels, fromThree, prize, tune } from '../src/data/garage.js';
import { cleanProgress, packProgress, unpackProgress } from '../src/data/progress.js';
import { career, finish } from '../tools/dev/balance.mjs';
const load = async (data) => { const m = new Map([['minicar-mayhem-v1', JSON.stringify(data)]]); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; globalThis.matchMedia = () => ({ matches: false }); return new (await import('../src/save.js')).Save(); };
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, level = (list) => mean(list.map((r) => r.levels.engine));

test('ten small steps, each dearer than the one before', () => {
  assert.equal(MAX_LEVEL, 10); UPGRADE_COST.forEach((c, i) => assert.ok(!i || c > UPGRADE_COST[i - 1])); assert.ok(UPGRADE_COST[0] <= prize(3, 1) + 85, 'the first one after a single race');
  for (let n = 1; n <= 10; n++) { const a = tune('comet', evenLevels(n - 1)), b = tune('comet', evenLevels(n)); for (const k of ['vmax', 'accel', 'grip', 'boost']) assert.ok(b[k] > a[k] && b[k] < a[k] * 1.03, `${k} ${n}`); }
});
test('everything at the top takes about the whole race list, not a handful of races', () => {
  const all = UPGRADE_COST.reduce((a, b) => a + b, 0) * UPGRADES.length, race = mean(TRACKS.map((t) => prize(2, t.stars))) + 85; assert.ok(all / race > 45, `${Math.round(all / race)} races`); assert.ok(all / race < 110, `${Math.round(all / race)} races`);
  const half = mean(Object.values(career(15).levels)), end = mean(Object.values(career(29).levels)); assert.ok(half > 3 && half < 7 && end > half && end < 9, `${half} half way, ${end} at the end`);
});
test('buying steps', async () => { const s = await load({ coins: 260 }); assert.ok(s.upgrade('engine')); assert.ok(s.upgrade('engine')); assert.equal(s.coins, 10); assert.equal(s.upgrade('engine'), false); assert.deepEqual([s.coins, s.lv().engine, s.tuning], [10, 2, 0.5]); s.coins = 1e6; while (s.upgrade('gears')); assert.equal(s.lv().gears, 10); assert.equal(1e6 - s.coins, UPGRADE_COST.reduce((a, b) => a + b)); });
test('what was bought in three big steps keeps its strength, once', async () => {
  assert.deepEqual([0, 1, 2, 3].map(fromThree), [0, 3, 7, 10]); const s = await load({ coins: 5, tuned: { engine: 1, turbo: 3 } }); assert.deepEqual(s.lv(), { engine: 3, turbo: 10 }); s.write(); const again = await load(JSON.parse(localStorage.getItem('minicar-mayhem-v1'))); assert.deepEqual(again.lv(), { engine: 3, turbo: 10 }, 'a second start does not add to it');
  assert.deepEqual(cleanProgress({ tuned: { engine: 2, gears: 9 } }).tuned, { engine: 7 }, 'an old progress code'); const p = unpackProgress(packProgress(again)); assert.deepEqual(p.tuned, { engine: 3, turbo: 10 }); assert.deepEqual(cleanProgress({ steps: 10, tuned: { engine: 11, gears: 8 } }).tuned, { gears: 8 });
});
test('rivals tune as the game goes on, and half as far after a player who is ahead', () => {
  for (let i = 1; i < 30; i++) assert.ok(rivalLevel(i) > rivalLevel(i - 1)); assert.equal(rivalLevel(0), 0); assert.ok(rivalLevel(29) < 9); assert.equal(rivalLevel(20, 3), rivalLevel(20), 'nobody waits for a slow one'); assert.equal(rivalLevel(0, 10), 5);
  for (const i of [0, 8, 20]) { const a = makeRivals(TRACKS[i], i), b = makeRivals(TRACKS[i], i, 7, 10); assert.ok(level(b) > level(a)); assert.ok(level(b) < 10); assert.deepEqual(a.map((r) => [r.name, r.look, r.skill]), b.map((r) => [r.name, r.look, r.skill]), 'the same people in the same cars'); }
  for (const c of CUPS) { assert.ok(level(cupField(c, 0, 10).rivals) >= level(cupField(c, 0).rivals)); assert.ok(cupField(c, 4, 10).rivals[0].levels.engine <= 10); }
});
test('rivals drive cars that fit the point of the game', () => {
  const price = (i) => mean(makeRivals(TRACKS[i], i).map((r) => chassis(r.look.chassis).price)); assert.ok(price(0) < 500 && price(12) > price(0) + 400 && price(29) > price(12) + 500, [0, 12, 29].map(price).join()); assert.ok(Math.min(...makeRivals(TRACKS[29], 29).map((r) => chassis(r.look.chassis).price)) >= 1000, 'no city car in the last race');
  const sale = CHASSIS.filter((c) => !c.prize).map((c) => c.price); assert.deepEqual(sale, [...sale].sort((a, b) => a - b), 'the list goes up in price');
});
test('an ordinary player with ordinary tuning gets onto the podium all the way, and tuning is worth the money', () => {
  const at = [0, 4, 9, 14, 19, 23, 26, 29], out = at.map((i) => { const me = career(i), runs = (m) => [1, 2, 3].map((s) => finish(TRACKS[i], i, m, s)), a = runs(me), b = runs({ ...me, levels: evenLevels(0) }); return { i, ok: a.filter((r) => r.place <= 3).length, gap: mean(a.map((r) => r.third)), bare: mean(b.map((r) => r.third)) }; });
  for (const o of out) assert.ok(o.ok >= 1, `${TRACKS[o.i].id}: never on the podium`); assert.ok(out.reduce((s, o) => s + o.ok, 0) >= 18, JSON.stringify(out)); assert.ok(mean(out.slice(4).map((o) => o.bare - o.gap)) > 0.8, 'tuning gains time'); assert.ok(mean(out.slice(0, 2).map((o) => o.gap)) < mean(out.slice(-4).map((o) => o.gap)), 'it gets tighter towards the end');
});
