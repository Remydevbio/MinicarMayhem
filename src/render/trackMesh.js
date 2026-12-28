import * as THREE from 'three/webgpu';
import { uv, color, float, vec2, vec3, mix, step, fract, abs, smoothstep, fwidth, attribute, time, sin, max, min, uniform, positionLocal, floor, mod, texture } from 'three/tsl';
import { makeFrame, F_GAP, F_OPEN, F_STICKY, F_HAZARD, F_BUILT } from '../sim/trackBuilder.js';

const CHUNK = 128;
const line = (x, c, w) => { const aa = fwidth(x).mul(0.9), d = abs(x.sub(c)); return smoothstep(aa.add(w), max(float(w).sub(aa), 0), d); };
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/** Builds every visual that belongs to the ribbon itself. Returns { group, update(race, t) }. */
export function buildTrack(track, theme, laps, coat = true) {
  const group = new THREE.Group(), n = track.n, neon = theme.neon ?? 0;
  const { pos, N, R } = track, wrap = (i) => ((i % n) + n) % n;

  // rail height eases to nothing where a section is open
  const rail = new Float32Array(n);
  for (let i = 0; i < n; i++) { let a = 0; for (let k = -4; k <= 4; k++) a += track.flags[wrap(i + k)] & F_OPEN ? 0.12 : 1.25; rail[i] = a / 9; }

  // --- deck material: printed plastic with slot grooves, joints, hazard and magnet markings
  const deck = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.34, clearcoat: coat ? 0.5 : 0, clearcoatRoughness: 0.25 });
  const d = uv().x, s = uv().y, f = attribute('aFlag', 'vec4'), A = color(theme.deck), B = color(theme.deckB), G = color(theme.glow);
  const edge = f.w.sub(abs(d));
  const tone = mix(1, 0.93, step(0.5, fract(s.div(80))));
  let c = A.mul(tone);
  c = mix(c, B, line(edge, 1.0, 0.22).mul(0.95));
  const groove = line(abs(d), 3.4, 0.2), brass = line(abs(abs(d).sub(3.4)), 0.36, 0.09);
  const dash = step(0.5, fract(s.div(12))).mul(line(d, 0, 0.13));
  c = mix(c, B, dash.mul(0.85));
  c = mix(c, vec3(0.012), groove); c = mix(c, vec3(0.75, 0.6, 0.35), brass.mul(0.8));
  c = c.mul(float(1).sub(line(fract(s.div(40)).mul(40), 20, 0.09).mul(0.55)));
  const chev = step(0.5, fract(s.add(abs(d).mul(-0.9)).div(9)));
  c = mix(c, mix(vec3(0.02), vec3(1, 0.72, 0.02), chev), f.y.mul(0.92));
  const run = fract(s.add(abs(d).mul(-0.8)).div(16).sub(time.mul(1.6))), arrow = smoothstep(0.62, 0.7, run).mul(smoothstep(1, 0.92, run)).mul(step(abs(d), f.w.sub(1.6)));
  c = mix(c, G, arrow.mul(f.x).mul(0.8));
  // chequered start line
  const chk = mod(floor(d.div(1.1)).add(floor(s.div(1.1))), 2);
  c = mix(c, vec3(chk.mul(0.95).add(0.01)), step(s, 4.4));
  deck.colorNode = c;
  deck.roughnessNode = float(coat ? 0.34 : 0.29).add(groove.mul(0.3)).sub(brass.mul(0.15));
  deck.metalnessNode = brass.mul(0.8);
  deck.emissiveNode = G.mul(arrow.mul(f.x)).mul(0.7).add(B.mul(line(edge, 1.0, 0.22).add(dash)).mul(neon * 0.9));

  const body = new THREE.MeshPhysicalNodeMaterial({ roughness: coat ? 0.3 : 0.24, clearcoat: coat ? 0.7 : 0, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  const kind = uv().x, stripe = step(0.5, fract(uv().y.div(20))), railCol = mix(color(theme.rail[0]), color(theme.rail[1]), stripe);
  body.colorNode = mix(railCol, color(theme.under), step(0.5, kind));
  body.emissiveNode = railCol.mul(step(kind, 0.5)).mul(neon * 0.85);

  const L = track.length;
  for (let c0 = 0; c0 < n; c0 += CHUNK) {
    const c1 = Math.min(n, c0 + CHUNK), dp = [], dn = [], du = [], df = [], di = [], bp = [], bn = [], bu = [], bi = [];
    let prev = false;
    for (let i = c0; i <= c1; i++) {
      const k = wrap(i), o = k * 3, gap = track.flags[k] & F_GAP, hw = track.hw[k], sv = i * track.ds, hz = track.flags[k];
      const at = (x, y) => [pos[o] + R[o] * x + N[o] * y, pos[o + 1] + R[o + 1] * x + N[o + 1] * y, pos[o + 2] + R[o + 2] * x + N[o + 2] * y];
      const dir = (x, y) => [R[o] * x + N[o] * y, R[o + 1] * x + N[o + 1] * y, R[o + 2] * x + N[o + 2] * y];
      const h = rail[k], e = hw + 0.65, b = -0.85, nd = dp.length / 3, nb = bp.length / 3;
      for (const x of [-hw, -hw / 3, hw / 3, hw]) { dp.push(...at(x, 0)); dn.push(...dir(0, 1)); du.push(x, sv >= L ? sv - L + 1e-3 : sv); df.push(hz & F_STICKY ? 1 : 0, hz & F_HAZARD ? 1 : 0, 0, hw); }
      // strips: outer L, top L, inner L, inner R, top R, outer R, bottom
      const S = [[-e, b, -e, h, -1, 0, 0], [-e, h, -hw, h, 0, 1, 0], [-hw, h, -hw, 0, 1, 0, 0], [hw, 0, hw, h, -1, 0, 0], [hw, h, e, h, 0, 1, 0], [e, h, e, b, 1, 0, 0], [e, b, -e, b, 0, -1, 1]];
      for (const [x0, y0, x1, y1, nx, ny, t] of S) { bp.push(...at(x0, y0), ...at(x1, y1)); bn.push(...dir(nx, ny), ...dir(nx, ny)); bu.push(t, sv, t, sv); }
      const solid = !gap;
      if (i > c0 && solid && prev) {
        for (let q = 0; q < 3; q++) { const a = nd - 4 + q, g = nd + q; di.push(a, a + 1, g, a + 1, g + 1, g); }
        for (let q = 0; q < 7; q++) { const a = nb - 14 + q * 2, g = nb + q * 2; bi.push(a, a + 1, g, a + 1, g + 1, g); }
      }
      if (i > c0 && solid !== prev) { // cap the open end
        const z = (solid ? nb : nb - 14); bi.push(z, z + 10, z + 12, z, z + 11, z + 10);
      }
      prev = solid;
    }
    const mk = (p, nn, u, idx, m, fl) => {
      if (!idx.length) return;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      if (fl) g.setAttribute('aFlag', new THREE.Float32BufferAttribute(fl, 4));
      g.setIndex(idx); const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.castShadow = !fl; group.add(q);
    };
    mk(dp, dn, du, di, deck, df); mk(bp, bn, bu, bi, body);
  }

  boostPads(track, theme, group);
  pillars(track, theme, group, coat);
  gates(track, theme, group, coat);
  return group;
}

function ribbon(track, s0, len, d, hw, lift) {
  const f = makeFrame(), p = [], nn = [], u = [], idx = [], m = Math.ceil(len / 1.5);
  for (let i = 0; i <= m; i++) {
    track.at(s0 + (len * i) / m, f);
    for (const x of [-hw, hw]) { p.push(...[0, 1, 2].map((k) => f.p[k] + f.R[k] * (d + x) + f.N[k] * lift)); nn.push(...f.N); u.push(x / hw / 2 + 0.5, i / m); }
    if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx);
  return g;
}

function boostPads(track, theme, group) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.4 });
  const x = uv().x.sub(0.5), y = uv().y, q = fract(y.mul(3).add(abs(x).mul(-1.6)).sub(time.mul(3.2))), a = smoothstep(0.42, 0.5, q).mul(smoothstep(1, 0.9, q)), rim = smoothstep(0.43, 0.46, abs(x));
  m.colorNode = mix(vec3(0.02, 0.025, 0.05), vec3(0.05, 0.9, 1), max(a, rim)); m.emissiveNode = vec3(0.04, 0.75, 1).mul(max(a.mul(1.5), rim)).mul(theme.night ? 1.1 : 0.7);
  for (const p of track.pads) { const q2 = new THREE.Mesh(ribbon(track, p.s, p.len, p.d, p.w, 0.06), m); q2.receiveShadow = true; group.add(q2); }
}

