import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_PIECES, PIECES, assemble, clean, piece, repair, surprise } from '../src/sim/kit.js';
import { rng } from '../src/sim/rng.js';
import { clearance } from '../tools/dev/check-tracks.mjs';

const KINDS = Object.keys(PIECES), show = (l) => l.map((p) => p.join('')).join(' ') || '(empty)';
const random = (r, n) => Array.from({ length: n }, () => { const k = KINDS[Math.floor(r() * KINDS.length)]; return [k, ...PIECES[k].opts.map((o) => Math.floor(r() * o.of.length))]; });
const some = (seed, count, fit = true) => { const r = rng(seed), out = []; while (out.length < count) { const l = random(r, 1 + Math.floor(r() * 11)), a = assemble(l); if (a.ok === fit) out.push([l, a]); } return out; };
/** The same demands as on the built-in tracks: closed, smooth, above the floor, no deck in the way of another. */
function sound(t, name) {
  assert.equal(clearance(t).length, 0, `${name}: decks collide`);
  for (let k = 0; k < t.n; k++) {
    const a = k * 3, b = ((k + 1) % t.n) * 3, dot = (v) => v[a] * v[b] + v[a + 1] * v[b + 1] + v[a + 2] * v[b + 2];
    assert.ok(dot(t.T) > 0.97 && dot(t.N) > 0.955, `${name}: kink at ${(k * t.ds).toFixed(0)}`); assert.ok(t.pos[a + 1] - Math.abs(t.R[a + 1]) * t.hw[k] > 1, `${name}: under the floor`);
    assert.ok(Math.hypot(t.pos[b] - t.pos[a], t.pos[b + 1] - t.pos[a + 1], t.pos[b + 2] - t.pos[a + 2]) < t.ds * 1.05, `${name}: hole in the road`);
  }
}

test('an empty track is already a lap', () => { const a = assemble([]); assert.ok(a.ok); sound(a.track, 'empty'); assert.equal(a.marks.length, 1); });
test('every piece with every choice makes a sound track on its own', () => {
  let n = 0, flat = 0; for (const k of KINDS) { let all = [[k]]; for (const o of PIECES[k].opts) all = all.flatMap((p) => o.of.map((_, i) => [...p, i])); for (const p of all) { const a = assemble([p]); if (!a.ok && k === 'T' && p[2] === 4 && p[4] === 1) { assert.ok(a.bad.length, 'a flat 270 crosses the start straight'); flat++; continue; } assert.ok(a.ok, `${show([p])}: ${a.problem}`); sound(a.track, show([p])); n++; } } assert.ok(n > 300 && flat <= 18, `${n} fit, ${flat} do not`);
});
test('random tracks that are called fine really are', () => { for (const [l, a] of some(11, 90)) { sound(a.track, show(l)); assert.equal(a.marks.length, l.length + 1); for (let i = 1; i < a.marks.length; i++) assert.ok(Math.abs(a.marks[i][0] - a.marks[i - 1][1]) < 1e-6); assert.ok(Math.abs(a.marks.at(-1)[1] - a.track.length) < 1e-6); } });
test('most jumbles fit without any help', () => { const r = rng(5); let ok = 0; for (let i = 0; i < 120; i++) ok += assemble(random(r, 1 + Math.floor(r() * 9))).ok; assert.ok(ok > 72, `${ok} of 120`); });
test('the same pieces always make the same road', () => { for (const [l, a] of some(3, 12)) assert.deepEqual(assemble(l).track.pos, a.track.pos); });
test('trouble is reported, drawn and points at the right pieces', () => {
  const T = piece('T', { 0: 1 }), a = assemble([T, T, T, T]); assert.equal(a.ok, false); assert.equal(a.problem, 'clash'); assert.ok(a.track && a.bad.includes(3)); for (const [l, b] of some(21, 25, false)) { assert.ok(['clash', 'back', 'long', 'high'].includes(b.problem), show(l)); assert.ok(b.track, show(l)); assert.ok(b.bad.every((i) => i >= 0 && i <= l.length)); }
  const long = assemble(Array.from({ length: MAX_PIECES }, (_, i) => piece(i % 4 === 3 ? 'H' : 'S', i % 4 === 3 ? { 2: 2 } : { 0: 2 }))); assert.equal(long.problem, 'long');
});
test('a road that ends in line with the start goes straight home', () => { const l = [['I', 0, 1], ['S', 2, 0, 0], ['S', 2, 0, 0], ['S', 2, 0, 0], ['I', 1, 1], ['B', 0, 1], ['B', 0, 1]], a = assemble(l); assert.ok(a.track, 'drawn'); for (const n of [1, 2, 3]) assert.ok(assemble([['I', 0, 1], ...Array(n).fill(['S', 2, 0, 0]), ['I', 1, 1]]).track, `${n}`); });
test('tall towers: a longer run home, and always something to draw', () => { const up = piece('V', { 0: 1, 1: 2 }), a = assemble([up, piece('T'), up]); assert.ok(a.ok, a.problem); sound(a.track, 'tower'); const b = assemble(Array.from({ length: 16 }, () => up)); assert.equal(b.problem, 'high'); assert.ok(b.track); });
test('repair keeps the pieces and their order, and gives back a track that fits', () => { let done = 0; const list = some(8, 24, false); for (const [i, [l]] of list.entries()) { const r = repair(l, { seed: i, ms: 1500 }); if (!r) continue; done++; assert.deepEqual(r.pieces.map((p) => p[0]), l.map((p) => p[0])); const a = assemble(r.pieces); assert.ok(a.ok); sound(a.track, show(r.pieces)); } assert.ok(done >= 22, `${done} of 24`); });
test('surprise tracks fit and follow their seed', () => { const clock = () => 0; for (let s = 1; s < 16; s++) { const l = surprise(s, { clock }); assert.ok(assemble(l).ok, `seed ${s}`); assert.deepEqual(surprise(s, { clock }), l); assert.ok(l.length >= 3); } assert.notDeepEqual(surprise(1, { clock }), surprise(2, { clock })); });
test('clean() lets nothing strange through', () => {
  assert.deepEqual(clean(null), []); assert.deepEqual(clean([['X', 1], 'S', ['constructor'], ['__proto__'], ['P', 7], ['P', 1.5], ['P', '2'], ['P', 0, 9, 9]]), [['P', 1], ['P', 1], ['P', 1], ['P', 0]]); assert.equal(clean(Array.from({ length: 99 }, () => ['P', 1])).length, MAX_PIECES);
});
