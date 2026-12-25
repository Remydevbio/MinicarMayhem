import * as THREE from 'three/webgpu';
import { Race, TICK } from '../sim/race.js';
import { AIR, CRASHED, GROUND, Car } from '../sim/car.js';
import { THEMES } from '../data/themes.js';
import { buildTrack, Coins } from '../render/trackMesh.js';
import { buildWorld, scatter, propGeometry } from '../render/world.js';
import { buildCar, loadCars } from '../render/carModel.js';
import { Particles, SpeedLines, Trail } from '../render/fx.js';
import { Debris } from '../render/debris.js';
import { Recorder } from '../sim/ghost.js';
import { Trial } from './trial.js';
import { LiveView } from '../render/live.js';
import { TrackParts } from '../render/trackParts.js';
import { ChaseCam } from '../render/chaseCam.js';
import { dispose } from '../render/engine.js';
import { LocalTransport } from '../net/protocol.js';

const v3 = () => new THREE.Vector3(), M = new THREE.Matrix4(), X = v3(), A = v3(), B = v3(), W = v3(), Q = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, 1);

/** The same room with the lights off: only lamps, glowing rails and a little moonlight. */
const dim = (t) => ({ ...t, night: true, neon: Math.max(0.5, t.neon ?? 0), bg: t.bg * 0.035, env: t.env * 0.07, sun: { ...t.sun, color: '#8fa8ff', power: 0.42 }, fog: '#05060d', sky: t.sky && ['#0a1020', '#02030a'] });
const HIT = { cat: 'Swatted!', slice: 'Toasted!', crab: 'Pinched!', snowball: 'Snowed in!', beachball: 'Boing!', tyre: 'Flattened!', fireball: 'Scorched!', meteor: 'Meteor hit!', invader: 'Invaded!', glove: 'Knocked sideways!' };

/** Presents one Race: owns the scene, turns sim state into motion, effects and sound. */
export class RaceView {
  constructor(engine, audio, input, hud) { Object.assign(this, { engine, audio, input, hud }); this.acc = 0; this.t = 0; this.paused = false; this.speedScale = 1; this.auto = false; }

  async load(cfg, onstep = () => {}) {
    this.cfg = cfg; this.race = new Race(cfg); this.me = Math.max(0, cfg.entrants.findIndex((e) => e.kind === 'local'));
    this.transport = cfg.transport ?? new LocalTransport();
    const { race, engine } = this, theme = this.theme = cfg.dark ? dim(THEMES[race.def.theme]) : THEMES[race.def.theme], scene = this.scene = new THREE.Scene();
    onstep(0.1); await loadCars(race.entrants.filter((e) => e.kind === 'local' || engine.level === 'high').map((e) => e.look.chassis)); onstep(0.3);
    this.world = await buildWorld(scene, theme, engine); onstep(0.6);
    this.trackGroup = buildTrack(race.track, theme, race.laps); scene.add(this.trackGroup); this.parts = new TrackParts().set(race.track, theme); scene.add(this.parts.group);
    await scatter(scene, race.track, theme, race.def.id, engine.q.props, LiveView.keep(race)); onstep(0.75);
    this.coins = new Coins(race, await propGeometry('coin'), theme); scene.add(this.coins.mesh);
    this.cars = race.entrants.map((e) => {
      const m = buildCar(e.look, { shadowBlob: !engine.q.shadow, lite: engine.level !== 'high' && e.kind !== 'local' }); scene.add(m.group);
      return { m, trail: new Trail(scene, e.look.glow || theme.glow), a: this._pose(e.car, {}), b: this._pose(e.car, {}), p: v3(), f: v3(), u: v3(), l: v3() };
    });
    this.sparks = new Particles(scene, engine.q.particles, true); this.dust = new Particles(scene, Math.round(engine.q.particles * 0.6), false); this.debris = new Debris(scene); this.lines = new SpeedLines(scene, engine.level === 'low' ? 36 : 80);
    this.cam = new ChaseCam(engine.aspect); engine.use(scene, this.cam.cam);
    engine.onquality = () => { this.world.sun.castShadow = engine.q.shadow > 0; };
    this._sync(1, 0); this._intro(0); if (cfg.dark) this._headlights(); this.live = await new LiveView().load(this); this.rec = new Recorder(race, this.me); this.trial = cfg.trial ? new Trial(this, cfg.trial) : null;
    onstep(0.85); await engine.renderer.compileAsync(scene, this.cam.cam); onstep(1);
    this.hud.begin(race, this.me, theme); this.audio.song(theme.music); if (cfg.cup?.duel) this.audio.final = true; this.lastCount = 9; this.lastPlace = null;
  }

