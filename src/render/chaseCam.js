import * as THREE from 'three/webgpu';
import { makeFrame } from '../sim/trackBuilder.js';
const v = (a) => new THREE.Vector3(a[0], a[1], a[2]), MODES = [{ back: 8.6, up: 3.5, look: 9 }, { back: 12.5, up: 5.4, look: 10 }, { back: -0.6, up: 1.75, look: 14 }];

/** Third-person camera: follows the car's own up vector through loops, widens and shakes with speed. */
export class ChaseCam {
  constructor(aspect) { this.cam = new THREE.PerspectiveCamera(66, aspect, 0.3, 4200); this.up = new THREE.Vector3(0, 1, 0); this.dir = new THREE.Vector3(0, 0, 1); this.pos = new THREE.Vector3(); this.shake = 0; this.mode = 0; this.fov = 66; this.t = 0; this.first = true; this.f = makeFrame(); }
  cycle() { this.mode = (this.mode + 1) % MODES.length; this.first = true; }
  kick(a) { this.shake = Math.min(1.1, this.shake + a); }
  update(dt, car, p, fwd, up, { boost = 0, lookBack = false, still = false } = {}) {
    const m = MODES[this.mode], sp = car.speed, k = (r) => (this.first ? 1 : 1 - Math.exp(-r * dt)); this.t += dt;
    // aim between the nose and the road ahead so corners open up early
    car.track.at(car.s + 10 + sp * 0.3, this.f); const ahead = v(this.f.p).addScaledVector(v(this.f.R), car.d * 0.6).sub(p).normalize();
    const want = fwd.clone().multiplyScalar(0.62).addScaledVector(ahead, 0.38).normalize(); if (lookBack) want.copy(fwd).negate();
    this.dir.lerp(want, lookBack ? 1 : k(m.back < 0 ? 16 : 7.5)).normalize(); this.up.lerp(up, k(car.mode === 1 ? 4 : 8)).normalize();
    const flat = this.up.clone().addScaledVector(this.dir, -this.up.dot(this.dir)).normalize();
    const stretch = THREE.MathUtils.clamp((sp - 60) / 60, 0, 1), long = (car.k.len - 4.4) * 0.55, back = m.back + (m.back > 0 ? long + stretch * 1.5 + boost * 0.9 : 0);
    const c = this.cam; c.position.copy(p).addScaledVector(this.dir, -back).addScaledVector(flat, m.up);
    this.shake = Math.max(0, this.shake - dt * 2.4); const a = this.shake ** 2 * 0.55 + stretch ** 2 * 0.035 + boost * 0.03;
    if (!still) { c.position.addScaledVector(flat, Math.sin(this.t * 71) * a).addScaledVector(D.crossVectors(this.dir, flat), Math.sin(this.t * 57 + 1) * a); }
    c.up.copy(flat); c.lookAt(D.copy(p).addScaledVector(this.dir, m.look).addScaledVector(flat, m.back < 0 ? 1.4 : 1.6));
    const fov = 62 + 24 * THREE.MathUtils.clamp(sp / 105, 0, 1.15) ** 1.6 + boost * 8; this.fov += (fov - this.fov) * k(5);
    // widescreen phones: keep the horizontal view sensible
    c.fov = c.aspect > 1.9 ? this.fov * (1 - Math.min(0.14, (c.aspect - 1.9) * 0.4)) : c.aspect < 1 ? Math.min(105, this.fov * 1.3) : this.fov; c.updateProjectionMatrix(); this.first = false;
  }
}
const D = new THREE.Vector3();
