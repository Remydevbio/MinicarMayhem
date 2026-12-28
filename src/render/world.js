import * as THREE from 'three/webgpu';
import { attribute, float, vec3, vec4, mix, smoothstep, step, positionWorld, cameraPosition, length, color, texture, normalMap, uv, positionWorldDirection, floor, fract, dot, sin, pow, max, time, positionLocal, fog, rangeFogFactor, sub, mod, instanceIndex } from 'three/tsl';
import { loadHDR, loadGLB, loadTex } from './engine.js';
import { SHADE } from './carModel.js';
import { rng, hash } from '../sim/rng.js';
import { F_GAP } from '../sim/trackBuilder.js';

/** Props carry their surface in vertex alpha: 1 plastic, .8 rough, .6 metal, .3 glow. */
export function propMaterial(coat = true) {
  const m = new THREE.MeshPhysicalNodeMaterial({ vertexColors: false }), c = attribute('color', 'vec4'), a = c.a;
  const glow = step(a, 0.45), metal = step(0.45, a).mul(step(a, 0.7)), rough = step(0.7, a).mul(step(a, 0.9));
  m.colorNode = vec4(c.rgb, 1); m.roughnessNode = float(0.32).add(rough.mul(0.5)).sub(metal.mul(0.12)); m.metalnessNode = metal; m.emissiveNode = c.rgb.mul(glow).mul(2.2); m.clearcoat = coat ? 0.35 : 0;
  return m;
}

export async function propGeometry(name) {
  const g = await loadGLB('props'); let r = null;
  g.scene.traverse((o) => { if (o.isMesh && o.name === name) r = o.geometry; });
  if (!r) throw new Error('missing prop ' + name);
  return r;
}

export async function buildWorld(scene, theme, engine) {
  const [hdr, diff, nor, rough] = await Promise.all([loadHDR(theme.hdr), loadTex(theme.floor.tex + '_diff', true), loadTex(theme.floor.tex + '_nor'), loadTex(theme.floor.tex + '_rough')]);
  scene.environment = hdr; scene.environmentIntensity = theme.env;
  if (theme.stars) {
    const dir = positionWorldDirection, cell = floor(dir.mul(170)), h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453)), r = length(fract(dir.mul(170)).sub(0.5));
    const star = step(0.9965, h).mul(smoothstep(0.42, 0.05, r)).mul(fract(h.mul(9137)).mul(2).add(0.6));
    const band = pow(max(float(0), float(1).sub(dir.dot(vec3(0.42, 0.5, 0.75).normalize()).abs())), 5).mul(0.09);
    scene.backgroundNode = vec4(vec3(0.004, 0.005, 0.014).add(vec3(0.5, 0.42, 1).mul(band)).add(star), 1);
    const earth = new THREE.Mesh(new THREE.SphereGeometry(150, 40, 28), new THREE.MeshStandardNodeMaterial({ roughness: 0.7, fog: false }));
    const p = positionLocal.div(150), w = sin(p.x.mul(5).add(sin(p.y.mul(7)))).add(sin(p.z.mul(6).add(p.y.mul(3)))).add(sin(p.y.mul(11).add(p.x.mul(8))).mul(0.5));
    earth.material.colorNode = mix(mix(color('#1550c8'), color('#3d9a4a'), smoothstep(0.35, 0.55, w)), vec3(1), smoothstep(0.7, 1.2, sin(p.y.mul(18).add(sin(p.x.mul(9)).mul(2))).add(w.mul(0.3))));
    earth.position.set(-900, 620, 1100); scene.add(earth);
  } else if (theme.sky) {
    const y = positionWorldDirection.y; scene.backgroundNode = vec4(mix(color(theme.sky[0]), color(theme.sky[1]), smoothstep(-0.02, 0.55, y)), 1);
  } else { scene.background = hdr; scene.backgroundIntensity = theme.bg; scene.backgroundBlurriness = theme.blur; }
  scene.fogNode = fog(color(theme.fog), rangeFogFactor(theme.fogFar * 0.25, theme.fogFar * 1.6).mul(theme.night ? 0.9 : 0.6));

  // floor melts into the panorama far away
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: true }), st = positionWorld.xz.div(theme.floor.size);
  const far = smoothstep(theme.fogFar * 0.55, theme.fogFar, length(positionWorld.xz.sub(cameraPosition.xz)));
  const big = texture(diff, st.mul(0.23)).rgb.r.mul(0.5).add(0.75); // breaks up tiling
  m.colorNode = texture(diff, st).rgb.mul(color(theme.floor.tint)).mul(big).mul(theme.floor.gain ?? 1);
  m.normalNode = normalMap(texture(nor, st)); m.roughnessNode = texture(rough, st).r.mul(theme.floor.rough).add(0.08);
  m.opacityNode = float(1).sub(theme.stars ? 0 : far);
  const plane = new THREE.PlaneGeometry(5200, 5200); plane.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(plane, m); ground.receiveShadow = true; ground.renderOrder = -1; ground.frustumCulled = false; scene.add(ground);
  // tangent-space normal maps need uvs that follow world xz
  const uvA = plane.attributes.uv, pA = plane.attributes.position; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, pA.getX(i) / theme.floor.size, pA.getZ(i) / theme.floor.size);

  if (theme.air) scene.add(flakes(theme.air, engine.q.particles * 3));

  const sun = new THREE.DirectionalLight(theme.sun.color, theme.sun.power), dir = new THREE.Vector3(...theme.sun.dir).normalize();
  scene.add(sun, sun.target);
  const setShadow = () => {
    const s = engine.q.shadow; sun.castShadow = s > 0; if (!s) return;
    sun.shadow.mapSize.set(s, s); const c = sun.shadow.camera; c.left = c.bottom = -95; c.right = c.top = 95; c.near = 1; c.far = 420; c.updateProjectionMatrix(); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sun.shadow.radius = 3; c.layers.enable(SHADE);
  };
  setShadow();
  const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), up = dir.clone().cross(right), t = new THREE.Vector3();
  return {
    sun,
    follow(p, ahead) { // snap to shadow texels so edges do not crawl
      t.copy(p).addScaledVector(ahead, 45); const q = 190 / (engine.q.shadow || 1024), a = Math.round(t.dot(right) / q) * q, b = Math.round(t.dot(up) / q) * q, c = t.dot(dir);
      t.set(0, 0, 0).addScaledVector(right, a).addScaledVector(up, b).addScaledVector(dir, c); sun.target.position.copy(t); sun.position.copy(t).addScaledVector(dir, 210);
    },
  };
}