  /** Lights out: one wide beam from the player's car and a soft light on the car itself. */
  _headlights() {
    this.lamp = new THREE.SpotLight('#fff0cf', 300, 280, 0.6, 0.8, 0.95); this.halo = new THREE.PointLight('#a9c4ff', 60, 34, 1.4); this.scene.add(this.lamp, this.lamp.target, this.halo);
  }

  _pose(car, o) { o.p = [...car.p]; o.f = [...car.fwd]; o.u = [...car.up]; o.mode = car.mode; return o; }

  /** Blend the last two ticks into render transforms. */
  _sync(alpha, dt) {
    this.race.entrants.forEach((e, i) => {
      const c = this.cars[i], { a, b } = c, jump = Math.abs(a.p[0] - b.p[0]) + Math.abs(a.p[1] - b.p[1]) + Math.abs(a.p[2] - b.p[2]) > 12, k = jump ? 1 : alpha;
      c.p.set(...a.p).lerp(X.set(...b.p), k); c.f.set(...a.f).lerp(X.set(...b.f), k).normalize(); c.u.set(...a.u).lerp(X.set(...b.u), k); c.l.crossVectors(c.u, c.f).normalize(); c.u.crossVectors(c.f, c.l);
      const { car } = e, g = c.m.group; g.quaternion.setFromRotationMatrix(M.makeBasis(c.l, c.u, c.f)); g.position.copy(c.p);
      if (car.trick > 0) { g.rotateZ(car.trick * Math.PI * 2 * car.trickDir); g.position.addScaledVector(c.u, Math.sin(car.trick * Math.PI) * 0.8); }
      if (g.userData.blob) g.userData.blob.visible = car.mode === GROUND;
      g.visible = !(car.mode === CRASHED && car.crashT < 0.5) && !(car.ghostT > 0 && Math.floor(this.t * 14) % 2 === 0) && !(i === this.me && this.cam?.mode === 2);
      const inp = this.race.inputs[i];
      const snap = c.m.update(dt, { speed: car.speed, steer: car.steer, slip: car.mode === GROUND ? car.vy : 0, boosting: car.boosting || car.padT > 0.1, brake: inp.brake > 0 });
      if (snap && i === this.me) this.audio.play('snap');
      if (dt > 0) c.trail.update(A.copy(c.p).addScaledVector(c.f, -1.9), c.l, c.u, car.boosting || car.padT > 0 ? 1 : car.drifting * 0.7);
    });
  }

  _intro(t) { // sweep round the grid before the lights
    const c = this.cars[this.me], k = Math.min(1, t / 2.6), e = k * k * (3 - 2 * k), a = 2.5 - e * 2.5, r = 24 - e * 13, cam = this.cam.cam;
    cam.up.set(0, 1, 0); cam.position.copy(c.p).addScaledVector(c.f, -Math.cos(a) * r).addScaledVector(c.l, Math.sin(a) * r).addScaledVector(c.u, 3.6 + (1 - e) * 7); cam.lookAt(X.copy(c.p).addScaledVector(c.f, 4 * e + 2).addScaledVector(c.u, 1.5)); cam.fov = 55; cam.updateProjectionMatrix();
  }

