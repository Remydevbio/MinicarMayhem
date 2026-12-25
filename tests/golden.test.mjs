import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { record, FILE } from './golden.mjs';

const was = JSON.parse(fs.readFileSync(FILE)), now = JSON.parse(JSON.stringify(record()));
const hint = 'Changed on purpose? Run: npm run golden';
test('tracks keep their order, shape, laps and rivals', () => {
  assert.deepEqual(Object.keys(now.tracks).slice(0, Object.keys(was.tracks).length), Object.keys(was.tracks), hint);
  for (const [id, t] of Object.entries(was.tracks)) for (const k of ['name', 'laps', 'length', 'shape', 'rivals']) assert.equal(now.tracks[id][k], t[k], `${id} ${k}. ${hint}`);
});
test('the same driver sets the same lap times', () => { for (const [id, t] of Object.entries(was.tracks)) assert.ok(Math.abs(now.tracks[id].lap - t.lap) < 0.02, `${id}: ${t.lap} s became ${now.tracks[id].lap} s. ${hint}`); });
test('cars keep their price, handling and factory look', () => { for (const [id, c] of Object.entries(was.cars)) assert.deepEqual(now.cars[id], c, `${id}. ${hint}`); });
test('no part disappears or changes price', () => { for (const [id, p] of Object.entries(was.parts)) assert.equal(now.parts[id], p, `${id}. ${hint}`); });
test('prizes and upgrade costs', () => { assert.deepEqual(now.prizes, was.prizes, hint); assert.deepEqual(now.upgrades, was.upgrades, hint); });
