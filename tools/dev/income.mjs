// What a race pays: an ordinary driver and one who drifts through every corner, on each track.
import { ALL_TRACKS, tierOf } from '../../src/sim/tracks.js';
import { Race } from '../../src/sim/race.js';
import { makeRivals, rivalLevel } from '../../src/sim/roster.js';
import { defaultCar } from '../../src/data/garage.js';
const sum = [[], []];
ALL_TRACKS.forEach((d) => {
  const i = tierOf(d);
  const out = [0, 1].map((drifty) => {
    const lv = Math.round(rivalLevel(i)), r = new Race({ trackId: d.id, seed: 3, entrants: [...makeRivals(d, i), { id: 'me', name: 'me', kind: 'local', skill: 1, levels: { engine: lv, gears: lv, tyres: lv, turbo: lv }, look: defaultCar('comet') }] }), me = r.entrants.at(-1), n = {}, vy = [];
    if (drifty) { const drive = me.ai.drive.bind(me.ai); me.ai.drive = (car, inp, cars, dt) => { drive(car, inp, cars, dt); const kg = car.track.kG[car.track.index(car.s + 12)]; if (car.mode === 0 && Math.abs(kg) > 0.008) { inp.drift = true; inp.steer = Math.max(-1, Math.min(1, inp.steer + Math.sign(kg) * 0.35)); if (car.drifting > 0.5) vy.push(Math.abs(car.vy)); } }; }
    while (me.finish === null && r.time < 200) { me.ai.drive(me.car, r.inputs[me.slot], r.entrants.map((e) => e.car), 1 / 120); r.step(); for (const e of r.drainEvents()) if (e.slot === me.slot && (e.t === 'drift' || e.t === 'driftLost' || e.t === 'coin')) n[e.label ?? e.t] = (n[e.label ?? e.t] ?? 0) + 1; }
    sum[drifty].push(me.coins); return `P${me.place} ${me.finish?.toFixed(0)}s ${me.coins}c ${JSON.stringify(n)}` + (vy.length ? ` slide ${(vy.reduce((a, b) => a + b, 0) / vy.length).toFixed(1)}` : '');
  });
  console.log(d.id.padEnd(18), out.join('   |   '));
});
console.log('mean coins per race: ordinary, drifting', sum.map((s) => (s.reduce((a, b) => a + b, 0) / s.length).toFixed(0)));
