import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_TRACKS, TRACKS, getTrack } from '../src/sim/tracks.js';
import { Race, TICK } from '../src/sim/race.js';
import { MOMENTS, SWIPE, findSpots } from '../src/sim/live.js';
import { makeRivals } from '../src/sim/roster.js';
import { F_GAP, F_STICKY } from '../src/sim/trackBuilder.js';
import { defaultCar } from '../src/data/garage.js';

const me = (kind = 'local') => ({ id: 'me', name: 'me', kind, skill: 1, levels: { engine: 7, gears: 7, tyres: 7, turbo: 7 }, look: defaultCar('comet') });
const byTheme = Object.keys(MOMENTS).map((theme) => TRACKS.find((d) => d.theme === theme));

test('every world has its own moment and every track a place for it', () => {
  assert.equal(new Set(Object.values(MOMENTS).map((m) => m.what)).size, 9);
  for (const d of ALL_TRACKS) { const r = new Race({ trackId: d.id, entrants: [me()] }); assert.ok(r.live.spots.length >= 1, d.id); for (const q of r.live.spots) { const { track: t } = r; assert.ok(!(t.flag(q.s) & (F_GAP | F_STICKY)), d.id); for (const g of t.gaps) { const past = t.delta(q.s, g.to); assert.ok(past < 0 || past > 79, `${d.id}: ${past.toFixed(0)} units after a jump`); } } }
});
test('spots are the same for everyone', () => { for (const d of byTheme) { const { track } = getTrack(d.id), k = MOMENTS[d.theme].kind; assert.deepEqual(findSpots(track, k, 5), findSpots(track, k, 5)); } });

test('the first lap is calm, the second brings one, the last brings them all', () => {
  for (const d of byTheme) {
    const r = new Race({ trackId: d.id, seed: 2, entrants: [me()] }), e = r.entrants[0], n = {};
    while (e.finish === null && r.time < 260) { e.ai.drive(e.car, r.inputs[0], [e.car], TICK, r.live.items); r.step(); for (const x of r.drainEvents()) if (x.t === 'live') n[e.lap] = (n[e.lap] ?? 0) + 1; }
    assert.equal(n[1] ?? 0, 0, d.id); if (r.laps > 2) assert.ok(n[2] <= 1, d.id); assert.equal(n[r.laps], r.live.spots.length, `${d.id} last lap`);
  }
});

test('one side of the road is always open, also on the last lap', () => {
  for (const d of byTheme) {
    const r = new Race({ trackId: d.id, seed: 2, entrants: [me()] }), { live, track } = r; r.tick = 1000;
    for (const sp of live.spots) for (sp.lap = r.laps, sp.t = 0; sp.t < 7; sp.t += 1 / 30) {
      live.items.length = 0; live._place(sp, 0, sp.t); const hot = live.items.filter((it) => it.hot); if (!hot.length) continue; const hw = track.hw[track.index(hot[0].s)];
      let run = 0, best = 0; for (let x = -hw; x <= hw; x += 0.1) { run = hot.every((it) => x < it.lo || x > it.hi) ? run + 0.1 : 0; best = Math.max(best, run); }
      assert.ok(best > 3.4, `${d.id}: only ${best.toFixed(1)} units free at ${sp.t.toFixed(1)} s`); // a car is about 2.1 wide
    }
  }
});

test('a careful driver dodges most of it, a careless one does not, and nobody crashes from it', () => {
  let care = 0, blind = 0, n = 0;
  for (const d of byTheme) for (const eyes of [true, false]) {
    const i = TRACKS.indexOf(d), r = new Race({ trackId: d.id, seed: 6, entrants: [...makeRivals(d, i), me()] }), e = r.entrants.at(-1); e.ai.nerve = 0.95;
    while (e.finish === null && r.time < 260) { e.ai.drive(e.car, r.inputs[e.slot], r.entrants.map((q) => q.car), TICK, eyes ? r.live.items : null); r.step(); r.drainEvents(); }
    assert.ok(e.finish, `${d.id} finishes`); if (eyes) { care += e.stats.hits ?? 0; n++; } else blind += e.stats.hits ?? 0;
  }
  assert.ok(care / n < 1.6, `careful: ${care / n} hits a race`); assert.ok(blind > care * 1.6, `careless ${blind}, careful ${care}`);
});

test('a hit costs speed and the chain, and gives a moment of grace', () => {
  const r = new Race({ trackId: 'garden-gale', entrants: [me()] }), e = r.entrants[0], sp = r.live.spots[0]; while (!r.started) r.step(); r.drainEvents();
  r.move(e, 'Drift', 3); e.car.reset(sp.s, sp.side * 4, 80); sp.lap = 2; sp.t = SWIPE.strike + 0.05; r.step(); const ev = r.drainEvents().map((x) => x.t);
  assert.ok(ev.includes('hit') && ev.includes('comboLost')); assert.ok(e.car.vx < 45); assert.ok(e.car.ghostT > 0.9); assert.equal(e.car.mode, 0); const v = e.car.vx; r.step(); assert.ok(e.car.vx > v - 1, 'only once');
});
test('the room can be kept still, and travels with a snapshot', () => {
  assert.equal(new Race({ trackId: 'garden-gale', live: false, entrants: [me()] }).live, null);
  const a = new Race({ trackId: 'garden-gale', entrants: [me()] }), b = new Race({ trackId: 'garden-gale', entrants: [me()] }); a.live.spots[1].t = 1.25; a.live.spots[1].lap = 3; b.applySnapshot(a.snapshot()); assert.equal(b.live.spots[1].t, 1.25); assert.equal(b.live.spots[1].lap, 3);
});
