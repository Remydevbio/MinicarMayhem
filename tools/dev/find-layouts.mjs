// Turns the sketches in layouts.txt into tracks whose decks never collide and that every car can finish.
// node tools/dev/find-layouts.mjs [seconds per track] [id ...]   One process per track; prints the build line for each.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { TrackBuilder } from '../../src/sim/trackBuilder.js';
import { TRACKS } from '../../src/sim/tracks.js';
import { Race } from '../../src/sim/race.js';
import { makeRivals } from '../../src/sim/roster.js';
import { defaultCar } from '../../src/data/garage.js';
import { rng, hash } from '../../src/sim/rng.js';
import { clearance } from './check-tracks.mjs';
const S = Object.fromEntries(fs.readFileSync(new URL('./layouts.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => [l.slice(0, 18).trim(), l.slice(18).trim()]));
const [secs = '40', ...ids] = process.argv.slice(2);
if (process.env.ONE) {
  const id = process.env.ONE, r = rng(hash(id) ^ +(process.env.SEED ?? 1)), end = Date.now() + secs * 1000; let best = null, n = 0, clean = 0; const why = {};
  while (Date.now() < end && clean < 8) {
    n++; const src = S[id].replace(/~(\d+)/g, (_, v) => { const m = Math.min(0.25, 0.08 + n / 1500), st = v >= 60 ? 5 : 2; return Math.round((v * (1 + (r() * 2 - 1) * m)) / st) * st; });
    const fail = (k) => { why[k] = (why[k] ?? 0) + 1; };
    let t; try { const b = new TrackBuilder(); new Function('b', 'return ' + src)(b); t = b.finish(); } catch (e) { fail(e.message); continue; }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y = 1e9; for (let i = 0; i < t.n; i++) { const o = i * 3; x0 = Math.min(x0, t.pos[o]); x1 = Math.max(x1, t.pos[o]); z0 = Math.min(z0, t.pos[o + 2]); z1 = Math.max(z1, t.pos[o + 2]); y = Math.min(y, t.pos[o + 1] - Math.abs(t.R[o + 1]) * t.hw[i]); }
    if (y < 1.2) { fail('low'); continue; } if (t.flags.some((_, i) => t.N[i * 3 + 1] < -0.3 && t.pos[i * 3 + 1] < 9)) { fail('cars would drag along the floor'); continue; } if (t.closeInfo.L > 420) { fail('long close'); continue; } if (t.closeInfo.grade > 0.3) { fail('steep close'); continue; } if (Math.max(x1 - x0, z1 - z0) > 1000) { fail('wide'); continue; }
    let kink = 0; for (let k = 0; k < t.n; k++) { const a = k * 3, b = ((k + 1) % t.n) * 3, dot = (v) => v[a] * v[b] + v[a + 1] * v[b + 1] + v[a + 2] * v[b + 2]; if (dot(t.T) < 0.975 || dot(t.N) < 0.965) kink++; }
    if (kink) { fail('kink'); continue; }
    if (clearance(t).length) { fail('collide'); continue; }
    // drive it: a full grid, then one stock car with hands off
    const def = { id: 'try', laps: 1, ai: 0.97, stars: 3, theme: 'garden', build: (b) => new Function('b', 'return ' + src)(b) }; TRACKS.push(def); const { getTrack } = await import('../../src/sim/tracks.js'); def.id = 'try' + n; getTrack(def.id);
    const race = new Race({ trackId: def.id, seed: 5, laps: 2, entrants: [...makeRivals(def, 12), { id: 'me', name: 'me', kind: 'ai', levels: {}, look: defaultCar('bolt') }] });
    while (race.time < 160 && race.entrants.some((e) => e.finish === null)) race.step();
    const crashes = race.entrants.reduce((a, e) => a + e.stats.crashes, 0), done = race.entrants.every((e) => e.finish !== null);
    const solo = new Race({ trackId: def.id, seed: 5, laps: 1, entrants: [{ id: 'me', name: 'me', kind: 'local', levels: {}, look: defaultCar('bolt') }] }), { car } = solo.entrants[0], open = t.flags.some((f) => f & 4 && !(f & 1)); solo.inputs[0].throttle = 1;
    while (solo.time < 120 && solo.entrants[0].finish === null) { if (open) solo.inputs[0].steer = Math.max(-1, Math.min(1, -car.d * 0.12 - car.psi * 3)); solo.step(); }
    TRACKS.pop();
    if (!done || solo.entrants[0].finish === null || crashes > 5) { fail(done ? `${crashes} crashes` : 'unfinished'); continue; }
    clean++; const cost = crashes * 300 + t.closeInfo.L + Math.max(0, t.length - 3600) + solo.entrants[0].stats.crashes * 400 + Math.max(x1 - x0, z1 - z0) * 0.4;
    if (!best || cost < best.cost) best = { cost, src, crashes, len: Math.round(t.length), solo: solo.entrants[0].stats.crashes, L: Math.round(t.closeInfo.L), lap: +race.order[0].best.toFixed(1), size: `${Math.round(x1 - x0)}x${Math.round(z1 - z0)}` };
  }
  console.log(JSON.stringify({ id, n, clean, best, why: Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 4) }));
} else {
  const list = ids.length ? ids : Object.keys(S), out = {};
  await Promise.all(list.map((id) => new Promise((ok) => { const c = spawn(process.execPath, [process.argv[1], secs], { env: { ...process.env, ONE: id }, stdio: ['ignore', 'pipe', 'inherit'] }); let s = ''; c.stdout.on('data', (d) => { s += d; }); c.on('close', () => { try { out[id] = JSON.parse(s); } catch { out[id] = { id, bad: s }; } ok(); }); })));
  fs.mkdirSync('.cache', { recursive: true }); const old = fs.existsSync('.cache/layouts.json') ? JSON.parse(fs.readFileSync('.cache/layouts.json')) : {}; for (const [k, v] of Object.entries(out)) if (v.best || !old[k]?.best) old[k] = v; fs.writeFileSync('.cache/layouts.json', JSON.stringify(old, null, 1));
  for (const id of list) { const o = out[id], b = o.best; console.log(id.padEnd(17), b ? `len ${b.len} lap ${b.lap}s crashes ${b.crashes}/${b.solo} close ${b.L} size ${b.size} (${o.clean} clean of ${o.n})` : `NONE of ${o.n} ${JSON.stringify(o.why ?? o.bad)}`); }
}
