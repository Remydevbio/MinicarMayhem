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
import { PLAYERS } from '../data/duo.js';

const v3 = () => new THREE.Vector3(), M = new THREE.Matrix4(), X = v3(), A = v3(), B = v3(), W = v3(), Q = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0);

/** The same room with the lights off: only lamps, glowing rails and a little moonlight. */
const dim = (t) => ({ ...t, night: true, neon: Math.max(0.5, t.neon ?? 0), bg: t.bg * 0.035, env: t.env * 0.07, sun: { ...t.sun, color: '#8fa8ff', power: 0.42 }, fog: '#05060d', sky: t.sky && ['#0a1020', '#02030a'] });
/** Where the camera is on its way round the grid, `e` from 0 to 1. `sweep` is [side, how far out]. */
const sweepAt = (c, e, [side, reach], out) => { const a = (2.5 - e * 2.5) * side, r = 11 + (1 - e) * 13 * reach; return out.copy(c.p).addScaledVector(c.f, -Math.cos(a) * r).addScaledVector(c.l, Math.sin(a) * r).addScaledVector(c.u, 3.6 + (1 - e) * 7); };
/** The first way round on which no toy blocks the view of the car. */
export function clearSweep(c, things, side = 1) {
  const seen = (way) => { for (let e = 0; e <= 1; e += 0.05) { sweepAt(c, e, way, X); for (let k = 0.3; k <= 1; k += 0.1) { A.lerpVectors(c.p, X, k); if (things.some(([x, z, rad, h = 40]) => A.y < h + 0.6 && Math.hypot(A.x - x, A.z - z) < rad + 0.8)) return false; } } return true; };
  return [1, 0.7, 0.45, 0.2].flatMap((reach) => [[side, reach], [-side, reach]]).find(seen) ?? [side, 0.2];
}
const HIT = { cat: 'Swatted!', slice: 'Toasted!', crab: 'Pinched!', snowball: 'Snowed in!', beachball: 'Boing!', tyre: 'Flattened!', fireball: 'Scorched!', meteor: 'Meteor hit!', invader: 'Invaded!', glove: 'Knocked sideways!' };

/**
 * Presents one Race: owns the scene, turns sim state into motion, effects and sound.
 * Everything that belongs to one player at this screen is a seat: { slot, device, cam, hud, lines, rec, ... }. Normally there is
 * one; a second `local` entrant makes a split screen. `me`, `cam`, `hud` and `rec` are those of the first seat.
 */
export class RaceView {
  constructor(engine, audio, input, huds) { Object.assign(this, { engine, audio, input, huds, hud: huds[0] }); this.acc = 0; this.t = 0; this.paused = false; this.speedScale = 1; this.auto = false; }

