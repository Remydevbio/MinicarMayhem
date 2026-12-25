/**
 * Car physics. On the track a car lives in curvilinear coordinates (s along, d across), which makes
 * loops, wall rides and banks exact. In the air it is a ballistic body tracked against the ribbon.
 * Deterministic for a fixed dt and input stream.
 */
import { makeFrame, F_STICKY, F_OPEN, F_GAP } from './trackBuilder.js';

export const G = 34;
export const GROUND = 0, AIR = 1, CRASHED = 2;
export const CAR_LEN = 4.4, CAR_WID = 2.3;
const ASSIST = 0.6;       // share of the track's own curvature the car follows by itself
const MAGNET = 26;        // extra hold-down, like a slot car magnet
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; a[0] /= l; a[1] /= l; a[2] /= l; return a; };
export const makeInput = () => ({ steer: 0, throttle: 0, brake: 0, drift: false, boost: false });

const f = makeFrame(), fwd = [0, 0, 0];

export class Car {
  constructor(track, params) {
    this.track = track; this.k = params;
    this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.fwd = [0, 0, 1]; this.up = [0, 1, 0];
    this.events = [];
    this.power = 1;            // race logic (rubber band) scales engine power
    this.reset(0, 0);
  }

  reset(s, d, speed = 0) {
    this.mode = GROUND; this.s = this.track.wrap(s); this.d = d; this.psi = 0;
    this.vx = speed; this.vy = 0; this.h = 0; this.yaw = 0; this.steer = 0;
    this.boost ??= 0.35; this.boosting = false; this.padT = 0; this.drifting = 0; this.airT = 0; this.trick = 0; this.tricks = 0;
    this.crashT = 0; this.draft = 0; this.ghostT = 0; this.slipT = 0; this.stuckT = 0; this.wallT = 0;
    this._pose();
  }

  get speed() { return this.mode === GROUND ? this.vx : Math.hypot(this.v[0], this.v[1], this.v[2]); }

  _pose() {
    this.track.at(this.s, f);
    const c = Math.cos(this.psi), s = Math.sin(this.psi), vT = this.vx * c - this.vy * s, vR = this.vx * s + this.vy * c;
    for (let i = 0; i < 3; i++) {
      this.p[i] = f.p[i] + f.R[i] * this.d;
      this.fwd[i] = f.T[i] * c + f.R[i] * s;
      this.up[i] = f.N[i];
      this.v[i] = f.T[i] * vT + f.R[i] * vR;
    }
  }

  /** Advances one fixed tick. Returns distance travelled along s (for lap counting). */
  step(inp, dt) {
    const s0 = this.s;
    this.padT = Math.max(0, this.padT - dt); this.ghostT = Math.max(0, this.ghostT - dt); this.slipT = Math.max(0, this.slipT - dt); this.wallT = Math.max(0, this.wallT - dt);
    // steering has weight: quick to centre, a touch slower to build
    const rate = Math.abs(inp.steer) > Math.abs(this.steer) ? 7 : 11;
    this.steer += clamp(inp.steer - this.steer, -rate * dt, rate * dt);
    if (this.mode === GROUND) this._ground(inp, dt);
    else if (this.mode === AIR) this._air(inp, dt);
    else if ((this.crashT -= dt) <= 0) this._respawn();
    return this.track.delta(this.s, s0);
  }

