/**
 * Track construction. Pure JS (no three.js, no DOM) so a server can run it.
 *
 * A track is written as a list of toy pieces with a small "turtle" API. Pieces emit
 * centre-line points plus an up-hint; `finish()` resamples them to uniform arc length and
 * derives the frame (T forward, N up, R right) and curvatures the physics needs.
 */
const RAD = Math.PI / 180;
export const F_GAP = 1, F_STICKY = 2, F_OPEN = 4, F_HAZARD = 8, F_BUILT = 16; // F_BUILT: a tunnel or a machine stands here, so no gates and no room moments
const STEP = 0.5;
const DESIGN_SPEED = 74, DESIGN_G = 34; // jumps follow the ballistic arc of a car at this speed
export const START_STRAIGHT = 110;

const smooth = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const trapezoid = (x, L, e) => smooth(clamp(Math.min(x, L - x) / e, 0, 1));

/** Distance covered by something that eases up to speed 1 over `e` and back down at the end: the integral of trapezoid(). */
const glide = (x, L, e) => { const P = (u) => e * u ** 4 * (u * u - 3 * u + 2.5); return x <= 0 ? 0 : x >= L ? L - e : x < e ? P(x / e) : x > L - e ? L - e - P((L - x) / e) : x - e / 2; };

/** Displacement of an eased turn that starts at yaw 0: the same integration as turn(), without the points. */
export function turnShift(a, r, bank = 45) {
  if (Math.abs(a) <= 1e-4) return [0, 0];
  const e = Math.min(20 + bank * 0.75, Math.max(8, Math.abs(a) * r * 0.8)), L = Math.abs(a) * r + e, n = Math.max(2, Math.round(L / STEP)), h = L / n, k = Math.sign(a) / r;
  let x = 0, z = 0, yaw = 0;
  for (let i = 0; i < n; i++) { const q = i * h, ym = yaw + (k * trapezoid(q, L, e) * h) / 2; x -= Math.sin(ym) * h; z += Math.cos(ym) * h; yaw += k * trapezoid(q + h / 2, L, e) * h; }
  return [x, z];
}

export class TrackBuilder {
  constructor({ height = 4, halfWidth = 8 } = {}) {
    this.x = 0; this.y = height; this.z = 0; this.yaw = 0;
    this.y0 = height;
    this.hw = halfWidth;
    this.hw0 = halfWidth;
    this.pts = [];
    this.pads = [];      // resolved to s in finish()
    this.features = [];  // {type, from, to} index ranges, for scenery
    this.gaps = [];
    this.defaultBank = 45;
  }

  _push(x, y, z, nx, ny, nz, flags) {
    this.pts.push({ x, y, z, nx, ny, nz, flags, hw: this.hw });
  }

  /** Generic planar piece: curvature / height / bank as functions of travelled distance. */
  _planar(L, kFn, yFn, bankFn, flagFn) {
    const n = Math.max(2, Math.round(L / STEP)), h = L / n, y0 = this.y;
    for (let i = 0; i < n; i++) {
      const q = i * h, qm = q + h / 2;
      const phi = bankFn ? bankFn(q) : 0;
      const Rx = -Math.cos(this.yaw), Rz = -Math.sin(this.yaw);
      const lift = Math.abs(Math.sin(phi)) * this.hw;
      this._push(this.x, y0 + yFn(q) + lift, this.z, Rx * Math.sin(phi), Math.cos(phi), Rz * Math.sin(phi), flagFn ? flagFn(q) : 0);
      const ym = this.yaw + (kFn ? kFn(q) : 0) * h / 2;
      this.x += -Math.sin(ym) * h; this.z += Math.cos(ym) * h;
      this.yaw += (kFn ? kFn(qm) : 0) * h;
    }
    this.y = y0 + yFn(L);
    return this;
  }

  width(hw) { this.hw = hw; return this; }

  straight(L, { rise = 0, open = false } = {}) {
    return this._planar(L, null, (q) => rise * smooth(q / L), null, () => (open ? F_OPEN : 0));
  }

