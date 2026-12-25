import { Ghost, referenceLap } from '../sim/ghost.js';
import { MEDALS, medalFor, medalTimes } from '../data/garage.js';
import { GhostCar } from '../render/ghostCar.js';
import { fmt } from '../ui/hud.js';

/** Time trial: your best lap and the next medal drive along as ghosts, and the gap to both is on screen. */
export class Trial {
  /** cfg: { best, ref, own } with the best lap so far, the track's reference lap time and the stored ghost, if any. */
  constructor(view, cfg) {
    this.view = view; Object.assign(this, cfg); const { race, me, scene } = view, look = race.entrants[me].look; this.L = race.track.length; this.gold = referenceLap(race.def.id);
    this.mine = new GhostCar(scene, this.own?.look ?? look, '#ffffff'); this.medal = new GhostCar(scene, this.gold.look, '#ffffff'); this._aim(); if (this.own) this._mine(Ghost.from(this.own, this.L));
  }
  get cars() { return [this.mine, this.medal].filter((g) => g.ghost); }
  _mine(g) { this.mine.set(g, `You ${fmt(g.time)}`, '#7fe3ff'); }
  /** Puts the next medal to win on the road. */
  _aim() { const n = medalFor(this.ref, this.best), m = MEDALS[n]; this.won = n; if (!m) { this.medal.ghost = null; return this.medal.show(false); } const t = medalTimes(this.ref)[n]; this.medal.set(this.gold.scaled(t), `${m[0]} ${fmt(t)}`, m[3]); }
  /** Called when a lap is done; returns what to announce. */
  lap(time) {
    const first = this.best == null, better = first || time < this.best; if (!better) return { text: fmt(time), tone: '' };
    this.best = time; const was = this.won, b = this.view.rec.best; if (b) this._mine(new Ghost({ ...b, look: this.view.race.entrants[this.view.me].look }, this.L)); this._aim();
    return this.won > was ? { text: `${MEDALS[this.won - 1][0]} medal!`, tone: 'hot', medal: true } : { text: `${fmt(time)} Best lap!`, tone: 'hot' };
  }
  update(dt, alpha) {
    const { view } = this, { race } = view, e = race.entrants[view.me], on = e.lap > 0 && e.finish === null, t = on ? race.time - e.lapStart + (alpha - 1) / 120 : 0, p = view.cars[view.me].p;
    for (const g of this.cars) if (e.finish === null) g.update(dt, t, p); else g.show(false);
    view.hud.splits(this.cars.map((g) => ({ name: g.label.split(' ')[0], color: g.color, gap: on && t > 0.4 ? t - g.ghost.timeAt(e.progress - (e.lap - 1) * this.L) : null })));
  }
  dispose() { this.mine.dispose(); this.medal.dispose(); }
}
