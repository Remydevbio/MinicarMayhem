/**
 * Two steering buttons that share one zone, so a thumb can slide across without lifting. The split sits in the gap between
 * them. It leans left because a flat thumb touches the glass closer to the palm, and it has slack around it so a rolling
 * thumb keeps its direction. The most recent finger down wins; lifting it hands back to the other.
 * `split` and `span` are where the buttons are, in pixels; `value` is -1 (left) to 1 (right), a little less near the split.
 */
export class Pair {
  constructor() { this.split = 0; this.span = 60; this.fingers = new Map(); }
  get held() { return this.fingers.size > 0; }
  get value() { return [...this.fingers.values()].at(-1) ?? 0; }
  /** The two boxes on the screen: { left, right, width }. */
  over(a, b) { this.split = (a.right + b.left) / 2 - 8; this.span = b.width * 0.55; }
  down(id, x, y, wide = 0) { this.fingers.delete(id); this._put(id, x, wide); return true; }
  move(id, x, y, wide = 0) { if (!this.fingers.has(id)) return false; this._put(id, x, wide); return true; }
  up(id) { if (id === undefined) { this.fingers.clear(); return true; } return this.fingers.delete(id); }
  _put(id, x, wide) {
    const was = this.fingers.get(id) ?? 0, split = this.split - Math.min(8, Math.max(0, wide - 24) * 0.2), slack = was > 0 ? -18 : was < 0 ? 10 : 0;
    this.fingers.set(id, (x - split - slack < 0 ? -1 : 1) * (0.65 + 0.35 * Math.min(1, Math.abs(x - split) / this.span)));
  }
}