  /** Rolling bumps: fast cars catch air on every crest. */
  bumps(count, len, height) {
    const L = count * len;
    return this._planar(L, null, (q) => height * 0.5 * (1 - Math.cos((q / len) * 2 * Math.PI)), null);
  }

  turn(deg, radius, { bank = this.defaultBank, rise = 0, open = false, ease } = {}) {
    const a = Math.abs(deg) * RAD, sg = Math.sign(deg);
    const e = ease ?? Math.min(20 + bank * 0.75, Math.max(8, a * radius * 0.8));
    const L = a * radius + e; // ∫trapezoid(smooth ramps) = L - e
    const sticky = bank > 60;
    const from = this.pts.length;
    this._planar(L, (q) => (sg / radius) * trapezoid(q, L, e), (q) => rise * smooth(q / L),
      (q) => sg * bank * RAD * trapezoid(q, L, e), () => (open ? F_OPEN : 0) | (sticky ? F_STICKY : 0));
    this.features.push({ type: sticky ? 'wallride' : 'turn', from, to: this.pts.length, dir: sg, bank });
    return this;
  }
  right(deg, r, o) { return this.turn(deg, r, o); }
  left(deg, r, o) { return this.turn(-deg, r, o); }

  /** Left-right flicks; an even count leaves the heading unchanged. */
  slalom(count, deg, radius, o = { bank: 32 }) { for (let i = 0; i < count; i++) this.turn(i % 2 ? -deg : deg, radius, o); return this; }
  /** Roller-coaster plunge. */
  drop(height, L = height * 4.2) { return this.straight(L, { rise: -height }); }

  /** Teardrop vertical loop; exits `shift` units to the side (+ right). */
  loop(radius = 26, shift = 20) {
    const L = 2 * Math.PI * radius * 1.22, n = Math.round(L / STEP), h = L / n, e = L * 0.22;
    let area = 0;
    for (let i = 0; i < n; i++) area += trapezoid((i + 0.5) * h, L, e) * h;
    const k = (2 * Math.PI) / area;
    const Fx = -Math.sin(this.yaw), Fz = Math.cos(this.yaw), Rx = -Math.cos(this.yaw), Rz = -Math.sin(this.yaw);
    let th = 0, f = 0, y = 0;
    const from = this.pts.length;
    for (let i = 0; i < n; i++) {
      const sh = shift * smooth(i / n);
      this._push(this.x + Fx * f + Rx * sh, this.y + y, this.z + Fz * f + Rz * sh,
        -Math.sin(th) * Fx, Math.cos(th), -Math.sin(th) * Fz, F_STICKY);
      const w = trapezoid((i + 0.5) * h, L, e) * k * h, tm = th + w / 2;
      f += Math.cos(tm) * h; y += Math.sin(tm) * h; th += w;
    }
    this.x += Fx * f + Rx * shift; this.z += Fz * f + Rz * shift; this.y += y;
    this.features.push({ type: 'loop', from, to: this.pts.length, radius });
    return this;
  }

  /**
   * Road that leaves the level but not its own vertical plane. `pitch(q)` bends it up (+) or down (-), `roll(q)` is the
   * angle it has turned around its own centre line, `hump` lifts it so that the edges stay clear of what is below.
   */
  _space(L, pitch, roll, hump = 0) {
    const n = Math.round(L / STEP), h = L / n, Fx = -Math.sin(this.yaw), Fz = Math.cos(this.yaw), Rx = -Math.cos(this.yaw), Rz = -Math.sin(this.yaw);
    let th = 0, f = 0, y = 0;
    for (let i = 0; i < n; i++) {
      const q = i * h, ph = roll(q), c = Math.cos(ph), s = Math.sin(ph), a = -Math.sin(th) * c;
      this._push(this.x + Fx * f, this.y + y + hump * trapezoid(q, L, 55), this.z + Fz * f, a * Fx + s * Rx, Math.cos(th) * c, a * Fz + s * Rz, F_STICKY);
      const w = pitch(q + h / 2) * h, tm = th + w / 2; f += Math.cos(tm) * h; y += Math.sin(tm) * h; th += w;
    }
    this.x += Fx * f; this.z += Fz * f; this.y += y; return this;
  }
  _mark(type, from, more = {}) { this.features.push({ type, from, to: this.pts.length, ...more }); return this; }

