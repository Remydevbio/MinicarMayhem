import { rng, hash } from './rng.js';
import { CHASSIS, MAX_LEVEL, defaultCar, evenLevels, PAINTS, FINISHES, DECALS, WHEELS, SPOILERS, ENGINES, EXHAUSTS, FRONTS, TOPPERS } from '../data/garage.js';
const NAMES = ['Pixel', 'Gizmo', 'Tango', 'Waffle', 'Nitro Nan', 'Biscuit', 'Zap', 'Mango', 'Sprocket', 'Domino', 'Turbo Tim', 'Pickle'];

/** How far rivals are tuned at track `index`: about as far as a player who has come this way. Who is far ahead of that finds them half as far behind. */
export function rivalLevel(index, mine = 0) { const n = 8.2 * (1 - Math.exp(-index / 9)); return n + 0.5 * Math.max(0, mine - n); }

/** Seven seeded rivals with their own cars. Later tracks get faster, better-tuned fields. `mine` is how far the player's car is tuned. */
export function makeRivals(def, index, count = 7, mine = 0) {
  const r = rng(hash(def.id)), pick = (a) => a[Math.floor(r() * a.length)];
  const pool = CHASSIS.filter((c) => !c.prize).slice(Math.floor(index * 0.33), 5 + Math.floor(index * 0.8)), some = (p, list) => (r() < p ? { v: pick(list)[0] } : {}); // faster cars turn up later on, and the cheapest stay at home
  const names = [...NAMES].sort(() => r() - 0.5);
  return Array.from({ length: count }, (_, i) => {
    const c = pool[(i + index) % pool.length], base = defaultCar(c.id);
    const lvl = Math.max(0, Math.min(MAX_LEVEL, Math.round(rivalLevel(index, mine) + (r() - 0.5) * 1.6)));
    return {
      id: 'ai' + i, name: names[i], kind: 'ai',
      // spread of pace: the front two are a real fight, the tail is beatable
      skill: def.ai * (1.0 - i * 0.011),
      levels: evenLevels(lvl),
      look: {
        ...base, paint: PAINTS[(i * 2 + index) % PAINTS.length][1], accent: pick(PAINTS)[1], rim: pick(PAINTS)[1], finish: pick(FINISHES)[0], decal: pick(DECALS)[0], wheels: some(0.7, WHEELS).v ?? base.wheels, spoiler: some(0.6, SPOILERS).v ?? base.spoiler,
        engine: some(0.35, ENGINES).v ?? base.engine, exhaust: some(0.35, EXHAUSTS).v ?? 'none', front: some(0.3, FRONTS).v ?? 'none', topper: some(0.35, TOPPERS).v ?? base.topper, number: 1 + Math.floor(r() * 98), glow: r() > 0.5 ? pick(PAINTS)[1] : '',
      },
    };
  });
}
