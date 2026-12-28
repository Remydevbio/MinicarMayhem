import { TrackBuilder } from './trackBuilder.js';

/**
 * The thirty circuits. Numbers 11 to 30 were bent into shape by tools/dev/find-layouts.mjs. `ai` is rival pace (1 = perfect). `build` lays the pieces.
 * Units: a car is ~4.4 long, cruising speed is ~70 units/s.
 */
export const TRACKS = [
  {
    id: 'bedroom-blitz', name: 'Bedroom Blitz', theme: 'playroom', laps: 3, ai: 0.86, stars: 1,
    blurb: 'Your first loop. Keep it flat out!',
    build: (b) => b.straight(120).pad(0).straight(30).right(180, 85).straight(70).pad(-3).straight(50)
      .loop(26, -20).straight(60).left(90, 70, { rise: 8 }).straight(30).pad(0).straight(10).jump(48, { up: 7, dy: -8 }).right(90, 80).close(80, { bumps: 3 }),
  },
  {
    id: 'garden-gale', name: 'Garden Gale', theme: 'garden', laps: 3, ai: 0.88, stars: 1,
    blurb: 'Leap the flower beds, float over the bumps.',
    build: (b) => b.straight(170).pad(3).right(270, 82, { rise: 20 }).pad(0).jump(66, { up: 8, dy: -20, land: 120 }).right(100, 70).straight(30).bumps(3, 62, 6)
      .left(95, 60).straight(40).pad(-3).straight(20).loop(28, 20).close(80, { bumps: 4 }),
  },
  {
    id: 'breakfast-rush', name: 'Breakfast Rush', theme: 'kitchen', laps: 3, ai: 0.9, stars: 2,
    blurb: 'Down the corkscrew before the toast pops.',
    build: (b) => b.straight(90).pad(0).straight(30).cork(210, 11, 1).left(180, 70, { rise: 18 }).straight(60)
      .pad(0).straight(20).jump(70, { up: 8, dy: -18 }).right(110, 60).straight(60).bumps(2, 65, 6).left(200, 80, { rise: 10 }).straight(60).close(75),
  },
  {
    id: 'sandcastle-sprint', name: 'Sandcastle Sprint', theme: 'beach', laps: 3, ai: 0.92, stars: 2,
    blurb: 'Twin loops, then a long flight over the moat.',
    build: (b) => b.straight(100).pad(0).straight(40).loop(25, 20).straight(30).loop(29, 20).straight(75).left(270, 86, { rise: 24 }).pad(0).straight(10)
      .jump(92, { up: 9, dy: -10, land: 110 }).straight(30).right(130, 72, { rise: -14 }).bumps(2, 70, 7).left(85, 60).close(80),
  },
  {
    id: 'toybox-tornado', name: 'Toybox Tornado', theme: 'playroom', laps: 3, ai: 0.95, stars: 3,
    blurb: 'Climb the helix, dive off the top.',
    build: (b) => b.straight(110).right(360, 72, { rise: 32 }).straight(20).right(270, 72, { rise: 22 }).straight(40).pad(0).straight(20)
      .jump(95, { up: 8, dy: -30, land: 130 }).left(150, 70, { rise: -12 }).straight(40).pad(0).straight(30).loop(27, 20).close(80),
  },
  {
    id: 'hedge-hopper', name: 'Hedge Hopper', theme: 'garden', laps: 3, ai: 0.95, stars: 3,
    blurb: 'Triple jump rhythm. Miss one, miss them all.',
    build: (b) => b.straight(90).pad(0).straight(20).jump(56, { up: 8, land: 70 }).jump(62, { up: 9, land: 70 }).pad(0).jump(70, { up: 10, land: 90 })
      .right(170, 75, { rise: 12 }).straight(60).left(100, 50).right(100, 50).pad(0).straight(40).cork(200, 12, -1).straight(20).jump(60, { up: 7, dy: -12 }).right(90, 70).close(70),
  },
  {
    id: 'sink-or-swerve', name: 'Sink or Swerve', theme: 'kitchen', laps: 3, ai: 0.945, stars: 4,
    blurb: 'Vertical wall rides and no guard rails.',
    build: (b) => b.straight(90).pad(0).straight(20).right(180, 80, { bank: 82 }).straight(50).left(120, 70, { bank: 80, rise: 22 }).straight(70, { open: true })
      .right(60, 80, { bank: 25, open: true }).pad(0).straight(60, { open: true }).jump(75, { up: 9 }).left(90, 70).straight(60).loop(30, -20).left(100, 70, { bank: 60, rise: -22 }).close(75, { bumps: 5 }),
  },
  {
    id: 'tidal-twist', name: 'Tidal Twist', theme: 'beach', laps: 3, ai: 0.985, stars: 4,
    blurb: 'Two corkscrews and a cliff dive.',
    build: (b) => b.straight(90).pad(0).cork(190, 12, 1).right(90, 70, { rise: 20 }).cork(190, 12, -1).right(180, 80, { rise: 22 }).straight(50).pad(0).straight(20)
      .jump(110, { up: 9, dy: -20, land: 130 }).left(90, 70).bumps(3, 60, 6).right(60, 80, { rise: -10 }).close(80, { mode: 'RL' }),
  },
  {
    id: 'neon-nightmare', name: 'Neon Nightmare', theme: 'arcade', laps: 3, ai: 0.995, stars: 5,
    blurb: 'High score or game over.',
    build: (b) => b.width(7).straight(100).pad(0).straight(30).loop(24, 18).loop(28, 18).left(180, 70, { bank: 60, rise: 26 }).straight(40).pad(0).straight(20)
      .jump(100, { up: 11 }).right(250, 60, { rise: 24 }).straight(50).cork(180, 11, 1).pad(0).straight(20).left(130, 66, { bank: 80 }).straight(30).jump(80, { up: 9, dy: -30, land: 130 }).loop(32, -18).close(70, { bumps: 3 }),
  },
  {
    id: 'moonshot', name: 'Moonshot', theme: 'moon', laps: 2, ai: 1.01, stars: 5,
    blurb: 'Everything at once, in zero mercy.',
    build: (b) => b.straight(100).pad(0).straight(20).loop(30, 20).right(360, 70, { rise: 36 }).right(90, 80, { rise: 8 }).straight(50).pad(0).straight(20)
      .jump(125, { up: 11, dy: -12, land: 130 }).left(180, 74, { bank: 85 }).pad(0).cork(200, 12, -1).straight(40).pad(0).straight(20).jump(80, { up: 10, dy: -10 })
      .right(120, 64, { rise: -20 }).loop(34, 20).close(80, { bumps: 5 }),
  },
  {
    id: 'frosty-flyer', name: 'Frosty Flyer', theme: 'winter', laps: 3, ai: 0.945, stars: 2,
    blurb: 'Fresh snow, one big loop and a long glide.',
    build: (b) => b.straight(110).pad(0).straight(20).loop(28, 20).straight(50).right(165, 80, { rise: 20 }).slalom(2, 54, 62).pad(0).straight(20).jump(85, { up: 9, dy: -16, land: 115 }).left(105, 70).straight(48).bumps(2, 64, 6).close(80, { bumps: 2 }),
  },
  {
    id: 'bolt-bucket', name: 'Bolt Bucket', theme: 'workshop', laps: 3, ai: 0.97, stars: 2,
    blurb: 'Steep banks and a corkscrew between the toolboxes.',
    build: (b) => b.straight(90).pad(-3).straight(42).left(180, 65, { bank: 60, rise: 14 }).straight(38).cork(200, 11, 1).right(90, 60).pad(3).straight(52).loop(26, -20).straight(40).left(140, 70, { rise: -8 }).slalom(2, 48, 60).close(75),
  },
  {
    id: 'rosebud-rally', name: 'Rosebud Rally', theme: 'garden', laps: 3, ai: 0.955, stars: 2,
    blurb: 'Roller-coaster hills through the flower beds.',
    build: (b) => b.straight(65).bumps(3, 62, 6).right(115, 75, { rise: 26 }).pad(0).straight(30).jump(65, { up: 9, land: 90 }).right(85, 75, { rise: 8 }).straight(30).drop(26).pad(0).straight(40).loop(30, 20).straight(36).close(80, { bumps: 1 }),
  },
  {
    id: 'pancake-panic', name: 'Pancake Panic', theme: 'kitchen', laps: 3, ai: 0.985, stars: 3,
    blurb: 'Flipped twice before breakfast.',
    build: (b) => b.straight(80).pad(0).cork(190, 11, 1).cork(190, 11, -1).right(180, 75, { rise: 26 }).straight(38).pad(0).straight(20).jump(80, { up: 9, dy: -16, land: 120 }).slalom(2, 65, 58).left(55, 70, { bank: 70 }).straight(52).close(80),
  },
  {
    id: 'snowball-express', name: 'Snowball Express', theme: 'winter', laps: 3, ai: 0.975, stars: 3,
    blurb: 'Wind up the hill, then plunge down it.',
    build: (b) => b.straight(85).right(250, 75, { rise: 32 }).straight(38).drop(32).pad(0).straight(52).loop(32, 22).straight(32).left(130, 65, { rise: 12 }).pad(0).straight(20).jump(75, { up: 9, dy: -12, land: 110 }).slalom(2, 46, 62).close(80),
  },
  {
    id: 'pillow-fort', name: 'Pillow Fort Fury', theme: 'playroom', laps: 3, ai: 0.96, stars: 3,
    blurb: 'Back-to-back loops over the cushions.',
    build: (b) => b.straight(105).pad(0).straight(20).jump(62, { up: 8, land: 80 }).left(125, 75, { rise: 24, bank: 70 }).straight(30).loop(25, -21).loop(25, -21).straight(32).left(65, 70).pad(0).straight(20).jump(70, { up: 9, dy: -18, land: 110 }).close(75),
  },
  {
    id: 'riptide-run', name: 'Riptide Run', theme: 'beach', laps: 3, ai: 0.985, stars: 3,
    blurb: 'Snake through the surf and leap the rocks.',
    build: (b) => b.straight(95).slalom(4, 54, 60).pad(0).straight(40).right(215, 80, { rise: 28, bank: 60 }).pad(0).straight(20).jump(105, { up: 9, dy: -22, land: 125 }).straight(38).loop(27, 20).left(90, 70).bumps(2, 66, 7).close(80),
  },
  {
    id: 'magma-dash', name: 'Magma Dash', theme: 'volcano', laps: 3, ai: 0.985, stars: 3,
    blurb: 'The ledge has no rails. The floor is lava.',
    build: (b) => b.straight(105).pad(0).straight(20).loop(30, 20).straight(60).left(200, 60, { rise: 30, bank: 65 }).straight(44, { open: true }).pad(0).straight(20).jump(110, { up: 10, dy: -24, land: 130 }).right(85, 75).cork(200, 12, 1).straight(28).close(80, { bumps: 2 }),
  },
  {
    id: 'monkey-wrench', name: 'Monkey Wrench', theme: 'workshop', laps: 3, ai: 0.97, stars: 3,
    blurb: 'Two jumps in a row, no time to breathe.',
    build: (b) => b.straight(85).pad(0).cork(190, 12, -1).left(130, 70, { rise: 20, bank: 70 }).pad(0).straight(30).jump(70, { up: 9, land: 85 }).jump(65, { up: 9, land: 95 }).left(105, 70, { rise: 8 }).straight(40).loop(29, 20).drop(22).right(65, 70).close(75),
  },
  {
    id: 'crater-cruise', name: 'Crater Cruise', theme: 'moon', laps: 3, ai: 0.975, stars: 4,
    blurb: 'Huge hang time from crater to crater.',
    build: (b) => b.straight(100).pad(0).straight(20).jump(100, { up: 11, land: 120 }).right(210, 95, { rise: 24, bank: 60 }).bumps(3, 70, 8).straight(46).left(105, 80, { rise: 10 }).pad(0).straight(20).jump(105, { up: 11, dy: -28, land: 140 }).loop(34, 22).close(85, { bumps: 2 }),
  },
  {
    id: 'pixel-panic', name: 'Pixel Panic', theme: 'arcade', laps: 3, ai: 0.98, stars: 4,
    blurb: 'Narrow, twitchy and very pink.',
    build: (b) => b.width(7.5).straight(90).slalom(4, 60, 54).pad(0).straight(30).loop(27, -20).straight(40).right(255, 70, { rise: 28, bank: 60 }).pad(0).straight(20).jump(90, { up: 9, dy: -26, land: 130 }).left(120, 60, { bank: 80 }).straight(52).close(70, { bumps: 3 }),
  },
  {
    id: 'thorn-twister', name: 'Thorn Twister', theme: 'garden', laps: 3, ai: 0.985, stars: 4,
    blurb: 'Two loops, then straight into a corkscrew.',
    build: (b) => b.straight(42).pad(0).loop(26, 21).loop(30, 20).right(120, 70, { rise: 32 }).cork(200, 12, 1).right(95, 75, { bank: 75 }).pad(0).straight(20).jump(75, { up: 9, dy: -20, land: 120 }).slalom(2, 48, 60).close(75),
  },
  {
    id: 'boil-over', name: 'Boil Over', theme: 'kitchen', laps: 3, ai: 0.988, stars: 4,
    blurb: 'Ride the wall, cross the ledge, dive.',
    build: (b) => b.straight(100).right(90, 50, { bank: 80 }).straight(70, { open: true }).left(225, 55, { bank: 80, rise: 28 }).pad(0).straight(30).jump(90, { up: 10, land: 100 }).right(180, 80, { rise: 10 }).straight(28).drop(22).pad(0).loop(32, 22).straight(44).close(75, { bumps: 2 }),
  },
  {
    id: 'avalanche', name: 'Avalanche', theme: 'winter', laps: 3, ai: 1.005, stars: 4,
    blurb: 'A full helix up. Everything else is down.',
    build: (b) => b.straight(105).left(425, 70, { rise: 40 }).left(95, 85, { rise: 8 }).pad(0).straight(48).jump(130, { up: 9, dy: -20, land: 140 }).drop(20).pad(0).loop(33, -22).straight(48).right(135, 60, { bank: 65 }).slalom(2, 58, 60).close(80),
  },
  {
    id: 'kraken-coast', name: 'Kraken Coast', theme: 'beach', laps: 3, ai: 0.996, stars: 4,
    blurb: 'A roll, a loop and a ledge above the waves.',
    build: (b) => b.straight(95).pad(0).cork(200, 12, 1).loop(29, 20).straight(38).right(150, 75, { rise: 32, bank: 70 }).straight(46, { open: true }).slalom(2, 55, 60).pad(0).straight(20).jump(125, { up: 10, dy: -22, land: 135 }).right(95, 70, { bank: 82 }).straight(42).close(80),
  },
  {
    id: 'spark-plug-alley', name: 'Spark Plug Alley', theme: 'workshop', laps: 3, ai: 1.0, stars: 5,
    blurb: 'Tight slalom with two blind leaps.',
    build: (b) => b.width(7).straight(90).pad(0).slalom(4, 70, 52).loop(28, 18).left(160, 65, { rise: 28, bank: 75 }).pad(0).straight(20).jump(95, { up: 10, land: 105 }).cork(180, 11, -1).left(115, 60, { bank: 60 }).pad(0).straight(20).jump(85, { up: 9, dy: -26, land: 130 }).close(68, { bumps: 2 }),
  },
  {
    id: 'lava-loopline', name: 'Lava Loopline', theme: 'volcano', laps: 3, ai: 1.02, stars: 5,
    blurb: 'Four loops, each one bigger.',
    build: (b) => b.straight(90).pad(0).loop(24, 20).loop(28, 22).loop(32, 24).straight(52).right(190, 75, { rise: 36, bank: 70 }).straight(36, { open: true }).pad(0).straight(20).jump(110, { up: 10, dy: -24, land: 140 }).slalom(2, 48, 62).pad(0).straight(42).loop(36, 24).straight(36).close(80),
  },
  {
    id: 'laser-maze', name: 'Laser Maze', theme: 'arcade', laps: 3, ai: 1.015, stars: 5,
    blurb: 'Wall to wall to wall.',
    build: (b) => b.width(7).straight(90).pad(0).right(160, 60, { bank: 80, rise: 22 }).left(55, 65, { bank: 80, rise: 14 }).pad(0).straight(20).jump(115, { up: 11, land: 110 }).right(120, 55, { bank: 70 }).slalom(4, 70, 54).cork(190, 11, 1).drop(22).pad(0).loop(30, 20).close(70, { bumps: 1 }),
  },
  {
    id: 'dark-side', name: 'Dark Side', theme: 'moon', laps: 2, ai: 1.015, stars: 5,
    blurb: 'The biggest loop, the longest jumps.',
    build: (b) => b.straight(80).pad(0).straight(20).jump(105, { up: 11, land: 130 }).loop(38, 24).left(255, 70, { rise: 40, bank: 70 }).cork(210, 13, 1).pad(0).straight(20).jump(110, { up: 11, dy: -34, land: 145 }).right(165, 70, { bank: 85 }).slalom(2, 75, 60).close(82, { bumps: 4 }),
  },
  {
    id: 'grand-mayhem', name: 'Grand Mayhem', theme: 'volcano', laps: 2, ai: 1.02, stars: 5,
    blurb: 'Every trick in the toy box, one last time.',
    build: (b) => b.straight(95).pad(0).straight(20).loop(30, 20).loop(38, 24).right(270, 60, { rise: 48, bank: 60 }).straight(30).cork(200, 12, 1).cork(200, 12, -1).pad(0).straight(20).jump(110, { up: 11, dy: -26, land: 140 }).left(205, 60, { bank: 85 }).slalom(4, 60, 58).pad(0).straight(20).jump(100, { up: 10, dy: -8, land: 110 }).close(80, { bumps: 3 }),
  },
];

