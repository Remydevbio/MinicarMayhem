import * as THREE from 'three/webgpu';
import { pass, uniform, uv, vec2, vec3, vec4, float, Fn, Loop, mix, smoothstep, length, luminance } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const isTouch = matchMedia('(pointer: coarse)').matches;
const BASE = import.meta.env.BASE_URL + 'assets/';

/** Quality tiers. `auto` starts from the device class and steps down if frames run long. */
export const QUALITY = {
  low: { ratio: 1, shadow: 0, post: false, samples: 0, props: 0.45, particles: 90 },
  medium: { ratio: 1.35, shadow: 1024, post: true, samples: 0, props: 0.75, particles: 160 },
  high: { ratio: 2, shadow: 2048, post: true, samples: 4, props: 1, particles: 260 },
};

export class Engine {
  async init(canvas, quality) {
    const q = new URLSearchParams(location.search);
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: q.has('webgl') });
    await renderer.init();
    this.renderer = renderer;
    this.backend = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    this.uBlur = uniform(0); this.uFade = uniform(1); this.uBloom = uniform(0.35);
    this.setQuality(quality);
    addEventListener('resize', () => this.resize()); new ResizeObserver(() => this.resize()).observe(canvas); // iOS reports the window size too early when the phone turns
    return this;
  }
  setQuality(name) {
    this.auto = name === 'auto';
    this.level = this.auto ? (isTouch ? 'medium' : 'high') : name;
    this.q = QUALITY[this.level]; this.slow = 0; this.pipeline = null; this.resize();
    this.onquality?.();
  }
  resize() {
    const c = this.renderer.domElement, w = this.w = c.clientWidth || innerWidth, h = this.h = c.clientHeight || innerHeight, ratio = Math.min(devicePixelRatio, this.q.ratio), key = `${w} ${h} ${ratio}`; if (key === this.size) return; this.size = key;
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); // the style sheet sets the size on the page
    this.aspect = w / h;
    if (this.camera) { this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix(); }
  }
  /** Scene + camera to draw; builds the post chain once per pair. */
  use(scene, camera) {
    this.scene = scene; this.camera = camera; camera.aspect = this.aspect; camera.updateProjectionMatrix();
    this.pipeline?.dispose?.(); this.pipeline = null;
  }
  _build() {
    const p = pass(this.scene, this.camera, { samples: this.q.samples }), tex = p.getTextureNode(), { uBlur, uFade } = this;
    const speed = Fn(() => { // radial smear that leaves the middle of the picture sharp
      const st = uv(), c = st.sub(vec2(0.5, 0.52)), d = length(c.mul(vec2(1.15, 1))), k = smoothstep(0.16, 0.75, d).mul(uBlur), sum = vec3(0).toVar();
      Loop(7, ({ i }) => { sum.addAssign(tex.sample(st.sub(c.mul(k).mul(float(i).div(7)))).rgb); });
      return vec4(sum.div(7), 1);
    })();
    const glow = bloom(tex, this.uBloom, 0.5, 0.95);
    const col = speed.rgb.add(glow.rgb).toVar(), v = length(uv().sub(0.5)).mul(1.25);
    const sat = mix(vec3(luminance(col)), col, 1.1);
    const pipe = new THREE.RenderPipeline(this.renderer);
    pipe.outputNode = vec4(sat.mul(smoothstep(1.25, 0.35, v).mul(0.28).add(0.72)).mul(uFade), 1);
    this.pipeline = pipe;
  }
  render(dt) {
    if (!this.scene) return;
    if (this.q.post) { if (!this.pipeline) this._build(); this.pipeline.render(); } else this.renderer.render(this.scene, this.camera);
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
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
});
export function dispose(root) {
  root.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); for (const m of [].concat(o.material)) m?.dispose(); o.dispose?.(); } });
}
