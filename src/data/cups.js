import { TRACKS } from '../sim/tracks.js';
import { makeRivals } from '../sim/roster.js';
import { MAX_LEVEL, defaultCar, evenLevels } from './garage.js';

/** Points for a finish. Four races, then the best three may challenge the boss one on one; beating the boss wins the boss's car. */
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const CUPS = [
  { id: 'breakfast', name: 'Breakfast Cup', color: '#d5202c', tracks: ['bedroom-blitz', 'garden-gale', 'frosty-flyer', 'sandcastle-sprint'], final: 'breakfast-rush', coins: [250, 150, 100],
    boss: { name: 'Chef Crumb', car: 'toastmaster', intro: 'Order up! One slice of you, well done.', win: 'You burnt me. Take the keys, I need butter.', lose: 'Still raw in the middle. Come back later.' } },
  { id: 'snowdrift', name: 'Snowdrift Cup', color: '#1f8a4c', tracks: ['toybox-tornado', 'bolt-bucket', 'rosebud-rally', 'hedge-hopper'], final: 'snowball-express', coins: [320, 200, 130],
    boss: { name: 'Nana Frost', car: 'sleigher', intro: 'Bundle up, dear. I was racing before your wheels were round.', win: 'Well, well. Mind the presents when you corner.', lose: 'Have a biscuit and try again, dear.' } },
  { id: 'shark', name: 'Shark Cup', color: '#0f8fa6', tracks: ['pancake-panic', 'pillow-fort', 'sink-or-swerve', 'magma-dash'], final: 'riptide-run', coins: [400, 250, 160],
    boss: { name: 'Captain Chomp', car: 'chomper', intro: 'I can smell your exhaust from here.', win: 'Blub. She pulls to the left when she is hungry.', lose: 'Snack time is over.' } },
  { id: 'orbit', name: 'Orbit Cup', color: '#7a3fd0', tracks: ['monkey-wrench', 'tidal-twist', 'pixel-panic', 'thorn-twister'], final: 'crater-cruise', coins: [480, 300, 190],
    boss: { name: 'Zorb', car: 'saucer', intro: 'Your planet has very short straights.', win: 'Impossible. My ship has never been overtaken by a toy.', lose: 'We come in first.' } },
  { id: 'arcade', name: 'High Score Cup', color: '#e0258a', tracks: ['boil-over', 'avalanche', 'kraken-coast', 'spark-plug-alley'], final: 'neon-nightmare', coins: [560, 350, 220],
    boss: { name: 'Glitch', car: 'bit', intro: 'Insert coin. Lose anyway.', win: 'ERROR. PLAYER TWO WINS. SAVE FILE TRANSFERRED.', lose: 'Continue? 9... 8... 7...' } },
  { id: 'mayhem', name: 'Mayhem Cup', color: '#c23a12', tracks: ['moonshot', 'lava-loopline', 'laser-maze', 'dark-side'], final: 'grand-mayhem', coins: [700, 450, 280],
    boss: { name: 'Ember', car: 'drake', intro: 'Everyone who sat where you sit has melted.', win: 'A new keeper of the flame. Do not feed it petrol.', lose: 'Crispy.' } },
];
export const cupById = (id) => CUPS.find((c) => c.id === id);
/** The first cup is always open; each boss you beat opens the next. */
export const cupOpen = (i, won = {}) => i === 0 || !!won[CUPS[i - 1].id]?.boss;
export const newCup = (id) => ({ id, round: 0, points: {} });

// how good each boss drives (share of the track's own pace) and how far the car is tuned; the duel is a little harder than the cup
const PACE = [[1.06, 2], [0.975, 3], [0.985, 5], [0.99, 6], [0.99, 8], [0.95, 8]];
const bossEntrant = (cup, k, ai, duel, mine) => ({ id: 'boss', name: cup.boss.name, kind: 'ai', boss: true, launch: duel ? 2 : 1, skill: ai * PACE[k][0] * (duel ? 1.01 : 1), look: { ...defaultCar(cup.boss.car) }, levels: evenLevels(Math.min(MAX_LEVEL, Math.round(PACE[k][1] + 0.5 * Math.max(0, mine - PACE[k][1])))) });
/** Who lines up: the same six rivals and the boss for the whole cup, then only the boss for the final. `mine` is how far the player's car is tuned. */
export function cupField(cup, round, mine = 0) {
  const k = CUPS.indexOf(cup), duel = round >= cup.tracks.length, trackId = duel ? cup.final : cup.tracks[round], def = TRACKS.find((t) => t.id === trackId);
  const boss = bossEntrant(cup, k, def.ai, duel, mine); if (duel) return { trackId, rivals: [boss], duel };
  return { trackId, duel, rivals: [boss, ...makeRivals({ id: 'cup-' + cup.id, ai: def.ai }, k * 4, 6, mine)] };
}
/** Adds a race to the standings; `order` is a list of names, best first. */
export function scoreCup(state, order) { const points = { ...state.points }; order.forEach((n, i) => { points[n] = (points[n] ?? 0) + (POINTS[i] ?? 0); }); return { ...state, points, round: state.round + 1 }; }
/** Standings, best first. The player wins ties. */
export const cupTable = (state, me = 'You') => Object.entries(state.points).map(([name, pts]) => ({ name, pts, me: name === me })).sort((a, b) => b.pts - a.pts || b.me - a.me || (a.name < b.name ? -1 : 1));
