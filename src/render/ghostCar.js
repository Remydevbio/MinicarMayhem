import * as THREE from 'three/webgpu';
import { normalView, positionViewDirection, uniform, float } from 'three/tsl';
import { buildCar } from './carModel.js';

/** A see-through car that replays a recorded lap, with a name tag. */
export class GhostCar {
  constructor(scene, look, tint) {
    this.m = buildCar(look, { lite: true }); this.fade = uniform(1); this.tint = uniform(new THREE.Color(tint)); this.o = { p: [0, 0, 0], q: [0, 0, 0, 1] }; this.ghost = null; this.last = new THREE.Vector3();
    const rim = float(1).sub(normalView.dot(positionViewDirection).abs()), mat = this.mat = new THREE.MeshBasicNodeMaterial({ transparent: true, fog: false });
    mat.colorNode = this.tint.mul(rim.mul(0.9).add(0.55)); mat.opacityNode = rim.mul(0.55).add(0.2).mul(this.fade);
    this.m.group.traverse((q) => { if (!q.isMesh) return; if (q.material.isMeshBasicNodeMaterial) q.userData.off = true; else { q.material = mat; q.castShadow = q.receiveShadow = false; q.renderOrder = 3; } });
    this.c = document.createElement('canvas'); this.c.width = 512; this.c.height = 96; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, fog: false })); this.tag.scale.set(5.3, 1, 1); this.tag.renderOrder = 4; scene.add(this.m.group, this.tag); this.show(false);
  }
  set(ghost, label, tint) {
    this.ghost = ghost; this.label = label; this.color = tint; this.tint.value.set(tint); const x = this.c.getContext('2d'); x.clearRect(0, 0, 512, 96); x.font = "700 60px 'Barlow Condensed'"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 14; x.strokeStyle = '#1b1430'; x.fillStyle = tint; x.strokeText(label, 256, 50); x.fillText(label, 256, 50); this.tex.needsUpdate = true;
  }
  show(on) { this.m.group.visible = this.tag.visible = on; }
  /** `t` is the time since the lap began; the ghost leaves once its lap is over. */
  update(dt, t, mine) {
    if (!this.ghost || t > this.ghost.time + 0.4) return this.show(false);
    this.show(true); const { p, q } = this.ghost.at(Math.max(0, t), this.o), g = this.m.group; g.position.set(...p); g.quaternion.set(...q); const v = dt > 0 ? Math.min(120, g.position.distanceTo(this.last) / dt) : 0; this.last.copy(g.position);
    this.m.update(dt, { speed: v, steer: 0, slip: 0, boosting: false, brake: false }); g.traverse((o) => { if (o.userData.off) o.visible = false; });
    const d = g.position.distanceTo(mine); this.fade.value = Math.min(1, Math.max(0.12, (d - 1.5) / 7)); this.tag.position.copy(g.position).y += 3; this.tag.material.opacity = d < 5 ? 0 : 1; // never in your way
  }
  dispose() { this.m.dispose(); this.mat.dispose(); this.tex.dispose(); this.tag.material.dispose(); }
}