  frame(dt) {
    const { race } = this, me = race.entrants[this.me], car = me.car;
    if (!this.paused) {
      this.t += dt; this.acc += Math.min(0.1, dt) * this.speedScale;
      const inp = race.inputs[this.me];
      if (me.finish === null && me.kind === 'local') { if (this.auto) me.ai.drive(car, inp, race.entrants.map((e) => e.car), dt, race.hazards); else this.input.read(inp); }
      while (this.acc >= TICK) {
        this.acc -= TICK; for (let i = 0; i < this.cars.length; i++) { const c = this.cars[i]; [c.a, c.b] = [c.b, c.a]; }
        race.step(); this.rec.step(); race.entrants.forEach((e, i) => this._pose(e.car, this.cars[i].b));
      }
      this._events(race.drainEvents());
    }
    this._sync(this.acc / TICK, this.paused ? 0 : dt);
    const c = this.cars[this.me], time = race.time, boosting = car.boosting || car.padT > 0.2;
    if (time < -0.9 && !race.solo) this._intro(time + 3.6);
    else if (me.finish !== null) this._orbit(dt, c);
    else this.cam.update(this.paused ? 0 : dt, car, c.p, c.f, c.u, { boost: boosting ? 1 : 0, lookBack: race.inputs[this.me].lookBack });
    const v = X.set(...car.v); this.lines.update(this.cam.cam, v.lengthSq() > 1 ? v : FWD, me.finish === null && time > 0 ? car.speed + (boosting ? 14 : 0) : 0);
    if (!this.paused) this._emit(dt);
    this.trial?.update(this.paused ? 0 : dt, this.acc / TICK); this.live.update(this.paused ? 0 : dt, this.acc / TICK); this.parts.update(time + (this.acc / TICK - 1) * TICK, this.paused ? null : (p) => { const d = p.distanceTo(c.p); if (d < 90) this.audio.play('thud', 0.7 - d / 140); });
    this.sparks.update(this.paused ? 0 : dt, this.cam.cam); this.dust.update(this.paused ? 0 : dt, this.cam.cam); this.debris.update(this.paused ? 0 : dt); this.coins.update(this.t);
    this.audio.mood(this.paused ? 0 : car.mode === CRASHED ? 0.1 : car.mode === AIR && car.airT > 0.3 ? 0.45 : 1);
    this.world.follow(c.p, c.f);
    if (this.lamp) { this.lamp.position.copy(c.p).addScaledVector(c.u, 3.2).addScaledVector(c.f, -1); this.lamp.target.position.copy(c.p).addScaledVector(c.f, 46).addScaledVector(c.u, 0.5); this.halo.position.copy(c.p).addScaledVector(c.u, 7).addScaledVector(c.f, -5); }
    const sp = THREE.MathUtils.clamp((car.speed - 55) / 60, 0, 1), blur = me.finish === null && time > 0 ? sp * sp * 0.1 + (boosting ? 0.045 : 0) : 0; this.engine.uBlur.value += (blur - this.engine.uBlur.value) * Math.min(1, dt * 7); this.engine.uBloom.value = this.theme.night ? 0.55 : 0.22;
    this.audio.engine(this.paused || me.finish !== null ? null : { speed: car.speed, throttle: race.started ? race.inputs[this.me].throttle : race.inputs[this.me].throttle * 0.6, boosting, slide: Math.max(0, Math.abs(car.vy) - 4) + car.drifting * 4, air: car.mode === AIR });
    if (time < 0) { const n = Math.ceil(-time); if (n <= 3 && n !== this.lastCount) { this.lastCount = n; this.hud.count(n); this.audio.play('count'); if (n === 3) this.hud.tip(this.startTip ?? ''); } } else if (this.lastCount !== 0) { this.lastCount = 0; this.hud.count(0); this.audio.play('go'); this.hud.tip(''); this.cam.first = false; }
    if (time > 2 && me.finish === null) { if (this.lastPlace && me.place < this.lastPlace) { this.audio.play('place'); this.hud.placeUp(); } this.lastPlace = me.place; }
    this.hud.update(dt, race, this.me);
    if (me.finish !== null && !this.done) { this.done = true; this.onfinish?.(me); }
  }

  _orbit(dt, c) { this.oa = (this.oa ?? 0) + dt * 0.55; const cam = this.cam.cam; X.copy(c.p).addScaledVector(c.f, Math.cos(this.oa) * 9).addScaledVector(c.l, Math.sin(this.oa) * 9).addScaledVector(c.u, 3.4); cam.position.lerp(X, this.oa < 0.6 ? 1 - Math.exp(-6 * dt) : 1); cam.up.copy(c.u); cam.lookAt(A.copy(c.p).addScaledVector(c.u, -1.5)); cam.fov += (58 - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); }

