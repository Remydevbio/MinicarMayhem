import test from 'node:test';
import assert from 'node:assert/strict';
import { PIECES, assemble, piece } from '../src/sim/kit.js';
import { decode } from '../src/data/own.js';
import { addTrack } from '../src/sim/tracks.js';
import { Race } from '../src/sim/race.js';
import { Machines, PUNCH } from '../src/sim/machines.js';
import { findSpots } from '../src/sim/live.js';
import { F_BUILT, F_GAP, F_OPEN } from '../src/sim/trackBuilder.js';
import { makeRivals } from '../src/sim/roster.js';
import { defaultCar } from '../src/data/garage.js';

const one = (...p) => { const a = assemble([p]); assert.ok(a.ok, p.join('')); return { t: a.track, from: a.marks[0][0], to: a.marks[0][1] }; }, col = (v, i) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** How far the road turns around its own direction between two places, in turns. */
function rolled(t, from, to) { let sum = 0; for (let i = t.index(from); i < t.index(to); i++) { const a = col(t.N, i), b = col(t.N, i + 1), r = col(t.R, i); sum += Math.atan2(dot(b, r), dot(b, a)); } return sum / (2 * Math.PI); }
const span = (t, from, to, f) => { const out = []; for (let i = t.index(from); i < t.index(to); i++) out.push(f(i)); return out; };
let n = 0; const race = (t, entrants, id = `own-p${n++}`) => { addTrack({ id, name: id, theme: 'garden', laps: 1, ai: 0.95, stars: 1, own: true }, t); return new Race({ trackId: id, seed: 3, laps: 1, live: false, coins: false, entrants }); };
const me = (kind = 'local') => ({ id: 'me', name: 'me', kind, levels: {}, look: defaultCar('bolt'), skill: 1 });

test('barrel roll: the road spins in place, as often as asked, either way', () => {
  for (const side of [0, 1]) for (const turns of [0, 1, 2]) { const { t, from, to } = one('R', side, turns); assert.ok(Math.abs(rolled(t, from, to) - (side ? 1 : -1) * (turns + 1)) < 0.02, `${side}${turns}: ${rolled(t, from, to)}`); const x = span(t, from, to, (i) => t.pos[i * 3]), y = span(t, from, to, (i) => t.pos[i * 3 + 1]); assert.ok(Math.max(...x) - Math.min(...x) < 0.05, 'the middle does not swing out'); assert.ok(Math.max(...y) - Math.min(...y) < 8.5); }
});
test('upside down: stays that way for as long as asked, with room for a car below', () => { let was = 0; for (const l of [0, 1, 2]) { const { t, from, to } = one('U', 1, l), long = span(t, from, to, (i) => t.N[i * 3 + 1]).filter((q) => q < -0.99).length * t.ds; assert.ok(long > was + 30, `${long}`); was = long; for (const [i, q] of span(t, from, to, (i) => [i, t.N[i * 3 + 1]])) if (q < -0.9) assert.ok(t.pos[i * 3 + 1] > 6); } });
test('half loop: turns back on another level; up and down again ends on the old level', () => {
  for (const way of [0, 1]) { const { t, from, to } = one('I', way, 1), a = t.index(from), b = t.index(to), up = t.pos[b * 3 + 1] - t.pos[a * 3 + 1]; assert.ok(dot(col(t.T, a), col(t.T, b)) < -0.999); assert.ok(way ? up < -45 : up > 45, `${up}`); assert.ok(t.N[b * 3 + 1] > 0.999, 'right side up again'); }
  const a = assemble([piece('I'), piece('T', { 0: 1 }), piece('I', { 0: 1 })]); assert.ok(a.ok, a.problem); const [p, q] = [a.marks[0][0], a.marks[2][1]].map((s) => a.track.index(s)); assert.ok(Math.abs(dot(col(a.track.T, p), col(a.track.T, q))) < 0.01, 'a right angle'); assert.ok(Math.abs(a.track.pos[p * 3 + 1] - a.track.pos[q * 3 + 1]) < 1.5);
});
test('cliff: nearly straight down or up, as high as asked', () => { for (const [z, h] of [32, 50, 70].entries()) for (const way of [0, 1]) { const { t, from, to } = one('V', way, z), a = t.index(from), b = t.index(to), up = t.pos[b * 3 + 1] - t.pos[a * 3 + 1]; assert.ok(Math.abs(up - (way ? h : -h)) < 1.5, `${up}`); assert.ok(Math.max(...span(t, from, to, (i) => Math.abs(t.T[i * 3 + 1]))) > 0.97); } });
test('plank: narrow and open in the middle, wide again behind it; overhang: leans past vertical', () => { const { t, from, to } = one('K', 1), m = t.index((from + to) / 2); assert.ok(t.hw[m] < 5.2 && t.flags[m] & F_OPEN); assert.ok(t.hw[t.index(to + 30)] > 7.9); const o = one('T', 1, 3, 0, 1, 2); assert.ok(Math.min(...span(o.t, o.from, o.to, (i) => o.t.N[i * 3 + 1])) < -0.3); });
test('tunnel and gloves keep the room moments and gates away', () => { for (const p of [['N', 0, 1], ['M', 2, 0]]) { const { t, from, to } = one(...p); assert.ok(span(t, from + 4, to - 4, (i) => t.flags[i] & F_BUILT).every(Boolean)); for (const kind of ['roll', 'drop', 'swipe', 'cross']) for (const q of findSpots(t, kind, 5, 8)) assert.ok(!(t.flag(q.s) & F_BUILT)); } });