/**
 * The stunt tracks, built around the parts that leave the ground: barrel rolls, cliffs, rings of fire. They open one after another,
 * apart from the thirty circuits, so the circuits keep their order. `tier` is the circuit whose rivals and tuning they borrow.
 */
export const STUNTS = [
  {
    id: 'barrel-of-fun', name: 'Barrel of Fun', theme: 'playroom', laps: 3, ai: 0.88, stars: 2, tier: 1,
    blurb: 'Your first barrel roll, then through the fire.',
    build: (b) => b.straight(105).pad(0).straight(30).twist(1, 1).straight(48).right(195, 75, { rise: 20 }).pad(0).straight(28).jump(58, { up: 8, land: 95, ring: true }).left(85, 75, { rise: 16 }).straight(40).cliff(-34)
      .pad(0).straight(60).twist(1, -1).straight(32).right(90, 70).close(80, { bumps: 2 }),
  },
  {
    id: 'ring-leader', name: 'Ring Leader', theme: 'workshop', laps: 3, ai: 0.92, stars: 2, tier: 5,
    blurb: 'Three rings of fire in a row. Mind the gloves.',
    build: (b) => b.straight(45).pad(0).straight(28).jump(56, { up: 8, land: 75, ring: true }).pad(0).jump(64, { up: 9, land: 75, ring: true }).pad(0).jump(72, { up: 10, land: 100, ring: true })
      .right(185, 65, { rise: 34, bank: 70 }).twist(2, 1).straight(32).cliff(-34).gloves(3, 1).tunnel((t) => t.pad(0).straight(70).pad(0).straight(60)).close(78),
  },
  {
    id: 'cliffhanger', name: 'Cliffhanger', theme: 'winter', laps: 3, ai: 0.95, stars: 3, tier: 9,
    blurb: 'Up two cliffs, then down in one go.',
    build: (b) => b.straight(85).pad(0).straight(20).cliff(32).straight(48).left(165, 75).pad(0).straight(42).cliff(50).straight(30).pad(0).straight(28).jump(80, { up: 9, land: 110, ring: true }).left(180, 75).straight(42).cliff(-80)
      .pad(0).straight(48).twist(1, -1).straight(38).close(80, { bumps: 1 }),
  },
  {
    id: 'topsy-turvy', name: 'Topsy Turvy', theme: 'kitchen', laps: 3, ai: 0.97, stars: 4, tier: 14,
    blurb: 'Upside down, back to front and off a cliff.',
    build: (b) => b.straight(90).pad(0).straight(30).ceiling(100, 1).straight(30).right(225, 65, { rise: 22 }).straight(44).halfLoop(true, 1).straight(34).pad(0).straight(28).jump(70, { up: 9, land: 110, ring: true }).right(185, 70)
      .straight(30).cliff(-70).pad(0).straight(40).twist(1, -1).straight(36).close(80),
  },
  {
    id: 'knockout-alley', name: 'Knockout Alley', theme: 'arcade', laps: 3, ai: 0.99, stars: 4, tier: 19,
    blurb: 'Duck the gloves, roll twice, duck again.',
    build: (b) => b.straight(75).tunnel((t) => t.pad(0).straight(60).pad(0).straight(60)).gloves(3, 1).right(200, 65, { bank: 80, rise: 30 }).twist(2, -1).pad(0).straight(28).jump(80, { up: 10, land: 110, ring: true })
      .left(120, 75, { bank: 80, rise: 16 }).straight(32).cliff(-42).gloves(3, -1).pad(0).cork(190, 12, 1).straight(18).close(74),
  },
  {
    id: 'inferno-drop', name: 'Inferno Drop', theme: 'volcano', laps: 3, ai: 1.01, stars: 5, tier: 26,
    blurb: 'Straight up, three rolls, two rings and a very long way down.',
    build: (b) => b.straight(70).pad(0).straight(20).cliff(70).straight(40).right(205, 65, { bank: 75 }).twist(3, 1).pad(0).straight(28).jump(85, { up: 11, land: 130, ring: true }).left(210, 65, { bank: 112 }).straight(30).cliff(-70)
      .pad(0).straight(30).loop(34, 24).pad(0).straight(28).jump(95, { up: 10, land: 115, ring: true }).right(155, 60).ceiling(80, -1).straight(28).close(78),
  },
];
/** Every built-in track. */
export const ALL_TRACKS = [...TRACKS, ...STUNTS];
/** The list a track belongs to, or null for a home-made one. */
export const groupOf = (id) => [TRACKS, STUNTS].find((l) => l.some((t) => t.id === id)) ?? null;
/** Where a track stands on the way from beginner to champion, counted in circuits. */
export const tierOf = (def) => def.tier ?? TRACKS.indexOf(def);

const cache = new Map(), own = new Map();
/** Makes a home-made track known to the game: `def` like the ones above, with the finished `track` in place of `build`. */
export function addTrack(def, track) { if (groupOf(def.id)) throw new Error('Taken: ' + def.id); own.set(def.id, def); cache.set(def.id, track); }
export const findTrack = (id) => TRACKS.find((t) => t.id === id) ?? STUNTS.find((t) => t.id === id) ?? own.get(id);
export function getTrack(id) {
  const def = findTrack(id);
  if (!def) throw new Error('Unknown track ' + id);
  if (!cache.has(id)) {
    const b = new TrackBuilder();
    def.build(b);
    cache.set(id, b.finish());
  }
  return { def, track: cache.get(id) };
}

/** Three circuits and one stunt track are open from the start; every new track you finish top-3 on opens the next one of its group. */
export const FREE_TRACKS = 3, FREE_STUNTS = 1;
export const unlockedCount = (podiums, list = TRACKS) => Math.min(list.length, (list === STUNTS ? FREE_STUNTS : FREE_TRACKS) + list.filter((t) => podiums[t.id]).length);