  _emit(dt) {
    this.race.entrants.forEach((e, i) => {
      const { car } = e, c = this.cars[i]; if (car.mode !== GROUND || !this.race.started) return;
      const near = i === this.me || c.p.distanceToSquared(this.cam.cam.position) < 6000; if (!near) return;
      const slide = Math.abs(car.vy);
      if ((car.drifting > 0.4 || slide > 9) && Math.random() < dt * 55) for (const s of [-1, 1]) { W.copy(c.p).addScaledVector(c.f, -1.4).addScaledVector(c.l, s * 0.9).addScaledVector(c.u, 0.25); B.copy(c.f).multiplyScalar(car.vx * 0.35).addScaledVector(c.u, 2 + Math.random() * 2); this.dust.emit(W, B, { life: 0.45, size: 0.6, grow: 3.4, color: this.theme.night ? '#8f88a8' : '#e8e4dc', a: this.theme.night ? 0.16 : 0.34, drag: 2 }); if (Math.random() < 0.5) this.sparks.emit(W, B.addScaledVector(c.l, s * 5), { life: 0.35, size: 0.1, color: this.theme.glow, g: 20, stretch: 0.02 }); }
      if (car.wallT > 0.1) for (let k = 0; k < 2; k++) this._spark(c, Math.sign(car.d), car.vx);
    });
  }
  _spark(c, side, vx) { W.copy(c.p).addScaledVector(c.l, -side * 1.15).addScaledVector(c.f, Math.random() * 3 - 1.5).addScaledVector(c.u, 0.5); B.copy(c.f).multiplyScalar(vx * (0.4 + Math.random() * 0.4)).addScaledVector(c.l, side * (3 + Math.random() * 9)).addScaledVector(c.u, 3 + Math.random() * 9); this.sparks.emit(W, B, { life: 0.25 + Math.random() * 0.35, size: 0.09, color: Math.random() < 0.5 ? '#ffd36b' : '#ff8a2b', g: 34, stretch: 0.018 }); }

