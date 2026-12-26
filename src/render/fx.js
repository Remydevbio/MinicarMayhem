import * as THREE from 'three/webgpu';
import { attribute, instancedBufferAttribute, uv, length, smoothstep, vec4, uniform, float } from 'three/tsl';

const M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), D = new THREE.Vector3();

/** Pooled billboards: sparks, dust, confetti. One draw call each for lit and additive, and for every camera they have to face. */
export class Particles {
  constructor(scene, max, additive, cams = 1) {
    this.max = max; this.i = 0; this.list = Array.from({ length: max }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), g: 0, size: 1, grow: 0, t: 1, a: 1, stretch: 0 }));
    const g = new THREE.PlaneGeometry(1, 1); this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.col.setUsage(THREE.DynamicDrawUsage);
    const c = instancedBufferAttribute(this.col), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
    m.colorNode = c.rgb; m.opacityNode = c.a.mul(smoothstep(1, additive ? 0.2 : 0, length(uv().sub(0.5)).mul(2)));
    this.meshes = Array.from({ length: cams }, (_, i) => { const q = new THREE.InstancedMesh(g, m, max); q.frustumCulled = false; q.renderOrder = 5; if (cams > 1) q.layers.set(i + 1); scene.add(q); return q; });
  }
  emit(p, v, { life = 0.5, size = 0.4, grow = 0, g = 0, color = '#fff', a = 1, stretch = 0, drag = 0 } = {}) {
    const o = this.list[this.i], k = this.i; this.i = (this.i + 1) % this.max;
    o.p.copy(p); o.v.copy(v); o.life = o.t = life; o.size = size; o.grow = grow; o.g = g; o.a = a; o.stretch = stretch; o.drag = drag;
    const c = C.set(color); this.col.setXYZW(k, c.r, c.g, c.b, a);
  }
  update(dt, ...cams) {
    this.list.forEach((o, i) => {
      if (o.life <= 0) { M.makeScale(0, 0, 0); for (const q of this.meshes) q.setMatrixAt(i, M); return; }
      o.life -= dt; o.v.y -= o.g * dt; if (o.drag) o.v.multiplyScalar(Math.exp(-o.drag * dt)); o.p.addScaledVector(o.v, dt); o.size += o.grow * dt;
      const k = Math.max(0, o.life / o.t); this.col.setW(i, o.a * k);
      this.meshes.forEach((mesh, n) => {
        const cam = cams[n];
        if (o.stretch) { // align the quad with its motion
          D.copy(o.v); const l = D.length(); D.normalize(); P.subVectors(cam.position, o.p).cross(D).normalize(); const z = new THREE.Vector3().crossVectors(P, D);
          M.makeBasis(P.multiplyScalar(o.size), D.multiplyScalar(o.size + l * o.stretch), z).setPosition(o.p);
        } else M.compose(o.p, cam.quaternion, S.setScalar(o.size));
        mesh.setMatrixAt(i, M);
      });
    });
    for (const q of this.meshes) q.instanceMatrix.needsUpdate = true; this.col.needsUpdate = true;
  }
}
const C = new THREE.Color();

/** World-space streaks that wrap around the camera; they stand still, so passing them reads as speed. */
export class SpeedLines {
  constructor(scene, n = 70, layer = 0) {
    this.n = n; const g = new THREE.BoxGeometry(0.035, 0.035, 1), m = new THREE.MeshBasicNodeMaterial({ color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.o = uniform(0); m.opacityNode = this.o; this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.layers.set(layer); scene.add(this.mesh);
    this.p = Array.from({ length: n }, () => new THREE.Vector3(1e6, 0, 0));
  }
  update(cam, vel, speed) {
    const k = THREE.MathUtils.clamp((speed - 62) / 45, 0, 1); this.o.value = k * 0.42; this.mesh.visible = k > 0.01; if (!this.mesh.visible) return;
    D.copy(vel).normalize(); Q.setFromUnitVectors(Z, D); const u = P.set(0, 1, 0).applyQuaternion(Q).clone(), r = new THREE.Vector3(1, 0, 0).applyQuaternion(Q);
    this.p.forEach((p, i) => {
      S.subVectors(p, cam.position); const a = S.dot(D);
      if (a < -6 || a > 170 || S.lengthSq() > 3e4) { const t = Math.random() * 6.283, d = 7 + Math.random() * 22; p.copy(cam.position).addScaledVector(D, 40 + Math.random() * 120).addScaledVector(u, Math.sin(t) * d * 0.7 + 3).addScaledVector(r, Math.cos(t) * d); }
      this.mesh.setMatrixAt(i, M.compose(p, Q, S.set(1, 1, 3 + k * 9)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const Z = new THREE.Vector3(0, 0, 1);

/** Two-lane light trail behind a boosting or drifting car. */
export class Trail {
  constructor(scene, color, n = 34) {
    this.n = n; this.pts = []; const g = this.g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 4 * 3), 3); this.al = new THREE.BufferAttribute(new Float32Array(n * 4), 1);
    this.pos.setUsage(THREE.DynamicDrawUsage); this.al.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('aA', this.al);
    const idx = []; for (let i = 0; i < n - 1; i++) for (const o of [0, 2]) { const a = i * 4 + o, b = a + 4; idx.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(idx);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, color }); m.opacityNode = attribute('aA', 'float');
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  update(p, left, up, power) {
    this.pts.unshift({ p: p.clone(), l: left.clone(), u: up.clone(), a: power }); if (this.pts.length > this.n) this.pts.pop();
    let any = false;
    for (let i = 0; i < this.n; i++) {
      const q = this.pts[Math.min(i, this.pts.length - 1)], a = q.a * (1 - i / this.n); if (a > 0.01) any = true;
      [0.62, 0.95, -0.95, -0.62].forEach((x, k) => { const j = i * 4 + k; this.pos.setXYZ(j, q.p.x + q.l.x * x + q.u.x * 0.12, q.p.y + q.l.y * x + q.u.y * 0.12, q.p.z + q.l.z * x + q.u.z * 0.12); this.al.setX(j, a * 0.75); });
    }
    this.mesh.visible = any; if (any) { this.pos.needsUpdate = true; this.al.needsUpdate = true; }
  }
}
