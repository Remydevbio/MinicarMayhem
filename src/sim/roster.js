import { rng, hash } from './rng.js';
import { CHASSIS, defaultCar, PAINTS, FINISHES, DECALS, WHEELS, SPOILERS, ENGINES, EXHAUSTS, FRONTS, TOPPERS } from '../data/garage.js';
const NAMES = ['Pixel', 'Gizmo', 'Tango', 'Waffle', 'Nitro Nan', 'Biscuit', 'Zap', 'Mango', 'Sprocket', 'Domino', 'Turbo Tim', 'Pickle'];

/** Seven seeded rivals with their own cars. Later tracks get faster, better-tuned fields. */
export function makeRivals(def, index, count = 7) {
  const r = rng(hash(def.id)), pick = (a) => a[Math.floor(r() * a.length)];
  const pool = CHASSIS.filter((c) => !c.prize).slice(0, 5 + Math.floor(index * 0.8)), some = (p, list) => (r() < p ? { v: pick(list)[0] } : {}); // fancier cars turn up later on
  const names = [...NAMES].sort(() => r() - 0.5);
  return Array.from({ length: count }, (_, i) => {
    const c = pool[(i + index) % pool.length], base = defaultCar(c.id);
    const lvl = Math.min(3, Math.floor(index / 3 + r() * 0.9));
    return {
      id: 'ai' + i, name: names[i], kind: 'ai',
      // spread of pace: the front two are a real fight, the tail is beatable
      skill: def.ai * (1.0 - i * 0.011),
      levels: { engine: lvl, gears: lvl, tyres: lvl, turbo: lvl },
      look: {
        ...base, paint: PAINTS[(i * 2 + index) % PAINTS.length][1], accent: pick(PAINTS)[1], rim: pick(PAINTS)[1], finish: pick(FINISHES)[0], decal: pick(DECALS)[0], wheels: some(0.7, WHEELS).v ?? base.wheels, spoiler: some(0.6, SPOILERS).v ?? base.spoiler,
        engine: some(0.35, ENGINES).v ?? base.engine, exhaust: some(0.35, EXHAUSTS).v ?? 'none', front: some(0.3, FRONTS).v ?? 'none', topper: some(0.35, TOPPERS).v ?? base.topper, number: 1 + Math.floor(r() * 98), glow: r() > 0.5 ? pick(PAINTS)[1] : '',
      },
    };
  });
}
