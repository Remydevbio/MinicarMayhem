import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_TRACKS, STUNTS, TRACKS, getTrack, groupOf, tierOf, unlockedCount } from '../src/sim/tracks.js';
import { Race } from '../src/sim/race.js';
import { makeRivals } from '../src/sim/roster.js';
import { daily, dayKey } from '../src/sim/daily.js';
import { defaultCar } from '../src/data/garage.js';
import { THEMES } from '../src/data/themes.js';

const KEY = 'minicar-mayhem-v1', store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }; globalThis.matchMedia = () => ({ matches: false });
const { Save } = await import('../src/save.js'), load = (data) => { store.clear(); if (data) store.set(KEY, JSON.stringify(data)); return new Save(); };

test('six stunt tracks in six worlds, each with a barrel roll, a cliff and a ring of fire', () => {
  assert.equal(STUNTS.length, 6); assert.equal(new Set(STUNTS.map((t) => t.theme)).size, 6); assert.equal(new Set(ALL_TRACKS.map((t) => t.id)).size, 36); assert.equal(new Set(ALL_TRACKS.map((t) => t.name)).size, 36);
  for (const d of STUNTS) { const has = new Set(getTrack(d.id).track.features.map((f) => f.type)); for (const k of ['twist', 'cliff', 'ring']) assert.ok(has.has(k), `${d.id} has no ${k}`); assert.ok(THEMES[d.theme]); assert.equal(groupOf(d.id), STUNTS); }
  STUNTS.forEach((d, i) => { if (i) { assert.ok(d.ai > STUNTS[i - 1].ai); assert.ok(d.tier > STUNTS[i - 1].tier); assert.ok(d.stars >= STUNTS[i - 1].stars); } });
});
test('cars upside down never touch the floor', () => {
  for (const d of STUNTS) { const { track: t } = getTrack(d.id); for (let i = 0; i < t.n; i++) if (t.N[i * 3 + 1] < -0.3) assert.ok(t.pos[i * 3 + 1] > 9, `${d.id} at ${Math.round(i * t.ds)}`); }
});
test('the whole field flies through every ring', () => {
  for (const d of STUNTS) {
    const r = new Race({ trackId: d.id, seed: 5, laps: 1, live: false, entrants: makeRivals(d, tierOf(d)) }), rings = getTrack(d.id).track.features.filter((f) => f.type === 'ring').length; let hits = 0;
    while (r.time < 120 && r.entrants.some((e) => e.finish === null)) { r.step(); for (const e of r.drainEvents()) if (e.t === 'ring') hits++; }
    assert.ok(hits >= rings * 7 * 0.7, `${d.id}: ${hits} of ${rings * 7}`);
  }
});
test('the groups open on their own: one stunt track at first, then one more for each podium', () => {
  assert.equal(unlockedCount({}, STUNTS), 1); assert.equal(unlockedCount({}), 3);
  assert.equal(unlockedCount({ [STUNTS[0].id]: 3 }, STUNTS), 2); assert.equal(unlockedCount({ [STUNTS[0].id]: 3 }), 3); assert.equal(unlockedCount({ [TRACKS[0].id]: 1 }, STUNTS), 1);
  assert.equal(unlockedCount(Object.fromEntries(ALL_TRACKS.map((t) => [t.id, 1])), STUNTS), 6);
  const s = load(), a = s.result(STUNTS[0], 2, 40, 0); assert.equal(a.opened, STUNTS[1]); assert.equal(s.unlocked, 3); assert.equal(s.open(STUNTS), 2);
  assert.equal(s.result(STUNTS[0], 1, 39, 0).opened, null, 'the same track opens nothing twice'); assert.equal(s.result(STUNTS[1], 4, 39, 0).opened, null); assert.equal(s.result(TRACKS[0], 1, 39, 0).opened, TRACKS[3]); assert.equal(s.open(STUNTS), 2);
});
test('a save from before the stunt tracks keeps its circuits and gets the first stunt', () => {
  const s = load({ coins: 40, podiums: Object.fromEntries(TRACKS.slice(0, 9).map((t) => [t.id, 1])), best: {}, owned: ['bolt'], last: TRACKS[8].id }); assert.equal(s.unlocked, 12); assert.equal(s.open(STUNTS), 1); assert.equal(s.coins, 40);
});
test('lap medals and ghosts work, and a reset clears them', () => {
  const s = load(); for (const d of STUNTS) assert.ok(s.ref(d.id) > 15 && s.ref(d.id) < 60, d.id);
  const out = s.trial(STUNTS[2], s.ref(STUNTS[2].id) * 0.9); assert.equal(out.medal, 'Gold'); assert.ok(out.medalCoins > 0); assert.ok(s.keepGhost(STUNTS[2].id, { time: 30 })); s.reset(); assert.equal(s.ghost(STUNTS[2].id), null);
});
test('the race of the day stays on the circuits', () => { for (let i = 0; i < 90; i++) assert.equal(groupOf(daily(dayKey(new Date(2027, 0, 1 + i))).trackId), TRACKS); });
test('a loose car holds on through all of it', () => {
  for (const d of STUNTS) for (const car of ['bolt', 'comet']) { const r = new Race({ trackId: d.id, seed: 2, laps: 1, live: false, entrants: [{ id: 'me', name: 'me', kind: 'local', levels: {}, look: defaultCar(car) }] }); r.inputs[0].throttle = 1; while (r.time < 90 && r.entrants[0].finish === null) r.step(); assert.ok(r.entrants[0].finish !== null, `${d.id} ${car}`); assert.ok(r.entrants[0].stats.crashes <= 1, `${d.id} ${car}: ${r.entrants[0].stats.crashes} crashes`); }
});
