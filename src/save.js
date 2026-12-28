import { TRACKS, STUNTS, groupOf, unlockedCount } from './sim/tracks.js';
import { defaultCar, fixLook, CHASSIS, UPGRADES, UPGRADE_COST, partPrice, chassis, prize, MAX_LEVEL, fromThree, FIRST_WIN, MEDALS, medalFor } from './data/garage.js';
import { dayNumber, dailyBonus } from './sim/daily.js';
import { CUPS, POINTS, cupTable, newCup, scoreCup } from './data/cups.js';
import { MAX_OWN, cleanOwn, encode } from './data/own.js';
import { cleanProgress } from './data/progress.js';
import REFS from './data/medals.json' with { type: 'json' };
const KEY = 'minicar-mayhem-v1', GHOST = 'minicar-ghost-';
const fresh = () => ({
  coins: 0, podiums: {}, best: {}, owned: CHASSIS.filter((c) => !c.price && !c.prize).map((c) => c.id), parts: [], cars: {}, tuned: {}, steps: MAX_LEVEL, current: 'bolt', last: TRACKS[0].id, perfect: 0, medalPaid: {}, daily: { key: null, place: null, won: null, streak: 0 }, cup: null, cups: {}, own: [], ownNext: 1,
  settings: { quality: 'auto', music: 0.5, sfx: 0.8, steer: 'stick', tilt: false, autoGas: matchMedia('(pointer: coarse)').matches, shake: true, duo: { car: 'comet', rivals: true } },
});
export class Save {
  constructor() {
    let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* storage blocked: play without saving */ }
    const f = fresh(); Object.assign(this, f, d, { settings: { ...f.settings, ...d.settings } });
    // upgrades used to belong to one car each; now they fit them all, so keep the best of every kind
    if (this.levels) { for (const l of Object.values(this.levels)) for (const u of UPGRADES) this.tuned[u.id] = Math.max(this.tuned[u.id] ?? 0, l[u.id] ?? 0); delete this.levels; }
    if ((d.tuned || d.levels) && !d.steps) this.tuned = Object.fromEntries(Object.entries(this.tuned).map(([k, n]) => [k, fromThree(n)]));
    this.own = (Array.isArray(this.own) ? this.own : []).filter((t) => /^own-\d+$/.test(t?.id)).map((t) => ({ id: t.id, ref: t.ref > 0 ? t.ref : null, ...cleanOwn(t) }));
    for (const id of Object.keys(this.cars)) this.cars[id] = fixLook({ ...defaultCar(id), ...this.cars[id] });
  }
  write() { try { localStorage.setItem(KEY, JSON.stringify({ ...this })); } catch { /* as above */ } }
  /** Everything back to the first day. How the device is set up stays. */
  reset() { const ids = [...TRACKS, ...STUNTS, ...this.own], f = fresh(); Object.assign(this, f, { settings: { ...this.settings, duo: f.settings.duo } }); this.write(); try { for (const t of ids) localStorage.removeItem(GHOST + t.id); } catch { /* as above */ } }
  /** Nothing earned or built yet. */
  get blank() { return !this.coins && !this.own.length && !Object.keys(this.podiums).length && !Object.keys(this.best).length; }
  /** Puts a progress from another device in place of this one. Settings belong to the device and stay. */
  adopt(d) { const c = cleanProgress(d); if (!c) return false;
    const gone = this.own.filter((t) => !c.own.some((n) => n.id === t.id && encode(n) === encode(t))); Object.assign(this, fresh(), c, { settings: this.settings }); this.write();
    try { for (const t of gone) localStorage.removeItem(GHOST + t.id); } catch { /* as above */ } return true; // a ghost must not drive on another track
  }
  look(id = this.current) { return { ...defaultCar(id), ...this.cars[id], chassis: id }; }
  setLook(patch) { this.cars[this.current] = { ...this.look(), ...patch }; this.write(); }
  lv() { return this.tuned; }
  /** How far the cars are tuned, all kinds together, from 0 to 10. */
  get tuning() { return UPGRADES.reduce((s, u) => s + (this.tuned[u.id] ?? 0), 0) / UPGRADES.length; }
  /** One step up for a price that grows with every step. */
  upgrade(kind) { const n = this.tuned[kind] ?? 0; if (n >= MAX_LEVEL || !this.pay(UPGRADE_COST[n])) return false; this.tuned[kind] = n + 1; this.write(); return true; }
  has(slot, id) { return !partPrice(slot, id) || this.parts.includes(`${slot}:${id}`); }
  /** Spends coins when there are enough. */
  pay(cost) { if (this.coins < cost) return false; this.coins -= cost; return true; }
  buyPart(slot, id) { if (this.has(slot, id) || !this.pay(partPrice(slot, id))) return false; this.parts.push(`${slot}:${id}`); this.write(); return true; }
  _own(id) { this.owned.push(id); for (const g of chassis(id).gift ?? []) if (!this.parts.includes(g)) this.parts.push(g); }
  /** Boss cars have no price: they can only be won. */
  buyCar(id) { const c = chassis(id); if (c.prize || this.owned.includes(id) || !this.pay(c.price)) return false; this._own(id); this.current = id; this.write(); return true; }
  /** How many circuits are open, and how many tracks of any group. */
  get unlocked() { return this.open(TRACKS); }
  open(list) { return unlockedCount(this.podiums, list); }
  /** The lap time that medals are measured against. */
  ref(trackId) { return REFS[trackId] ?? this.own.find((t) => t.id === trackId)?.ref ?? null; }
  medal(trackId) { const ref = this.ref(trackId); return ref ? medalFor(ref, this.best[trackId]) : 0; }
  /** Keeps a home-made track: a new one gets an id. New pieces make another road, so its lap times go. Returns null when the shelf is full. */
  keepOwn(t) {
    const c = cleanOwn(t), old = this.own.find((q) => q.id === t.id); if (!old && this.own.length >= MAX_OWN) return null;
    if (!old) { const n = { id: `own-${this.ownNext++}`, ref: null, ...c }; this.own.push(n); this.write(); return n; }
    if (JSON.stringify(old.pieces) !== JSON.stringify(c.pieces)) { old.ref = null; this._forget(old.id); } Object.assign(old, c); this.write(); return old;
  }
  /** Adds tracks from a file or a list of codes. What is on the shelf stays as it is. Returns how many were { added, same, left }. */
  addOwn(list) {
    const have = new Set(this.own.map(encode)), out = { added: 0, same: 0, left: 0 };
    for (const t of list) { const c = encode(t); if (have.has(c)) out.same++; else if (this.own.length >= MAX_OWN) out.left++; else { have.add(c); this.own.push({ id: `own-${this.ownNext++}`, ref: null, ...cleanOwn(t) }); out.added++; } }
    if (out.added) this.write(); return out;
  }
  dropOwn(id) { this.own = this.own.filter((t) => t.id !== id); this._forget(id); this.write(); }
  _forget(id) { delete this.best[id]; try { localStorage.removeItem(GHOST + id); } catch { /* as above */ } }
  /** Banks a race on a home-made track. It pays for the distance driven and never more than an easy track, so building coin machines is no use. */
  ownResult(track, length, place, best, coins) {
    const record = this._best(track.id, best), pay = Math.round((prize(place, 1) * 0.6 * Math.min(1, (length * track.laps) / 7500)) / 5) * 5; this.coins += pay + coins; this.write();
    return { record, prize: pay, bonus: 0, earned: pay + coins, medal: null, medalCoins: 0, opened: null };
  }
  _best(trackId, best) { const record = best != null && (!this.best[trackId] || best < this.best[trackId]); if (record) this.best[trackId] = best; return record; }
  /** Stores a best lap and pays for medals reached for the first time. */
  lap(trackId, best) {
    const record = this._best(trackId, best);
    const paid = this.medalPaid[trackId] ?? 0, now = this.medal(trackId), won = MEDALS.slice(paid, now), coins = won.reduce((s, m) => s + m[2], 0);
    if (won.length) this.medalPaid[trackId] = now; this.coins += coins; return { record, medal: won.at(-1)?.[0] ?? null, medalCoins: coins };
  }
  /** The ghost of the best lap lives in its own slot, so the save itself stays small. */
  ghost(trackId) { try { return JSON.parse(localStorage.getItem(GHOST + trackId)); } catch { return null; } }
  keepGhost(trackId, g) { const old = this.ghost(trackId); if (!g || (old && old.time <= g.time)) return false; try { localStorage.setItem(GHOST + trackId, JSON.stringify(g)); return true; } catch { return false; } }
  /** Banks a time trial. */
  trial(track, best) {
    if (track.own) { const was = this.medal(track.id), record = this._best(track.id, best), now = this.medal(track.id); this.write(); return { record, medal: now > was ? MEDALS[now - 1][0] : null, medalCoins: 0, earned: 0 }; }
    const out = this.lap(track.id, best); this.write(); return { ...out, earned: out.medalCoins };
  }
  /** Days in a row with a podium, as it stands on day `key`. A missed day starts again. */
  streak(key) { const { won, streak } = this.daily; return won && dayNumber(key) - dayNumber(won) <= 1 ? streak : 0; }
  /** Banks the race of the day. The first podium of the day pays the bonus; tracks and lap records are left alone. */
  dailyResult(d, place, coins) {
    const t = this.daily, first = place <= 3 && t.won !== d.key; if (t.key !== d.key) { t.key = d.key; t.place = null; }
    t.place = Math.min(place, t.place ?? 9); if (first) { t.streak = this.streak(d.key) + 1; t.won = d.key; }
    const pay = prize(place, d.track.stars), bonus = first ? dailyBonus(t.streak) : 0; this.coins += pay + bonus + coins; this.write(); return { prize: pay, bonus, earned: pay + bonus + coins, streak: this.streak(d.key), opened: null, record: false };
  }
  /** `cup` is the one being driven: { id, round, points, places, over? }. `cups` remembers what was won. */
  startCup(id) { this.cup = { ...newCup(id), places: [] }; this.write(); }
  /** Banks one race of the cup. `order` lists the names, best first. The duel comes after the last race and may be driven again until it is won. */
  cupResult(cup, track, order, place, best, coins) {
    const lap = this.lap(track.id, best), pay = prize(place, track.stars), was = this.cups[cup.id] ?? {}, out = { ...lap, prize: pay, bonus: 0, car: null }; let state = this.cup;
    if (state.round >= cup.tracks.length) {
      if (out.won = place === 1) { if (!this.owned.includes(cup.boss.car)) { this._own(cup.boss.car); out.car = cup.boss.car; } else out.bonus = 100; out.opened = was.boss ? null : CUPS[CUPS.indexOf(cup) + 1] ?? null; this.cups[cup.id] = { ...was, boss: true }; this.cup = null; }
    } else {
      state = this.cup = { ...scoreCup(state, order), places: [...state.places, place] }; out.points = POINTS[place - 1] ?? 0; out.standing = cupTable(state).findIndex((q) => q.me) + 1;
      if (state.round === cup.tracks.length) { if (out.standing <= 3) { out.bonus = Math.round(cup.coins[out.standing - 1] * (was.paid ? 0.4 : 1)); this.cups[cup.id] = { ...was, paid: true }; } else state.over = true; }
    }
    out.earned = pay + coins + out.bonus + lap.medalCoins; this.coins += pay + coins + out.bonus; this.write(); return out;
  }
  /** Banks a result: prize for the place, first win on a track, plus coins and drift money from the race. */
  result(track, place, best, coins) {
    const { id: trackId, stars } = track, list = groupOf(trackId), before = this.open(list), lap = this.lap(trackId, best);
    const bonus = place === 1 && this.podiums[trackId] !== 1 ? FIRST_WIN : 0;
    if (place <= 3) this.podiums[trackId] = Math.min(place, this.podiums[trackId] ?? 9);
    const pay = prize(place, stars), earned = pay + bonus + coins;
    this.coins += earned; this.write();
    return { ...lap, prize: pay, bonus, earned: earned + lap.medalCoins, opened: this.open(list) > before ? list[this.open(list) - 1] : null };
  }
}
export const save = new Save();
