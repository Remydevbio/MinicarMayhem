import { TRACKS } from './tracks.js';
import { THEMES } from '../data/themes.js';
import { CHASSIS, MAX_LEVEL, defaultCar, evenLevels } from '../data/garage.js';
import { makeRivals } from './roster.js';
import { rng, hash } from './rng.js';

export const TWISTS = {
  coins: { name: 'Coin rush', blurb: 'Three times the coins on the road.' },
  boost: { name: 'Endless boost', blurb: 'The boost bar fills up by itself.' },
  loaner: { name: 'Loaner cars', blurb: 'Everyone drives the same car, fully tuned.' },
  dark: { name: 'Lights out', blurb: 'Someone hit the switch. Headlights on.' },
  wild: { name: 'Wild room', blurb: 'The room joins in from the first lap.' },
};
const two = (n) => String(n).padStart(2, '0');
/** The player's own calendar day. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const dayNumber = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };

/** One race a day, the same for everybody. Every twist comes round within five days and every track within thirty. */
export function daily(key) {
  const n = dayNumber(key), r = rng(hash('daily' + key)), names = Object.keys(TWISTS), block = Math.floor(n / names.length), mix = rng(hash('mix' + block)), order = names.map((k) => [mix(), k]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  const trackOf = (k) => TRACKS[(k * 7) % TRACKS.length], night = (k) => !!THEMES[trackOf(block * names.length + k).theme].night, at = order.indexOf('dark');
  if (night(at)) { const to = order.findIndex((_, k) => !night(k)); if (to >= 0) [order[at], order[to]] = [order[to], order[at]]; } // no switch to hit in a room that is dark anyway
  const track = trackOf(n), twist = order[n % names.length];
  const cars = CHASSIS.filter((c) => c.price > 0);
  return { key, trackId: track.id, track, twist, ...TWISTS[twist], seed: Math.floor(r() * 1e9), loaner: twist === 'loaner' ? cars[Math.floor(r() * cars.length)].id : null };
}
/** Coins for the first podium of the day, more when you come back day after day. */
export const dailyBonus = (streak) => 120 + 20 * Math.min(5, Math.max(0, streak - 1));

const FULL = evenLevels(MAX_LEVEL);
/** Seven rivals. Track, twist and field are the same for everyone, their pace follows how far you have come (`open` tracks, `mine` tuning). */
export function dailyRivals(d, open, mine = 0) {
  const i = Math.min(TRACKS.indexOf(d.track), Math.max(0, open - 1)), list = makeRivals({ ...d.track, id: 'daily' + d.key, ai: Math.min(d.track.ai, TRACKS[i].ai) }, i, 7, mine);
  return d.loaner ? list.map((e) => ({ ...e, levels: FULL, look: { ...defaultCar(d.loaner), paint: e.look.paint, accent: e.look.accent, number: e.look.number } })) : list;
}
/** What you drive today: your own car, or the loaner in your paint. */
export const dailyCar = (d, look, levels) => (d.loaner ? { look: { ...defaultCar(d.loaner), paint: look.paint, accent: look.accent, number: look.number }, levels: FULL } : { look, levels });
