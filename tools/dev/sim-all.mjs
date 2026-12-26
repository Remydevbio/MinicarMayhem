// Runs an AI-only race on each track and prints pace, air time and crashes.
import { ALL_TRACKS, tierOf } from '../../src/sim/tracks.js';
import { Race, TICK } from '../../src/sim/race.js';
import { makeRivals } from '../../src/sim/roster.js';
import { defaultCar } from '../../src/data/garage.js';
ALL_TRACKS.forEach((d) => {
  const i = tierOf(d);
  const me = { id: 'me', name: 'me', kind: 'ai', skill: 1, levels: {}, look: defaultCar('comet') };
  const r = new Race({ trackId: d.id, entrants: [...makeRivals(d, i), me], seed: 3 });
  const crash = {}; let walls = 0;
  const t0 = performance.now();
  while (r.time < 400 && r.entrants.some((e) => e.finish === null)) { r.step(); for (const e of r.drainEvents()) { if (e.t === 'crash' || e.t === 'respawn') { const k = e.t[0] + Math.round(r.entrants[e.slot].car.s / 25) * 25; crash[k] = (crash[k] ?? 0) + 1; } if (e.t === 'wall') walls++; } }
  const o = r.order, m = r.entrants.at(-1);
  console.log(d.id.padEnd(18), 'win', o[0].finish?.toFixed(1), 'last', o.at(-1).finish?.toFixed(1), 'me P' + m.place, m.finish?.toFixed(1), 'lap', m.best?.toFixed(1), 'air', m.stats.air.toFixed(1), 'top', m.stats.top.toFixed(0), 'walls', walls, 'crash', JSON.stringify(crash), (performance.now() - t0 | 0) + 'ms');
});