function pillars(track, theme, group, coat) {
  const { n, pos, N } = track, spots = [], every = Math.round(38 / track.ds);
  for (let i = 0; i < n; i += every) {
    const o = i * 3, y = pos[o + 1];
    if (track.flags[i] & F_GAP || N[o + 1] < 0.6 || y < 2.5) continue;
    let ok = true;
    for (let j = 0; j < n && ok; j += 2) { // nothing may pass underneath
      const q = j * 3; if (pos[q + 1] > y - 4) continue;
      if (Math.hypot(pos[q] - pos[o], pos[q + 2] - pos[o + 2]) < track.hw[j] + 3) ok = false;
    }
    if (ok) spots.push([pos[o] - N[o] * 0.9, y - N[o + 1] * 0.9, pos[o + 2] - N[o + 2] * 0.9, i]);
  }
  const mat = new THREE.MeshPhysicalNodeMaterial({ color: theme.post, roughness: 0.35, clearcoat: coat ? 0.6 : 0 });
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.85, 0.85, 1, 14), mat, spots.length), foot = new THREE.InstancedMesh(new THREE.CylinderGeometry(2.6, 3.4, 1, 20), mat, spots.length), clamp = new THREE.InstancedMesh(new THREE.BoxGeometry(7, 1.1, 2.6), mat, spots.length);
  spots.forEach(([x, y, z, i], k) => {
    post.setMatrixAt(k, M4.makeScale(1, y, 1).setPosition(x, y / 2, z)); foot.setMatrixAt(k, M4.makeTranslation(x, 0.4, z));
    const o = i * 3, r = track.R, t = track.T; M4.makeBasis(V([r[o], r[o + 1], r[o + 2]]), V([N[o], N[o + 1], N[o + 2]]), V([t[o], t[o + 1], t[o + 2]]).negate()); M4.setPosition(x - N[o] * 0.4, y - N[o + 1] * 0.4, z - N[o + 2] * 0.4); clamp.setMatrixAt(k, M4);
  });
  for (const m of [post, foot, clamp]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); }
}