/** Snow or embers: a box of flakes that wraps around the camera, animated entirely on the GPU. */
function flakes(a, count) {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false }), box = vec3(120, 70, 120), i = float(instanceIndex), h = (k) => fract(sin(i.mul(k)).mul(43758.5453));
  const seed = vec3(h(12.9898), h(78.233), h(37.719)), sway = sin(time.mul(0.9).add(seed.x.mul(40))).mul(2.5), p = seed.mul(box).add(vec3(time.mul(a.drift).add(sway), time.mul(a.fall), sway));
  const rel = mod(p.sub(cameraPosition).add(box.mul(0.5)), box).sub(box.mul(0.5)), r = length(uv().sub(0.5)).mul(2);
  m.positionNode = cameraPosition.add(rel); m.scaleNode = float(a.size).mul(seed.y.add(0.5)); m.colorNode = color(a.color).mul(a.glow || 1);
  m.opacityNode = smoothstep(1, 0.3, r).mul(smoothstep(60, 35, length(rel))).mul(smoothstep(2, 7, length(rel))).mul(0.85);
  const s = new THREE.Sprite(m); s.count = Math.round(count); s.frustumCulled = false; s.renderOrder = 5; return s;
}

/**
 * All toys of one kind are one draw. Before each picture only those are put in it that a player can see, or that are near
 * enough to throw a shadow into view. Behind you is most of the room.
 */
export class Toys {
  constructor() { this.kinds = []; this.views = []; this.m = new THREE.Matrix4(); }
  add(mesh, reach = SHADOW) {
    const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const n = mesh.count, balls = [];
    for (let i = 0; i < n; i++) { mesh.getMatrixAt(i, this.m); balls.push(g.boundingSphere.clone().applyMatrix4(this.m)); }
    mesh.frustumCulled = false; this.kinds.push({ mesh, balls, reach, all: mesh.instanceMatrix.array.slice(), on: Array(n).fill(true) });
  }
  /** `eyes` are the cameras, `spots` the players' cars. */
  cull(eyes, spots) {
    const views = eyes.map((c, i) => { c.updateMatrixWorld(); return (this.views[i] ??= new THREE.Frustum()).setFromProjectionMatrix(this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem, c.reversedDepth); });
    for (const k of this.kinds) {
      let changed = false; k.balls.forEach((b, i) => { const on = views.some((v) => v.intersectsSphere(b)) || spots.some((p) => Math.hypot(p.x - b.center.x, p.z - b.center.z) < k.reach + b.radius); if (on !== k.on[i]) { k.on[i] = on; changed = true; } });
      if (!changed) continue; let n = 0; const to = k.mesh.instanceMatrix; k.on.forEach((on, i) => { if (on) to.array.set(k.all.subarray(i * 16, i * 16 + 16), 16 * n++); }); k.mesh.count = n; k.mesh.visible = n > 0; to.needsUpdate = true;
    }
  }
}
const SHADOW = 80;

