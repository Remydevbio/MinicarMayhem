import { save } from '../save.js';
import { isTouch } from '../render/engine.js';
import { Stick } from './stick.js';
import { Pair } from './pair.js';
const dead = (x, d = 0.14) => (Math.abs(x) < d ? 0 : (x - Math.sign(x) * d) / (1 - d));
/** The keys of a player: the whole keyboard, or one half when two share it. Never Ctrl (Ctrl+W closes the tab) and never both Shift keys (Windows loses track of them). */
export const KEYS = {
  keys: { left: ['ArrowLeft', 'KeyA', 'KeyQ'], right: ['ArrowRight', 'KeyD'], gas: ['ArrowUp', 'KeyW', 'KeyZ'], brake: ['ArrowDown', 'KeyS'], drift: ['Space'], boost: ['ShiftLeft', 'ShiftRight', 'KeyN'], back: ['KeyB'], camera: ['KeyC'], respawn: ['KeyR'] },
  left: { left: ['KeyA'], right: ['KeyD'], gas: ['KeyW'], brake: ['KeyS'], drift: ['Space'], boost: ['ShiftLeft'], back: ['KeyB'], camera: ['KeyC'], respawn: ['KeyR'] },
  right: { left: ['ArrowLeft'], right: ['ArrowRight'], gas: ['ArrowUp'], brake: ['ArrowDown'], drift: ['Slash', 'Numpad0'], boost: ['Enter', 'NumpadEnter'], back: ['KeyK'], camera: ['KeyO'], respawn: ['KeyL'] },
};
const NAV = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'back' };

