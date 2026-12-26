import * as THREE from 'three/webgpu';
import { attribute, uv, color, vec3, vec4, mix, smoothstep, length, sin, fract, step, time, positionWorld, abs } from 'three/tsl';
import { makeFrame } from '../sim/trackBuilder.js';
import { SWIPE } from '../sim/live.js';
import { TICK } from '../sim/race.js';
import { loadGLB } from './engine.js';
import { propMaterial } from './world.js';

const v3 = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), A = v3(), B = v3(), W = v3(), BR = v3(), BN = v3(), BT = v3(), SH = v3(), HAND = v3(), HIT = v3();
const ease = (x) => x * x * (3 - 2 * x), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), turn = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const STAND = { cat: 14, slice: 13 }; // how far from the rail the cat and the toaster sit

/** Shows what the simulation's room moments are doing: it reads `race.live` and never changes it. */
export class LiveView {
  /** Places kept free of scenery, as [x, z, radius]. */
  static keep(race) {
    const f = makeFrame(), { live, track } = race, off = STAND[live?.def.what]; if (!off) return [];
    return live.spots.filter((q) => q.stand).map((q) => { track.at(q.s, f); const l = Math.hypot(f.R[0], f.R[2]) || 1, d = q.side * (f.hw + off); return [f.p[0] + (f.R[0] / l) * d, f.p[2] + (f.R[2] / l) * d, 15]; });
  }

