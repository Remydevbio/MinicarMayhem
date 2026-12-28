/**
 * Chassis, parts, prices. Stats are 0..1 bars; `tune()` turns them into physics numbers.
 * Everything with a price is bought once with coins and then fits every car. `gift` comes free with a car.
 */
export const CHASSIS = [
  { id: 'bolt', name: 'Bolt', kind: 'Muscle', price: 0, stats: { speed: 0.55, accel: 0.55, grip: 0.45, boost: 0.5 }, mass: 1.1, paint: '#e3261b' },
  { id: 'comet', name: 'Comet', kind: 'Supercar', price: 0, stats: { speed: 0.65, accel: 0.45, grip: 0.55, boost: 0.4 }, mass: 0.95, paint: '#ffc800' },
  { id: 'bubble', name: 'Bubble', kind: 'City racer', price: 0, stats: { speed: 0.35, accel: 0.8, grip: 0.65, boost: 0.45 }, mass: 0.8, paint: '#00b8c4', look: { spoiler: 'none' } },
  { id: 'pepper', name: 'Pepper', kind: 'Hot hatch', price: 600, stats: { speed: 0.45, accel: 0.7, grip: 0.65, boost: 0.5 }, mass: 0.85, paint: '#e3261b', look: { accent: '#ffffff', spoiler: 'none', decal: 'none', wheels: 'five' } },
  { id: 'dune', name: 'Dune', kind: 'Desert truck', price: 750, stats: { speed: 0.5, accel: 0.6, grip: 0.75, boost: 0.5 }, mass: 1.4, paint: '#ff6a00' },
  { id: 'sunday', name: 'Sunday', kind: 'Open roadster', price: 850, stats: { speed: 0.52, accel: 0.68, grip: 0.7, boost: 0.48 }, mass: 0.75, paint: '#0b6b3a', look: { accent: '#f3e9d2', spoiler: 'none', decal: 'none', wheels: 'wire', rim: '#ffffff' }, gift: ['wheels:wire'] },
  { id: 'loaf', name: 'Loaf', kind: 'Surf van', price: 950, stats: { speed: 0.45, accel: 0.7, grip: 0.6, boost: 0.65 }, mass: 1.3, paint: '#5fce1d', look: { accent: '#f3e9d2', wheels: 'whitewall', spoiler: 'none', topper: 'surf', decal: 'none' }, gift: ['wheels:whitewall', 'topper:surf'] },
  { id: 'hauler', name: 'Hauler', kind: 'Street pickup', price: 1050, stats: { speed: 0.55, accel: 0.72, grip: 0.55, boost: 0.65 }, mass: 1.35, paint: '#00b8c4', look: { accent: '#f3e9d2', spoiler: 'none', decal: 'none', wheels: 'whitewall' }, gift: ['wheels:whitewall'] },
  { id: 'brute', name: 'Brute', kind: 'Big-block muscle', price: 1200, stats: { speed: 0.7, accel: 0.65, grip: 0.4, boost: 0.65 }, mass: 1.25, paint: '#6b2bd9', look: { accent: '#17191d', engine: 'bigblock', wheels: 'five', spoiler: 'ducktail' }, gift: ['engine:bigblock', 'spoiler:ducktail'] },
  { id: 'gravel', name: 'Gravel', kind: 'Rally saloon', price: 1350, stats: { speed: 0.6, accel: 0.72, grip: 0.82, boost: 0.5 }, mass: 1.15, paint: '#152a72', look: { accent: '#ffc800', rim: '#ffc800', spoiler: 'tall', decal: 'none', wheels: 'five' } },
  { id: 'vapor', name: 'Vapor', kind: 'Endurance', price: 1500, stats: { speed: 0.8, accel: 0.5, grip: 0.75, boost: 0.45 }, mass: 0.9, paint: '#2a8cff' },
  { id: 'longroof', name: 'Longroof', kind: 'Fast estate', price: 1600, stats: { speed: 0.72, accel: 0.68, grip: 0.62, boost: 0.62 }, mass: 1.3, paint: '#b9c0c9', look: { accent: '#17191d', rim: '#17191d', finish: 'metal', spoiler: 'none', decal: 'none', wheels: 'mesh' } },
  { id: 'deuce', name: 'Deuce', kind: 'Hot rod', price: 1700, stats: { speed: 0.68, accel: 0.85, grip: 0.5, boost: 0.65 }, mass: 0.95, paint: '#ff6a00', look: { accent: '#ffc800', engine: 'v8', wheels: 'steel', spoiler: 'none', decal: 'flames', exhaust: 'none' }, gift: ['engine:v8'] },
  { id: 'sideways', name: 'Sideways', kind: 'Drift coupe', price: 1800, stats: { speed: 0.72, accel: 0.72, grip: 0.55, boost: 0.85 }, mass: 1.05, paint: '#6b2bd9', look: { accent: '#17191d', finish: 'metal', spoiler: 'wing', decal: 'none', wheels: 'mesh', glow: '#ff4fa0' } },
  { id: 'duchess', name: 'Duchess', kind: 'Long finned cruiser', price: 1900, stats: { speed: 0.78, accel: 0.55, grip: 0.65, boost: 0.7 }, mass: 1.4, len: 5.5, paint: '#ff4fa0', look: { wheels: 'whitewall', spoiler: 'none', decal: 'none', finish: 'pearl' }, gift: ['wheels:whitewall', 'finish:pearl'] },
  { id: 'flatsix', name: 'Flat Six', kind: 'Rear-engine coupe', price: 2050, stats: { speed: 0.76, accel: 0.78, grip: 0.72, boost: 0.55 }, mass: 0.95, paint: '#ff6a00', look: { accent: '#17191d', spoiler: 'ducktail', decal: 'none', wheels: 'five', rim: '#17191d' }, gift: ['spoiler:ducktail'] },
  { id: 'stomper', name: 'Stomper', kind: 'Monster truck', price: 2200, stats: { speed: 0.62, accel: 0.75, grip: 0.92, boost: 0.55 }, mass: 1.8, wid: 2.7, paint: '#5fce1d', look: { accent: '#17191d', wheels: 'offroad', spoiler: 'none', decal: 'bolts' }, gift: ['wheels:offroad'] },
  { id: 'bellissima', name: 'Bellissima', kind: 'Grand tourer', price: 2300, stats: { speed: 0.86, accel: 0.62, grip: 0.7, boost: 0.65 }, mass: 1.05, paint: '#c8102e', look: { accent: '#f3e9d2', finish: 'candy', spoiler: 'none', decal: 'none', wheels: 'wire' }, gift: ['wheels:wire'] },
  { id: 'stretch', name: 'Stretch', kind: 'Extra-long limo', price: 2400, stats: { speed: 0.85, accel: 0.5, grip: 0.7, boost: 0.8 }, mass: 1.6, len: 6.4, paint: '#17191d', look: { accent: '#ffc800', spoiler: 'none', decal: 'none', rim: '#ffc800' } },
  { id: 'rocket', name: 'Rocket', kind: 'Jet racer', price: 2600, stats: { speed: 0.85, accel: 0.65, grip: 0.4, boost: 0.9 }, mass: 1, paint: '#6b2bd9' },
  { id: 'razor', name: 'Razor', kind: 'Wedge supercar', price: 2800, stats: { speed: 0.92, accel: 0.7, grip: 0.72, boost: 0.6 }, mass: 1.05, paint: '#ffffff', look: { accent: '#17191d', spoiler: 'none', decal: 'none', wheels: 'disc' } },
  { id: 'apex', name: 'Apex', kind: 'Open-wheeler', price: 3000, stats: { speed: 0.88, accel: 0.75, grip: 0.95, boost: 0.45 }, mass: 0.75, paint: '#e3261b', look: { spoiler: 'wing', wheels: 'mesh', decal: 'none' } },
  { id: 'kilowatt', name: 'Kilowatt', kind: 'Electric hypercar', price: 3250, stats: { speed: 0.92, accel: 0.98, grip: 0.8, boost: 0.6 }, mass: 1.2, paint: '#17191d', look: { accent: '#00b8c4', finish: 'metal', spoiler: 'none', decal: 'none', wheels: 'turbine', glow: '#00b8c4' } },
  { id: 'quarter', name: 'Quarter Mile', kind: 'Top-fuel dragster', price: 3500, stats: { speed: 1, accel: 0.95, grip: 0.42, boost: 0.9 }, mass: 1.05, len: 6, paint: '#ffc800', look: { accent: '#e3261b', engine: 'bigblock', wheels: 'steel', spoiler: 'drag', decal: 'side' }, gift: ['engine:bigblock', 'spoiler:drag'] },
  // not for sale: `prize` names the cup whose boss drives it
  { id: 'toastmaster', name: 'Toastmaster', kind: 'Pop-up racer', price: 0, prize: 'breakfast', stats: { speed: 0.6, accel: 0.75, grip: 0.6, boost: 0.6 }, gift: ['wheels:whitewall'], mass: 1.2, paint: '#00b8c4', look: { accent: '#ffc800', spoiler: 'none', decal: 'none', wheels: 'whitewall', number: 0 } },
  { id: 'sleigher', name: 'Sleigher', kind: 'Turbo sleigh', price: 0, prize: 'snowdrift', stats: { speed: 0.7, accel: 0.65, grip: 0.65, boost: 0.75 }, gift: ['wheels:wire'], mass: 1.3, paint: '#0b6b3a', look: { accent: '#ffffff', rim: '#ffc800', spoiler: 'none', decal: 'none', wheels: 'wire', number: 0 } },
  { id: 'chomper', name: 'Chomper', kind: 'Road shark', price: 0, prize: 'shark', stats: { speed: 0.78, accel: 0.68, grip: 0.72, boost: 0.65 }, mass: 1.1, paint: '#3f78a8', look: { spoiler: 'none', decal: 'none', wheels: 'turbine', number: 0 } },
  { id: 'saucer', name: 'Saucer', kind: 'Unidentified', price: 0, prize: 'orbit', stats: { speed: 0.78, accel: 0.78, grip: 0.92, boost: 0.65 }, gift: ['finish:pearl'], mass: 0.8, paint: '#6b2bd9', look: { accent: '#5fce1d', finish: 'pearl', spoiler: 'none', decal: 'none', wheels: 'disc', glow: '#5fce1d', number: 0 } },
  { id: 'bit', name: '8-Bit', kind: 'Low resolution', price: 0, prize: 'arcade', stats: { speed: 0.88, accel: 0.85, grip: 0.78, boost: 0.78 }, mass: 1, paint: '#ff4fa0', look: { accent: '#00b8c4', spoiler: 'none', decal: 'none', wheels: 'steel', glow: '#00b8c4', number: 0 } },
  { id: 'drake', name: 'Drake', kind: 'Actual dragon', price: 0, prize: 'mayhem', stats: { speed: 0.97, accel: 0.88, grip: 0.85, boost: 0.98 }, gift: ['wheels:star'], mass: 1.15, len: 5, paint: '#e3261b', look: { accent: '#ffc800', finish: 'candy', spoiler: 'none', decal: 'none', wheels: 'star', rim: '#ffc800', number: 0 } },
];
export const UPGRADES = [
  { id: 'engine', name: 'Motor', stat: 'speed', info: 'Top speed' },
  { id: 'gears', name: 'Gears', stat: 'accel', info: 'Acceleration' },
  { id: 'tyres', name: 'Tyres', stat: 'grip', info: 'Cornering' },
  { id: 'turbo', name: 'Turbo', stat: 'boost', info: 'Boost power and refill' },
];
/** Ten steps, each dearer than the last: the first after one race, all of them only after most of the game. */
export const UPGRADE_COST = [100, 150, 210, 280, 360, 450, 550, 660, 780, 900];
export const MAX_LEVEL = UPGRADE_COST.length, STEP = 0.033;
/** Every kind at the same level. */
export const evenLevels = (n) => Object.fromEntries(UPGRADES.map((u) => [u.id, n]));
/** Until December 2026 there were three big steps. What was bought then keeps its strength. */
export const fromThree = (n) => Math.round((Math.min(3, n) * MAX_LEVEL) / 3);
export const PAINTS = [
  ['Tomato', '#e3261b'], ['Tangerine', '#ff6a00'], ['Lemon', '#ffc800'], ['Lime', '#5fce1d'], ['Forest', '#0b6b3a'], ['Aqua', '#00b8c4'],
  ['Sky', '#2a8cff'], ['Navy', '#152a72'], ['Grape', '#6b2bd9'], ['Bubblegum', '#ff4fa0'], ['Cream', '#f3e9d2'], ['Pearl', '#ffffff'],
  ['Silver', '#b9c0c9'], ['Coal', '#17191d'],
];
// [id, name, price]
export const FINISHES = [['gloss', 'Gloss'], ['metal', 'Metallic'], ['candy', 'Candy flake'], ['chrome', 'Chrome'], ['matte', 'Matte'], ['pearl', 'Colour shift', 350], ['neon', 'Neon edge', 500]];
export const DECALS = [['none', 'None'], ['stripes', 'Twin stripes'], ['side', 'Side slash'], ['flames', 'Flames'], ['checks', 'Checkers'], ['split', 'Two-tone'], ['bolts', 'Zigzag'], ['hoops', 'Hoops', 120], ['dots', 'Polka dots', 120], ['fade', 'Fade', 160], ['camo', 'Camo', 200]];
export const WHEELS = [['five', 'Five spoke'], ['disc', 'Aero disc'], ['mesh', 'Mesh'], ['steel', 'Steelie'], ['turbine', 'Turbine'], ['whitewall', 'Whitewall', 180], ['star', 'Star', 220], ['wire', 'Gold-nut wire', 280], ['offroad', 'Mud tyre', 320]];
export const SPOILERS = [['none', 'None'], ['lip', 'Lip'], ['wing', 'GT wing'], ['tall', 'Mega wing'], ['fins', 'Twin fins'], ['ducktail', 'Ducktail', 150], ['hoop', 'Hoop', 200], ['swan', 'Swan neck', 260], ['biplane', 'Biplane', 340], ['drag', 'Drag wing', 450]];
export const ENGINES = [['none', 'Under the hood'], ['blower', 'Blower'], ['turbo', 'Twin turbo', 350], ['v8', 'Open V8', 450], ['bigblock', 'Big block', 650], ['jet', 'Jet turbine', 900]];
export const EXHAUSTS = [['none', 'Standard'], ['quad', 'Quad cannons', 180], ['side', 'Side pipes', 260], ['stacks', 'Truck stacks', 320], ['rocket', 'Rocket pair', 480]];
export const FRONTS = [['none', 'Standard'], ['splitter', 'Splitter', 160], ['bullbar', 'Bull bar', 220], ['plow', 'Plough', 300], ['teeth', 'Shark grin', 380]];
export const TOPPERS = [['none', 'None'], ['rack', 'Light bar'], ['duck', 'Duck'], ['key', 'Wind-up key'], ['shark', 'Shark fin'], ['flag', 'Race flag', 140], ['surf', 'Surfboards', 200], ['siren', 'Siren', 280], ['crown', 'Crown', 600]];
/** Every slot that sells parts: look key -> list. */
export const SLOTS = { finish: FINISHES, decal: DECALS, wheels: WHEELS, spoiler: SPOILERS, engine: ENGINES, exhaust: EXHAUSTS, front: FRONTS, topper: TOPPERS };
export const partPrice = (slot, id) => SLOTS[slot]?.find((p) => p[0] === id)?.[2] ?? 0;
export const chassis = (id) => CHASSIS.find((c) => c.id === id) ?? CHASSIS[0];