  /** Barrel roll in place: the road spins around its own centre line, `turns` times. dir +1 rolls right. */
  twist(turns = 1, dir = 1) { const from = this.pts.length, e = 45, L = 72 * turns + e; return this._space(L, () => 0, (q) => (dir * 2 * Math.PI * turns * glide(q, L, e)) / (L - e), 8)._mark('twist', from); }
  /** Rolls over, runs upside down for `hold` units and rolls on until it is upright again. */
  ceiling(hold = 100, dir = 1) { const from = this.pts.length, e = 40, H = 36 + e; return this._space(2 * H + hold, () => 0, (q) => (dir * Math.PI * (glide(q, H, e) + glide(q - H - hold, H, e))) / (H - e), 9)._mark('ceiling', from); }
  /** Half a loop and half a roll: ends on another level, going back the way it came. dir +1 rolls right. */
  halfLoop(up = true, dir = 1, radius = 25) {
    const from = this.pts.length, L = Math.PI * radius * 1.22, e = L * 0.22, k = Math.PI / (L - e), re = 38, R = 36 + re, half = (q) => (dir * Math.PI * glide(q, R, re)) / (R - re);
    if (up) { this._space(L, (q) => k * trapezoid(q, L, e), () => 0); this.yaw += Math.PI; this._space(R, () => 0, (q) => Math.PI + half(q)); } else { this._space(R, () => 0, half); this._space(L, (q) => -k * trapezoid(q, L, e), () => Math.PI); this.yaw += Math.PI; }
    return this._mark('halfloop', from);
  }
  /** Goes over the edge and nearly straight down, or the same way up. `height` below 0 is down. */
  cliff(height = -50, radius = 18) {
    const from = this.pts.length, a = 78 * RAD, L = a * radius * 1.22, e = L * 0.3, k = a / (L - e), sg = Math.sign(height), n = 400; let y = 0, th = 0;
    for (let i = 0; i < n; i++) { const w = k * trapezoid(((i + 0.5) * L) / n, L, e) * (L / n); y += (Math.sin(th + w / 2) * L) / n; th += w; }
    const mid = Math.max(0, (Math.abs(height) - 2 * y) / Math.sin(a)); return this._space(2 * L + mid, (q) => sg * k * (trapezoid(q, L, e) - trapezoid(q - L - mid, L, e)), () => 0)._mark('cliff', from);
  }
  /** Leans from side to side on a straight road. */
  wobble(count = 3, dir = 1, len = 58) { const L = count * len, top = 34 * RAD, lean = (q) => dir * top * Math.sin((q / len) * Math.PI) * trapezoid(q, L, 24); return this._planar(L, null, (q) => this.hw * (Math.sin(top) * trapezoid(q, L, 40) - Math.abs(Math.sin(lean(q)))), lean); } // the middle stays level
  /** Narrow and without rails. */
  plank(L = 110, halfWidth = 5) { const hw = this.hw; this.hw = halfWidth; this.straight(L, { open: true }); this.hw = hw; return this; }
  /** Puts a glass roof over whatever `lay` adds. */
  tunnel(lay) { const from = this.pts.length; lay(this); for (let i = from; i < this.pts.length; i++) this.pts[i].flags |= F_BUILT; return this._mark('tunnel', from); }
  /** Boxing gloves that punch in from the rails, taking turns. */
  gloves(count = 3, dir = 1) {
    const from = this.pts.length; this.straight(34); for (let k = 0; k < count; k++) { this._mark('glove', this.pts.length, { side: k % 2 ? -dir : dir, ph: (k * 0.37) % 1 }); this.straight(k < count - 1 ? 38 : 26); }
    for (let i = from; i < this.pts.length; i++) this.pts[i].flags |= F_BUILT; return this;
  }