  async load(view) {
    const { race, scene, theme } = view, { live, track } = race; Object.assign(this, { view, race, live, track }); this.f = makeFrame(); this.t = 0; this.age = new Map(); this.drops = new Set(); if (!live) return this;
    const glb = await loadGLB('live'), geo = this.geo = {}; glb.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; }); const mat = this.mat = propMaterial(), { what, kind } = live.def;
    if (what === 'fireball') { const c = attribute('color', 'vec4'), glow = step(c.a, 0.45); mat.colorNode = vec4(mix(c.rgb, vec3(0.5, 0.05, 0.004), glow), 1); mat.emissiveNode = vec3(1, 0.13, 0.004).mul(glow).mul(0.62); mat.clearcoat = 0; } // keeps its orange under the tone curve
    const mesh = (g, m = mat, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = shadow; o.frustumCulled = false; o.position.y = -400; scene.add(o); return o; };
    const pool = (n, g, m, s) => Array.from({ length: n }, () => mesh(g, m, s));
    if (kind !== 'swipe') this.things = pool(kind === 'drop' ? 5 * live.spots.length : 2 * live.spots.length, geo[what]);
    // warnings painted on the road
    const hot = color(theme.night ? theme.glow : '#ff2f1f'), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), paint = (alpha, tint = hot) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); m.colorNode = tint; m.opacityNode = alpha; return m; };
    const r = length(uv().sub(0.5)).mul(2), ring = smoothstep(0.7, 0.76, r).mul(smoothstep(1, 0.94, r)), blink = sin(time.mul(18)).mul(0.25).add(0.75);
    if (kind === 'drop') { this.rings = pool(this.things.length, flat, paint(ring.mul(blink)), false); this.discs = pool(this.things.length, flat, paint(smoothstep(1, 0.6, r).mul(0.55), vec3(0.02)), false); }
    else if (kind !== 'swipe') this.discs = pool(this.things.length, flat, paint(smoothstep(1, 0.35, r).mul(0.5), vec3(0.02)), false);
    if (kind === 'swipe') {
      const p = uv(), e = smoothstep(0, 0.04, p.x).mul(smoothstep(1, 0.96, p.x)).mul(smoothstep(0, 0.06, p.y)).mul(smoothstep(1, 0.94, p.y)), stripe = step(0.5, fract(p.x.mul(6).add(p.y.mul(3)).sub(time.mul(1.4)))); this.zone = mesh(flat, paint(e.mul(stripe.mul(0.5).add(0.22)).mul(blink)), false); this.zone.visible = false;
    }
    // the ones that sit beside the road all race long
    this.stands = kind === 'swipe' || what === 'slice' ? live.spots.map((sp, i) => {
      const f = this.f; track.at(sp.s, f); if (!sp.stand) return null; const [x, z] = LiveView.keep({ live: { def: live.def, spots: [sp] }, track })[0], face = Math.atan2(f.p[0] - x, f.p[2] - z);
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; scene.add(g); const put = (n) => { const o = new THREE.Mesh(geo[n], mat); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      if (kind === 'swipe') { const k = Math.max(0.95, (f.p[1] + 13) / 19); g.scale.setScalar(k); put('catbody'); const head = put('cathead'); head.position.set(0, 27, 1.5); const arm = put('catarm'), paw = put('catpaw'); return { g, k, face, head, arm, paw, ph: i * 2.1 }; }
      const k = Math.max(1, (f.p[1] + 8) / 15); g.scale.setScalar(k); return { g, k, face, body: put('toaster'), top: new THREE.Vector3(x, 15 * k, z) };
    }) : [];
    if (race.def.theme === 'volcano') this._lava(scene);
    this.update(0, 1); return this;
  }

  /** The floor of the volcano fills up on the last lap. */
  _lava(scene) {
    let low = 1e9; for (let i = 0; i < this.track.n; i++) low = Math.min(low, this.track.pos[i * 3 + 1]); this.lavaTop = Math.min(2.4, low - 1.2);
    const p = positionWorld.xz.mul(0.035), n = sin(p.x.add(sin(p.y.mul(1.7).add(time.mul(0.5))).mul(1.3)).add(time.mul(0.3))).add(sin(p.y.mul(1.3).sub(sin(p.x.mul(2.1).sub(time.mul(0.4))).mul(1.1)))).mul(0.5), crack = smoothstep(0.42, 0.02, abs(n));
    const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = mix(mix(color('#160403'), color('#5a0d02'), smoothstep(-1, 0.4, n)), color('#ff4a05').mul(1.15), crack.mul(crack));
    this.lava = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200).rotateX(-Math.PI / 2), m); this.lava.position.y = -6; this.lava.frustumCulled = false; scene.add(this.lava);
  }

  /** World position of a point on the road, `h` above it. */
  _at(s, d, h, out) { const f = this.track.at(s, this.f); return out.set(f.p[0] + f.R[0] * d + f.N[0] * h, f.p[1] + f.R[1] * d + f.N[1] * h, f.p[2] + f.R[2] * d + f.N[2] * h); }
  _basis(q) { const { R, N, T } = this.f; return q.setFromRotationMatrix(M.makeBasis(BR.set(...R), BN.set(...N), BT.set(-T[0], -T[1], -T[2]))); }

  update(dt, alpha) {
    const { live, race } = this; if (!live) return; this.t += dt; const { def, items } = live, lag = (alpha - 1) * TICK, { seats } = this.view; for (const q of seats ?? []) q.gone.clear();
    if (this.things) {
      this.things.forEach((o, i) => { o.visible = false; if (this.discs[i]) this.discs[i].visible = false; if (this.rings) this.rings[i].visible = false; });
      items.forEach((it, i) => { const o = this.things[i], disc = this.discs[i]; if (!o) return; o.visible = disc.visible = true; this[`_${def.kind}`](it, o, disc, i, lag); });
    }
    if (def.kind === 'swipe') this._swipe(dt, items);
    this.stands.forEach((c, i) => { if (!c?.body) return; const sp = live.spots[i], q = sp.t; const up = q >= 0 && q < 1.6 ? Math.sin(clamp(q / 1.3, 0, 1) * Math.PI) : 0, kick = q > 0.15 && q < 1.2 ? Math.abs(Math.sin(q * 16)) * 0.05 : 0; c.body.scale.set(1 + kick, 1 - kick + up * 0.03, 1 + kick); c.body.rotation.z = Math.sin(q * 40) * kick * 0.8; });
    if (this.lava) { const want = race.laps > 1 && race.humans.some((e) => e.lap >= race.laps) ? this.lavaTop : -6; this.lava.position.y += (want - this.lava.position.y) * (1 - Math.exp(-0.35 * dt)); }
  }

  _roll(it, o, disc, i, lag) {
    const r = this.live.def.r, s = it.s + it.vs * lag; this._at(s, it.d, it.h + r, o.position); this._basis(o.quaternion); const lean = clamp(it.vd * 0.03, -0.35, 0.35);
    o.quaternion.multiply(Q.setFromAxisAngle(Z, -lean)).multiply(Q.setFromAxisAngle(A.set(1, 0, 0), -it.roll)); o.scale.setScalar(r); this._shade(disc, s, it.d, r * 2.3 * clamp(1 - it.h / 14, 0.2, 1)); disc.visible = it.warn;
    for (const q of this.view.seats) if (this.track.delta(s, this.race.entrants[q.slot].car.s) < -1 && o.position.distanceTo(q.cam.cam.position) < r + 5) q.gone.add(o); // passed it: never let it fill the camera
    if (it.h < 0.5 && it.h > -0.5 && Math.random() < 0.3) this._puff(o.position, r, 1);
  }
  _shade(disc, s, d, size) { this._at(s, d, 0.13, disc.position); this._basis(disc.quaternion); disc.scale.set(size, 1, size); }
  _drop(it, o, disc, i) {
    const r = it.sp ? this.live.def.r : 2, ring = this.rings[i], stand = this.stands[this.live.spots.indexOf(it.sp)], toast = this.live.def.what === 'slice', was = this.age.get(it.id) ?? -1; this.age.set(it.id, it.age);
    this._at(it.s, it.d, toast ? 0 : r * 0.72, o.position); this._basis(o.quaternion); const k = it.fall, up = 1 - k;
    if (it.age < 0) { // on its way: the ring closes in as it comes down
      if (stand) { A.copy(o.position); o.position.lerpVectors(stand.top, A, k); o.position.y += Math.sin(k * Math.PI) * 24; } else if (toast) o.position.y += up * up * 55; else o.position.addScaledVector(Y, up * 70).addScaledVector(W.set(this.f.T[0], 0, this.f.T[2]), up * 46);
      o.visible = k > 0; o.quaternion.multiply(Q.setFromAxisAngle(A.set(1, 0.3, 0.2).normalize(), up * (toast ? 12 : 9)));
      ring.visible = true; this._shade(ring, it.s, it.d, r * (2.5 + up * 3)); this._shade(disc, it.s, it.d, r * 2.3 * (0.25 + 0.75 * k));
      if (!toast && k > 0 && Math.random() < 0.8) this._trail(o.position);
    } else {
      const land = Math.exp(-it.age * 9) * Math.cos(it.age * 26) * 0.35; o.scale.set(r * (1 + land), r * (1 - land), r * (1 + land)); if (toast) o.scale.multiplyScalar(0.62); o.scale.multiplyScalar(1 - it.gone * it.gone + 0.0001); o.quaternion.multiply(Q.setFromAxisAngle(Y, i * 1.9)); this._shade(disc, it.s, it.d, r * 2.3 * (1 - it.gone)); if (was < 0) this._thud(o.position, r); return;
    }
    o.scale.setScalar(toast ? r * 0.62 : r);
  }
  _cross(it, o, disc) {
    const crab = this.live.def.what === 'crab', q = this.t * (crab ? 13 : 5) + it.id, h = crab ? Math.abs(Math.sin(q)) * 0.35 : 0.5 + Math.sin(q) * 0.25; this._at(it.s, it.d, h, o.position); this._basis(o.quaternion);
    o.quaternion.multiply(Q.setFromAxisAngle(Z, Math.sin(q) * (crab ? 0.13 : 0.04) - it.dir * 0.06)); o.scale.setScalar((crab ? 0.92 : 1) * ease(it.grow) + 0.0001); this._shade(disc, it.s, it.d, 5 * it.grow);
  }

  _swipe(dt, items) {
    const { live, race, view, zone } = this, at = view.seats.map((s) => view.cars[s.slot].p); zone.visible = false;
    this.stands.forEach((c, i) => {
      if (!c) return; const it = items.find((q) => q.sp === live.spots[i]), t = this.t + c.ph; c.g.position.y = 0;
      // it watches you go by, whoever is closer
      A.copy(at.reduce((p, q) => (q.distanceToSquared(c.g.position) < p.distanceToSquared(c.g.position) ? q : p))).sub(c.g.position); const yaw = clamp(turn(Math.atan2(A.x, A.z) - c.face), -1.1, 1.1), k = 1 - Math.exp(-6 * dt); c.head.rotation.y += (yaw - c.head.rotation.y) * k; c.head.rotation.x = 0.28 + Math.sin(t * 0.7) * 0.05; c.head.rotation.z = Math.sin(t * 0.9) * 0.08; c.head.position.y = 27 + Math.sin(t * 1.3) * 0.2;
      const shoulder = SH.set(-4.6, 17, 3.5); // the free arm, in the cat's own space
      HAND.set(-4.8, 9.5 + Math.sin(t * 2) * 0.2, 8.5);
      if (it) {
        const rise = ease(clamp(it.q / 0.7, 0, 1)), shake = it.q > 0.7 && it.q < SWIPE.warn ? Math.sin(it.q * 55) * 0.35 : 0, slam = it.down * it.down, home = ease(it.back);
        const edge = race.track.hw[race.track.index(it.s)] * 0.05 * live.spots[i].side + 2.4 * live.spots[i].side; this._at(it.s, edge, 1.5, HIT); c.g.worldToLocal(HIT); HIT.x -= shake;
        const high = v3().set(HIT.x * 0.5 - 2.5, 27, HIT.z * 0.62); HAND.lerp(high, rise * (1 - slam)).lerp(HIT, slam); if (home > 0) HAND.lerp(v3().set(-4.8, 9.5, 8.5), home);
        if (it.q < SWIPE.hold) { zone.visible = it.q < SWIPE.strike; const hw = race.track.hw[race.track.index(it.s)]; this._at(it.s, live.spots[i].side * hw * 0.525, 0.16, zone.position); this._basis(zone.quaternion); zone.scale.set(hw * 0.95, 1, 7); }
        const was = this.age.get(it.id) ?? 0; if (was < 1 && it.down >= 1) this._thud(this._at(it.s, edge, 0.4, v3()), 2.6); this.age.set(it.id, it.down);
      }
      const len = shoulder.distanceTo(HAND); c.arm.position.copy(shoulder); c.arm.quaternion.setFromUnitVectors(Z, W.copy(HAND).sub(shoulder).normalize()); c.arm.scale.set(1.35, 1.35, len / 0.92); c.paw.position.copy(HAND); c.paw.rotation.set(it && it.down > 0.3 && !it.back ? 0 : 0.5, 0, 0);
    });
  }

  _thud(p, r) { const d = this.view.near(p); if (d > 150) return; this.view.audio.play('thud', clamp(1.2 - d / 150, 0.15, 1)); for (const s of this.view.seats) if (this.view.cars[s.slot].p.distanceTo(p) < 45) s.cam.kick(0.22); this._puff(p, r, 10); if (this.live.def.kind === 'drop' && this.live.def.what !== 'slice') for (let k = 0; k < 16; k++) { B.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(26); this.view.sparks.emit(p, B, { life: 0.5, size: 0.14, color: this.live.def.what === 'meteor' ? '#7ff0ff' : '#ff9a3a', g: 30, stretch: 0.02 }); } }
  _puff(p, r, n) { const snow = this.live.def.what === 'snowball'; for (let k = 0; k < n; k++) { W.set((Math.random() - 0.5) * r * 1.6, -r * 0.6 + Math.random() * 0.4, (Math.random() - 0.5) * r * 1.6).add(p); B.set(Math.random() - 0.5, 0.4 + Math.random() * 0.4, Math.random() - 0.5).multiplyScalar(9); this.view.dust.emit(W, B, { life: 0.5, size: 0.6, grow: 4, color: snow ? '#ffffff' : this.view.theme.night ? '#8f88a8' : '#ece6da', a: snow ? 0.5 : 0.28, drag: 3 }); } }
  _trail(p) { const ice = this.live.def.what === 'meteor'; B.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(5); this.view.sparks.emit(p, B, { life: 0.45, size: 0.3, color: ice ? '#8fe9ff' : Math.random() < 0.5 ? '#ffb13a' : '#ff5a14', g: 2 }); }
  dispose() { this.mat?.dispose(); }
}
