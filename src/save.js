import { TRACKS, unlockedCount } from './sim/tracks.js';
import { defaultCar, fixLook, CHASSIS, UPGRADES, partPrice, chassis, prize, FIRST_WIN } from './data/garage.js';
const KEY = 'minicar-mayhem-v1';
const fresh = () => ({
  coins: 0, podiums: {}, best: {}, owned: CHASSIS.filter((c) => !c.price).map((c) => c.id), parts: [], cars: {}, tuned: {}, current: 'bolt', last: TRACKS[0].id, perfect: 0,
  settings: { quality: 'auto', music: 0.5, sfx: 0.8, tilt: false, autoGas: matchMedia('(pointer: coarse)').matches, shake: true },
});
export class Save {
  constructor() {
    let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { /* storage blocked: play without saving */ }
    const f = fresh(); Object.assign(this, f, d, { settings: { ...f.settings, ...d.settings } });
    // upgrades used to belong to one car each; now they fit them all, so keep the best of every kind
    if (this.levels) { for (const l of Object.values(this.levels)) for (const u of UPGRADES) this.tuned[u.id] = Math.max(this.tuned[u.id] ?? 0, l[u.id] ?? 0); delete this.levels; }
    for (const id of Object.keys(this.cars)) this.cars[id] = fixLook({ ...defaultCar(id), ...this.cars[id] });
  }
  write() { try { localStorage.setItem(KEY, JSON.stringify({ ...this })); } catch { /* as above */ } }
  reset() { Object.assign(this, fresh()); this.write(); }
  look(id = this.current) { return { ...defaultCar(id), ...this.cars[id], chassis: id }; }
  setLook(patch) { this.cars[this.current] = { ...this.look(), ...patch }; this.write(); }
  lv() { return this.tuned; }
  has(slot, id) { return !partPrice(slot, id) || this.parts.includes(`${slot}:${id}`); }
  /** Spends coins when there are enough. */
  pay(cost) { if (this.coins < cost) return false; this.coins -= cost; return true; }
  buyPart(slot, id) { if (this.has(slot, id) || !this.pay(partPrice(slot, id))) return false; this.parts.push(`${slot}:${id}`); this.write(); return true; }
  buyCar(id) { const c = chassis(id); if (this.owned.includes(id) || !this.pay(c.price)) return false; this.owned.push(id); for (const g of c.gift ?? []) if (!this.parts.includes(g)) this.parts.push(g); this.current = id; this.write(); return true; }
  get unlocked() { return unlockedCount(this.podiums); }
  /** Banks a result: prize for the place, first win on a track, plus coins and drift money from the race. */
  result(track, place, best, coins) {
    const { id: trackId, stars } = track, before = this.unlocked, record = best != null && (!this.best[trackId] || best < this.best[trackId]);
    if (record) this.best[trackId] = best;
    const bonus = place === 1 && this.podiums[trackId] !== 1 ? FIRST_WIN : 0;
    if (place <= 3) this.podiums[trackId] = Math.min(place, this.podiums[trackId] ?? 9);
    const pay = prize(place, stars), earned = pay + bonus + coins;
    this.coins += earned; this.write();
    return { record, prize: pay, bonus, earned, opened: this.unlocked > before ? TRACKS[this.unlocked - 1] : null };
  }
}
export const save = new Save();
