import * as THREE from 'three/webgpu';
import { F_GAP, F_OPEN, makeFrame } from '../sim/trackBuilder.js';
import { buildCar } from './carModel.js';
import { TrackParts } from './trackParts.js';

const col = (h) => new THREE.Color(h), M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), SIZE = 8.6;
// strips across the road: x0, y0, x1, y1 (x in half widths plus an offset), normal, what it is
const STRIPS = [[-1, 1.8, 0, 1, -1.8, 0, 0, 1, 'deck'], [-1, 0, 0, -1, 1.8, 0, 0, 1, 'line'], [1, -1.8, 0, 1, 0, 0, 0, 1, 'line'], [-1, -1.6, 1, -1, 0, 1, 0, 1, 'rail'], [1, 0, 1, 1, 1.6, 1, 0, 1, 'rail'], [-1, -1.6, -1, -1, -1.6, 1, -1, 0, 'side'], [1, 1.6, 1, 1, 1.6, -1, 1, 0, 'side'], [1, 1.6, -1, -1, -1.6, -1, 0, -1, 'under']];

/** The track as a toy on the table: light enough to rebuild after every change, with pieces that light up and a car doing laps. */
export class TrackModel {
  constructor() {
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body); this.group.visible = false; this.s = 0; this.clock = 0; this.f = makeFrame(); this.parts = new TrackParts(); this.body.add(this.parts.group);
    this.mat = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.5, side: THREE.DoubleSide }); this.post = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.4 }); this.table = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.75 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(SIZE + 0.7, SIZE + 0.9, 0.35, 72), this.table), rim = new THREE.Mesh(new THREE.CylinderGeometry(SIZE + 1, SIZE + 1.1, 0.2, 72), new THREE.MeshPhysicalNodeMaterial({ color: '#1b1430', roughness: 0.4 })); disc.position.y = 0.17; rim.position.y = 0.1; disc.receiveShadow = rim.receiveShadow = true; this.group.add(disc, rim);
    this.posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.1, 1.5, 1, 8), this.post, 260); this.posts.castShadow = true; this.posts.frustumCulled = false; this.posts.count = 0; this.body.add(this.posts);
    const ink = new THREE.MeshStandardNodeMaterial({ color: '#1b1430', roughness: 0.5 }), white = new THREE.MeshStandardNodeMaterial({ color: '#ffffff', roughness: 0.5 }); this.gate = new THREE.Group();
    for (let i = 0; i < 8; i++) { const q = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 2.5), i % 2 ? ink : white); q.position.set(i * 3 - 10.5, 15, 0); this.gate.add(q); } for (const x of [-10.5, 10.5]) { const q = new THREE.Mesh(new THREE.BoxGeometry(2, 15, 2), ink); q.position.set(x, 7.5, 0); this.gate.add(q); } this.gate.traverse((o) => { o.castShadow = true; }); this.body.add(this.gate);
  }
  /** `marks` as assemble() gives them. */
  set(track, theme, marks) {
    this.track = track; this.marks = marks; this.theme = theme; const { n, pos, N, R, hw, flags, ds } = track, step = n > 1700 ? 2 : 1, m = Math.ceil(n / step), W = STRIPS.length * 2, P = new Float32Array((m + 1) * W * 3), Q = new Float32Array(P.length), idx = []; this.step = step; this.m = m;
    let was = false; for (let k = 0; k <= m; k++) {
      const i = (k * step) % n, o = i * 3, gap = !!(flags[i] & F_GAP), open = !!(flags[i] & F_OPEN); let v = k * W * 3;
      for (const [a, ax, ay, b, bx, by, nx, ny] of STRIPS) for (const [s, x, y] of [[a, ax, ay], [b, bx, by]]) { const X = (s * hw[i] + x) * 1.25, Y = y > 0 ? (open ? 0.05 : 2.6) : y * 1.6; for (let c = 0; c < 3; c++) { P[v + c] = pos[o + c] + R[o + c] * X + N[o + c] * Y; Q[v + c] = R[o + c] * nx + N[o + c] * ny; } v += 3; }
      if (k && !gap && !was) for (let q = 0; q < STRIPS.length; q++) { const a = (k - 1) * W + q * 2, g = k * W + q * 2; idx.push(a, a + 1, g, a + 1, g + 1, g); } was = gap;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
    if (this.road) { this.road.geometry.dispose(); this.road.geometry = g; } else { this.road = new THREE.Mesh(g, this.mat); this.road.castShadow = this.road.receiveShadow = true; this.road.frustumCulled = false; this.body.add(this.road); }
    this._posts(); this.parts.set(track, theme); this.post.color.set(theme.post); this.table.color.set(theme.night ? theme.under : theme.floor.tint).lerp(col(theme.fog), 0.55);
    const c = g.boundingBox.getCenter(A), far = Math.max(g.boundingBox.max.x - c.x, g.boundingBox.max.z - c.z) * 1.12, k = this.k = Math.min(0.034, (SIZE * 0.93) / Math.max(far, Math.hypot(far, 40))); this.body.scale.setScalar(k); this.body.position.set(-c.x * k, 0.36, -c.z * k);
    track.at(2, this.f); this._stand(this.gate, 1.4); this.s = Math.min(this.s, track.length - 1); this.group.visible = true;
  }
  _stand(o, size) { const { f } = this; o.quaternion.setFromRotationMatrix(M.makeBasis(A.set(...f.R).negate(), B.set(...f.N), C.set(...f.T))); o.position.set(...f.p); o.scale.setScalar(size); }
  _posts() {
    const { n, pos, N, hw, flags, ds } = this.track, every = Math.round(44 / ds); let c = 0;
    for (let i = 0; i < n && c < 260; i += every) { const o = i * 3, y = pos[o + 1]; if (flags[i] & F_GAP || N[o + 1] < 0.6 || y < 3) continue; let ok = true; for (let j = 0; j < n && ok; j += 4) { const q = j * 3; if (pos[q + 1] < y - 4 && Math.hypot(pos[q] - pos[o], pos[q + 2] - pos[o + 2]) < hw[j] + 3) ok = false; } if (ok) this.posts.setMatrixAt(c++, M.makeScale(1, y, 1).setPosition(pos[o], y / 2 - 0.8, pos[o + 2])); }
    this.posts.count = c; this.posts.instanceMatrix.needsUpdate = true;
  }
  /** Which piece a spot along the road belongs to; -1 is the start straight, the number of pieces is the way back. */
  pieceAt(s) { return this.marks.findIndex(([a, b]) => s >= a && s < b); }
  /** Colours: the chosen piece glows, trouble is red, the part that was built for you is pale. */
  paint(sel, bad = []) {
    const { theme, m, step, track } = this, a = this.road.geometry.attributes.color, base = { deck: col(theme.deck), line: col(theme.deckB), under: col(theme.under), rail: theme.rail.map(col) }, hot = col('#ffd21f'), red = col('#ff2020'), pale = col('#fff4dc'), c = new THREE.Color(); let v = 0; const last = this.marks.length - 1;
    for (let k = 0; k <= m; k++) { const s = ((k * step) % track.n) * track.ds, p = this.pieceAt(s), tint = bad.includes(p) ? red : p === sel && sel >= 0 ? hot : null; for (const q of STRIPS) { const w = q[8]; c.copy(w === 'rail' || w === 'side' ? base.rail[Math.floor(s / 20) % 2] : base[w]); if (tint) c.lerp(tint, w === 'deck' || w === 'under' ? 0.92 : 0.5); else if (p === last && w !== 'under') c.lerp(pale, 0.5); for (let i = 0; i < 2; i++) { a.array[v++] = c.r; a.array[v++] = c.g; a.array[v++] = c.b; } } }
    a.needsUpdate = true;
  }
  car(look) { if (this.toy) { this.body.remove(this.toy.group); this.toy.dispose(); } this.toy = buildCar(look, { lite: true }); this.body.add(this.toy.group); }
  /** The piece under a ray, or null when it misses the road. */
  pick(ray) { const h = this.road && ray.intersectObject(this.road, false)[0]; return h ? this.pieceAt(Math.floor(h.face.a / (STRIPS.length * 2)) * this.step * this.track.ds) : null; }
  update(dt) { if (!this.track || !this.toy) return; this.parts.update(this.clock += dt); this.s = (this.s + dt * 120) % this.track.length; this.track.at(this.s, this.f); this._stand(this.toy.group, 2.8); this.toy.update(dt, { speed: 60, steer: 0, slip: 0, boosting: false }); }
}