/** Scatters props around (never on) the ribbon. Seeded, so a track always looks the same. */
export async function scatter(scene, track, theme, seed, density, keep = [], coat = true) {
  const r = rng(hash(seed)), glb = await loadGLB('props'), geo = {}; glb.scene.traverse((o) => { if (o.isMesh) geo[o.name] = o.geometry; });
  const { n, pos, hw } = track; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, pos[i * 3]); x1 = Math.max(x1, pos[i * 3]); z0 = Math.min(z0, pos[i * 3 + 2]); z1 = Math.max(z1, pos[i * 3 + 2]); }
  const placed = [...keep], bins = {}, total = theme.props.reduce((a, p) => a + p[1], 0), mat = propMaterial(coat);
  const free = (x, z, rad, h) => {
    for (let i = 0; i < n; i += 2) { const o = i * 3, q = Math.hypot(pos[o] - x, pos[o + 2] - z); if (q < hw[i] + rad + 2.5 && (pos[o + 1] < h + 9 || track.flags[i] & F_GAP)) return false; }
    return placed.every((p) => Math.hypot(p[0] - x, p[1] - z) > p[2] + rad);
  };
  const want = Math.round((track.length / 13) * density);
  for (let k = 0, tries = 0; k < want && tries < want * 14; tries++) {
    let w = r() * total, p = theme.props[0]; for (const q of theme.props) { if ((w -= q[1]) <= 0) { p = q; break; } }
    const g = geo[p[0]]; if (!g) throw new Error('missing prop ' + p[0]);
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox, sc = p[2] + r() * (p[3] - p[2]), rad = Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z)) * sc * 0.82, h = b.max.y * sc;
    let x, z;
    if (r() < 0.72) { const i = Math.floor(r() * n), o = i * 3, side = (r() < 0.5 ? -1 : 1) * (hw[i] + rad + 3 + r() * r() * 45), l = Math.hypot(track.T[o], track.T[o + 2]) || 1; x = pos[o] - (track.T[o + 2] / l) * side; z = pos[o + 2] + (track.T[o] / l) * side; }
    else { x = x0 - 160 + r() * (x1 - x0 + 320); z = z0 - 160 + r() * (z1 - z0 + 320); }
    if (!free(x, z, rad, h)) continue;
    placed.push([x, z, rad, h]); k++;
    (bins[p[0]] ??= []).push(new THREE.Matrix4().compose(new THREE.Vector3(x, -0.05, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.283), new THREE.Vector3(sc, sc, sc)));
  }
  const toys = new Toys(), add = (g, list, shadow, m = mat) => { const q = new THREE.InstancedMesh(g, m, list.length); list.forEach((a, i) => q.setMatrixAt(i, a)); q.castShadow = shadow; q.receiveShadow = true; scene.add(q); toys.add(q, shadow ? SHADOW : 0); };
  for (const [k, l] of Object.entries(bins)) add(geo[k], l, true);
  if (theme.grass) {
    const list = []; for (let k = 0; k < theme.grass * density; k++) { const i = Math.floor(r() * n), o = i * 3, s = (r() < 0.5 ? -1 : 1) * (3 + r() * 55), x = pos[o] - track.T[o + 2] * s, z = pos[o + 2] + track.T[o] * s; if (free(x, z, 4, 14)) { const sc = 0.6 + r() * 0.9; list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, -0.1, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28), new THREE.Vector3(sc, sc, sc))); } }
    const gm = propMaterial(coat); gm.side = THREE.DoubleSide; const sway = sin(time.mul(1.7).add(positionWorld.x.mul(0.05))).mul(positionLocal.y).mul(0.05); gm.positionNode = positionLocal.add(vec3(sway, 0, sway.mul(0.6)));
    if (list.length) add(geo.grass, list, false, gm);
  }
  return { placed, toys }; // placed: [x, z, radius, height] of everything standing around
}
