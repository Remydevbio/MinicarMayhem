const DEAD = 4, EDGE = 5, CURVE = 1.25;

/**
 * A steering stick that is born under the thumb. The further the thumb slides, the more it steers. Past the end of its travel
 * the stick comes along, so turning the other way starts at once and never needs a trip back to the middle.
 * Plain numbers in, plain numbers out: x and y in pixels, `value` from -1 (left) to 1 (right).
 */
export class Stick {
  constructor(reach = 54) { this.reach = reach; this.id = null; this.x = this.y = this.tx = this.ty = this.value = 0; }
  get held() { return this.id !== null; }
  /** A second finger does not take the stick away from the first. */
  down(id, x, y) { if (this.held) return false; this.id = id; this.x = this.tx = x; this.y = this.ty = y; this.value = 0; return true; }
  /** How far the thumb can go to the left before it runs out of screen: close to the edge a short way is enough. */
  get left() { return Math.min(this.reach, Math.max(22, this.x - EDGE)); }
  move(id, x, y) {
    if (id !== this.id) return false; this.tx = x; this.ty = y; const { reach } = this;
    if (x - this.x > reach) this.x = x - reach; else if (this.x - x > reach) this.x = x + reach; if (Math.abs(y - this.y) > reach) this.y = y - Math.sign(y - this.y) * reach;
    const d = x - this.x, a = Math.min(1, Math.max(0, (Math.abs(d) - DEAD) / ((d < 0 ? this.left : reach) - DEAD))); this.value = Math.sign(d) * a ** CURVE || 0; return true;
  }
  up(id) { if (id !== undefined && id !== this.id) return false; this.id = null; this.value = 0; return true; }
}