  _ground(inp, dt) {
    const { k, track } = this;
    track.at(this.s, f);
    const c = Math.cos(this.psi), sn = Math.sin(this.psi), sticky = f.flags & F_STICKY;
    const v = Math.max(0, this.vx), gT = -G * f.T[1] * (sticky ? 0.35 : 0.8), gR = -G * f.R[1] * (sticky ? 0.25 : 0.6);

    // longitudinal
    const want = inp.boost && this.boost > 0 && inp.throttle > 0;
    if (want && !this.boosting) this.events.push('boost');
    this.boosting = want;
    if (want) this.boost = Math.max(0, this.boost - 0.34 * dt);
    const hot = this.boosting || this.padT > 0;
    const vmax = k.vmax * this.power * (hot ? 1.22 + 0.12 * k.boost : 1) * (1 + 0.07 * this.draft);
    const ac = k.accel * this.power * (hot ? 1.9 : 1);
    let a = 0;
    if (inp.brake > 0) a = this.vx > 1 ? -62 * inp.brake : this.vx > -14 ? -18 * inp.brake : 0;
    else if (inp.throttle > 0) a = v < vmax ? ac * inp.throttle * (1 - (v / vmax) ** 3) + 1.5 : -(v - vmax) * 1.1;
    else a = -this.vx * 0.32;
    if (sticky && v < 26) a += 40; // never stall upside down
    a += gT * c + gR * sn;

    // steering
    const wantDrift = inp.drift && v > 24 && (Math.abs(this.steer) > 0.25 || this.drifting > 0);
    this.drifting = wantDrift ? Math.min(1, this.drifting + dt * 5) : Math.max(0, this.drifting - dt * 4);
    const avail = Math.min(2.7, (k.grip * (1 + 0.55 * this.drifting)) / Math.max(v, 8)) * clamp(this.vx / 9, -1, 1);
    const vTn = this.vx * c - this.vy * sn, sDot = vTn / Math.max(0.35, 1 - f.kG * this.d);
    this.yaw = this.steer * avail + ASSIST * f.kG * sDot;
    // gentle self-centring when hands are off the wheel
    const home = (1 - Math.min(1, Math.abs(this.steer) * 3)) * 1.6 * clamp(v / 20, 0, 1);
    this.yaw -= this.psi * home;
    this.psi = clamp(this.psi + (this.yaw - f.kG * sDot) * dt, -1.25, 1.25);
    this.vx += (a + this.yaw * this.vy) * dt;
    this.vy += (-this.yaw * this.vx - gT * sn + gR * c) * dt;
    const slip = k.slip * (1 - 0.66 * this.drifting), kill = this.vy * (1 - Math.exp(-slip * dt));
    this.vy -= kill;
    this.vx += Math.abs(kill) * 0.32 * Math.sign(this.vx || 1) * Math.min(1, Math.abs(this.vy) / (Math.abs(this.vx) + 1)); // grip returns some slide as drive
    if (this.drifting > 0.5) this.boost = Math.min(1, this.boost + (0.1 + 0.24 * Math.min(1, Math.abs(this.vy) / 14)) * k.boost * dt);

    // move along the ribbon
    const c2 = Math.cos(this.psi), s2 = Math.sin(this.psi);
    let vT = this.vx * c2 - this.vy * s2, vR = this.vx * s2 + this.vy * c2;
    this.s = track.wrap(this.s + (vT / Math.max(0.35, 1 - f.kG * this.d)) * dt);
    this.d += vR * dt;

    // side walls
    const wid = k.wid ?? CAR_WID, lim = f.hw - wid / 2;
    if (Math.abs(this.d) > lim) {
      if (f.flags & F_OPEN) {
        if (Math.abs(this.d) > f.hw + 0.4) { this._pose(); this._launch(); return; }
      } else {
        const side = Math.sign(this.d), hit = vR * side;
        this.d = side * lim;
        if (hit > 0) {
          if (hit > 3 && this.wallT <= 0) { this.events.push({ t: 'wall', v: hit, side }); this.wallT = 0.18; }
          vR = -hit * 0.22 * side;
          vT *= 1 - Math.min(0.2, hit * 0.007);
          this.psi *= 0.82;
          const c3 = Math.cos(this.psi), s3 = Math.sin(this.psi);
          this.vx = vT * c3 + vR * s3; this.vy = -vT * s3 + vR * c3;
        }
        vT = 0;
        this.vx -= this.vx * 0.16 * dt;
      }
    }

    for (const p of track.pads) if (Math.abs(track.delta(this.s, p.s + p.len / 2)) < p.len / 2 + 1 && Math.abs(this.d - p.d) < p.w + 0.8) {
      if (this.padT < 0.75) { this.events.push('pad'); this.vx = Math.max(this.vx + 10, Math.min(this.vx + 24, k.vmax * 1.15)); }
      this.padT = 0.95;
    }

    this._pose();
    track.at(this.s, f);
    const load = f.kN * vT * vT + G * f.N[1] + (sticky ? 1e3 : MAGNET);
    if (f.flags & F_GAP || load < 0) this._launch();
    this.stuckT = Math.abs(this.vx) < 3 && inp.throttle > 0 ? this.stuckT + dt : 0;
    if (this.stuckT > 2) this._respawn();
  }

  _launch() { this.mode = AIR; this.airT = 0; this.h = 0; this.trick = 0; this.tricks = 0; this.boosting = false; }

