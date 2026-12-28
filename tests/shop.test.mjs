import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CHASSIS, SLOTS, UPGRADES, defaultCar, partPrice, prize, FIRST_WIN, tune } from '../src/data/garage.js';
import { TRACKS } from '../src/sim/tracks.js';
import { THEMES } from '../src/data/themes.js';

globalThis.matchMedia ??= () => ({ matches: false });
const load = async (data) => { globalThis.localStorage = { v: data ? JSON.stringify(data) : null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } }; return new (await import('../src/save.js')).Save(); };
const names = (file) => { const b = fs.readFileSync(new URL(`../public/assets/models/${file}.glb`, import.meta.url)); return new Set(JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))).nodes.map((n) => n.name)); };

test('every car, part and prop on offer has a model', () => {
  const lite = names('cars_lite'), parts = names('parts'), props = names('props'), specs = JSON.parse(fs.readFileSync(new URL('../src/data/carSpecs.json', import.meta.url)));
  for (const c of CHASSIS) { assert.ok(lite.has(c.id), c.id); assert.ok(names('car_' + c.id).has(c.id), c.id); assert.ok(specs[c.id]?.tail && specs[c.id].num, c.id); }
  const prefix = { wheels: 'wheel', spoiler: 'spoiler', engine: 'engine', exhaust: 'exhaust', front: 'front', topper: 'topper' };
  for (const [slot, pre] of Object.entries(prefix)) for (const [id] of SLOTS[slot]) if (id !== 'none') { assert.ok(parts.has(`${pre}_${id}`), `${slot} ${id}`); assert.ok(lite.has(`${pre}_${id}`), `${slot} ${id} light`); }
  for (const t of TRACKS) assert.ok(THEMES[t.theme], t.id);
  for (const [k, t] of Object.entries(THEMES)) for (const [p] of t.props) assert.ok(props.has(p), `${k}: ${p}`);
});
test('default looks only use parts that are free or come with the car', () => {
  for (const c of CHASSIS) { const look = defaultCar(c.id); for (const slot of Object.keys(SLOTS)) assert.ok(SLOTS[slot].some((p) => p[0] === look[slot]) && (!partPrice(slot, look[slot]) || c.gift?.includes(`${slot}:${look[slot]}`)), `${c.id} ${slot} ${look[slot]}`); }
});
test('buying takes the coins once, refuses when poor, and hands over the gifts', async () => {
  const s = await load({ coins: 1200 });
  assert.equal(s.has('engine', 'bigblock'), false); assert.equal(s.buyCar('vapor'), false); assert.equal(s.coins, 1200);
  assert.equal(s.buyCar('brute'), true); assert.equal(s.coins, 0); assert.equal(s.current, 'brute'); assert.ok(s.has('engine', 'bigblock')); assert.equal(s.buyCar('brute'), false);
  s.coins = 500; assert.equal(s.buyPart('exhaust', 'side'), true); assert.equal(s.coins, 240); assert.equal(s.buyPart('exhaust', 'side'), false); assert.equal(s.coins, 240);
  const again = await load(JSON.parse(localStorage.v)); assert.ok(again.has('exhaust', 'side') && again.owned.includes('brute'));
});
test('saves from the first version keep coins, cars, tracks, upgrades and the old blower', async () => {
  const s = await load({ coins: 321, owned: ['bolt', 'comet', 'bubble', 'dune'], podiums: { 'bedroom-blitz': 1 }, best: { 'bedroom-blitz': 20 }, current: 'dune', last: 'garden-gale', levels: { bolt: { engine: 2 }, dune: { engine: 1, tyres: 3 } }, cars: { dune: { chassis: 'dune', paint: '#ffffff', topper: 'scoop', wheels: 'mesh', spoiler: 'tall', finish: 'candy', decal: 'checks' } }, settings: { quality: 'low' } });
  assert.deepEqual(s.lv(), { engine: 7, gears: 0, tyres: 10, turbo: 0 }); assert.equal(s.levels, undefined); assert.equal(s.coins, 321); assert.equal(s.unlocked, 4); assert.equal(s.settings.quality, 'low'); assert.ok(s.owned.includes('dune'));
  const l = s.look(); assert.equal(l.engine, 'blower'); assert.equal(l.topper, 'none'); assert.equal(l.paint, '#ffffff'); assert.equal(l.exhaust, 'none');
});
test('results pay by place and track, with one bonus for the first win', async () => {
  const s = await load({}), t = TRACKS[0], a = s.result(t, 1, 40, 30), b = s.result(t, 1, 41, 0); // too slow for a lap medal
  assert.equal(a.earned, prize(1) + FIRST_WIN + 30); assert.equal(b.earned, prize(1)); assert.equal(a.record, true); assert.equal(b.record, false); assert.equal(s.coins, a.earned + b.earned);
  assert.ok(prize(1, 5) > prize(1, 1) && prize(1) > prize(2) && prize(8) > 0);
});
test('the next car is never far away, and never free', () => {
  // steady third to first places with about 85 coins picked up or drifted for per race (tools/dev/income.mjs)
  let coins = 0, races = 0, i = 0; const waits = [];
  for (const c of CHASSIS.filter((q) => q.price).sort((a, b) => a.price - b.price)) { const from = races; while (coins < c.price) { const t = TRACKS[Math.min(i++, TRACKS.length - 1)], place = 1 + (races % 3); coins += prize(place, t.stars) + (place === 1 ? FIRST_WIN : 0) + 85; races++; } coins -= c.price; waits.push(races - from); }
  assert.ok(Math.max(...waits) <= 8, `waits ${waits}`); assert.ok(waits[0] >= 2, `waits ${waits}`); console.log('races to each next car', waits.join(' '), 'total', races);
});
test('stats stay in range for physics', () => { for (const c of CHASSIS) { const k = tune(c.id, Object.fromEntries(UPGRADES.map((u) => [u.id, 3]))); assert.ok(k.vmax < 87 && k.grip < 105 && k.len < 7 && k.wid < 3, c.id); } });