  /** Full 360° corkscrew around a line above the road. dir +1 rolls right. */
  cork(L = 190, radius = 11, dir = 1) {
    const n = Math.round(L / STEP), h = L / n;
    const Fx = -Math.sin(this.yaw), Fz = Math.cos(this.yaw), Rx = -Math.cos(this.yaw), Rz = -Math.sin(this.yaw);
    const from = this.pts.length;
    for (let i = 0; i < n; i++) {
      const ph = dir * 2 * Math.PI * smooth(i / n), c = Math.cos(ph), s = Math.sin(ph), q = i * h;
      this._push(this.x + Fx * q - Rx * radius * s, this.y + radius * (1 - c), this.z + Fz * q - Rz * radius * s,
        Rx * s, c, Rz * s, F_STICKY);
    }
    this.x += Fx * L; this.z += Fz * L;
    this.features.push({ type: 'cork', from, to: this.pts.length });
    return this;
  }

  /** Ramp, gap, landing ramp. `dy` = height of the landing side relative to the take-off side. */
  jump(gap = 60, { up = 9, ramp = 55, land = 95, dy = 0, ring = false } = {}) {
    const p = 2.1, slope = (up * p) / ramp;
    const k = DESIGN_G / (2 * DESIGN_SPEED ** 2 * Math.cos(Math.atan(slope)) ** 2);
    const gy = (q) => up + slope * q - k * q * q - 3 * smooth(q / gap);
    const y1 = gy(gap), m0 = slope - 2 * k * gap;
    const herm = (u) => { // landing: (y1, slope m0) -> (dy, flat)
      const u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * y1 + (u3 - 2 * u2 + u) * land * m0 + (-2 * u3 + 3 * u2) * dy;
    };
    const L = ramp + gap + land, i0 = this.pts.length;
    this._planar(L, null, (q) => (q < ramp ? up * (q / ramp) ** p : q < ramp + gap ? gy(q - ramp) : herm((q - ramp - gap) / land)), null,
      (q) => (q >= ramp && q < ramp + gap ? F_GAP | F_OPEN : q < ramp && q > ramp - 34 ? F_HAZARD : 0));
    const idx = (d) => i0 + Math.round(d / STEP);
    this.gaps.push({ from: idx(ramp), to: idx(ramp + gap) });
    this.features.push({ type: 'jump', from: idx(ramp), to: idx(ramp + gap) }); if (ring) this.features.push({ type: 'ring', from: idx(ramp + gap * 0.5), to: idx(ramp + gap * 0.5) });
    return this;
  }

  pad(d = 0) { this.pads.push({ i: this.pts.length, d }); return this; }

