import { ALL_TRACKS } from '../sim/tracks.js';
import { CHASSIS, SLOTS, MAX_LEVEL, UPGRADES, defaultCar, fixLook, fromThree } from './garage.js';
import { CUPS } from './cups.js';
import { MAX_OWN, cleanName, cleanOwn } from './own.js';

/**
 * Progress as one line of text, to carry it into the installed game (which has a store of its own) or to another device.
 * Anybody can hand anybody a code, so everything that comes in is checked against what the game knows.
 */
const whole = (v, a, b, d = null) => (Number.isInteger(v) && v >= a && v <= b ? v : d), time = (v) => (typeof v === 'number' && v > 3 && v < 3600 ? v : null), day = (v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : null), hex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const map = (o, ok, val) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k]) => ok(k)).map(([k, v]) => [k, val(v, k)]).filter(([, v]) => v !== null));
const CARS = new Set(CHASSIS.map((c) => c.id)), FREE = CHASSIS.filter((c) => !c.price && !c.prize).map((c) => c.id), PARTS = new Set(Object.entries(SLOTS).flatMap(([s, l]) => l.map(([id]) => `${s}:${id}`)));
function cleanLook(v, id) {
  const base = defaultCar(id), o = fixLook({ ...base, ...(v && typeof v === 'object' ? v : {}) }), out = {};
  for (const k of Object.keys(base)) { const x = o[k], b = base[k]; out[k] = k in SLOTS ? x : k === 'number' ? whole(x, 0, 99, b) : typeof b === 'number' ? (typeof x === 'number' && x >= 0 && x <= 1 ? x : b) : hex(x) || (k === 'glow' && x === '') ? x : b; }
  out.chassis = id; return out;
}
export function cleanProgress(d) {
  if (!d || typeof d !== 'object') return null;
  const own = (Array.isArray(d.own) ? d.own : []).filter((t) => /^own-\d{1,6}$/.test(t?.id)).slice(0, MAX_OWN).map((t) => ({ id: t.id, ref: time(t.ref), ...cleanOwn(t) })), known = new Set([...ALL_TRACKS, ...own].map((t) => t.id)), on = (k) => known.has(k);
  const owned = [...new Set([...FREE, ...(Array.isArray(d.owned) ? d.owned : []).filter((c) => CARS.has(c))])], cup = CUPS.find((c) => c.id === d.cup?.id), n = d.cup ?? {};
  return {
    coins: whole(d.coins, 0, 9999999, 0), podiums: map(d.podiums, on, (v) => whole(v, 1, 3)), best: map(d.best, on, time), medalPaid: map(d.medalPaid, on, (v) => whole(v, 0, 3)), last: on(d.last) ? d.last : ALL_TRACKS[0].id,
    owned, current: owned.includes(d.current) ? d.current : FREE[0], parts: [...new Set((Array.isArray(d.parts) ? d.parts : []).filter((p) => PARTS.has(p)))], cars: map(d.cars, (k) => CARS.has(k), cleanLook), tuned: map(d.tuned, (k) => UPGRADES.some((u) => u.id === k), (v) => (d.steps === MAX_LEVEL ? whole(v, 0, MAX_LEVEL) : whole(v, 0, 3) === null ? null : fromThree(v))), steps: MAX_LEVEL,
    perfect: whole(d.perfect, 0, 9999, 0), daily: { key: day(d.daily?.key), place: whole(d.daily?.place, 1, 8), won: day(d.daily?.won), streak: whole(d.daily?.streak, 0, 9999, 0) },
    cup: cup && Array.isArray(n.places) ? { id: cup.id, round: whole(n.round, 0, cup.tracks.length, 0), points: map(Object.fromEntries(Object.entries(n.points ?? {}).slice(0, 12).map(([k, v]) => [cleanName(k), v])), Boolean, (v) => whole(v, 0, 99)), places: n.places.map((p) => whole(p, 1, 8)).filter(Boolean).slice(0, 8), ...(n.over === true ? { over: true } : {}) } : null,
    cups: map(d.cups, (k) => CUPS.some((c) => c.id === k), (v) => ({ ...(v?.paid === true ? { paid: true } : {}), ...(v?.boss === true ? { boss: true } : {}) })), own, ownNext: Math.max(1, whole(d.ownNext, 1, 999999, 1), ...own.map((t) => +t.id.slice(4) + 1)),
  };
}
const sum = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 60466176; return h.toString(36).padStart(5, '0'); }; // catches a code that was cut short, it is not a secret
const CODE = /MMP1\.([\w-]{8,})\.([0-9a-z]{5})(?![\w-])/;
export function packProgress(save) {
  const s = JSON.stringify(cleanProgress(save)), b = btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return `MMP1.${b}.${sum(b)}`;
}
/** Finds a progress code in a text. Returns what is in it, or null when there is none or part of it is missing. */
export function unpackProgress(text) {
  const s = String(text ?? '').slice(0, 400000), m = CODE.exec(s) ?? CODE.exec(s.replace(/\s+/g, '')); if (!m || sum(m[1]) !== m[2]) return null; // some apps break long lines
  try { return cleanProgress(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))))); } catch { return null; }
}
/** A progress in a few words. */
export function describe(p) { const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`, l = [n(p.coins, 'coin'), n(p.owned.length, 'car'), n(Object.keys(p.podiums).length, 'podium')]; if (p.own.length) l.push(`${n(p.own.length, 'track')} of your own`); return `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`; }
