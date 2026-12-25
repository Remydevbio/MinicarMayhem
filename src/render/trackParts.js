import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uv, vec3, mix, fract, smoothstep, sin, time, uniform, positionLocal, length, atan, instancedBufferAttribute, step } from 'three/tsl';
import { makeFrame } from '../sim/trackBuilder.js';
import { Machines, PUNCH } from '../sim/machines.js';

const V = (a, k = 1) => new THREE.Vector3(a[0] * k, a[1] * k, a[2] * k), M = new THREE.Matrix4(), HIGH = 8.3, RIB = 11.5, RING = 7.7, tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
/** The roof of a tunnel: from rail to rail, flat enough on top to stay out of the way of a road above. */
const arch = (n) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.cos(a), Math.sin(a) ** 0.55]; });
/** A boxing glove that points along +x, knuckles at 0. */
function glove() {
  const ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, hex = '#e3202b') => tint(new THREE.SphereGeometry(r, 20, 14).scale(sx, sy, sz).translate(x, y, z), hex), tube = (r0, r1, l, x, hex) => tint(new THREE.CylinderGeometry(r0, r1, l, 24).rotateZ(-Math.PI / 2).translate(x, 0, 0), hex);
  return mergeGeometries([ball(1.5, -1.5, 0.1, 0, 1, 1, 1.12), ball(1.18, -2.5, -0.05, 0, 1.1, 1, 1.12), ball(0.72, -1.5, 0.85, 1.15, 1.35, 0.8, 0.8), tube(1.12, 1.22, 1.1, -3.5, '#e3202b'), tube(1.3, 1.3, 0.55, -4.1, '#fff4dc')]);
}
function spring() { const p = []; for (let i = 0; i <= 130; i++) { const a = (i / 130) * Math.PI * 2 * 9; p.push(new THREE.Vector3(i / 130, Math.cos(a) * 0.62, Math.sin(a) * 0.62)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 260, 0.11, 6); }

/** What stands on, over and beside a track: tunnels, rings of fire and boxing gloves. Used in races and on the builder's table. */
export class TrackParts {
  constructor() {
    this.group = new THREE.Group(); this.f = makeFrame(); this.glow = uniform(new THREE.Color('#fff')); this.night = uniform(0); this.gloves = []; this.temp = []; const g = this.glow;
    const glass = this.glass = new THREE.MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.08, metalness: 0 }), edge = smoothstep(0.32, 0.5, uv().x.sub(0.5).abs()); glass.colorNode = mix(vec3(0.85, 0.95, 1), g, 0.35); glass.opacityNode = edge.mul(0.2).add(0.09); glass.emissiveNode = g.mul(this.night.mul(0.12).add(0.03));
    this.frame = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.3, clearcoat: 0.8 });
    this.fire = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const p = positionLocal, r = length(p.xy).sub(RING), a = atan(p.y, p.x), up = p.y.div(RING).mul(0.45).add(1), n = sin(a.mul(9).add(time.mul(6))).add(sin(a.mul(17).sub(time.mul(9.5)))).add(sin(a.mul(31).add(time.mul(13)))).mul(0.17).add(0.62), tongue = n.mul(up), h = r.div(2.9), body = smoothstep(tongue, tongue.mul(0.25), h).mul(smoothstep(-0.32, 0.02, h));
    this.fire.colorNode = mix(vec3(1, 0.1, 0), vec3(1, 0.62, 0.06), smoothstep(0.7, 0.05, h)).mul(1.3); this.fire.opacityNode = body;
    this.hoop = new THREE.MeshStandardNodeMaterial({ color: '#2a1206', roughness: 0.5 }); this.hoop.emissiveNode = vec3(1, 0.2, 0.02).mul(sin(uv().x.mul(60).add(time.mul(8))).mul(0.25).add(0.75));
    this.toy = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 0.8 }); this.steel = new THREE.MeshStandardNodeMaterial({ color: '#c9ced8', metalness: 0.85, roughness: 0.3 });
    this.geo = { glove: glove(), spring: spring(), hoop: new THREE.TorusGeometry(RING, 0.42, 12, 64), fire: new THREE.RingGeometry(RING - 1, RING + 3.6, 96, 6), post: new THREE.CylinderGeometry(0.4, 0.55, 1, 12), box: mergeGeometries([tint(new THREE.BoxGeometry(3.4, 3.5, 4.2), '#2456ff'), tint(new THREE.CylinderGeometry(1.5, 1.5, 0.3, 24).rotateZ(Math.PI / 2).translate(-1.72, 0.1, 0), '#ffc914'), tint(new THREE.BoxGeometry(3.7, 0.5, 4.5).translate(0, 1.85, 0), '#1b1430')]), flat: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2) };
    const pts = arch(24).map(([x, y]) => new THREE.Vector3(x, y, 0)); this.geo.rib = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.034, 6);
  }
  _put(geo, mat, shadow = false) { const o = new THREE.Mesh(geo, mat); o.castShadow = o.receiveShadow = shadow; o.frustumCulled = false; this.group.add(o); return o; }
  /** A position beside or above the road at `s`; leaves the frame in this.f. */
  _at(o, s, d, h) { const f = this.f; this.track.at(s, f); o.position.set(...f.p).addScaledVector(V(f.R), d).addScaledVector(V(f.N), h); return o; }
  _turn(o, side) { const { R, N, T } = this.f; o.quaternion.setFromRotationMatrix(M.makeBasis(V(R, -side), V(N), V(T, side))); return o; }
  clear() { this.group.clear(); for (const o of this.temp) o.dispose(); this.temp = []; this.gloves = []; }
  set(track, theme) {
    this.clear(); this.track = track; this.glow.value.set(theme.glow); this.night.value = theme.night ? 1 : 0; this.frame.color.set(theme.post); const of = (t) => track.features.filter((f) => f.type === t);
    for (const t of of('tunnel')) this._tunnel(t); for (const r of of('ring')) this._ring(r.from);
    this.gloves = new Machines(track).gloves.map((g) => {
      const zone = this._put(this.geo.flat, new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })), on = uniform(0); this.temp.push(zone.material); zone.material.colorNode = mix(vec3(1, 0.75, 0.05), vec3(1, 0.1, 0.05), on); zone.material.opacityNode = step(0.5, fract(uv().x.mul(5).add(uv().y.mul(1.2)))).mul(0.4).add(0.12).mul(on.mul(0.75).add(0.25)).mul(smoothstep(0, 0.06, uv().y)).mul(smoothstep(1, 0.94, uv().y));
      this._at(zone, g.s, (g.side * g.hw + Machines.edge(g, 1)) / 2, 0.08); this._turn(zone, 1); zone.scale.set(Math.abs(g.side * g.hw - Machines.edge(g, 1)), 1, 4.4);
      const box = this._put(this.geo.box, this.toy, true); this._at(box, g.s, g.side * (g.hw + 2.9), 1.75); this._turn(box, -g.side); return { g, on, zone, was: 0, fist: this._turn(this._put(this.geo.glove, this.toy, true), g.side), coil: this._turn(this._put(this.geo.spring, this.steel, true), g.side) };
    }); this.update(0); return this;
  }
  _tunnel(t) {
    const { track, f } = this, L = track.delta(t.to, t.from), n = Math.ceil(L / 4), prof = arch(14), W = prof.length, P = [], U = [], N = [], I = [];
    for (let i = 0; i <= n; i++) { track.at(t.from + (L * i) / n, f); prof.forEach(([x, y], k) => { const w = f.hw + 1.1; for (let c = 0; c < 3; c++) { P.push(f.p[c] + f.R[c] * x * w + f.N[c] * (y * HIGH)); N.push(f.R[c] * x + f.N[c] * y); } U.push(k / (W - 1), (L * i) / n / 10); if (i && k) { const a = (i - 1) * W + k - 1, b = i * W + k - 1; I.push(a, a + 1, b, a + 1, b + 1, b); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const roof = this._put(g, this.glass); roof.renderOrder = 3;
    const m = Math.floor(L / RIB) + 1, at = new Float32Array(m), lit = new THREE.MeshStandardNodeMaterial({ roughness: 0.3 }); const run = instancedBufferAttribute(new THREE.InstancedBufferAttribute(at, 1)), wave = fract(run.div(92).sub(time.mul(1.5))), hot = smoothstep(0.55, 1, wave).mul(1.7).add(0.22); lit.colorNode = mix(vec3(0.9), this.glow, 0.7); lit.emissiveNode = this.glow.mul(hot).mul(this.night.mul(0.9).add(0.8));
    const ribs = new THREE.InstancedMesh(this.geo.rib, lit, m); for (let k = 0; k < m; k++) { at[k] = k * RIB; track.at(t.from + Math.min(L, k * RIB), f); const w = f.hw + 1.25; M.makeBasis(V(f.R, w), V(f.N, HIGH + 0.1), V(f.T, -8)); M.setPosition(...f.p); ribs.setMatrixAt(k, M); } ribs.frustumCulled = false; this.group.add(ribs); this.temp.push(g, lit, ribs);
  }
  _ring(s) {
    const { track } = this, fire = this._turn(this._at(this._put(this.geo.fire, this.fire), s, 0, 2.7), 1); this._turn(this._at(this._put(this.geo.hoop, this.hoop, true), s, 0, 2.7), 1); fire.renderOrder = 4;
    for (const side of [-1, 1]) { // legs, where nothing is in their way
      const p = this._at(new THREE.Object3D(), s, side * (RING + 0.3), 2.4).position.clone(); let ok = p.y > 1; for (let j = 0; j < track.n && ok; j += 2) if (track.pos[j * 3 + 1] < p.y - 1 && Math.hypot(track.pos[j * 3] - p.x, track.pos[j * 3 + 2] - p.z) < track.hw[j] + 2 && Math.abs(track.delta(j * track.ds, s)) > 30) ok = false;
      if (ok) { const o = this._put(this.geo.post, this.frame, true); o.position.set(p.x, p.y / 2, p.z); o.scale.set(1, p.y, 1); }
    }
  }
  /** `clock` is the race time, so that what you see is what hits you. `punched(p, side)` is called when a glove shoots out. */
  update(clock, punched) {
    for (const o of this.gloves) {
      const { g } = o, { q, out } = Machines.at(g, clock), ready = q < PUNCH.warn, shake = ready && q > 0.1 ? Math.sin(q * 70) * 0.16 : 0, x = Machines.edge(g, out) + g.side * (ready ? Math.sin((q / PUNCH.warn) * Math.PI) * 0.7 : 0) + shake, wall = g.side * (g.hw + 1.3);
      this._at(o.fist, g.s, x, 1.75); const len = Math.max(0.3, Math.abs(wall - x) - 4); this._at(o.coil, g.s, wall, 1.75); o.coil.scale.set(len, 1, 1); o.coil.visible = Math.abs(wall - x) > 4.2; o.on.value = ready ? 0.55 + 0.45 * Math.sin(clock * 30) : out > 0 ? 1 : 0; if (out > 0.3 && o.was <= 0.3) punched?.(o.fist.position, g); o.was = out;
    }
  }
  dispose() { this.clear(); for (const g of Object.values(this.geo)) g.dispose(); for (const m of [this.glass, this.frame, this.fire, this.hoop, this.toy, this.steel]) m.dispose(); }
}
