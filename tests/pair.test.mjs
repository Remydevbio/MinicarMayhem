// The two steering buttons: which way a finger means, also when it is thick, rolls or slides across.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pair } from '../src/input/pair.js';
import { Stick } from '../src/input/stick.js';
const pair = () => { const p = new Pair(); p.over({ left: 20, right: 120, width: 100 }, { left: 138, right: 238, width: 100 }); return p; };
test('left is left and right is right, stronger further out', () => { const p = pair(); for (const x of [25, 60, 100, 115]) { p.down(1, x, 0); assert.ok(p.value <= -0.65 && p.value >= -1, `${x}: ${p.value}`); } for (const x of [140, 160, 200, 235]) { p.up(); p.down(1, x, 0); assert.ok(p.value >= 0.65 && p.value <= 1, `${x}: ${p.value}`); } p.up(); assert.equal(p.value, 0); assert.equal(p.held, false); });
test('a thick thumb on the right button touches further left and still means right', () => { const p = pair(); p.down(1, 126, 0, 64); assert.ok(p.value > 0); });
test('a rolling thumb keeps its direction, a sliding one changes it', () => { const p = pair(); p.down(1, 150, 0); p.move(1, 110, 0); assert.ok(p.value > 0, 'rolled'); p.move(1, 90, 0); assert.ok(p.value < 0, 'slid'); p.move(1, 126, 0); assert.ok(p.value < 0, 'rolled back'); p.move(1, 160, 0); assert.ok(p.value > 0); });
test('the last finger down wins and hands back', () => { const p = pair(); p.down(1, 50, 0); p.down(2, 200, 0); assert.ok(p.value > 0); assert.equal(p.move(3, 50, 0), false); assert.ok(p.up(2)); assert.ok(p.value < 0); assert.equal(p.up(2), false); p.down(2, 200, 0); p.up(); assert.equal(p.value, 0); });
test('stick and buttons answer to the same calls', () => { for (const T of [Stick, Pair]) { const t = new T(); for (const k of ['down', 'move', 'up']) assert.equal(typeof t[k], 'function'); assert.equal(t.value, 0); assert.equal(t.held, false); assert.ok(t.down(1, 100, 100)); assert.equal(t.held, true); assert.ok(t.up(1)); assert.equal(t.value, 0); } });