export const defaultCar = (id = 'bolt') => ({
  chassis: id, paint: chassis(id).paint, accent: '#ffffff', rim: '#b9c0c9', finish: 'gloss', decal: 'stripes', wheels: 'five', spoiler: 'lip', engine: 'none', exhaust: 'none', front: 'none', topper: 'none',
  glow: '', number: 7, ride: 0.5, size: 0.5, ...chassis(id).look,
});
/** Looks saved by older versions kept the blower among the toppers; unknown parts fall back to the first choice. */
export function fixLook(look) {
  const o = { ...look }; if (o.topper === 'scoop') { o.topper = 'none'; o.engine = 'blower'; }
  for (const [k, list] of Object.entries(SLOTS)) if (!list.some((p) => p[0] === o[k])) o[k] = list[0][0];
  return o;
}

/** Coins. One pickup is worth COIN; drifts pay by how long and how sideways they were; the prize depends on place and track. */
export const COIN = 2;
export const DRIFTS = [[1.0, 6, 'Nice drift'], [2.2, 15, 'Great drift'], [3.8, 30, 'Epic drift']];
/** Chained moves (drifts, rolls, near misses, a perfect start) pay together once the chain ends, and nothing if it breaks. */
export const COMBO_TIME = 3;
export const comboPay = (n) => (n < 2 ? 0 : [4, 8, 14, 22, 32][n - 2] ?? Math.min(60, 32 + 6 * (n - 6)));
/** Lap medals: name, time as a share of the track's reference lap, coins (once per track), colour. */
export const MEDALS = [['Bronze', 1.04, 20, '#f0a067'], ['Silver', 0.97, 40, '#dfe6f2'], ['Gold', 0.9, 80, '#ffc914']];
export const medalTimes = (ref) => MEDALS.map(([, k]) => Math.ceil(ref * k * 20) / 20);
/** How many of the medals a best lap is worth. */
export const medalFor = (ref, best) => (best == null || !ref ? 0 : medalTimes(ref).filter((t) => best <= t).length);
const PRIZE = [320, 230, 170, 110, 80, 60, 50, 40];
export const prize = (place, stars = 1) => Math.round(((PRIZE[place - 1] ?? 40) * (1 + 0.1 * (stars - 1))) / 5) * 5;
export const FIRST_WIN = 100; // once per track

/** Physics parameters from a chassis id and upgrade levels ({engine:0..10,...}). */
export function tune(chassisId, levels = {}) {
  const c = chassis(chassisId);
  const st = (u) => c.stats[u.stat] + (levels[u.id] ?? 0) * STEP;
  const [speed, accel, grip, boost] = UPGRADES.map(st);
  return { vmax: 68 + 13 * speed, accel: 26 + 16 * accel, grip: 58 + 34 * grip, slip: 7 + 4 * grip, boost: 0.8 + 0.5 * boost, mass: c.mass, len: c.len ?? 4.4, wid: c.wid ?? 2.3 };
}
