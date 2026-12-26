import * as THREE from 'three/webgpu';
import { uv, length, smoothstep, vec3, vec4, mix, step, fract, atan, abs, color } from 'three/tsl';
import { loadHDR, loadGLB } from '../render/engine.js';
import { buildCar, loadCars, hasCar } from '../render/carModel.js';
import { tune } from '../data/garage.js';
import { propMaterial } from '../render/world.js';
import { TrackModel } from '../render/trackModel.js';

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
    mk(3.5, 3.7, 0.3, 0.15, '#1b1430'); mk(3.3, 3.3, 0.08, 0.34, '#2456ff'); s.add(ped); this.ped = ped; this.turn = new THREE.Group(); this.turn.position.y = 0.38; s.add(this.turn);
    this.props = new THREE.Group(); s.add(this.props); const geo = {}; glb.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; }); const pm = propMaterial();
    for (const [n, x, z, sc, ry] of [['ball', -13, -15, 0.42, 0], ['bricks', -22, -13, 0.5, 0.9], ['blockA', 1.5, -19, 0.5, 0.35], ['pencil', 4, -10, 0.24, 0.35], ['robot', 13, -16, 0.42, -0.5], ['duck', 9, -9, 0.2, -0.6], ['books', 24, -12, 0.42, 0.5]]) { const q = new THREE.Mesh(geo[n], pm); q.position.set(x, 0, z); q.scale.setScalar(sc); q.rotation.y = ry; q.castShadow = q.receiveShadow = true; this.props.add(q); }
    const sun = new THREE.DirectionalLight('#fff0d8', 3); sun.position.set(9, 16, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, far: 60 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4; s.add(sun);
  }
  /** Shows a car at once in its light version and swaps in the full model when that has arrived. */
  setCar(look) { this.look = look; this._build(look); if (!hasCar(look.chassis)) loadCars([look.chassis]).then(() => { if (this.look === look) this._build(look); }).catch(() => {}); }
  _build(look) { if (this.car) { this.turn.remove(this.car.group); this.car.dispose(); } this.car = buildCar(look); this.turn.add(this.car.group); this.car.update(0, { speed: 0, steer: 0, slip: 0 }); }
  /** A second turntable for the car of player 2, or null for just one. */
  pair(look) {
    if (!look && !this.ped2) return; if (!this.ped2) { this.ped2 = this.ped.clone(); this.turn2 = new THREE.Group(); this.turn2.position.y = 0.38; this.scene.add(this.ped2, this.turn2); }
    this.two = !!look; this.look2 = look; for (const [o, x] of [[this.ped, -1], [this.turn, -1], [this.ped2, 1], [this.turn2, 1]]) o.position.x = this.two ? x * 5.2 : 0; this.ped2.visible = this.turn2.visible = this.two; if (this.car2) { this.turn2.remove(this.car2.group); this.car2.dispose(); this.car2 = null; } if (!look) return;
    const put = () => { if (this.car2) { this.turn2.remove(this.car2.group); this.car2.dispose(); } this.car2 = buildCar(look); this.turn2.add(this.car2.group); this.car2.update(0, { speed: 0, steer: 0, slip: 0 }); };
    put(); if (!hasCar(look.chassis)) loadCars([look.chassis]).then(() => { if (this.look2 === look) put(); }).catch(() => {});
  }
  /** Clears the turntable for a model of a track. `ontap` hears which piece was touched. */
  table(on, ontap = null) {
    if (on && !this.model) { this.model = new TrackModel(); this.scene.add(this.model.group); this._hands(); }
    if (on) this.pair(null); this.building = on; this.ontap = ontap; this.ped.visible = this.turn.visible = this.props.visible = !on; if (this.model) this.model.group.visible = on && !!this.model.track; if (on) { this.model.car(this.look); this.look3 = { a: 0.5, tilt: 0.72, zoom: 1, rest: 0 }; }
  }
  /** Drag to turn the table, pinch or wheel to come closer, tap to choose a piece. */
  _hands() {
    const el = this.engine.renderer.domElement, held = new Map(), span = () => { const [a, b] = [...held.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }; let moved = 0, gap = 0; const on = () => this.building && this.engine.scene === this.scene;
    el.addEventListener('pointerdown', (e) => { if (!on()) return; held.set(e.pointerId, { x: e.clientX, y: e.clientY }); el.setPointerCapture?.(e.pointerId); if (held.size === 1) moved = 0; else { moved = 99; gap = span(); } });
    el.addEventListener('pointermove', (e) => { const h = held.get(e.pointerId), v = this.look3; if (!h || !on()) return; const dx = e.clientX - h.x, dy = e.clientY - h.y; h.x = e.clientX; h.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy); v.rest = 4; if (held.size > 1) { const g = span(); this.zoom(g / (gap || g)); gap = g; } else if (moved > 6) { v.a -= dx * 0.008; v.tilt = Math.min(1.45, Math.max(0.25, v.tilt + dy * 0.006)); } });
    const up = (e) => { if (!held.delete(e.pointerId) || e.type !== 'pointerup' || moved > 8 || !on()) return; const p = new THREE.Vector2((e.clientX / this.engine.w) * 2 - 1, 1 - (e.clientY / this.engine.h) * 2), ray = new THREE.Raycaster(); ray.setFromCamera(p, this.cam); const hit = this.model.pick(ray); if (hit !== null) this.ontap?.(hit); };
    for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, up); el.addEventListener('wheel', (e) => { if (on()) this.zoom(Math.exp(-e.deltaY * 0.0012)); }, { passive: true });
  }
  zoom(k) { const v = this.look3; v.zoom = Math.min(3, Math.max(0.8, v.zoom * k)); v.rest = 4; }
  _table(dt) {
    const v = this.look3, { cam } = this; v.rest = Math.max(0, v.rest - dt); if (!v.rest) v.a += dt * 0.12; const k = Math.min(1, dt * 6), d = 27 / v.zoom / Math.min(1, Math.max(0.55, cam.aspect / 1.75)); this.off += (-0.21 - this.off) * k;
    this.pos.lerp(V.set(Math.sin(v.a) * Math.cos(v.tilt), Math.sin(v.tilt), Math.cos(v.a) * Math.cos(v.tilt)).multiplyScalar(d), k); cam.position.copy(this.pos); cam.lookAt(0, 0.7, 0); const { w, h } = this.engine; cam.setViewOffset(w, h, -this.off * w, h * 0.13, w, h); this.scene.fog.near = 60; this.scene.fog.far = 120; this.model.update(dt);
  }
  pop() { this.car?.land(16); }
  show() { this.engine.use(this.scene, this.cam); }
  frame(dt) {
    this.engine.uBlur.value = 0; this.engine.uBloom.value = 0.12; if (this.building) return this._table(dt); this.scene.fog.near = 26; this.scene.fog.far = 74;
    this.spin = (this.spin ?? 0.35) + (0.35 - (this.spin ?? 0.35)) * Math.min(1, dt * 1.5); this.angle += (this.spin + this.drag) * dt; this.turn.rotation.y = this.angle;
    this.car?.update(dt, { speed: 0, steer: Math.sin(this.angle * 0.7) * 0.6, slip: 0, boosting: false }); if (this.two) { this.turn2.rotation.y = -this.angle; this.car2?.update(dt, { speed: 0, steer: Math.sin(this.angle * 0.7) * -0.6, slip: 0, boosting: false }); }
    // shift the picture so the car sits in the free part of the screen
    const T = { home: [0.17, 10.5, 2.9], garage: [-0.2, 9.6, 2.7], tracks: [0, 13, 4.2], duo: [0, 19, 5.2, 0, 0.1], other: [0, 13, 4] }[this.view] ?? [0, 13, 4], k = Math.min(1, dt * 5), wide = Math.min(1, this.cam.aspect / 1.6);
    this.off += (T[0] - this.off) * k; this.pos.lerp(V.set(T[1] * (T[3] ?? 0.35), T[2], T[1]), k); const big = 1 + Math.max(0, tune(this.look?.chassis).len - 4.6) * 0.1; this.cam.position.copy(this.pos).multiplyScalar(big / Math.max(0.55, wide)); this.cam.lookAt(0, 0.95, 0);
    const { w, h } = this.engine; this.cam.setViewOffset(w, h, -this.off * w, -(this.low = (this.low ?? 0) + ((T[4] ?? 0) - (this.low ?? 0)) * k) * h, w, h);
  }
}
const V = new THREE.Vector3();