  /** Finds two eased turns and a straight that lead back to the start line, then adds them. */
  close(radius = 60, { bank = this.defaultBank, mode = null, radius2 = radius, bumps = 0 } = {}) {
    const tx = 0, tz = -START_STRAIGHT;
    const sim = (a, r) => turnShift(a, r, bank);
    const rot = ([x, z], yaw) => [x * Math.cos(yaw) - z * Math.sin(yaw), x * Math.sin(yaw) + z * Math.cos(yaw)];
    let best = null;
    const TAU = Math.PI * 2, wrap = (a) => ((a % TAU) + TAU) % TAU;
    for (const m of mode ? [mode] : ['RR', 'LL', 'RL', 'LR']) {
      const s1 = m[0] === 'R' ? 1 : -1, s2 = m[1] === 'R' ? 1 : -1;
      const evalAt = (a) => {
        const a1 = s1 * a, y1 = this.yaw + a1, a2 = s2 * wrap(-s2 * y1);
        const A = rot(sim(a1, radius), this.yaw), B = rot(sim(a2, radius2), y1);
        const dx = tx - this.x - A[0] - B[0], dz = tz - this.z - A[1] - B[1];
        const fx = -Math.sin(y1), fz = Math.cos(y1);
        return { a1, a2, cross: dx * fz - dz * fx, L: dx * fx + dz * fz };
      };
      let prev = null;
      for (let a = 0; a <= 6.2; a += 0.06) {
        const c = evalAt(a);
        if (prev && prev.c.cross * c.cross < 0 && Math.abs(prev.c.a2 - c.a2) < 1) {
          let lo = prev.a, hi = a, cl = prev.c.cross;
          for (let i = 0; i < 40; i++) {
            const mid = (lo + hi) / 2, cm = evalAt(mid).cross;
            if (cl * cm <= 0) hi = mid; else { lo = mid; cl = cm; }
          }
          const r = evalAt((lo + hi) / 2);
          if (r.L > 12) {
            const cost = r.L + Math.abs(r.a1) * radius + Math.abs(r.a2) * radius2;
            if (!best || cost < best.cost) best = { ...r, cost, m };
          }
        }
        prev = { a, c };
      }
    }
    if (!best) throw new Error('close(): no path back to the start');
    const rise = this.y0 - this.y;
    if (Math.abs(best.a1) > 0.01) this.turn(best.a1 / RAD, radius, { bank });
    // spread the height change over the connecting straight, never steeper than needed
    const bl = 66 * bumps, b0 = (best.L - bl) * 0.55;
    if (b0 < 0) throw new Error('close(): no room for bumps');
    if (best.L > 150) this.pad(0);
    this._planar(best.L, null, (q) => rise * smooth(q / best.L) + (q > b0 && q < b0 + bl ? 3 * (1 - Math.cos(((q - b0) / 66) * 2 * Math.PI)) : 0));
    this.closeInfo = { ...best, grade: Math.abs(rise) / best.L };
    if (Math.abs(best.a2) > 0.01) this.turn(best.a2 / RAD, radius2, { bank });
    this.straight(START_STRAIGHT);
    return this;
  }

  finish(ds = 2) {
    const P = this.pts, m = P.length;
    const acc = new Float64Array(m + 1);
    for (let i = 0; i < m; i++) {
      const a = P[i], b = P[(i + 1) % m];
      acc[i + 1] = acc[i] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    }
    const length = acc[m], n = Math.round(length / ds);
    return new Track(this, P, acc, length, n);
  }
}

