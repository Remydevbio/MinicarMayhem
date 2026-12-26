// Two players in one race: the simulation side and the shared garage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } }; globalThis.matchMedia ??= () => ({ matches: false });
const { save } = await import('../src/save.js'), { PLAYERS, duoGrid, secondCar, secondLook } = await import('../src/data/duo.js'), { Race } = await import('../src/sim/race.js'), { TRACKS, STUNTS } = await import('../src/sim/tracks.js'), { makeRivals } = await import('../src/sim/roster.js'), { Recorder } = await import('../src/sim/ghost.js');
const two = () => PLAYERS.map((p, i) => ({ id: `p${i + 1}`, name: p.name, kind: 'local', seat: i, look: i ? secondLook(save) : save.look(), levels: save.lv() }));
const drive = (race, max = 400) => { const men = race.humans; while (men.some((e) => e.finish === null) && race.time < max) { const cars = race.entrants.map((e) => e.car); for (const e of men) if (e.finish === null) e.ai.drive(e.car, race.inputs[e.slot], cars, 1 / 120, race.hazards); race.step(); } return race; };

test('the grid puts both players side by side, whoever starts ahead', () => {
  const r = makeRivals(TRACKS[0], 0), p = two(); for (const front of [0, 1]) { const g = duoGrid(p, r, front); assert.equal(g.length, 8); assert.deepEqual([g[4].name, g[5].name], front ? ['Player 2', 'Player 1'] : ['Player 1', 'Player 2']); assert.equal(new Set(g.map((e) => e.name)).size, 8); }
  assert.deepEqual(duoGrid(p, [], 1).map((e) => e.name), ['Player 2', 'Player 1']);
});
test('the second car is one from the garage, and never looks like the first', () => {
  assert.ok(save.owned.includes(secondCar(save))); assert.notEqual(secondCar(save), save.current); save.settings.duo.car = 'tank'; assert.ok(save.owned.includes(secondCar(save))); save.settings.duo.car = save.current; assert.equal(secondCar(save), save.current); const look = secondLook(save), mine = save.look(); assert.equal(look.chassis, mine.chassis); assert.notEqual(look.paint, mine.paint); assert.notEqual(look.number, mine.number); assert.deepEqual(save.look(), mine, 'the car in the garage keeps its paint');
  for (const paint of ['#2456ff', '#ffc914', '#e3261b', '#17b8a6', '#000000', '#ffffff']) { save.cars[save.current] = { ...mine, paint }; assert.notEqual(secondLook(save).paint, paint); } delete save.cars[save.current]; save.settings.duo = { car: 'comet', rivals: true };
});
test('one player cannot move the car of the other', () => {
  const race = new Race({ trackId: TRACKS[0].id, seed: 3, entrants: duoGrid(two(), []) }); while (race.time < 0) race.step(); for (let i = 0; i < 240; i++) { race.inputs[0].throttle = 1; race.step(); } const [a, b] = race.entrants; assert.ok(a.car.speed > 25); assert.ok(b.car.speed < 1); assert.equal(a.place, 1);
});
for (const def of [TRACKS[0], TRACKS[6], STUNTS[0]]) test(`${def.name}: both reach the finish, with and without rivals`, () => {
  for (const rivals of [makeRivals(def, 0), []]) {
    const race = new Race({ trackId: def.id, seed: 11, entrants: duoGrid(two(), rivals) }), rec = race.humans.map((e) => new Recorder(race, e.slot)), step = race.step.bind(race); race.step = () => { step(); for (const r of rec) r.step(); }; drive(race); const [a, b] = race.humans;
    assert.ok(a.finish && b.finish); assert.notEqual(a.place, b.place); assert.equal(a.laps.length, race.laps); assert.equal(b.laps.length, race.laps); race.humans.forEach((e, i) => assert.ok(Math.abs(rec[i].best.time - e.best) < 1e-6, 'each has a ghost lap of their own'));
  }
});