/** Light arches over the road: they whip past and sell the speed. The start gantry is one of them. */
function gates(track, theme, group, coat) {
  const { n, pos } = track, f = makeFrame(), list = [];
  const clear = (s) => {
    const i = track.index(s), o = i * 3;
    if (track.flags[i] & (F_GAP | F_STICKY | F_OPEN | F_BUILT) || track.N[o + 1] < 0.6) return false;
    for (let j = 0; j < n; j += 2) { if (Math.abs(track.delta(j * track.ds, s)) < 40) continue; const q = j * 3; if (Math.hypot(pos[q] - pos[o], pos[q + 2] - pos[o + 2]) < 26 && Math.abs(pos[q + 1] - pos[o + 1] - 6) < 16) return false; }
    return true;
  };
  for (let s = 75; s < track.length - 60; s += 75) if (clear(s)) list.push(s);
  const pts = []; for (let i = 0; i <= 22; i++) { const a = (i / 22) * Math.PI; pts.push(new THREE.Vector3(Math.cos(a) * 1, Math.pow(Math.sin(a), 0.7), 0)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const frame = new THREE.MeshPhysicalNodeMaterial({ color: theme.post, roughness: 0.3, clearcoat: coat ? 0.8 : 0 });
  const lit = new THREE.MeshStandardNodeMaterial({ color: theme.glow, emissive: theme.glow, emissiveIntensity: theme.night ? 2.4 : 1.1 });
  const g1 = new THREE.TubeGeometry(curve, 40, 0.055, 8), g2 = new THREE.TubeGeometry(curve, 40, 0.022, 6);
  const a = new THREE.InstancedMesh(g1, frame, list.length), b = new THREE.InstancedMesh(g2, lit, list.length);
  list.forEach((s, k) => {
    track.at(s, f); const w = f.hw + 1.6;
    M4.makeBasis(V(f.R).multiplyScalar(w), V(f.N).multiplyScalar(10.5), V(f.T).multiplyScalar(-10)); M4.setPosition(...f.p); a.setMatrixAt(k, M4);
    M4.makeBasis(V(f.R).multiplyScalar(w - 0.55), V(f.N).multiplyScalar(9.95), V(f.T).multiplyScalar(-10)); M4.setPosition(...f.p); b.setMatrixAt(k, M4);
  });
  for (const m of [a, b]) { m.frustumCulled = false; m.castShadow = m === a; group.add(m); }

  // start gantry
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const x = cv.getContext('2d');
  x.fillStyle = '#1b1430'; x.fillRect(0, 0, 1024, 160);
  for (let i = 0; i < 64; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#1b1430'; x.fillRect(i * 16, j * 16, 16, 16); x.fillRect(i * 16, 128 + j * 16, 16, 16); }
  x.fillStyle = '#ffc914'; x.font = "italic 78px 'Bowlby One', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('MINICAR MAYHEM', 512, 84, 960);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const face = new THREE.MeshStandardNodeMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.5 });
  track.at(3, f); const G = new THREE.Group(), W = f.hw * 2 + 5;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(W, 3.4, 1), [frame, frame, frame, frame, face, face]); bar.position.y = 11; G.add(bar);
  for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.3, 13 + f.p[1], 1.3), frame); leg.position.set(sx * (W / 2 - 0.65), 6.2 - f.p[1] / 2, 0); G.add(leg); }
  G.traverse((o) => { o.castShadow = true; });
  M4.makeBasis(V(f.R), V(f.N), V(f.T).negate()); G.quaternion.setFromRotationMatrix(M4); G.position.set(...f.p); group.add(G);
}