/** Merges keyboard, gamepad, touch and tilt into the sim's input struct, and emits menu navigation. */
export class Input {
  constructor() {
    this.keys = new Set(); this.touch = { steer: 0, brake: 0, drift: 0, boost: 0 }; this.pad = null; this.tilt = 0; this.onnav = null; this.onpress = null; this.source = isTouch ? 'touch' : 'keys'; this.pads = []; this.duo = false; this.last = new Map();
    navigator.keyboard?.getLayoutMap?.().then((m) => { this.layout = m; }).catch(() => {});
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      this.source = 'keys';
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) || (this.duo && e.code === 'Slash')) e.preventDefault(); // "/" opens a search in Firefox
      if (!e.repeat) { if (e.code === 'Escape' || e.code === 'KeyP') { if (this.onpress?.('pause')) return; } for (const who of this.duo ? ['keys', 'left', 'right'] : ['keys']) for (const p of ['camera', 'respawn']) if (KEYS[who][p].includes(e.code)) this.onpress?.(p, who); }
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
    // Steering has two shapes in one zone: a stick that is born under the thumb, or two buttons. Settings decide.
    const zone = root.querySelector('[data-steer]'), ring = zone.querySelector('.stick'), knob = ring.firstElementChild, [l, r] = zone.querySelectorAll('.tb'), k = this.stick = new Stick(), pair = new Pair(); let tool = k;
    const size = () => { k.reach = Math.round(Math.min(64, Math.max(44, Math.min(innerWidth, innerHeight) * 0.14))); ring.style.setProperty('--r', `${k.reach}px`); }; size(); addEventListener('resize', size);
    const show = () => {
      const v = this.touch.steer = tool.value; l.classList.toggle('on', tool === pair && v < 0); r.classList.toggle('on', tool === pair && v > 0);
      ring.classList.toggle('on', k.held); if (!k.held) { ring.style.translate = knob.style.translate = ''; return; }
      const z = zone.getBoundingClientRect(); ring.style.translate = `${k.x - z.left}px ${k.y - z.top}px`; knob.style.translate = `${Math.max(-k.reach, Math.min(k.reach, k.tx - k.x))}px ${(k.ty - k.y) * 0.35}px`;
    };
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this.source = 'touch'; if (tool === pair) pair.over(l.getBoundingClientRect(), r.getBoundingClientRect());
      if (!tool.down(e.pointerId, e.clientX, e.clientY, e.width)) return; zone.setPointerCapture?.(e.pointerId); navigator.vibrate?.(6); show();
    });
    zone.addEventListener('pointermove', (e) => { if (tool.move(e.pointerId, e.clientX, e.clientY, e.width)) show(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, (e) => { if (tool.up(e.pointerId)) show(); });
    this.release = () => { k.up(); pair.up(); show(); }; addEventListener('blur', this.release); zone.addEventListener('contextmenu', (e) => e.preventDefault());
    this.steerWith = (kind) => { this.release(); tool = kind === 'buttons' ? pair : k; zone.classList.toggle('pads', tool === pair); }; this.steerWith(save.settings.steer);
  }
  /** The name of a key as printed on this keyboard, if the browser knows. */
  key(code) { return { ShiftLeft: 'Left Shift', Space: 'Space', Enter: 'Enter', ArrowUp: '↑', ArrowLeft: '←', ArrowDown: '↓', ArrowRight: '→' }[code] ?? this.layout?.get(code)?.toUpperCase() ?? { Slash: '/' }[code] ?? code.replace('Key', ''); }
  poll(dt) {
    this.pads = [...(navigator.getGamepads?.() ?? [])].filter((p) => p && p.connected); this.pad = this.pads[0] ?? null; for (const g of this.duo ? this.pads : this.pads.slice(0, 1)) this._pad(g, dt);
  }
  _pad(g, dt) {
    const who = `pad${g.index ?? 0}`, m = this.last.get(who) ?? { prev: [], repeat: 0, held: null }, b = g.buttons.map((q) => q.pressed), edge = (i) => b[i] && !m.prev[i]; this.last.set(who, m);
    if (b.some(Boolean) || g.axes.some((a) => Math.abs(a) > 0.4)) this.source = 'pad';
    if (edge(9)) this.onpress?.('pause'); if (edge(3)) this.onpress?.('camera', who); if (edge(8)) this.onpress?.('respawn', who);
    if (edge(0)) this.onnav?.('ok'); if (edge(1)) this.onnav?.('back');
    const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0, d = b[12] || y < -0.6 ? 'up' : b[13] || y > 0.6 ? 'down' : b[14] || x < -0.6 ? 'left' : b[15] || x > 0.6 ? 'right' : null;
    m.repeat -= dt; if (!d) m.held = null; else if (d !== m.held) { m.held = d; m.repeat = 0.38; this.onnav?.(d); } else if (m.repeat < 0) { m.repeat = 0.13; this.onnav?.(d); }
    m.prev = b;
  }
  /** Fills the input of one car. One player may use everything at once; with `who` ('left', 'right', 'keys' or 'pad0'...) only that device counts. */
  read(o, who = null) {
    const k = this.keys, t = who ? IDLE : this.touch, K = who ? KEYS[who] : KEYS.keys, g = who ? this.padOf(who) : this.pad, h = (n) => (K?.[n].some((x) => k.has(x)) ? 1 : 0), btn = (i) => g?.buttons[i]?.value ?? 0, touch = !who && this.source === 'touch';
    let st = h('right') - h('left') + t.steer;
    if (g) st += Math.sign(dead(g.axes[0] ?? 0)) * Math.abs(dead(g.axes[0] ?? 0)) ** 1.35 + (btn(15) - btn(14));
    if (save.settings.tilt && touch) st += dead(this.tilt, 0.08);
    o.steer = Math.max(-1, Math.min(1, st)); o.brake = Math.max(h('brake'), btn(6), t.brake);
    o.throttle = o.brake > 0.1 ? 0 : Math.max(h('gas'), btn(7), btn(0), save.settings.autoGas && touch ? 1 : 0);
    o.drift = !!(h('drift') || btn(2) > 0.5 || btn(5) > 0.5 || t.drift); o.boost = !!(h('boost') || btn(1) > 0.5 || btn(4) > 0.5 || t.boost);
    if (o.boost && touch) o.throttle = 1;
    o.lookBack = !!(h('back') || btn(11) > 0.5);
    return o;
  }
  padOf(who) { return this.pads.find((p) => `pad${p.index ?? 0}` === who) ?? null; }
  rumble(s, w, ms, who = null) { const g = who ? this.padOf(who) : this.source === 'pad' ? this.pad : null; if (g) g.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: w }).catch(() => {}); else if (!who && this.source === 'touch' && s > 0.3) navigator.vibrate?.(Math.min(60, ms * 0.4)); }
}
const IDLE = { steer: 0, brake: 0, drift: 0, boost: 0 };