  _air(inp, dt) {
    const { track } = this;
    track.at(this.s, f);
    this.airT += dt; this.drifting = 0;
    // tricks: tap drift in the air for a barrel roll
    if (inp.drift && this.trick === 0 && this.airT > 0.12) { this.trick = 1e-3; this.trickDir = this.steer < 0 ? -1 : 1; this.events.push('trick'); }
    if (this.trick > 0) {
      this.trick += dt / 0.55;
      if (this.trick >= 1) { this.trick = 0; this.tricks++; this.events.push('trickDone'); }
    }
    this.boost = Math.min(1, this.boost + 0.1 * dt * this.k.boost);
    // air control plus a soft guide rail that keeps honest jumps over the landing deck
    const over = Math.abs(this.d) - f.hw * 0.55, guide = over > 0 && this.h > -4 ? -Math.sign(this.d) * over * 9 - dot(this.v, f.R) * 2 : 0;
    const lat = this.steer * 26 + guide;
    for (let i = 0; i < 3; i++) this.v[i] += f.R[i] * lat * dt;
    // faster cars fall a little harder, so every speed lands on the ramp built for it
    const hs = Math.hypot(this.v[0], this.v[2]) / 74;
    this.v[1] -= G * clamp(hs * hs, 1, 1.75) * dt;
    if (inp.throttle > 0) { const sp = Math.hypot(...this.v); if (sp < this.k.vmax) for (let i = 0; i < 3; i++) this.v[i] += (this.v[i] / sp) * 5 * dt; }
    for (let i = 0; i < 3; i++) this.p[i] += this.v[i] * dt;

    // follow along the ribbon
    const prevH = this.h;
    let s = this.s + (dot(this.v, f.T) / Math.max(0.35, 1 - f.kG * this.d)) * dt;
    for (let n = 0; n < 2; n++) {
      track.at(s, f);
      s += (this.p[0] - f.p[0]) * f.T[0] + (this.p[1] - f.p[1]) * f.T[1] + (this.p[2] - f.p[2]) * f.T[2];
    }
    track.at(s, f); this.s = track.wrap(s);
    const q = [this.p[0] - f.p[0], this.p[1] - f.p[1], this.p[2] - f.p[2]];
    this.h = dot(q, f.N); this.d = dot(q, f.R);

    // attitude: nose follows velocity, wheels turn towards the deck
    const vl = Math.hypot(...this.v) || 1, a = 1 - Math.exp(-2.4 * dt), b = 1 - Math.exp(-3.2 * dt);
    for (let i = 0; i < 3; i++) { fwd[i] = this.v[i] / vl * 0.55 + f.T[i] * 0.45; this.fwd[i] += (fwd[i] - this.fwd[i]) * a; this.up[i] += (f.N[i] - this.up[i]) * b; }
    norm(this.fwd);
    const u = dot(this.up, this.fwd); for (let i = 0; i < 3; i++) this.up[i] -= this.fwd[i] * u;
    norm(this.up);

    if (!(f.flags & F_GAP) && Math.abs(this.d) < f.hw + 0.5 && this.h <= 0 && this.h > -2.6 - Math.max(0, prevH - this.h) && dot(this.v, f.N) < 4) this._land();
    else if (this.p[1] < 0.6 || this.h < -26 || Math.abs(this.d) > f.hw + 45 || this.airT > 7) {
      this.p[1] = Math.max(this.p[1], 0.6); this.mode = CRASHED; this.crashT = 0.75; this.events.push('crash');
    }
  }

  _land() {
    const vT = dot(this.v, f.T), vR = dot(this.v, f.R), vN = -dot(this.v, f.N), air = this.airT;
    const sloppy = this.trick > 0; this.mode = GROUND; this.h = 0; this.trick = 0;
    const half = (this.k.wid ?? CAR_WID) / 2; this.d = clamp(this.d, -f.hw + half, f.hw - half);
    this.psi = clamp(Math.atan2(vR, Math.max(1, vT)) * 0.5, -0.5, 0.5);
    const c = Math.cos(this.psi), s = Math.sin(this.psi);
    this.vx = vT * c + vR * s; this.vy = -vT * s + vR * c;
    const bonus = (air > 0.6 ? Math.min(0.2, air * 0.09) : 0) + this.tricks * 0.16;
    this.boost = Math.min(1, this.boost + bonus * this.k.boost);
    if (this.tricks) this.padT = Math.max(this.padT, 0.35 * this.tricks);
    this.events.push({ t: 'land', v: vN, air, tricks: this.tricks, sloppy, clean: !sloppy && Math.abs(vR) < 0.09 * Math.abs(vT) });
    this.tricks = 0; this.airT = 0;
    this._pose();
  }

  /** Puts the car back with enough run-up to clear whatever it just failed. */
  _respawn() {
    const t = this.track, old = this.s;
    let s = this.s - 12;
    for (const g of t.gaps) { // too close to a gap (or in it, or just past it)? go back before the ramp
      const past = t.delta(this.s, g.from);
      if (past > -90 && past < t.delta(g.to, g.from) + 40) { s = g.from - 105; break; }
    }
    for (let n = 0; n < 60 && (t.flag(s) & (F_GAP | F_STICKY | F_OPEN) || t.flag(s + 12) & F_GAP); n++) s -= 8;
    const boost = this.boost;
    this.reset(s, 0, 52);
    this.boost = Math.max(boost, 0.2); this.ghostT = 1.6;
    this.events.push('respawn');
    return t.delta(this.s, old);
  }
  respawn() { if (this.mode !== CRASHED) { this.mode = CRASHED; this.crashT = 0.05; } }

  /** Flat numeric state: used for snapshots, replays and tests. */
  static FIELDS = ['mode', 's', 'd', 'psi', 'vx', 'vy', 'h', 'steer', 'boost', 'padT', 'drifting', 'airT', 'trick', 'tricks', 'crashT', 'ghostT', 'slipT'];
  write(a, o = 0) {
    for (const k of Car.FIELDS) a[o++] = this[k];
    a[o++] = this.boosting ? 1 : 0;
    for (const v of [this.p, this.v, this.fwd, this.up]) for (let i = 0; i < 3; i++) a[o++] = v[i];
    return o;
  }
  read(a, o = 0) {
    for (const k of Car.FIELDS) this[k] = a[o++];
    this.boosting = a[o++] > 0.5;
    for (const v of [this.p, this.v, this.fwd, this.up]) for (let i = 0; i < 3; i++) v[i] = a[o++];
    return o;
  }
  static SIZE = Car.FIELDS.length + 1 + 12;
}
