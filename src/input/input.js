import { save } from '../save.js';
import { isTouch } from '../render/engine.js';
const dead = (x, d = 0.14) => (Math.abs(x) < d ? 0 : (x - Math.sign(x) * d) / (1 - d));
const NAV = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'back' };

/** Merges keyboard, gamepad, touch and tilt into the sim's input struct, and emits menu navigation. */
export class Input {
  constructor() {
    this.keys = new Set(); this.touch = { left: 0, right: 0, brake: 0, drift: 0, boost: 0 }; this.pad = null; this.prev = []; this.tilt = 0; this.onnav = null; this.onpress = null; this.source = isTouch ? 'touch' : 'keys'; this.repeat = 0;
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      this.source = 'keys';
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) { const p = { KeyC: 'camera', KeyR: 'respawn', Escape: 'pause', KeyP: 'pause' }[e.code]; if (p && this.onpress?.(p)) return; }
      if (NAV[e.code] && this.onnav?.(NAV[e.code])) e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); for (const k in this.touch) this.touch[k] = 0; });
    addEventListener('gamepadconnected', () => { this.source = 'pad'; });
    addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; const a = screen.orientation?.angle ?? window.orientation ?? 90; this.tilt = (a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : e.gamma) / 24; });
  }
  /** Fingers on the page only ever play: no zooming, and no page left half scrolled when a keyboard closes. */
  hold() { for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false }); addEventListener('focusout', () => setTimeout(() => scrollTo(0, 0), 60)); }
  async enableTilt() { try { if (DeviceOrientationEvent.requestPermission) return (await DeviceOrientationEvent.requestPermission()) === 'granted'; return true; } catch { return false; } }
  bindTouch(root) {
    const on = (el) => {
      const k = el.dataset.touch, set = (v) => (e) => { e.preventDefault(); this.source = 'touch'; this.touch[k] = v; el.classList.toggle('on', !!v); if (v) { el.setPointerCapture?.(e.pointerId); navigator.vibrate?.(8); } };
      el.addEventListener('pointerdown', set(1)); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, set(0)); el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    root.querySelectorAll('[data-touch]').forEach(on);
    // One zone steers both ways, so a thumb can slide across without lifting. The split sits in the gap between the two
    // drawn buttons. It leans left because a flat thumb's contact patch is centred towards the palm, and it has slack
    // around it so a rolling thumb keeps its direction. The most recent finger down wins; lifting it hands back to the other.
    const zone = root.querySelector('[data-steer]'), [l, r] = zone.children, held = new Map();
    const place = (e) => {
      const a = l.getBoundingClientRect(), b = r.getBoundingClientRect(), was = held.get(e.pointerId)?.dir ?? 0, fat = Math.min(8, Math.max(0, (e.width || 0) - 24) * 0.2);
      const split = (a.right + b.left) / 2 - 8 - fat, slack = was > 0 ? -18 : was < 0 ? 10 : 0, off = e.clientX - split - slack;
      const dir = off < 0 ? -1 : 1; held.set(e.pointerId, { dir, power: 0.65 + 0.35 * Math.min(1, Math.abs(e.clientX - split) / (b.width * 0.55)) });
    };
    const apply = () => { const t = [...held.values()].at(-1), d = t?.dir ?? 0; this.touch.left = d < 0 ? t.power : 0; this.touch.right = d > 0 ? t.power : 0; l.classList.toggle('on', d < 0); r.classList.toggle('on', d > 0); };
    zone.addEventListener('pointerdown', (e) => { e.preventDefault(); zone.setPointerCapture?.(e.pointerId); this.source = 'touch'; held.delete(e.pointerId); place(e); apply(); });
    zone.addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) { place(e); apply(); } });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, (e) => { if (held.delete(e.pointerId)) apply(); });
    addEventListener('blur', () => { held.clear(); apply(); }); zone.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  poll(dt) {
    const g = [...(navigator.getGamepads?.() ?? [])].find((p) => p && p.connected); this.pad = g ?? null; if (!g) return;
    const b = g.buttons.map((q) => q.pressed), edge = (i) => b[i] && !this.prev[i];
    if (b.some(Boolean) || g.axes.some((a) => Math.abs(a) > 0.4)) this.source = 'pad';
    if (edge(9)) this.onpress?.('pause'); if (edge(3)) this.onpress?.('camera'); if (edge(8)) this.onpress?.('respawn');
    if (edge(0)) this.onnav?.('ok'); if (edge(1)) this.onnav?.('back');
    const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0, d = b[12] || y < -0.6 ? 'up' : b[13] || y > 0.6 ? 'down' : b[14] || x < -0.6 ? 'left' : b[15] || x > 0.6 ? 'right' : null;
    this.repeat -= dt; if (!d) this.held = null; else if (d !== this.held) { this.held = d; this.repeat = 0.38; this.onnav?.(d); } else if (this.repeat < 0) { this.repeat = 0.13; this.onnav?.(d); }
    this.prev = b;
  }
  read(o) {
    const k = this.keys, t = this.touch, g = this.pad, h = (...c) => (c.some((x) => k.has(x)) ? 1 : 0), btn = (i) => g?.buttons[i]?.value ?? 0;
    let st = h('ArrowRight', 'KeyD') - h('ArrowLeft', 'KeyA', 'KeyQ') + t.right - t.left;
    if (g) st += Math.sign(dead(g.axes[0] ?? 0)) * Math.abs(dead(g.axes[0] ?? 0)) ** 1.35 + (btn(15) - btn(14));
    if (save.settings.tilt && this.source === 'touch') st += dead(this.tilt, 0.08);
    o.steer = Math.max(-1, Math.min(1, st)); o.brake = Math.max(h('ArrowDown', 'KeyS'), btn(6), t.brake);
    const auto = save.settings.autoGas && this.source === 'touch';
    o.throttle = o.brake > 0.1 ? 0 : Math.max(h('ArrowUp', 'KeyW', 'KeyZ'), btn(7), btn(0), auto ? 1 : 0);
    o.drift = !!(h('Space') || btn(2) > 0.5 || btn(5) > 0.5 || t.drift); o.boost = !!(h('ShiftLeft', 'ShiftRight', 'KeyN') || btn(1) > 0.5 || btn(4) > 0.5 || t.boost);
    if (o.boost && this.source === 'touch') o.throttle = 1;
    o.lookBack = !!(h('KeyB') || btn(11) > 0.5);
    return o;
  }
  rumble(s, w, ms) { if (this.source === 'pad') this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: w }).catch(() => {}); else if (this.source === 'touch' && s > 0.3) navigator.vibrate?.(Math.min(60, ms * 0.4)); }
}