  async load(cfg, onstep = () => {}) {
    this.cfg = cfg; this.race = new Race(cfg); const slots = cfg.entrants.flatMap((e, i) => (e.kind === 'local' ? [i] : [])).sort((a, b) => (cfg.entrants[a].seat ?? a) - (cfg.entrants[b].seat ?? b)), n = Math.max(1, slots.length); this.me = slots[0] ?? 0;
    this.transport = cfg.transport ?? new LocalTransport();
    const { race, engine } = this, theme = this.theme = cfg.dark ? dim(THEMES[race.def.theme]) : THEMES[race.def.theme], scene = this.scene = new THREE.Scene();
    onstep(0.1); await loadCars(race.entrants.filter((e) => e.kind === 'local' || engine.level === 'high').map((e) => e.look.chassis)); onstep(0.3);
    this.world = await buildWorld(scene, theme, engine); onstep(0.6);
    this.trackGroup = buildTrack(race.track, theme, race.laps, engine.coat); scene.add(this.trackGroup); this.parts = new TrackParts().set(race.track, theme); scene.add(this.parts.group);
    const { placed: things, toys } = await scatter(scene, race.track, theme, race.def.id, engine.q.props, LiveView.keep(race), engine.coat); this.toys = toys; onstep(0.75);
    this.coins = new Coins(race, await propGeometry('coin'), theme); scene.add(this.coins.mesh);
    this.cars = race.entrants.map((e) => {
      const m = buildCar(e.look, { shadowBlob: !engine.q.shadow, lite: engine.level !== 'high' && e.kind !== 'local', far: true }); scene.add(m.group);
      return { m, trail: new Trail(scene, e.look.glow || theme.glow), a: this._pose(e.car, {}), b: this._pose(e.car, {}), p: v3(), f: v3(), u: v3(), l: v3() };
    });
    this.sparks = new Particles(scene, engine.q.particles, true, n); this.dust = new Particles(scene, Math.round(engine.q.particles * 0.6), false, n); this.debris = new Debris(scene);
    // things only one half of a split screen shows live on that half's own layer
    this.seats = (slots.length ? slots : [0]).map((slot, i) => ({ i, slot, device: cfg.entrants[slot].device ?? null, hud: this.huds[i], cam: new ChaseCam(engine.aspect / n), lines: new SpeedLines(scene, engine.level === 'low' ? 36 : 80, n > 1 ? i + 1 : 0), rec: new Recorder(race, slot), gone: new Set(), blur: engine.blurs[i], lastPlace: null, done: false, tip: '' })); this.duo = n > 1; this.cam = this.seats[0].cam; this.rec = this.seats[0].rec;
    if (this.duo) for (const s of this.seats) { s.cam.cam.layers.enable(s.i + 1); s.mark = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.2, 4).rotateX(Math.PI), new THREE.MeshBasicNodeMaterial({ color: PLAYERS[1 - s.i].color, fog: false })); s.mark.layers.set(s.i + 1); scene.add(s.mark); }
    engine.use(scene, this.cam.cam, this.duo ? this.seats.map((s) => ({ camera: s.cam.cam, before: () => this._look(s) })) : null);
    engine.onquality = () => { this.world.sun.castShadow = engine.q.shadow > 0; };
    this._sync(1, 0); for (const s of this.seats) { s.sweep = clearSweep(this.cars[s.slot], things, s.i ? -1 : 1); this._intro(0, s); this._look(s); } if (cfg.dark) this._headlights(); this.live = await new LiveView().load(this); this.trial = cfg.trial ? new Trial(this, cfg.trial) : null;
    onstep(0.85); await engine.warm(); onstep(1);
    for (const s of this.seats) s.hud.begin(race, s.slot, theme, this.duo ? this.seats.map((q) => q.slot) : null); this.audio.song(theme.music); if (cfg.cup?.duel) this.audio.final = true; this.lastCount = 9;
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
      c.show = g.visible = !(car.mode === CRASHED && car.crashT < 0.5) && !(car.ghostT > 0 && Math.floor(this.t * 14) % 2 === 0);
      const inp = this.race.inputs[i];
      const snap = c.m.update(dt, { speed: car.speed, steer: car.steer, slip: car.mode === GROUND ? car.vy : 0, boosting: car.boosting || car.padT > 0.1, brake: inp.brake > 0 });
      if (snap && this.seatOf(i)) this.audio.play('snap');
      if (dt > 0) c.trail.update(A.copy(c.p).addScaledVector(c.f, -1.9), c.l, c.u, car.boosting || car.padT > 0 ? 1 : car.drifting * 0.7);
    });
  }

  seatOf(slot) { return this.seats?.find((s) => s.slot === slot); }
  /** How far a point is from the nearest player. */
  near(p) { return Math.min(...this.seats.map((s) => this.cars[s.slot].p.distanceTo(p))); }
  /** The player with the fastest lap. */
  fastest() { return this.seats.reduce((a, b) => ((b.rec.best?.time ?? 1e9) < (a.rec.best?.time ?? 1e9) ? b : a)); }

  /** Right before the picture of one player is drawn: the sunlight follows them, and what they should not see is gone. */
  _look(s) {
    const c = this.cars[s.slot]; this.world.follow(c.p, c.f);
    for (const q of this.seats) { const o = this.cars[q.slot]; o.m.group.visible = o.show && !(q === s && q.cam.mode === 2); if (q !== s) for (const h of q.gone) h.visible = true; } for (const h of s.gone) h.visible = false;
  }

  _intro(t, s) { // sweep round the grid before the lights
    const c = this.cars[s.slot], k = Math.min(1, t / 2.6), e = k * k * (3 - 2 * k), cam = s.cam.cam;
    cam.up.set(0, 1, 0); sweepAt(c, e, s.sweep, cam.position); cam.lookAt(X.copy(c.p).addScaledVector(c.f, 4 * e + 2).addScaledVector(c.u, 1.5)); cam.fov = 55; cam.updateProjectionMatrix();
  }

  frame(dt) {
    const { race, seats } = this, still = this.paused ? 0 : dt;
    if (!this.paused) {
      this.t += dt; this.acc += Math.min(0.1, dt) * this.speedScale;
      for (const s of seats) { const e = race.entrants[s.slot], inp = race.inputs[s.slot]; if (e.finish === null && e.kind === 'local' && !this.auto) this.input.read(inp, s.device); }
      while (this.acc >= TICK) {
        this.acc -= TICK; for (let i = 0; i < this.cars.length; i++) { const c = this.cars[i]; [c.a, c.b] = [c.b, c.a]; }
        if (this.auto) for (const s of seats) { const e = race.entrants[s.slot]; if (e.finish === null && e.kind === 'local') e.ai.drive(e.car, race.inputs[s.slot], race.entrants.map((q) => q.car), TICK, race.hazards); } // per step, so it drives the same however fast pictures come
        race.step(); for (const s of seats) s.rec.step(); race.entrants.forEach((e, i) => this._pose(e.car, this.cars[i].b));
      }
      this._events(race.drainEvents());
    }
    this._sync(this.acc / TICK, still);
    const { time } = race; for (const s of seats) this._seat(s, dt, still);
    if (!this.paused) this._emit(dt);
    const cams = seats.map((s) => s.cam.cam), first = this.cars[this.me];
    this.trial?.update(still, this.acc / TICK); this.live.update(still, this.acc / TICK); this.parts.update(time + (this.acc / TICK - 1) * TICK, this.paused ? null : (p) => { const d = this.near(p); if (d < 90) this.audio.play('thud', 0.7 - d / 140); });
    this.sparks.update(still, ...cams); this.dust.update(still, ...cams); this.debris.update(still); this.coins.update(this.t, seats.map((s) => this.cars[s.slot].p));
    this.toys.cull(cams, seats.map((s) => this.cars[s.slot].p)); this.cars.forEach((c, i) => c.m.seen(this.seatOf(i) ? 0 : Math.min(...cams.map((q) => q.position.distanceTo(c.p)))));
    this.audio.mood(this.paused ? 0 : Math.max(...seats.map(({ slot }) => { const { car } = race.entrants[slot]; return car.mode === CRASHED ? 0.1 : car.mode === AIR && car.airT > 0.3 ? 0.45 : 1; })));
    if (this.lamp) { this.lamp.position.copy(first.p).addScaledVector(first.u, 3.2).addScaledVector(first.f, -1); this.lamp.target.position.copy(first.p).addScaledVector(first.f, 46).addScaledVector(first.u, 0.5); this.halo.position.copy(first.p).addScaledVector(first.u, 7).addScaledVector(first.f, -5); }
    this.engine.uBloom.value = this.theme.night ? 0.55 : 0.22; if (!this.duo) this._look(seats[0]);
    this.audio.engine(...seats.map((s) => { const e = race.entrants[s.slot], { car } = e; return this.paused || e.finish !== null ? null : { speed: car.speed, throttle: race.inputs[s.slot].throttle * (race.started ? 1 : 0.6), boosting: s.boosting, slide: Math.max(0, Math.abs(car.vy) - 4) + car.drifting * 4, air: car.mode === AIR }; }));
    if (time < 0) { const n = Math.ceil(-time); if (n <= 3 && n !== this.lastCount) { this.lastCount = n; this.audio.play('count'); for (const s of seats) { s.hud.count(n); if (n === 3) s.hud.tip(s.tip); } } } else if (this.lastCount !== 0) { this.lastCount = 0; this.audio.play('go'); for (const s of seats) { s.hud.count(0); s.hud.tip(''); s.cam.first = false; } }
    for (const s of seats) {
      const e = race.entrants[s.slot]; if (time > 2 && e.finish === null) { if (s.lastPlace && e.place < s.lastPlace) { this.audio.play('place'); s.hud.placeUp(); } s.lastPlace = e.place; }
      s.hud.update(dt, race, s.slot); if (e.finish !== null && !s.done) { s.done = true; if (this.duo) this.onseat?.(s, e); }
    }
    if (!this.done && seats.every((s) => s.done)) { this.done = true; this.onfinish?.(race.entrants[this.me]); }
  }
  /** Camera and speed effects of one player. */
  _seat(s, dt, still) {
    const { race } = this, e = race.entrants[s.slot], { car } = e, c = this.cars[s.slot], { time } = race, boosting = s.boosting = car.boosting || car.padT > 0.2;
    if (time < -0.9 && !race.solo) this._intro(time + 3.6, s);
    else if (e.finish !== null) this._orbit(dt, c, s);
    else s.cam.update(still, car, c.p, c.f, c.u, { boost: boosting ? 1 : 0, lookBack: race.inputs[s.slot].lookBack });
    const v = X.set(...car.v), on = e.finish === null && time > 0; s.lines.update(s.cam.cam, v.lengthSq() > 1 ? v : FWD, on ? car.speed + (boosting ? 14 : 0) : 0);
    const sp = THREE.MathUtils.clamp((car.speed - 55) / 60, 0, 1), blur = on ? sp * sp * 0.1 + (boosting ? 0.045 : 0) : 0; s.blur.value += (blur - s.blur.value) * Math.min(1, dt * 7);
    if (s.mark) { const o = this.cars[this.seats[1 - s.i].slot], far = o.p.distanceTo(s.cam.cam.position); s.mark.visible = o.show; s.mark.scale.setScalar(THREE.MathUtils.clamp(far / 26, 0.8, 5)); s.mark.position.copy(o.p).addScaledVector(o.u, 3.4 + s.mark.scale.x * 0.9 + Math.sin(this.t * 5) * 0.2); s.mark.quaternion.setFromUnitVectors(UP, o.u); }
  }

  _orbit(dt, c, s) { s.turn = (s.turn ?? 0) + dt * 0.55; const cam = s.cam.cam; X.copy(c.p).addScaledVector(c.f, Math.cos(s.turn) * 9).addScaledVector(c.l, Math.sin(s.turn) * 9).addScaledVector(c.u, 3.4); cam.position.lerp(X, s.turn < 0.6 ? 1 - Math.exp(-6 * dt) : 1); cam.up.copy(c.u); cam.lookAt(A.copy(c.p).addScaledVector(c.u, -1.5)); cam.fov += (58 - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); }

  _emit(dt) {
    this.race.entrants.forEach((e, i) => {
      const { car } = e, c = this.cars[i]; if (car.mode !== GROUND || !this.race.started) return;
      if (!this.seats.some((s) => i === s.slot || c.p.distanceToSquared(s.cam.cam.position) < 6000)) return;
      const slide = Math.abs(car.vy);
      if ((car.drifting > 0.4 || slide > 9) && Math.random() < dt * 55) for (const s of [-1, 1]) { W.copy(c.p).addScaledVector(c.f, -1.4).addScaledVector(c.l, s * 0.9).addScaledVector(c.u, 0.25); B.copy(c.f).multiplyScalar(car.vx * 0.35).addScaledVector(c.u, 2 + Math.random() * 2); this.dust.emit(W, B, { life: 0.45, size: 0.6, grow: 3.4, color: this.theme.night ? '#8f88a8' : '#e8e4dc', a: this.theme.night ? 0.16 : 0.34, drag: 2 }); if (Math.random() < 0.5) this.sparks.emit(W, B.addScaledVector(c.l, s * 5), { life: 0.35, size: 0.1, color: this.theme.glow, g: 20, stretch: 0.02 }); }
      if (car.wallT > 0.1) for (let k = 0; k < 2; k++) this._spark(c, Math.sign(car.d), car.vx);
    });
  }
  _spark(c, side, vx) { W.copy(c.p).addScaledVector(c.l, -side * 1.15).addScaledVector(c.f, Math.random() * 3 - 1.5).addScaledVector(c.u, 0.5); B.copy(c.f).multiplyScalar(vx * (0.4 + Math.random() * 0.4)).addScaledVector(c.l, side * (3 + Math.random() * 9)).addScaledVector(c.u, 3 + Math.random() * 9); this.sparks.emit(W, B, { life: 0.25 + Math.random() * 0.35, size: 0.09, color: Math.random() < 0.5 ? '#ffd36b' : '#ff8a2b', g: 34, stretch: 0.018 }); }

  _events(evs) {
    for (const e of evs) {
      const c = this.cars[e.slot], mine = this.seatOf(e.slot), { car } = this.race.entrants[e.slot], h = mine?.hud, cam = mine?.cam, a = this.audio, shake = (...q) => this.input.rumble(...q, mine.device);
      if (e.t === 'land') { c.m.land(e.v); if (mine && e.air > 0.25) { cam.kick(Math.min(0.75, e.v * 0.022)); a.play('land', e.v); shake(0.7, 0.4, 130); if (e.sloppy) h.say('Wobbly landing', 'bad'); else if (e.tricks) h.say(e.tricks > 1 ? `${e.tricks}× roll!` : 'Barrel roll!', 'hot'); else if (e.clean && e.air > 0.9) h.say('Clean landing'); else if (e.air > 1.15) h.say(`Big air ${e.air.toFixed(1)}s`); } if (e.v > 8) for (let k = 0; k < 8; k++) { W.copy(c.p).addScaledVector(c.l, Math.random() * 3 - 1.5).addScaledVector(c.f, Math.random() * 3 - 1.5); B.copy(c.f).multiplyScalar(car.vx * 0.5).addScaledVector(c.l, Math.random() * 14 - 7).addScaledVector(c.u, 2); this.dust.emit(W, B, { life: 0.4, size: 0.5, grow: 4, color: '#ece6da', a: 0.3, drag: 3 }); } }
      if (e.t === 'ring') { for (let k = 0; k < 24; k++) { B.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(30).add(X.set(...car.v).multiplyScalar(0.7)); this.sparks.emit(c.p, B, { life: 0.6, size: 0.2, color: k % 2 ? '#ffb13a' : '#ff4a0a', g: 14, stretch: 0.02 }); } if (mine) { a.play('boost'); cam.kick(0.3); shake(0.5, 0.7, 200); h.say('Through the fire!', 'hot'); } }
      if (e.t === 'live') { a.play(e.what, 1); for (const s of this.seats) s.hud.say(e.call, 'warn'); }
      if (e.t === 'hit') { this._pop(c, car, false, 16); if (mine) { a.play('hit'); cam.kick(0.7); shake(1, 0.6, 220); h.say(HIT[e.what] ?? 'Ouch!', 'bad'); } }
      if (e.t === 'crash') this._pop(c, car, true, 26); else if (e.t === 'wall' && e.v > 9) this._pop(c, car, false, 12); else if (e.t === 'bump' && e.v > 9) for (const k of [e.slot, e.other]) this._pop(this.cars[k], this.race.entrants[k].car, false, 12);
      if (e.t === 'respawn') c.m.mend(0.45);
      if (e.t === 'crash') for (let k = 0; k < 26; k++) { B.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(34); this.sparks.emit(W.set(...car.p), B, { life: 0.7, size: 0.16, color: k % 2 ? '#ffd36b' : '#ff5a1f', g: 30, stretch: 0.02 }); }
      if (!mine) continue;
      if (e.t === 'pad') { a.play('pad'); cam.kick(0.35); shake(0.4, 0.8, 180); }
      if (e.t === 'boost') { a.play('boost'); cam.kick(0.25); } if (e.t === 'coin') { a.play('coin'); h.coin(); } if (e.t === 'wall') { a.play('wall', e.v); cam.kick(Math.min(0.5, e.v * 0.03)); shake(0.5, 0.2, 90); }
      if (e.t === 'bump') { a.play('bump'); cam.kick(0.3); shake(0.6, 0.3, 100); } if (e.t === 'trick' || e.t === 'trickDone' || e.t === 'respawn') a.play(e.t); if (e.t === 'crash') { a.play('crash'); cam.kick(0.9); shake(1, 1, 320); h.say('Off the track!', 'bad'); }
      if (e.t === 'respawn') cam.first = true;
      if (e.t === 'drift') { a.play('cash'); h.say(`${e.label} +${e.coins}`, 'hot'); h.coin(); } if (e.t === 'driftLost' && e.q > 2) h.say('Drift lost', 'bad');
      if (e.t === 'move') { a.play('move', e.n); h.chain(e.what, e.n); } if (e.t === 'combo') { a.play('combo', e.n - 1); h.chainEnd('paid', `+${e.coins} coins`); h.coin(); } if (e.t === 'comboLost') h.chainEnd('lost', 'Combo lost');
      if (e.t === 'start') { if (e.q > 1) { a.play('perfect'); cam.kick(0.6); shake(0.8, 1, 260); h.say('Perfect start!', 'hot'); this.onperfect?.(); } else if (e.q) { a.play('pad'); h.say('Good start'); } else h.say('Too early', 'bad'); }
      if (e.t === 'lap') { const last = e.lap === this.race.laps; a.play(last ? 'final' : 'lap'); if (last) a.final = true; const r = this.trial?.lap(e.time); if (r) { h.say(r.text, r.tone); if (r.medal) a.play('unlock'); } else h.lap(e, this.race); }
    }
  }
  /** Bits fly off a car that was hit; the wheels too when it left the track. */
  _pop(c, car, all, kick) { if (!all && this.t - (c.popT ?? -9) < 1.2) return; c.popT = this.t; const bits = c.m.pop(all); if (!bits.length) return; this.debris.add(bits, c.m.group, X.set(...car.v), c.u, kick); if (this.seats.some((s) => c === this.cars[s.slot])) this.audio.play('pop'); }
  confetti(slot = this.me) { const c = this.cars[slot], cols = ['#ff5a1f', '#ffc914', '#2456ff', '#ff4fa0', '#5fce1d']; for (let k = 0; k < 60; k++) { W.copy(c.p).addScaledVector(c.u, 5 + Math.random() * 4).addScaledVector(c.l, Math.random() * 14 - 7).addScaledVector(c.f, Math.random() * 16 - 4); B.set(Math.random() * 8 - 4, 4 + Math.random() * 6, Math.random() * 8 - 4).add(X.set(...this.race.entrants[slot].car.v).multiplyScalar(0.9)); this.dust.emit(W, B, { life: 2.2, size: 0.32, color: cols[k % 5], a: 1.6, g: 6, drag: 0.4 }); } }
  dispose() { this.engine.onquality = null; this.audio.engine(); this.audio.mood(1); this.audio.final = false; this.debris?.dispose(); this.live?.dispose(); this.parts?.dispose(); this.trial?.dispose(); for (const c of this.cars) c.m.dispose(); const keep = new Set(); this.scene.traverse((o) => { if (o.isInstancedMesh) keep.add(o); }); for (const o of keep) { o.material.dispose(); o.dispose(); } for (const o of keep) o.removeFromParent(); dispose(this.scene); for (const b of this.engine.blurs) b.value = 0; }
}
