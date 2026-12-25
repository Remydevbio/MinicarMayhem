import { PIECES, clean } from '../sim/kit.js';
import { THEMES } from './themes.js';

/** Home-made tracks as data: { id, name, theme, laps, pieces }. Nothing here knows about screens or storage. */
export const WORLDS = Object.keys(THEMES), MAX_LAPS = 5, NAME_MAX = 20, MAX_OWN = 40;
const A = ['Wobbly', 'Turbo', 'Loopy', 'Soggy', 'Mighty', 'Crooked', 'Sneaky', 'Sizzling', 'Dizzy', 'Bouncy', 'Grumpy', 'Rusty', 'Fuzzy', 'Zippy', 'Cosmic', 'Greasy'], B = ['Waffle', 'Noodle', 'Pickle', 'Pretzel', 'Button', 'Marble', 'Sock', 'Teapot', 'Biscuit', 'Muffin', 'Spanner', 'Rocket', 'Banana', 'Pancake', 'Doughnut', 'Yo-yo'];
export const randomName = (r = Math.random) => `${A[Math.floor(r() * A.length)]} ${B[Math.floor(r() * B.length)]}`;
/** One line, no control characters or markup, not too long. */
export const cleanName = (s) => [...String(s ?? '').replace(/[\p{C}<>&"'`\\]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
const whole = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d);
/** Whatever was stored or received, made safe to use. */
export const cleanOwn = (t) => ({ name: cleanName(t?.name) || 'My track', theme: WORLDS.includes(t?.theme) ? t.theme : WORLDS[0], laps: whole(t?.laps, 1, MAX_LAPS, 3), pieces: clean(t?.pieces) });

/**
 * Share codes: MM1/<world><laps>/<pieces>/<name>/<check>, for example MM1/03/T1110O11J11/Wobbly+Waffle/k7.
 * A piece is its letter and one digit per option. The check catches typing mistakes, it is not a secret.
 */
const check = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) % 1296; return h.toString(36).padStart(2, '0'); };
export function encode(t) {
  const c = cleanOwn(t), s = `MM1/${WORLDS.indexOf(c.theme).toString(36)}${c.laps}/${c.pieces.map((p) => p.join('')).join('')}/${encodeURIComponent(c.name).replace(/%20/g, '+')}`; return `${s}/${check(s)}`;
}
const CODE = /MM1\/([0-9a-z])([0-9])\/([A-Z0-9]{0,400})\/([^/\s]{0,200})\/([0-9a-z]{2})/;
/** Finds a code anywhere in the text. Returns the track, or null when there is none or it has a mistake in it. */
export function decode(text) {
  const m = CODE.exec(String(text ?? '')); if (!m) return null;
  const [all, world, laps, list, name, sum] = m; if (check(all.slice(0, -3)) !== sum) return null;
  const pieces = []; let rest = list; while (rest) { const k = rest[0], n = Object.hasOwn(PIECES, k) ? PIECES[k].opts.length : -1, d = rest.slice(1, 1 + n); if (n < 0 || d.length < n || !/^\d*$/.test(d)) return null; pieces.push([k, ...[...d].map(Number)]); rest = rest.slice(1 + n); }
  let label; try { label = decodeURIComponent(name.replace(/\+/g, ' ')); } catch { return null; }
  return cleanOwn({ name: label, theme: WORLDS[parseInt(world, 36)], laps: +laps, pieces });
}
/** Every track in a text with any number of codes: { tracks, bad }, where `bad` counts the codes that do not work. */
export function decodeAll(text) {
  const tracks = [], seen = new Set(); let bad = 0;
  for (const part of String(text ?? '').slice(0, 200000).split(/(?=MM1\/)/)) { if (!part.startsWith('MM1/')) continue; const t = decode(part); if (!t) { bad++; continue; } const c = encode(t); if (!seen.has(c)) { seen.add(c); tracks.push(t); } }
  return { tracks, bad };
}
/** The file with a whole shelf: made to be read by people, too. Loading it only looks at the codes. */
export const shelfFile = (list) => `Minicar Mayhem: my tracks\nTo get them back: My tracks, Save or load, Load a file. Or paste any code under "Enter a code".\n\n${list.map((t) => `${t.name} (${THEMES[t.theme].label}, ${t.laps} lap${t.laps > 1 ? 's' : ''})\n${encode(t)}\n`).join('\n')}`;