/** Spinning coins. Only those near a player and not just collected are placed and drawn. */
export class Coins {
  constructor(race, geometry, theme) {
    this.race = race; const f = makeFrame();
    const m = new THREE.MeshStandardNodeMaterial({ color: '#ffb52e', metalness: 0.9, roughness: 0.25, emissive: '#ff9c00', emissiveIntensity: theme.night ? 0.8 : 0.25 });
    this.mesh = new THREE.InstancedMesh(geometry, m, Math.max(1, race.coins.length)); this.mesh.frustumCulled = false; this.mesh.castShadow = true;
    this.base = race.coins.map((c) => { race.track.at(c.s, f); return { p: V(f.p).addScaledVector(V(f.R), c.d).addScaledVector(V(f.N), 1.35), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(f.R), V(f.N), V(f.T).negate())) }; });
  }
  update(t, near = []) {
    let n = 0; const far = near.length ? SIGHT : Infinity;
    this.base.forEach((b, i) => {
      if (this.race.coins[i].t > 0 || !(far === Infinity || near.some((p) => p.distanceToSquared(b.p) < far))) return;
      Q.copy(b.q).multiply(SPIN.setFromAxisAngle(Y, t * 3.5 + i * 0.35)); this.mesh.setMatrixAt(n++, M4.compose(b.p, Q, SIZE));
    });
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const SIGHT = 240 ** 2, SPIN = new THREE.Quaternion(), SIZE = new THREE.Vector3(0.95, 0.95, 0.95), Y = new THREE.Vector3(0, 1, 0);