  _events(evs) {
    for (const e of evs) {
      const c = this.cars[e.slot], mine = e.slot === this.me, { car } = this.race.entrants[e.slot], h = this.hud, a = this.audio;
      if (e.t === 'land') { c.m.land(e.v); if (mine && e.air > 0.25) { this.cam.kick(Math.min(0.75, e.v * 0.022)); a.play('land', e.v); this.input.rumble(0.7, 0.4, 130); if (e.sloppy) h.say('Wobbly landing', 'bad'); else if (e.tricks) h.say(e.tricks > 1 ? `${e.tricks}× roll!` : 'Barrel roll!', 'hot'); else if (e.clean && e.air > 0.9) h.say('Clean landing'); else if (e.air > 1.15) h.say(`Big air ${e.air.toFixed(1)}s`); } if (e.v > 8) for (let k = 0; k < 8; k++) { W.copy(c.p).addScaledVector(c.l, Math.random() * 3 - 1.5).addScaledVector(c.f, Math.random() * 3 - 1.5); B.copy(c.f).multiplyScalar(car.vx * 0.5).addScaledVector(c.l, Math.random() * 14 - 7).addScaledVector(c.u, 2); this.dust.emit(W, B, { life: 0.4, size: 0.5, grow: 4, color: '#ece6da', a: 0.3, drag: 3 }); } }
      if (e.t === 'ring') { for (let k = 0; k < 24; k++) { B.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(30).add(X.set(...car.v).multiplyScalar(0.7)); this.sparks.emit(c.p, B, { life: 0.6, size: 0.2, color: k % 2 ? '#ffb13a' : '#ff4a0a', g: 14, stretch: 0.02 }); } if (mine) { a.play('boost'); this.cam.kick(0.3); this.input.rumble(0.5, 0.7, 200); h.say('Through the fire!', 'hot'); } }
      if (e.t === 'live') { a.play(e.what, 1); h.say(e.call, 'warn'); }
      if (e.t === 'hit') { this._pop(c, car, false, 16); if (mine) { a.play('hit'); this.cam.kick(0.7); this.input.rumble(1, 0.6, 220); h.say(HIT[e.what] ?? 'Ouch!', 'bad'); } }
      if (e.t === 'crash') this._pop(c, car, true, 26); else if (e.t === 'wall' && e.v > 9) this._pop(c, car, false, 12); else if (e.t === 'bump' && e.v > 9) for (const k of [e.slot, e.other]) this._pop(this.cars[k], this.race.entrants[k].car, false, 12);
      if (e.t === 'respawn') c.m.mend(0.45);
      if (e.t === 'crash') for (let k = 0; k < 26; k++) { B.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(34); this.sparks.emit(W.set(...car.p), B, { life: 0.7, size: 0.16, color: k % 2 ? '#ffd36b' : '#ff5a1f', g: 30, stretch: 0.02 }); }
      if (!mine) continue;
      if (e.t === 'pad') { a.play('pad'); this.cam.kick(0.35); this.input.rumble(0.4, 0.8, 180); }
      if (e.t === 'boost') { a.play('boost'); this.cam.kick(0.25); } if (e.t === 'coin') { a.play('coin'); h.coin(); } if (e.t === 'wall') { a.play('wall', e.v); this.cam.kick(Math.min(0.5, e.v * 0.03)); this.input.rumble(0.5, 0.2, 90); }
      if (e.t === 'bump') { a.play('bump'); this.cam.kick(0.3); this.input.rumble(0.6, 0.3, 100); } if (e.t === 'trick' || e.t === 'trickDone' || e.t === 'respawn') a.play(e.t); if (e.t === 'crash') { a.play('crash'); this.cam.kick(0.9); this.input.rumble(1, 1, 320); h.say('Off the track!', 'bad'); }
      if (e.t === 'respawn') this.cam.first = true;
      if (e.t === 'drift') { a.play('cash'); h.say(`${e.label} +${e.coins}`, 'hot'); h.coin(); } if (e.t === 'driftLost' && e.q > 2) h.say('Drift lost', 'bad');
      if (e.t === 'move') { a.play('move', e.n); h.chain(e.what, e.n); } if (e.t === 'combo') { a.play('combo', e.n - 1); h.chainEnd('paid', `+${e.coins} coins`); h.coin(); } if (e.t === 'comboLost') h.chainEnd('lost', 'Combo lost');
      if (e.t === 'start') { if (e.q > 1) { a.play('perfect'); this.cam.kick(0.6); this.input.rumble(0.8, 1, 260); h.say('Perfect start!', 'hot'); this.onperfect?.(); } else if (e.q) { a.play('pad'); h.say('Good start'); } else h.say('Too early', 'bad'); }
      if (e.t === 'lap') { const last = e.lap === this.race.laps; a.play(last ? 'final' : 'lap'); if (last) a.final = true; const r = this.trial?.lap(e.time); if (r) { h.say(r.text, r.tone); if (r.medal) a.play('unlock'); } else h.lap(e, this.race); }
    }
  }
  /** Bits fly off a car that was hit; the wheels too when it left the track. */
  _pop(c, car, all, kick) { if (!all && this.t - (c.popT ?? -9) < 1.2) return; c.popT = this.t; const bits = c.m.pop(all); if (!bits.length) return; this.debris.add(bits, c.m.group, X.set(...car.v), c.u, kick); if (c === this.cars[this.me]) this.audio.play('pop'); }
  confetti() { const c = this.cars[this.me], cols = ['#ff5a1f', '#ffc914', '#2456ff', '#ff4fa0', '#5fce1d']; for (let k = 0; k < 60; k++) { W.copy(c.p).addScaledVector(c.u, 5 + Math.random() * 4).addScaledVector(c.l, Math.random() * 14 - 7).addScaledVector(c.f, Math.random() * 16 - 4); B.set(Math.random() * 8 - 4, 4 + Math.random() * 6, Math.random() * 8 - 4).add(X.set(...this.race.entrants[this.me].car.v).multiplyScalar(0.9)); this.dust.emit(W, B, { life: 2.2, size: 0.32, color: cols[k % 5], a: 1.6, g: 6, drag: 0.4 }); } }
  dispose() { this.engine.onquality = null; this.audio.engine(null); this.audio.mood(1); this.audio.final = false; this.debris?.dispose(); this.live?.dispose(); this.parts?.dispose(); this.trial?.dispose(); for (const c of this.cars) c.m.dispose(); const keep = new Set(); this.scene.traverse((o) => { if (o.isInstancedMesh) keep.add(o); }); for (const o of keep) { o.material.dispose(); o.dispose(); } for (const o of keep) o.removeFromParent(); dispose(this.scene); this.engine.uBlur.value = 0; }
}
