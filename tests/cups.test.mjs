import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../src/sim/tracks.js';
import { Race, TICK } from '../src/sim/race.js';
import { makeRivals } from '../src/sim/roster.js';
import { CHASSIS, chassis, defaultCar, prize } from '../src/data/garage.js';
import { CUPS, POINTS, cupById, cupField, cupOpen, cupTable, newCup, scoreCup } from '../src/data/cups.js';

const load = async (data) => { const m = new Map(data ? [['minicar-mayhem-v1', JSON.stringify(data)]] : []); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; globalThis.matchMedia = () => ({ matches: false }); return new (await import('../src/save.js')).Save(); };
const track = (id) => TRACKS.find((t) => t.id === id);
/** Drives the player's cup race to `place`, the others in the order of the field. */
const race = (s, cup, place) => { const f = cupField(cup, s.cup.round), names = f.rivals.map((r) => r.name); names.splice(place - 1, 0, 'You'); return s.cupResult(cup, track(f.trackId), names, place, 999, 0); };

test('six cups use every track once, each with its own boss and car', () => {
  const all = CUPS.flatMap((c) => [...c.tracks, c.final]); assert.equal(all.length, 30); assert.deepEqual([...all].sort(), TRACKS.map((t) => t.id).sort());
  for (const c of CUPS) assert.equal(chassis(c.boss.car).prize, c.id); assert.equal(new Set(CUPS.map((c) => c.boss.car)).size, 6); assert.equal(CHASSIS.filter((c) => c.prize).length, 6);
});
test('the same field all cup long, then only the boss', () => {
  for (const c of CUPS) { const names = [0, 1, 2, 3].map((r) => cupField(c, r).rivals.map((q) => q.name).join()); assert.equal(new Set(names).size, 1); const f = cupField(c, 0).rivals; assert.equal(f.length, 7); assert.equal(new Set(f.map((q) => q.name)).size, 7); assert.ok(f.every((q) => q.name !== 'You')); assert.equal(f.filter((q) => q.boss).length, 1); const d = cupField(c, 4); assert.ok(d.duel); assert.equal(d.rivals.length, 1); assert.equal(d.trackId, c.final); }
});
test('boss cars turn up nowhere else', () => { TRACKS.forEach((d, i) => { for (const r of makeRivals(d, i)) assert.ok(!chassis(r.look.chassis).prize, d.id); }); });
test('points add up and you win ties', () => { let s = newCup('shark'); s = scoreCup(s, ['A', 'You', 'B']); s = scoreCup(s, ['You', 'A', 'B']); assert.deepEqual(cupTable(s).map((q) => [q.name, q.pts]), [['You', 18], ['A', 18], ['B', 12]]); assert.equal(s.round, 2); assert.equal(POINTS.length, 8); });

test('boss cars cannot be bought and are not handed out at the start', async () => {
  const s = await load(); assert.deepEqual(s.owned.map((id) => chassis(id).price), s.owned.map(() => 0)); assert.ok(s.owned.every((id) => !chassis(id).prize)); s.coins = 99999; for (const c of CUPS) assert.equal(s.buyCar(c.boss.car), false); assert.equal(s.coins, 99999);
});
test('a whole cup: points, prize, boss as often as it takes, the car, the next cup', async () => {
  const s = await load(), c = CUPS[0]; assert.ok(cupOpen(0, s.cups) && !cupOpen(1, s.cups)); s.startCup(c.id);
  let out = race(s, c, 2); assert.equal(out.points, 8); assert.equal(out.standing, 2); assert.equal(out.bonus, 0); race(s, c, 1); race(s, c, 1); const coins = s.coins; out = race(s, c, 1); assert.equal(out.standing, 1); assert.equal(out.bonus, c.coins[0]); assert.equal(s.coins, coins + prize(1, track(c.tracks[3]).stars) + c.coins[0]); assert.deepEqual(s.cup.places, [2, 1, 1, 1]);
  for (let i = 0; i < 3; i++) { out = race(s, c, 2); assert.equal(out.won, false); assert.equal(s.cup.round, 4); assert.ok(!s.owned.includes(c.boss.car)); }
  out = race(s, c, 1); assert.ok(out.won); assert.equal(out.car, c.boss.car); assert.ok(s.owned.includes(c.boss.car)); for (const g of chassis(c.boss.car).gift) assert.ok(s.parts.includes(g)); assert.equal(s.cup, null); assert.ok(cupOpen(1, s.cups) && !cupOpen(2, s.cups)); assert.deepEqual(s.podiums, {}, 'the track list is a separate road');
  s.startCup(c.id); for (let i = 0; i < 3; i++) race(s, c, 1); assert.equal(race(s, c, 1).bonus, Math.round(c.coins[0] * 0.4)); out = race(s, c, 1); assert.equal(out.car, null); assert.equal(out.bonus, 100); assert.equal(s.owned.filter((q) => q === c.boss.car).length, 1);
});
test('outside the top 3 the boss does not show up, and you may start again', async () => {
  const s = await load(), c = CUPS[0]; s.startCup(c.id); let out; for (let i = 0; i < 4; i++) out = race(s, c, 8); assert.equal(out.standing, 8); assert.equal(out.bonus, 0); assert.ok(s.cup.over); s.startCup(c.id); assert.equal(s.cup.round, 0); assert.ok(!s.cup.over);
});
test('saves from before the cups load, and a cup survives a reload', async () => { const s = await load({ coins: 7, owned: ['bolt', 'brute'], podiums: {}, best: {} }); assert.equal(s.cup, null); assert.deepEqual(s.owned, ['bolt', 'brute']); s.startCup('breakfast'); race(s, CUPS[0], 3); const t = await load(JSON.parse(JSON.stringify({ ...s }))); assert.equal(t.cup.round, 1); assert.equal(cupById(t.cup.id), CUPS[0]); });

test('every boss can be beaten, but not by a sleepy driver', () => {
  const kit = [['comet', 0], ['dune', 2], ['brute', 3], ['vapor', 5], ['stretch', 6], ['apex', 8]];
  for (const [k, cup] of CUPS.entries()) for (const good of [true, false]) {
    let wins = 0; for (const seed of [1, 2, 3]) {
      const [car, n] = kit[k], f = cupField(cup, 4, n), r = new Race({ trackId: f.trackId, seed, entrants: [...f.rivals, { id: 'me', name: 'You', kind: 'local', skill: 1, levels: { engine: n, gears: n, tyres: n, turbo: n }, look: defaultCar(car) }] }), e = r.entrants[1], inp = r.inputs[1]; e.car.power = good ? 1 : 0.94;
      while (r.entrants.every((q) => q.finish === null) && r.time < 260) { e.ai.drive(e.car, inp, r.entrants.map((q) => q.car), TICK, r.live?.items); if (good) { const kg = e.car.track.kG[e.car.track.index(e.car.s + 12)]; if (e.car.mode === 0 && Math.abs(kg) > 0.008) { inp.drift = true; inp.steer = Math.max(-1, Math.min(1, inp.steer + Math.sign(kg) * 0.3)); } else if (e.car.mode === 1) inp.drift = e.car.airT > 0.13 && e.car.airT < 0.3; if (e.car.boost > 0.3 && e.car.mode === 0 && Math.abs(kg) < 0.012) inp.boost = true; } r.step(); r.drainEvents(); }
      wins += e.finish !== null;
    }
    if (good) assert.ok(wins >= 1, `${cup.boss.name} cannot be beaten`); else assert.ok(wins <= 1, `${cup.boss.name} is too easy: ${wins} of 3`);
  }
});
