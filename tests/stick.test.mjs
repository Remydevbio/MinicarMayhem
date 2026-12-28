// The steering stick: soft in the middle, all the way at the end, and it follows the thumb.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Stick } from '../src/input/stick.js';
test('it steers more the further the thumb goes, the same to both sides', () => {
  const k = new Stick(50); k.down(1, 200, 100); assert.equal(k.value, 0); let last = 0;
  for (let d = 2; d <= 50; d += 4) { k.move(1, 200 + d, 100); const r = k.value; k.move(1, 200 - d, 100); assert.ok(Math.abs(r + k.value) < 1e-9); assert.ok(r >= last, `${d}`); last = r; } assert.equal(last, 1);
  k.move(1, 203, 100); assert.equal(k.value, 0, 'a resting thumb goes straight on'); k.move(1, 225, 100); assert.ok(k.value > 0.25 && k.value < 0.5, `half way: ${k.value}`);
});
test('it comes along past the end, so the other way starts at once', () => { const k = new Stick(50); k.down(1, 200, 100); k.move(1, 320, 100); assert.equal(k.value, 1); assert.equal(k.x, 270); k.move(1, 262, 100); assert.ok(k.value < 0); k.move(1, 320, 240); assert.equal(k.y, 190); });
test('next to the edge of the screen a short way left is enough', () => { const k = new Stick(50); k.down(1, 28, 100); k.move(1, 5, 100); assert.equal(k.value, -1); k.move(1, 78, 100); assert.equal(k.value, 1); k.up(1); k.down(2, 4, 100); k.move(2, 0, 100); assert.ok(k.value > -0.2, 'landing on the very edge does not steer'); });
test('one finger owns it', () => { const k = new Stick(50); assert.ok(k.down(1, 200, 100)); assert.equal(k.down(2, 300, 100), false); assert.equal(k.move(2, 400, 100), false); assert.equal(k.up(2), false); assert.ok(k.held); assert.ok(k.up(1)); assert.equal(k.held, false); k.down(3, 100, 100); k.move(3, 190, 100); k.up(); assert.equal(k.value, 0); });
