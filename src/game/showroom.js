import * as THREE from 'three/webgpu';
import { uv, length, smoothstep, vec3, vec4, mix, step, fract, atan, abs, color } from 'three/tsl';
import { loadHDR, loadGLB } from '../render/engine.js';
import { buildCar, loadCars, hasCar } from '../render/carModel.js';
import { tune } from '../data/garage.js';
import { propMaterial } from '../render/world.js';

/** Menu backdrop: the player's car on a turntable, on the floor of the playroom. */
export class Showroom {
  constructor(engine) { this.engine = engine; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(34, 1, 0.1, 400); this.angle = 0.7; this.drag = 0; this.view = 'home'; this.off = 0; this.pos = new THREE.Vector3(7, 3, 9); }
  async init(look) {
    await loadCars([look.chassis]); const s = this.scene, [hdr, glb] = await Promise.all([loadHDR('playroom'), loadGLB('props')]);
    s.environment = hdr; s.environmentIntensity = 0.85; s.background = new THREE.Color('#ff7a1a');
    const g = new THREE.PlaneGeometry(160, 160); g.rotateX(-Math.PI / 2); const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.55 }), p = uv().sub(0.5).mul(160), r = length(p), a = atan(p.y, p.x).div(6.28318).mul(36);
    // sunburst card, like the backing of a blister pack
    m.colorNode = mix(mix(color('#ff7a1a'), color('#ffb21c'), step(0.5, fract(a))), color('#ff7a1a'), smoothstep(30, 62, r)); const fl = new THREE.Mesh(g, m); fl.receiveShadow = true; s.add(fl); s.fog = new THREE.Fog('#ff7a1a', 26, 74);
    const ped = new THREE.Group(), mk = (r0, r1, h, y, c, o = {}) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 64), new THREE.MeshPhysicalNodeMaterial({ color: c, roughness: 0.3, clearcoat: 1, ...o })); q.position.y = y; q.receiveShadow = q.castShadow = true; ped.add(q); };
    mk(3.5, 3.7, 0.3, 0.15, '#1b1430'); mk(3.3, 3.3, 0.08, 0.34, '#2456ff'); s.add(ped); this.turn = new THREE.Group(); this.turn.position.y = 0.38; s.add(this.turn);
    const geo = {}; glb.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; }); const pm = propMaterial();
    for (const [n, x, z, sc, ry] of [['ball', -13, -15, 0.42, 0], ['bricks', -22, -13, 0.5, 0.9], ['blockA', 1.5, -19, 0.5, 0.35], ['pencil', 4, -10, 0.24, 0.35], ['robot', 13, -16, 0.42, -0.5], ['duck', 9, -9, 0.2, -0.6], ['books', 24, -12, 0.42, 0.5]]) { const q = new THREE.Mesh(geo[n], pm); q.position.set(x, 0, z); q.scale.setScalar(sc); q.rotation.y = ry; q.castShadow = q.receiveShadow = true; s.add(q); }
    const sun = new THREE.DirectionalLight('#fff0d8', 3); sun.position.set(9, 16, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, far: 60 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4; s.add(sun);
  }
  /** Shows a car at once in its light version and swaps in the full model when that has arrived. */
  setCar(look) { this.look = look; this._build(look); if (!hasCar(look.chassis)) loadCars([look.chassis]).then(() => { if (this.look === look) this._build(look); }).catch(() => {}); }
  _build(look) { if (this.car) { this.turn.remove(this.car.group); this.car.dispose(); } this.car = buildCar(look); this.turn.add(this.car.group); this.car.update(0, { speed: 0, steer: 0, slip: 0 }); }
  pop() { this.car?.land(16); }
  show() { this.engine.use(this.scene, this.cam); }
  frame(dt) {
    this.spin = (this.spin ?? 0.35) + (0.35 - (this.spin ?? 0.35)) * Math.min(1, dt * 1.5); this.angle += (this.spin + this.drag) * dt; this.turn.rotation.y = this.angle;
    this.car?.update(dt, { speed: 0, steer: Math.sin(this.angle * 0.7) * 0.6, slip: 0, boosting: false });
    // shift the picture so the car sits in the free part of the screen
    const T = { home: [0.17, 10.5, 2.9], garage: [-0.2, 9.6, 2.7], tracks: [0, 13, 4.2], other: [0, 13, 4] }[this.view] ?? [0, 13, 4], k = Math.min(1, dt * 5), wide = Math.min(1, this.cam.aspect / 1.6);
    this.off += (T[0] - this.off) * k; this.pos.lerp(V.set(T[1] * 0.35, T[2], T[1]), k); const big = 1 + Math.max(0, tune(this.look?.chassis).len - 4.6) * 0.1; this.cam.position.copy(this.pos).multiplyScalar(big / Math.max(0.55, wide)); this.cam.lookAt(0, 0.95, 0);
    const w = innerWidth, h = innerHeight; this.cam.setViewOffset(w, h, -this.off * w, 0, w, h);
    this.engine.uBlur.value = 0; this.engine.uBloom.value = 0.12;
  }
}
const V = new THREE.Vector3();