test('gloves: a punch costs speed, one side always stays free, waiting for it to pass works too', () => {
  const { t } = one('M', 1, 0), g = new Machines(t).gloves; assert.equal(g.length, 3); assert.deepEqual(g.map((q) => q.side), [-1, 1, -1]);
  for (const q of g) for (let k = 0; k < PUNCH.every; k += 0.01) { const { out } = Machines.at(q, k), e = Machines.edge(q, out) * q.side; assert.ok(out >= 0 && out <= 1); assert.ok(e > -t.hw[0] * 0.25, 'never reaches the other lane'); }
  const run = (d, phase) => { const r = race(t, [me()]), { car } = r.entrants[0]; r.tick = Math.round((3.6 + 10 + phase) * 120); const q = g[0]; car.reset(q.s - 60, d, 70); r.entrants[0].progress = q.s - 60; let hit = 0; for (let i = 0; i < 150; i++) { r.inputs[0].throttle = 1; r.step(); for (const e of r.drainEvents()) if (e.t === 'hit') { hit++; assert.equal(e.what, 'glove'); } } return { hit, v: car.vx }; };
  let hits = 0; for (let k = 0; k < 25; k++) { const near = run(-4.5, k / 10), far = run(5.5, k / 10); hits += near.hit; assert.ok(near.hit <= 1); assert.equal(far.hit, 0, 'the free side is free'); if (near.hit) assert.ok(near.v < far.v - 8); } assert.ok(hits >= 8 && hits <= 20, `${hits} of 25 phases`);
});
test('gloves follow the race clock: the same race twice is the same race', () => { const { t } = one('M', 2, 1), run = () => { const r = race(t, [me('ai'), ...makeRivals({ ai: 0.95, stars: 1, id: 'x' }, 3)], 'own-same'); for (let i = 0; i < 1800; i++) r.step(); return Array.from(r.snapshot()); }; assert.deepEqual(run(), run()); });
test('ring of fire: through it pays boost once a lap, beside it pays nothing', () => {
  const { t } = one('F', 1), ring = t.features.find((f) => f.type === 'ring').from; assert.ok(t.flag(ring) & F_GAP);
  const run = (d) => { const r = race(t, [me()]), e = r.entrants[0], { car } = e; r.tick = 1200; car.reset(ring - 140, d, 76); e.progress = ring - 140; car.boost = 0.2; let rings = 0; for (let i = 0; i < 420; i++) { r.inputs[0].throttle = 1; if (car.mode === 1 && d > 7) car.d = 9; r.step(); if (car.mode === 1 && d > 7) { car.p = car.p.map((p, k) => p + t.R[t.index(car.s) * 3 + k] * Math.max(0, 9 - car.d)); } rings += r.drainEvents().filter((q) => q.t === 'ring').length; } return { rings, moves: e.stats.combo ?? 0, crashes: e.stats.crashes }; };
  const a = run(0); assert.equal(a.rings, 1); assert.ok(a.moves >= 1); assert.equal(a.crashes, 0); assert.equal(run(9).rings, 0);
});
test('codes from before the new parts still build the very same road', () => { for (const [code, points, length] of [['MM1/32/C1B01H111H110T13100Z01S000/x/zf', 1360, 2719.691], ['MM1/32/C0T12200S011H100B21T01011B20P1/x/c9', 1552, 3104.099], ['MM1/32/H010Z10C1T10220O01O01/x/wr', 1404, 2808.135], ['MM1/32/H100Z00B11P0J10S220H000P1P0/x/5o', 1859, 3718.273]]) { const a = assemble(decode(code).pieces); assert.ok(a.ok); assert.equal(a.track.n, points); assert.ok(Math.abs(a.track.length - length) < 0.001); } });
test('no choice needs more than one digit, no piece more than five', () => { for (const p of Object.values(PIECES)) { assert.ok(p.opts.length <= 5); for (const o of p.opts) assert.ok(o.of.length <= 10); } });
