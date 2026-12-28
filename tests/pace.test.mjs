// The resolution follows what the device can hold, and settles instead of hunting up and down.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pace, SCALES } from '../src/render/pace.js';

/** A made-up phone: a picture costs `fixed` ms plus `pixels` ms times the share of pixels drawn, and is shown at the next beat of the screen. */
const phone = ({ hz = 120, fixed = 2, pixels = 5, wobble = 0.6 }) => { let k = 7; const r = () => (k = (k * 16807) % 2147483647) / 2147483647; return (scale) => Math.max(1, Math.ceil(((fixed + pixels * scale ** 2 + r() * wobble) * hz) / 1000 - 1e-9)) / hz; };
/** Drives for `s` seconds and tells what happened. */
const drive = (p, dev, s) => { let t = 0, n = 0, late = 0, moves = 0; while (t < s) { const dt = dev(p.scale); t += dt; n++; if (dt > p.tick * 1.5) late++; if (p.frame(dt)) moves++; } return { fps: n / t, late: late / n, moves }; };
const menu = (p, hz = 120) => { for (let i = 0; i < 200; i++) p.frame(1 / hz); };

test('a fast device keeps every pixel', () => { const p = new Pace(); menu(p); const r = drive(p, phone({ pixels: 4 }), 60); assert.equal(p.scale, 1); assert.equal(r.moves, 0); });
test('a phone that just misses its beat gives up a few pixels and is smooth again', () => {
  const p = new Pace(), dev = phone({ pixels: 7.4 }); menu(p); const first = drive(p, dev, 2); assert.ok(first.late > 0.5); drive(p, dev, 10); const r = drive(p, dev, 60); assert.ok(p.scale < 1 && p.scale >= 0.8, `scale ${p.scale}`); assert.ok(r.fps > 114, `${r.fps} fps`); assert.ok(r.moves <= 6, `${r.moves} changes in a minute`);
});
test('it comes back when the phone has cooled down, and tries less and less often when it has not', () => {
  const p = new Pace(); menu(p); drive(p, phone({ pixels: 9 }), 20); const hot = p.scale; assert.ok(hot < 0.9); const a = drive(p, phone({ pixels: 9 }), 120).moves, b = drive(p, phone({ pixels: 9 }), 240).moves / 2; assert.ok(b <= a, `${a} then ${b}`); drive(p, phone({ pixels: 3 }), 400); assert.ok(p.scale > hot);
});
test('when pixels are not the problem it does not blur the picture for nothing', () => { const p = new Pace(), dev = phone({ fixed: 10, pixels: 1 }); menu(p); let sum = 0, n = 0; for (let i = 0; i < 60; i++) { drive(p, dev, 1); sum += p.scale; n++; } assert.ok(sum / n > 0.85, `mean ${sum / n}`); });
test('a 60 Hz screen is measured as one, and pauses do not count', () => { const p = new Pace(); menu(p, 60); assert.ok(Math.abs(p.tick - 1 / 60) < 1e-4); for (let i = 0; i < 50; i++) assert.equal(p.frame(0.3), false); assert.equal(p.scale, 1); p.i = SCALES.length - 1; for (let i = 0; i < 300; i++) p.frame(1 / 24); assert.ok(p.scale > 0); });
test('starting again keeps the resolution of the last race when asked', () => { const p = new Pace(); menu(p); drive(p, phone({ pixels: 9 }), 10); const s = p.scale; p.reset(true); assert.equal(p.scale, s); p.reset(); assert.equal(p.scale, 1); });
