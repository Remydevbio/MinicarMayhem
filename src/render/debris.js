import * as THREE from 'three/webgpu';
const Q = new THREE.Quaternion(), V = new THREE.Vector3();

/** Toy-car bits in flight: they bounce on the road they came off for a moment, then drop to the floor and vanish. */
export class Debris {
  constructor(scene, max = 36) { this.scene = scene; this.max = max; this.list = []; }
  /** `meshes` are in the space of `group`; `vel` is the car's speed, `up` the road's normal, `kick` how hard it was hit. */
  add(meshes, group, vel, up, kick) {
    group.updateMatrixWorld();
    for (const m of meshes) {
      if (this.list.length >= this.max) this._drop(this.list.shift());
      const own = m.scale.clone(); m.position.applyMatrix4(group.matrixWorld); m.quaternion.copy(group.quaternion); m.scale.copy(own); m.castShadow = true; this.scene.add(m);
      const r = () => Math.random() - 0.5, v = V.set(r() * kick, 0, r() * kick).addScaledVector(up, kick * (0.5 + Math.random() * 0.5)).addScaledVector(vel, 0.55);
      this.list.push({ m, own, v: v.clone(), w: new THREE.Vector3(r(), r(), r()).multiplyScalar(26), at: group.position.clone(), up: up.clone(), t: 0, life: 1.7 + Math.random() * 0.6 });
    }
  }
  _drop(o) { o.m.removeFromParent(); if (o.m.userData.own) o.m.geometry.dispose(); }
  update(dt) {
    if (!dt) return;
    this.list = this.list.filter((o) => {
      o.t += dt; if (o.t > o.life) { this._drop(o); return false; }
      o.v.y -= 34 * dt; o.m.position.addScaledVector(o.v, dt); const w = o.w.length();
      if (w > 0.01) o.m.quaternion.premultiply(Q.setFromAxisAngle(V.copy(o.w).divideScalar(w), w * dt));
      const h = o.up.y > 0.6 && o.t < 1 ? V.copy(o.m.position).sub(o.at).dot(o.up) - 0.2 : o.m.position.y - 0.3, n = o.up.y > 0.6 && o.t < 1 ? o.up : UP, into = o.v.dot(n);
      if (h < 0 && into < 0) { o.m.position.addScaledVector(n, -h); o.v.addScaledVector(n, -into * 1.5).multiplyScalar(0.72); o.w.multiplyScalar(0.7); }
      o.m.scale.copy(o.own).multiplyScalar(Math.min(1, (o.life - o.t) / 0.25)); return true;
    });
  }
  dispose() { this.list.forEach((o) => this._drop(o)); this.list = []; }
}
const UP = new THREE.Vector3(0, 1, 0);
