import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../src/sim/tracks.js';
import { THEMES } from '../src/data/themes.js';
import { Race, TICK } from '../src/sim/race.js';
import { TWISTS, daily, dailyBonus, dailyCar, dailyRivals, dayKey, dayNumber } from '../src/sim/daily.js';
import { chassis, defaultCar, prize } from '../src/data/garage.js';

const day = (i) => dayKey(new Date(2026, 0, 1 + i)), find = (twist) => { for (let i = 0; ; i++) { const d = daily(day(i)); if (d.twist === twist) return d; } };
const fake = (data) => { const m = new Map(data ? [['minicar-mayhem-v1', JSON.stringify(data)]] : []); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; globalThis.matchMedia = () => ({ matches: false }); }, load = async (data) => { fake(data); return new (await import('../src/save.js')).Save(); };

test('the same day is the same race for everyone, the next day is another', () => {
  assert.deepEqual(daily('2027-03-01'), daily('2027-03-01')); for (let i = 0; i < 400; i++) assert.notEqual(daily(day(i)).trackId, daily(day(i + 1)).trackId);
});
test('every track within 30 days, every twist within five, no lights out where it is dark anyway', () => {
  const a = Math.ceil(dayNumber(day(0)) / 5) * 5 - dayNumber(day(0)); assert.equal(new Set(Array.from({ length: 30 }, (_, i) => daily(day(i)).trackId)).size, TRACKS.length);
  for (let b = 0; b < 200; b++) assert.equal(new Set([0, 1, 2, 3, 4].map((k) => daily(day(a + b * 5 + k)).twist)).size, Object.keys(TWISTS).length);
  for (let i = 0; i < 2000; i++) { const d = daily(day(i)); if (d.twist === 'dark') assert.ok(!THEMES[d.track.theme].night, d.key); if (d.loaner) assert.ok(chassis(d.loaner).price > 0); }
});
test('days are counted over month, year and clock changes', () => { assert.equal(dayNumber('2027-01-01') - dayNumber('2026-12-31'), 1); assert.equal(dayNumber('2028-03-01') - dayNumber('2028-02-28'), 2); assert.equal(dayNumber('2026-03-30') - dayNumber('2026-03-28'), 2); });

test('a newcomer meets beginners, on any track', () => {
  for (let i = 0; i < 60; i++) { const d = daily(day(i)); if (d.loaner) continue; const easy = dailyRivals(d, 3), hard = dailyRivals(d, 30); assert.equal(easy.length, 7); assert.ok(Math.max(...easy.map((e) => e.skill)) <= TRACKS[2].ai + 1e-9); assert.ok(easy.every((e) => e.levels.engine <= 3)); assert.ok(hard[0].skill >= easy[0].skill); }
});
test('loaner day: everyone in the same car, yours in your paint', () => {
  const d = find('loaner'), mine = dailyCar(d, { ...defaultCar('bolt'), paint: '#123456' }, { engine: 0 }), all = [...dailyRivals(d, 5), mine]; assert.ok(all.every((e) => e.look.chassis === d.loaner && e.levels.engine === 10)); assert.equal(mine.look.paint, '#123456');
  const other = find('boost'), own = { engine: 2 }; assert.equal(dailyCar(other, 'look', own).levels, own);
});
test('the twists do what they say', () => {
  const me = [{ id: 'me', name: 'me', kind: 'local', skill: 1, levels: {}, look: defaultCar('comet') }], make = (twist) => new Race({ trackId: 'bedroom-blitz', seed: 4, twist, entrants: me });
  const plain = make(null); assert.ok(make('coins').coins.length > plain.coins.length * 2); assert.equal(make('dark').coins.length, plain.coins.length); assert.ok(make('wild').live.spots.every((q) => q.from === 1)); assert.equal(plain.live.spots.filter((q) => q.from === 1).length, 0);
  const charge = (twist) => { const r = make(twist); while (!r.started) r.step(); r.entrants[0].car.boost = 0; for (let t = 0; t < 1; t += TICK) r.step(); return r.entrants[0].car.boost; }; assert.ok(charge('boost') > charge(null) + 0.25);
});

test('bonus once a day, growing with the streak, back to one after a missed day', async () => {
  const s = await load(), at = (k) => daily(k), run = (k, place) => s.dailyResult(at(k), place, 0), pay = (k, place) => prize(place, at(k).track.stars);
  assert.equal(run('2027-05-01', 4).bonus, 0); assert.equal(s.daily.place, 4); assert.equal(run('2027-05-01', 2).bonus, dailyBonus(1)); assert.equal(run('2027-05-01', 1).bonus, 0); assert.equal(s.daily.place, 1);
  const two = run('2027-05-02', 3); assert.equal(two.bonus, dailyBonus(2)); assert.ok(dailyBonus(2) > dailyBonus(1)); assert.equal(two.earned, pay('2027-05-02', 3) + dailyBonus(2)); assert.equal(s.streak('2027-05-03'), 2, 'still alive the next day'); assert.equal(s.streak('2027-05-04'), 0); assert.equal(run('2027-05-04', 1).bonus, dailyBonus(1)); assert.equal(dailyBonus(50), dailyBonus(6));
});
test('it leaves tracks, lap records and medals alone, and old saves load', async () => {
  const s = await load({ coins: 10, podiums: { 'bedroom-blitz': 1 }, best: { 'bedroom-blitz': 30 }, owned: ['bolt'] }), before = JSON.stringify([s.podiums, s.best, s.medalPaid, s.unlocked]); s.dailyResult(daily('2027-05-01'), 1, 12); assert.equal(JSON.stringify([s.podiums, s.best, s.medalPaid, s.unlocked]), before); assert.ok(s.coins > 10 + 12);
});
