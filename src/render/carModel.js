import * as THREE from 'three/webgpu';
import { attribute, uniform, positionLocal, normalLocal, normalView, positionViewDirection, float, vec2, vec3, vec4, mix, step, smoothstep, abs, fract, floor, mod, sin, max, min, texture, sign, length, uv, time, fwidth, clamp } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadGLB } from './engine.js';
import SPECS from '../data/carSpecs.json';

// colour, roughness, metalness, emissive, role (1 paint, 2 accent, 3 rim, 0 fixed)
const SURF = {
  paint: ['#ffffff', 0.3, 0, 0, 1], accent: ['#ffffff', 0.3, 0, 0, 2], rim: ['#ffffff', 0.22, 0.9, 0, 3], glass: ['#0a0d12', 0.05, 0.2, 0, 0], trim: ['#131416', 0.6, 0, 0, 0],
  chrome: ['#e6e7ea', 0.12, 1, 0, 0], head: ['#fff3d8', 0.2, 0, 1.6, 0], tail: ['#ff1a10', 0.3, 0, 1, 4], rubber: ['#0e0e10', 0.85, 0, 0, 0], yellow: ['#ffc400', 0.3, 0, 0, 0], orange: ['#ff6a00', 0.35, 0, 1.4, 0], white: ['#f4f1ea', 0.5, 0, 0, 0], gold: ['#ffb52e', 0.2, 1, 0, 0], siren: ['#2a6bff', 0.2, 0, 2.6, 0],
  toast: ['#dca05a', 0.8, 0, 0, 0], crust: ['#8a4b1d', 0.8, 0, 0, 0], lava: ['#ff4a10', 0.4, 0, 2.2, 0], cyan: ['#19e3ff', 0.3, 0, 2, 0], skin: ['#7fd14a', 0.5, 0, 0, 0],
};
// Full models are one file per car and only fetched when that car is shown; the light set covers all of them.
const nodes = {}, files = {}; let lite = null;
const index = (file, into) => (files[file] ??= loadGLB(file).then((g) => { g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { into[o.name] = o; }); }).catch((e) => { delete files[file]; throw e; }));
export const hasCar = (id) => !!nodes[id];
export async function loadCars(ids = []) { const l = lite ?? {}; await Promise.all([index('parts', nodes), index('cars_lite', l), ...ids.map((id) => index('car_' + id, nodes))]); lite = l; }

/** Geometry of a named asset with per-vertex surface data, so a whole car is one draw call. */
function collect(name, matrix, out, low, slot = 0) {
  const root = low ? lite[name] : nodes[name] ?? lite[name]; if (!root) throw new Error('missing car part ' + name);
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = new THREE.BufferGeometry(), src = o.geometry; g.setAttribute('position', src.attributes.position.clone()); g.setAttribute('normal', src.attributes.normal.clone()); g.setIndex(src.index.clone());
    const [c, ro, me, em, role] = SURF[o.material.name] ?? SURF.trim, n = g.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 4), b = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a.set([ro, me, em, role], i * 4); b.set([col.r, col.g, col.b], i * 3); }
    g.setAttribute('aSurf', new THREE.BufferAttribute(a, 4)); g.setAttribute('aCol', new THREE.BufferAttribute(b, 3)); g.setAttribute('aSlot', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    if (matrix) g.applyMatrix4(matrix); g.userData.slot = slot; out.push(g);
  });
  return out;
}

/** Mirrors a geometry across the car, keeping the winding right (scale() already turns the normals). */
function mirrorX(g) {
  g.scale(-1, 1, 1); const i = g.index.array; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
}