/** Immutable, sampled track. All queries wrap around the lap. */
export class Track {
  constructor(b, P, acc, length, n) {
    this.length = length; this.n = n; this.ds = length / n;
    const F = () => new Float32Array(n * 3);
    this.pos = F(); this.T = F(); this.N = F(); this.R = F();
    this.kG = new Float32Array(n); this.kN = new Float32Array(n);
    this.hw = new Float32Array(n); this.flags = new Uint8Array(n);
    const m = P.length;
    let j = 0;
    const hint = F();
    for (let i = 0; i < n; i++) {
      const s = i * this.ds;
      while (acc[j + 1] < s) j++;
      const a = P[j], c = P[(j + 1) % m], u = (s - acc[j]) / (acc[j + 1] - acc[j] || 1);
      this.pos.set([a.x + (c.x - a.x) * u, a.y + (c.y - a.y) * u, a.z + (c.z - a.z) * u], i * 3);
      hint.set([a.nx + (c.nx - a.nx) * u, a.ny + (c.ny - a.ny) * u, a.nz + (c.nz - a.nz) * u], i * 3);
      this.flags[i] = a.flags; this.hw[i] = a.hw;
    }
    const w = (i) => ((i % n) + n) % n;
    // width changes ease in over ~40 units
    const raw = this.hw.slice();
    for (let i = 0; i < n; i++) { let q = 0; for (let k = -10; k <= 10; k++) q += raw[w(i + k)]; this.hw[i] = q / 21; }
    const { pos, T, N, R } = this;
    for (let i = 0; i < n; i++) {
      const a = w(i - 1) * 3, c = w(i + 1) * 3, o = i * 3;
      let x = pos[c] - pos[a], y = pos[c + 1] - pos[a + 1], z = pos[c + 2] - pos[a + 2], l = Math.hypot(x, y, z);
      x /= l; y /= l; z /= l;
      const h = hint[o] * x + hint[o + 1] * y + hint[o + 2] * z;
      let nx = hint[o] - x * h, ny = hint[o + 1] - y * h, nz = hint[o + 2] - z * h; l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      T.set([x, y, z], o); N.set([nx, ny, nz], o);
      R.set([y * nz - z * ny, z * nx - x * nz, x * ny - y * nx], o);
    }
    const kg = new Float32Array(n), kn = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = w(i - 1) * 3, c = w(i + 1) * 3, o = i * 3, inv = 1 / (2 * this.ds);
      const dx = (T[c] - T[a]) * inv, dy = (T[c + 1] - T[a + 1]) * inv, dz = (T[c + 2] - T[a + 2]) * inv;
      kg[i] = dx * R[o] + dy * R[o + 1] + dz * R[o + 2];
      kn[i] = dx * N[o] + dy * N[o + 1] + dz * N[o + 2];
    }
    for (let i = 0; i < n; i++) {
      let g = 0, q = 0;
      for (let k = -2; k <= 2; k++) { g += kg[w(i + k)]; q += kn[w(i + k)]; }
      this.kG[i] = g / 5; this.kN[i] = q / 5;
    }
    const sOf = (i) => acc[Math.min(i, m)] % length;
    this.pads = b.pads.map((p) => ({ s: sOf(p.i), d: p.d, w: 3.2, len: 9 }));
    this.gaps = b.gaps.map((g) => ({ from: sOf(g.from), to: sOf(g.to) }));
    this.features = b.features.map((f) => ({ ...f, from: sOf(f.from), to: sOf(f.to) }));
    this.marks = (b.marks ?? []).map(([f, t]) => [acc[f], acc[t]]);
    this.closeInfo = b.closeInfo;
  }

  wrap(s) { const L = this.length; s %= L; return s < 0 ? s + L : s; }
  /** Signed shortest distance a - b along the lap. */
  delta(a, b) { const L = this.length; let d = (a - b) % L; if (d > L / 2) d -= L; else if (d < -L / 2) d += L; return d; }
  index(s) { return Math.floor(this.wrap(s) / this.ds) % this.n; }
  flag(s) { return this.flags[this.index(s)]; }
  solid(s) { return !(this.flag(s) & F_GAP); }

  /** Interpolated frame at s. Writes into and returns `o` (see makeFrame). */
  at(s, o) {
    const q = this.wrap(s) / this.ds, i = Math.floor(q) % this.n, j = (i + 1) % this.n, u = q - Math.floor(q);
    const a = i * 3, b = j * 3;
    for (let k = 0; k < 3; k++) {
      o.p[k] = this.pos[a + k] + (this.pos[b + k] - this.pos[a + k]) * u;
      o.T[k] = this.T[a + k] + (this.T[b + k] - this.T[a + k]) * u;
      o.N[k] = this.N[a + k] + (this.N[b + k] - this.N[a + k]) * u;
      o.R[k] = this.R[a + k] + (this.R[b + k] - this.R[a + k]) * u;
    }
    o.kG = this.kG[i] + (this.kG[j] - this.kG[i]) * u;
    o.kN = this.kN[i] + (this.kN[j] - this.kN[i]) * u;
    o.hw = this.hw[i] + (this.hw[j] - this.hw[i]) * u;
    o.flags = this.flags[i];
    return o;
  }
}
export const makeFrame = () => ({ p: [0, 0, 0], T: [0, 0, 1], N: [0, 1, 0], R: [-1, 0, 0], kG: 0, kN: 0, hw: 8, flags: 0 });
