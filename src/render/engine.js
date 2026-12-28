import * as THREE from 'three/webgpu';
import { pass, uniform, uv, vec2, vec3, vec4, float, Fn, If, Loop, mix, smoothstep, length, luminance, step, convertToTexture } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Pace } from './pace.js';

export const isTouch = matchMedia('(pointer: coarse)').matches;
const BASE = import.meta.env.BASE_URL + 'assets/';

/**
 * Quality tiers. `auto` starts from the device class and steps down if frames run long. Within the tiers with effects the
 * resolution of the 3D picture follows what the device can hold (`pace.js`); display and effects stay as they are.
 */
export const QUALITY = {
  low: { ratio: 1, shadow: 0, post: false, samples: 0, props: 0.45, particles: 90 },
  medium: { ratio: 1.35, shadow: 1024, post: true, samples: 0, props: 0.75, particles: 160 },
  high: { ratio: 2, shadow: 2048, post: true, samples: 4, props: 1, particles: 260 },
};

export class Engine {
  /** A second, clear layer of shine on road and toys. It is a third of their cost and hard to see on a small screen. */
  get coat() { return !isTouch; }
  async init(canvas, quality) {
    const q = new URLSearchParams(location.search);
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: q.has('webgl') });
    await renderer.init();
    this.renderer = renderer;
    this.backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    this.uBlur = uniform(0); this.blurs = [this.uBlur, uniform(0)]; this.uFade = uniform(1); this.uBloom = uniform(0.35);
    this.pace = new Pace(); this.setQuality(quality);
    addEventListener('resize', () => this.resize()); new ResizeObserver(() => this.resize()).observe(canvas); // iOS reports the window size too early when the phone turns
    return this;
  }
  setQuality(name) {
    this.auto = name === 'auto';
    this.level = this.auto ? (isTouch ? 'medium' : 'high') : name;
    this.q = QUALITY[this.level]; this.slow = 0; this.pace.reset(); this.pipeline = null; this.resize();
    this.onquality?.();
  }
  resize() {
    const c = this.renderer.domElement, w = this.w = c.clientWidth || innerWidth, h = this.h = c.clientHeight || innerHeight, ratio = Math.min(devicePixelRatio, this.q.ratio), key = `${w} ${h} ${ratio}`; if (key === this.size) return; this.size = key;
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); // the style sheet sets the size on the page
    this.aspect = w / h;
    if (this.camera) this._shape();
  }
  _shape() { for (const { camera } of this.halves ?? [this]) { camera.aspect = this.aspect / (this.halves?.length ?? 1); camera.updateProjectionMatrix(); } }
  /** Scene + camera to draw; builds the post chain once per pair. `halves` puts two pictures side by side: [{ camera, before }]. */
  use(scene, camera, halves = null) {
    this.scene = scene; this.camera = camera; this.halves = halves; this.blurs[1].value = 0; this._shape();
    this.pipeline?.dispose?.(); this.pipeline = null;
  }
  /** The 3D picture, before effects. */
  _pass(camera) {
    const p = pass(this.scene, camera, { samples: this.q.samples }); p.setResolutionScale(this.pace.scale); this.passes.push(p);
    p.renderTarget.storeMultisampledColorBuffer = p.renderTarget.storeMultisampledDepthBuffer = false; return p; // only the finished picture leaves the chip's own memory
  }
  _glow(tex) { const b = bloom(tex, this.uBloom, isTouch ? 0.3 : 0.5, 0.95); if (isTouch) b.setResolutionScale(0.25); return b; } // a quarter of the size spreads wider
  /** Radial smear that leaves the middle of the picture sharp; costs nothing while there is none. */
  _smear(tex, at, c, k, blur) { const sum = tex.sample(at).rgb.toVar(); If(blur.greaterThan(0.002), () => { Loop({ start: 1, end: 7 }, ({ i }) => { sum.addAssign(tex.sample(at.sub(c.mul(k).mul(float(i).div(7)))).rgb); }); sum.divAssign(7); }); return sum; }
  /** Split screen: both halves are drawn on their own, then share one chain, so effects cost no more than for one picture. */
  _split() {
    const { post } = this.q, st = uv(), parts = this.halves.map(({ camera, before }, i) => {
      const p = this._pass(camera), { setSize, updateBefore } = p; p.setSize = (w, h) => setSize.call(p, Math.ceil(w / 2), h); p.updateBefore = (f) => { before(); return updateBefore.call(p, f); };
      const tex = p.getTextureNode(), at = vec2(st.x.mul(2).sub(i), st.y); if (!post) return tex.sample(at).rgb;
      return Fn(() => { const c = at.sub(vec2(0.5, 0.52)), d = length(c.mul(vec2(0.8, 1))), k = smoothstep(0.16, 0.75, d).mul(this.blurs[i]); return this._smear(tex, at, c, k, this.blurs[i]).mul(smoothstep(1.25, 0.35, length(at.sub(0.5)).mul(1.25)).mul(0.28).add(0.72)); })();
    });
    const both = mix(parts[0], parts[1], step(0.5, st.x)), pipe = new THREE.RenderPipeline(this.renderer);
    if (post) { const tex = convertToTexture(vec4(both, 1)), col = tex.rgb.add(this._glow(tex).rgb).toVar(); pipe.outputNode = vec4(mix(vec3(luminance(col)), col, 1.1).mul(this.uFade), 1); } else pipe.outputNode = vec4(both, 1);
    this.pipeline = pipe;
  }
  _build() {
    this.passes = []; if (this.halves) return this._split();
    const p = this._pass(this.camera), tex = p.getTextureNode(), { uBlur, uFade } = this;
    const speed = Fn(() => { const st = uv(), c = st.sub(vec2(0.5, 0.52)), d = length(c.mul(vec2(1.15, 1))); return vec4(this._smear(tex, st, c, smoothstep(0.16, 0.75, d).mul(uBlur), uBlur), 1); })();
    const glow = this._glow(tex);
    const col = speed.rgb.add(glow.rgb).toVar(), v = length(uv().sub(0.5)).mul(1.25);
    const sat = mix(vec3(luminance(col)), col, 1.1);
    const pipe = new THREE.RenderPipeline(this.renderer);
    pipe.outputNode = vec4(sat.mul(smoothstep(1.25, 0.35, v).mul(0.28).add(0.72)).mul(uFade), 1);
    this.pipeline = pipe;
  }
  /**
   * Builds every shader of the scene behind the loading screen, also those of things that are hidden, far away or behind the camera.
   * One that is built during the race freezes a phone for a moment, just when the first boost or the first knock should feel good.
   */
  async warm() {
    const { renderer, scene } = this, hidden = [], culled = []; scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    try {
      if (this.q.post || this.halves) { if (!this.pipeline) this._build(); for (const p of this.passes) await p.compileAsync(renderer); this.pipeline.render(); } else { await renderer.compileAsync(scene, this.camera); renderer.render(scene, this.camera); } // the picture itself builds the shadows and effects
    } finally { for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true; }
    await Promise.race([renderer.backend.device?.queue.onSubmittedWorkDone(), new Promise((r) => setTimeout(r, 4000))]); this.pace.reset(true);
  }
  render(dt) {
    if (!this.scene) return;
    if (this.q.post || this.halves) { if (!this.pipeline) this._build(); this.pipeline.render(); } else this.renderer.render(this.scene, this.camera);
    if (this.q.post && !document.hidden && this.pace.frame(dt)) for (const p of this.passes) p.setResolutionScale(this.pace.scale);
    // automatic step-down when a device cannot hold ~45 fps for three seconds
    if (this.auto && dt > 0 && dt < 0.2 && !document.hidden) {
      this.slow = dt > 1 / 45 ? this.slow + dt : Math.max(0, this.slow - dt * 0.6);
      if (this.slow > 3 && this.level !== 'low') { const next = this.level === 'high' ? 'medium' : 'low'; this.setQuality(next); this.auto = true; }
    }
  }
}

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f().catch((e) => { cache.delete(k); throw e; })); return cache.get(k); };
export const loadHDR = (n) => memo('h' + n, async () => { const t = await new HDRLoader().loadAsync(`${BASE}hdri/${n}.hdr`); t.mapping = THREE.EquirectangularReflectionMapping; return t; });
export const loadGLB = (n) => memo('g' + n, () => new GLTFLoader().loadAsync(`${BASE}models/${n}.glb`));
export const loadTex = (n, srgb) => memo('t' + n, async () => {
  const t = await new THREE.TextureLoader().loadAsync(`${BASE}tex/${n}.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = isTouch ? 4 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
});
export function dispose(root) {
  root.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); for (const m of [].concat(o.material)) m?.dispose(); o.dispose?.(); } });
}