function numberTexture(n) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.fillStyle = '#14101f'; x.font = "76px 'Bowlby One', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 64, 70, 100);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function material(look, specs, decals) {
  const m = new THREE.MeshPhysicalNodeMaterial(), S = attribute('aSurf', 'vec4'), role = S.w, is = (k) => step(k - 0.5, role).mul(step(role, k + 0.5));
  const P = color3(look.paint), A = color3(look.accent), brake = uniform(0);
  let paint = P, mask = float(0);
  const p = positionLocal, ax = abs(p.x), side = smoothstep(0.35, 0.6, abs(normalLocal.x)), sm = (e, x) => smoothstep(e.sub(0.012), e.add(0.012), x);
  if (decals) {
    if (look.decal === 'stripes') mask = smoothstep(0.1, 0.115, ax).mul(smoothstep(0.36, 0.345, ax)).mul(float(1).sub(side));
    if (look.decal === 'side') mask = sm(p.z.mul(0.13).add(0.44), p.y).mul(sm(p.y.negate(), p.z.mul(-0.05).sub(0.68))).mul(side);
    if (look.decal === 'split') mask = sm(p.y, sin(p.z.mul(0.9).add(0.6)).mul(0.07).add(0.56));
    if (look.decal === 'flames') { const w = abs(fract((mix(ax, p.y, side)).mul(3.1)).sub(0.5)).mul(2); mask = sm(float(0.95).sub(w.mul(1.35)).add(sin(p.x.add(p.y).mul(9)).mul(0.12)), p.z); }
    if (look.decal === 'checks') { const u = mix(ax, p.y, side); mask = mod(floor(p.z.mul(5)).add(floor(u.mul(5))), 2).mul(sm(p.z.mul(0.35).add(0.35), u)).mul(sm(p.z, float(0.9))); }
    if (look.decal === 'hoops') mask = step(0.55, fract(p.z.mul(1.15))).mul(sm(p.z, float(-0.1)));
    if (look.decal === 'dots') { const c = vec2(p.z, mix(p.x, p.y, side)).mul(3.2), o = vec2(c.x, c.y.add(floor(c.x).mul(0.5))); mask = smoothstep(0.31, 0.27, length(fract(o).sub(0.5))); }
    if (look.decal === 'fade') mask = smoothstep(1.7, -1.9, p.z.add(sin(p.x.mul(3)).mul(0.1)));
    if (look.decal === 'camo') { const q = p.mul(1.9), n = sin(q.x.mul(2.1).add(sin(q.z.mul(1.7)).mul(1.6))).add(sin(q.z.mul(2.3).add(sin(q.y.mul(2.9).add(q.x)).mul(1.4)))).add(sin(q.y.mul(3.1).add(q.z.mul(1.1)))); mask = smoothstep(0.28, 0.34, n).add(smoothstep(-0.5, -0.56, n).mul(0.45)); }
    if (look.decal === 'bolts') mask = smoothstep(0.075, 0.06, abs(mix(ax.sub(0.55), p.y.sub(0.62), side).sub(abs(fract(p.z.mul(0.9)).sub(0.5)).mul(0.36).sub(0.09))));
  }
  paint = mix(P, A, clamp(mask, 0, 1));
  if (decals && look.number) { // race number on both doors
    const sgn = sign(p.x), q = vec2(p.z.sub(specs.num[0]).mul(sgn).negate(), p.y.sub(specs.num[1])).div(0.6).add(0.5);
    const inside = step(0, q.x).mul(step(q.x, 1)).mul(step(0, q.y)).mul(step(q.y, 1)).mul(step(0.45, abs(normalLocal.x))), t = texture(numberTexture(look.number), q);
    paint = mix(paint, t.rgb, t.a.mul(inside));
  }
  const fin = { gloss: [0.28, 0, 1], metal: [0.32, 0.75, 1], candy: [0.22, 0.55, 1], chrome: [0.06, 1, 0], matte: [0.72, 0, 0], pearl: [0.2, 0.45, 1], neon: [0.35, 0.1, 1] }[look.finish] ?? [0.28, 0, 1];
  if (look.finish === 'candy') { const h = fract(sin(floor(p.mul(70)).dot(vec3(12.98, 78.2, 37.7))).mul(43758.5)); paint = paint.mul(h.mul(0.7).add(0.65)); }
  const onPaint = max(is(1), is(2)), rim = is(3), edge = float(1).sub(abs(normalView.dot(positionViewDirection))).clamp(0, 1);
  if (look.finish === 'pearl') { const hsl = {}, c = new THREE.Color(look.paint); c.getHSL(hsl); c.setHSL((hsl.h + 0.3) % 1, Math.max(0.65, hsl.s), Math.min(0.62, Math.max(0.35, hsl.l))); paint = mix(paint, vec3(c.r, c.g, c.b), smoothstep(0.4, 1, edge)); }
  m.colorNode = mix(mix(mix(attribute('aCol', 'vec3'), paint, is(1)), A, is(2)), color3(look.rim), rim);
  m.roughnessNode = mix(S.x, float(fin[0]), onPaint); m.metalnessNode = mix(S.y, float(fin[1]), onPaint);
  m.clearcoatNode = onPaint.mul(fin[2]); m.clearcoatRoughness = 0.06;
  m.emissiveNode = attribute('aCol', 'vec3').mul(S.z).mul(mix(float(1), brake.mul(2.6).add(0.5), is(4)))
    .add(look.finish === 'neon' ? A.mul(smoothstep(0.45, 1, edge)).mul(onPaint).mul(2.4) : vec3(0));
  m.userData.brake = brake;
  if (decals) { // a loose part shrinks into its mounting point: aSlot holds that point and the slot number
    const gone = m.userData.gone = uniform(new THREE.Vector4()), Z = attribute('aSlot', 'vec4'), on = (k) => step(k - 0.5, Z.w).mul(step(Z.w, k + 0.5));
    m.positionNode = mix(positionLocal, Z.xyz, gone.x.mul(on(1)).add(gone.y.mul(on(2))).add(gone.z.mul(on(3))).add(gone.w.mul(on(4))));
  }
  return m;
}
const color3 = (h) => { const c = new THREE.Color(h); return vec3(c.r, c.g, c.b); };

