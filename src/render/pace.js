/**
 * Keeps the picture smooth: it watches how evenly frames arrive and picks how finely the 3D picture is drawn (1 = all of it).
 * A phone that gets warm slows down by a third, so this is checked all the time. Knows nothing about drawing, so it can be tested alone.
 */
export const SCALES = [1, 0.9, 0.8, 0.72, 0.64, 0.57];
const RATES = [60, 72, 90, 120, 144, 165, 240], WINDOW = 1;

export class Pace {
  constructor() { this.tick = 0; this.reset(); }
  /** Forget what was measured, not how fast the screen is. `keep` stays at the resolution found so far. */
  reset(keep = false) { if (!keep) this.i = 0; this.n = 0; this.late = 0; this.t = 0; this.good = 0; this.hold = 6; this.rose = 0; this.falls = []; this.stuck = 0; this.gaps = []; }
  get scale() { return SCALES[this.i]; }
  /** The time between two pictures on this screen, from the shortest gaps seen: menus are light enough to reach it. */
  _screen(dt) {
    this.gaps.push(dt); if (this.gaps.length < 60) return; const q = this.gaps.sort((a, b) => a - b)[6]; this.gaps = [];
    const hz = RATES.reduce((a, b) => (Math.abs(1 / b - q) < Math.abs(1 / a - q) ? b : a)), t = 1 / hz; if (!this.tick || t < this.tick * 0.95) this.tick = t;
  }
  /** One frame took `dt` seconds. Returns true when the resolution should change. */
  frame(dt) {
    if (!(dt > 0) || dt > 0.09) return false; // a hidden page or a loading screen
    this._screen(dt); if (!this.tick) return false; this.n++; this.t += dt; this.stuck = Math.max(0, this.stuck - dt); if (this.rose > 0) this.rose -= dt; if (dt > this.tick * 1.5) this.late++;
    if (this.t < WINDOW) return false; const late = this.late / this.n, fps = this.n / this.t, was = this.i; this.n = this.late = this.t = 0;
    if (late > 0.1) {
      this.good = 0; if (this.rose > 0) { this.hold = Math.min(120, this.hold * 2); this.rose = 0; } // going up was too much: wait longer before the next try
      if (this.stuck > 0) return false; this.falls.push(fps); const f = this.falls;
      if (f.length > 2 && fps < f[f.length - 3] * 1.04) { this.i = Math.max(0, this.i - 2); this.falls = []; this.stuck = 25; } // two steps down changed nothing, so it is not the resolution
      else if (this.i < SCALES.length - 1) this.i++;
    } else { this.falls = []; this.good = late < 0.03 ? this.good + 1 : 0; if (this.good >= this.hold && this.i > 0) { this.i--; this.good = 0; this.rose = 4; } }
    return this.i !== was;
  }
}