/** Parts that can come off in a knock, in the order of the `gone` uniform. */
const LOOSE = ['spoiler', 'topper', 'front', 'exhaust'];
const backOut = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;

/** Only the sun's camera sees this layer. */
export const SHADE = 9;
/**
 * Builds a customised car. Local axes: +Z forward, +Y up, +X left. `far` adds a light version in one piece, which throws the
 * shadow and stands in for the car when it is far away (`away`): one thing to draw instead of five.
 */
export function buildCar(look, { shadowBlob = false, lite: low = false, far = false } = {}) {
  const sp = SPECS[look.chassis], specs = sp, per = (v, i) => (Array.isArray(v) ? v[i] : v);
  const T = (x, y, z, s = 1, sy = s, sz = sy) => new THREE.Matrix4().makeScale(s, sy, sz).setPosition(x, y, z);
  const gather = (low, parts = []) => {
    const put = (slot, m) => look[slot] && look[slot] !== 'none' && collect(`${slot}_${look[slot]}`, m, parts, low, LOOSE.indexOf(slot) + 1);
    collect(look.chassis, null, parts, low);
    put('spoiler', T(0, sp.spoiler[1], sp.spoiler[0], sp.spoiler[2] * 0.98, 1)); put('topper', T(0, sp.roof[1] - 0.03, sp.roof[0], look.topper === 'duck' ? 1 : 0.95));
    put('engine', T(0, sp.engine[1] - 0.06, sp.engine[0], 0.95)); put('front', T(0, sp.front[1], sp.front[0], look.chassis === 'quarter' ? 0.55 : look.chassis === 'rocket' ? 0.62 : 0.92, 1));
    if (look.exhaust === 'side') { // stretched between the wheels, one per side
      const [r, f] = sp.axles, z0 = r + per(sp.wr, 0) * 1.15, z1 = f - per(sp.wr, 1) * 1.15, y = sp.wr > 0.6 ? 0.86 : 0.27;
      for (const sx of [-1, 1]) { const from = parts.length; collect('exhaust_side', T(sp.side - 0.02, y, (z0 + z1) / 2, 1, 1, (z1 - z0) * 1.02), parts, low, 4); if (sx < 0) for (const g of parts.slice(from)) mirrorX(g); }
    } else if (look.exhaust === 'stacks') put('exhaust', T(0, sp.spoiler[1], sp.roof[0] - Math.min(1.15, (sp.roof[0] - sp.spoiler[0]) * 0.8), sp.spoiler[2] * 1.05, 1));
    else put('exhaust', T(0, sp.tail[1], sp.tail[0], sp.side < 0.8 ? 0.7 : 1));
    return parts;
  };
  const parts = gather(low), bolt = (g, at, k) => { const a = g.attributes.aSlot; for (let i = 0; i < a.count; i++) a.setXYZW(i, at.x, at.y, at.z, k); };
  const loose = LOOSE.map((_, k) => { // remember where each one is bolted on
    const list = parts.filter((g) => g.userData.slot === k + 1); if (!list.length) return null;
    const box = new THREE.Box3(); for (const g of list) { g.computeBoundingBox(); box.union(g.boundingBox); } const at = box.getCenter(new THREE.Vector3()); at.y = box.min.y;
    for (const g of list) bolt(g, at, k + 1);
    return { list, at, t: 0 };
  });
  const mat = material(look, specs, true), wmat = material(look, specs, false), group = new THREE.Group(), body = new THREE.Group();
  const shell = new THREE.Mesh(mergeGeometries(parts), mat); shell.castShadow = !far; shell.receiveShadow = true; body.add(shell); group.add(body);
  const k = 0.9 + look.size * 0.22, wr0 = per(sp.wr, 1), ride = (look.ride - 0.5) * 0.24 + wr0 * (k - 1);
  const wg = mergeGeometries(collect('wheel_' + look.wheels, null, [], low)), wheels = [];
  for (const [i, z] of sp.axles.entries()) for (const sx of [-1, 1]) {
    const wr = per(sp.wr, i) * k, steer = new THREE.Group(), spin = new THREE.Group(), w = new THREE.Mesh(wg, wmat);
    w.scale.set(per(sp.ww, i) * (0.94 + look.size * 0.16), wr, wr); if (sx < 0) w.rotation.y = Math.PI; w.castShadow = !far;
    w.userData.full = w.scale.clone(); spin.add(w); steer.add(spin); steer.position.set(sx * per(sp.track, i), wr, z); group.add(steer); wheels.push({ steer, spin, w, wr, t: 0, front: i === 1 });
  }
  let whole = null, away = false;
  if (far) {
    const all = gather(true), tyre = mergeGeometries(collect('wheel_' + look.wheels, null, [], true)); for (const g of all) { const k = g.userData.slot; if (k) bolt(g, loose[k - 1].at, k); }
    for (const w of wheels) { w.w.updateMatrix(); all.push(tyre.clone().applyMatrix4(w.w.matrix).translate(w.steer.position.x, w.steer.position.y - ride, w.steer.position.z)); }
    whole = new THREE.Mesh(mergeGeometries(all), mat); whole.receiveShadow = true; whole.visible = false; const shade = new THREE.Mesh(whole.geometry, mat); shade.castShadow = shade.receiveShadow = true; shade.layers.set(SHADE); body.add(whole, shade); for (const g of all) g.dispose();
  }
  const zEnd = sp.tail[0] - 0.02, len = (sp.front[0] - sp.tail[0]) / 4.45, hot2 = look.exhaust === 'rocket' ? 0.42 : 0.3;
  // boost flame
  const fm = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), y = uv().y, heat = uniform(0);
  const flick = sin(time.mul(70)).mul(0.12).add(0.88);
  fm.colorNode = mix(vec3(0.15, 0.5, 1), vec3(1, 0.75, 0.35), smoothstep(0.75, 0.2, y)).mul(3); fm.opacityNode = smoothstep(1, 0.05, y).mul(heat).mul(flick);
  const cone = new THREE.ConeGeometry(0.2, 1, 14, 1, true); cone.translate(0, 0.5, 0); cone.rotateX(-Math.PI / 2);
  const flames = [-hot2, hot2].map((x) => { const c = new THREE.Mesh(cone, fm); c.position.set(x, sp.tail[1] + ride, zEnd); group.add(c); return c; });
  // underglow and contact shadow
  const mid = (sp.front[0] + sp.tail[0]) / 2;
  const disc = new THREE.PlaneGeometry(1, 1); disc.rotateX(-Math.PI / 2); const rr = length(uv().sub(0.5)).mul(2);
  if (look.glow) { const g = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); g.colorNode = color3(look.glow).mul(1.5); g.opacityNode = smoothstep(1, 0.25, rr).mul(0.85); const q = new THREE.Mesh(disc, g); q.scale.set(4.4, 1, 6.6 * len); q.position.z = mid; q.position.y = 0.07; q.renderOrder = 2; group.add(q); }
  if (shadowBlob) { const g = new THREE.MeshBasicNodeMaterial({ color: '#000000', transparent: true, depthWrite: false }); g.opacityNode = smoothstep(1, 0.3, rr).mul(0.55); const q = new THREE.Mesh(disc, g); q.scale.set(3.1, 1, 5.6 * len); q.position.z = mid; q.position.y = 0.05; q.renderOrder = 1; group.add(q); group.userData.blob = q; }
  let roll = 0, pitch = 0, bounce = 0, vb = 0, turn = 0, lastV = 0, hot = 0;
  body.position.y = ride;
  return {
    group, body, wheels, ride,
    /** How far the nearest camera is. A car that is missing something always shows itself in full. */
    seen(d) { if (!whole) return; const f = d > (away ? 21 : 25) && !this.missing; if (f === away) return; away = whole.visible = f; shell.visible = !f; for (const w of wheels) w.steer.visible = !f; },
    land(v) { vb -= Math.min(7, v * 0.28); },
    /** Knocks a part loose (a random one, or `all` with the wheels) and returns meshes to throw about, placed in the car's own space. */
    pop(all = false, back = 3.2) {
      const have = loose.map((l, k) => [l, k]).filter(([l]) => l && l.t <= 0), out = []; if (!all && have.length) have.splice(0, have.length, have[Math.floor(Math.random() * have.length)]);
      for (const [l] of have) { l.t = back + Math.random() * 0.4; const g = mergeGeometries(l.list); g.translate(-l.at.x, -l.at.y, -l.at.z); g.attributes.aSlot.array.fill(0); const m = new THREE.Mesh(g, mat); m.position.copy(l.at).add(body.position); m.userData.own = m.receiveShadow = true; out.push(m); } // lit as on the car, or it would need a shader of its own
      if (all) for (const [i, q] of wheels.entries()) { q.t = back + 0.12 * i; const m = new THREE.Mesh(wg, wmat); m.scale.copy(q.w.userData.full); m.position.copy(q.steer.position); out.push(m); }
      return out;
    },
    /** Parts still missing. */
    get missing() { return loose.filter((l) => l?.t > 0).length + wheels.filter((w) => w.t > 0).length; },
    /** Everything clicks back in within a moment. */
    mend(soon = 0.5) { let n = 0; for (const l of [...loose, ...wheels]) if (l?.t > soon) l.t = soon + 0.09 * n++; },
    /** st: { speed, steer, slip, boosting, brake, air, trick, trickDir } */
    update(dt, st) {
      const acc = dt > 0 ? (st.speed - lastV) / dt : 0; lastV = st.speed;
      const ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-r * dt));
      roll = ease(roll, THREE.MathUtils.clamp(-st.slip * 0.012 - st.steer * 0.05, -0.16, 0.16), 9); pitch = ease(pitch, THREE.MathUtils.clamp(-acc * 0.0011, -0.07, 0.07), 8);
      vb += (-bounce * 170 - vb * 13) * dt; bounce = THREE.MathUtils.clamp(bounce + vb * dt, -0.14, 0.16);
      body.rotation.set(pitch, 0, roll); body.position.y = ride + bounce;
      turn = ease(turn, -st.steer * 0.42 + THREE.MathUtils.clamp(st.slip * 0.02, -0.3, 0.3), 14);
      for (const w of wheels) { w.spin.rotation.x += (st.speed / w.wr) * dt * 0.6; if (w.front) w.steer.rotation.y = turn; }
      hot = ease(hot, st.boosting ? 1 : 0, 12); heat.value = hot; for (const f of flames) { f.visible = hot > 0.03; f.scale.set(1, 1, 0.6 + hot * 2.1); }
      mat.userData.brake.value = st.brake ? 1 : 0;
      let snap = false; const grow = (o) => { if (!(o?.t > 0)) return 1; const was = o.t; o.t -= dt; if (was > 0.3 && o.t <= 0.3) snap = true; return o.t > 0.3 ? 0.0001 : backOut(Math.min(1, 1 - Math.max(0, o.t) / 0.3)); };
      loose.forEach((l, k) => { if (l) mat.userData.gone.value.setComponent(k, 1 - grow(l)); }); for (const w of wheels) if (w.t > 0) w.w.scale.copy(w.w.userData.full).multiplyScalar(Math.max(0.0001, grow(w)));
      return snap;
    },
    dispose() { shell.geometry.dispose(); whole?.geometry.dispose(); wg.dispose(); mat.dispose(); wmat.dispose(); },
  };
}
