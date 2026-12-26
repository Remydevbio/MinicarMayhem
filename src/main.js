import '@fontsource/bowlby-one/latin-400.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './ui/style.css';
import { Engine, isTouch } from './render/engine.js';
import { Input } from './input/input.js';
import { Audio } from './audio/audio.js';
import { Hud } from './ui/hud.js';
import { Menus } from './ui/menus.js';
import { Showroom } from './game/showroom.js';
import { RaceView } from './game/raceView.js';
import { findTrack, tierOf } from './sim/tracks.js';
import { readyOwn } from './game/own.js';
import { decode } from './data/own.js';
import { makeRivals } from './sim/roster.js';
import { save } from './save.js';
import { daily, dayKey, dailyRivals, dailyCar } from './sim/daily.js';
import { cupById, cupField } from './data/cups.js';
import { Ghost } from './sim/ghost.js';

const el = (id) => document.getElementById(id), params = new URLSearchParams(location.search), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const HINTS = ['Drift through a bank to fill the boost bar.', 'Long, clean drifts pay coins. Hit the rail and you lose them.', 'The first win on every track pays a bonus.', 'Tap drift in the air for a barrel roll.', 'Tuck in behind a rival to slipstream past.', 'Blue pads fire you forward. Aim for them.', 'Press boost exactly on GO for a perfect start.', 'Chain drifts, rolls and near misses. The longer the chain, the more it pays.', 'Finish your roll before you land, or the chain breaks.', 'Save boost for the straights after a loop.', 'Off the track? You restart before the jump, so keep going.', 'Jump through a ring of fire for extra boost.', 'Barrel rolls, cliffs and fire: look under Stunts.'];

class App {
  async start() {
    this.engine = new Engine(); this.audio = new Audio(); this.input = new Input(); this.load(0.1);
    try { await this.engine.init(el('view'), params.get('q') ?? save.settings.quality); } catch (e) { console.error(e); el('loading').querySelector('p').textContent = 'This browser cannot start 3D graphics. Try a current Chrome, Edge or Safari.'; return; }
    await Promise.all(["40px 'Bowlby One'", "600 20px 'Barlow Condensed'"].map((f) => document.fonts.load(f)));
    this.hud = new Hud(el('hud')); this._touch(); this.load(0.4); this.showroom = new Showroom(this.engine); await this.showroom.init(save.look()); this.load(0.8);
    this.showroom.setCar(save.look()); this.menus = new Menus(el('ui'), this); this.input.onnav = (d) => this.menus.nav(d); this.input.onpress = (p) => this.press(p);
    const wake = () => { this.audio.start(); if (!this.audio.track) this.audio.song(6); }; for (const t of ['pointerdown', 'keydown']) addEventListener(t, wake);
    if (isTouch) addEventListener('pointerup', () => this.fullscreen(), { once: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.view && !this.view.done) this.pause(true); });
    this.showroom.show(); this.last = performance.now(); this.engine.renderer.setAnimationLoop((t) => this.frame(t));
    if (params.has('track')) await this.race(params.get('track')); else { const got = decode(params.get('code')); if (got) this.menus.builder.receive(got); else this.menus.home(); await wait(120); this.load(1); }
    window.game = this; // console access, also used by the automated checks
  }
  load(k, hint = '') { const l = el('loading'); l.classList.toggle('off', k >= 1); l.querySelector('s').style.width = `${Math.max(6, k * 100)}%`; if (hint || k >= 1) l.querySelector('p').textContent = hint; }
  frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000)); this.last = now; this.input.poll(dt); if (this.busy) return;
    if (this.view) this.view.frame(dt); else this.showroom.frame(dt); this.engine.render(dt); this.frames = (this.frames ?? 0) + 1;
  }
  _touch() {
    const arrow = (d) => `<svg viewBox="0 0 24 24"><path d="${d}" fill="currentColor"/></svg>`, t = el('touch');
    t.innerHTML = `<div class="steer" data-steer><span class="tb">${arrow('M17 3 5 12l12 9z')}</span><span class="tb">${arrow('m7 3 12 9L7 21z')}</span></div><div class="acts"><button class="tb" data-touch="brake">Brake</button><button class="tb boost" data-touch="boost">Boost</button><span></span><button class="tb" data-touch="drift">Drift</button></div><button class="tb pz" aria-label="Pause">II</button>`;
    this.input.bindTouch(t); t.querySelector('.pz').addEventListener('click', () => this.press('pause')); document.body.classList.toggle('is-touch', isTouch);
  }
  async fullscreen(toggle) {
    try { if (toggle && document.fullscreenElement) return await document.exitFullscreen(); await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* unsupported (iPhone): the rotate prompt covers it */ }
  }
  /** Returns true when the press was used, so the same key does not also navigate the menu it opened. */
  press(p) { const v = this.view; if (!v || v.done || this.busy) return; if (p === 'pause') { if (!v.paused) { this.pause(true); return true; } if (this.menus.view === 'pause') { this.pause(false); return true; } } if (v.paused) return; if (p === 'camera') v.cam.cycle(); if (p === 'respawn' && v.race.started) v.race.entrants[v.me].car.respawn(); }
  pause(on) { const v = this.view; if (!v || v.done || this.busy || v.paused === on) return; v.paused = on; this.input.keys.clear(); if (on) { this.menus.pause(); el('touch').hidden = true; } else { this.menus.clear(); el('touch').hidden = !isTouch; document.activeElement?.blur?.(); } }

  /** Today's race. `?day=2027-01-31` looks at another day. */
  daily() { return daily(params.get('day') ?? dayKey()); }
  /** Offline race: you against seven rivals. An online lobby would hand RaceView the same config with 'remote' entrants. */
  raceConfig(trackId, mode) {
    const def = findTrack(trackId), i = def.own ? save.unlocked - 1 : tierOf(def), me = { id: 'me', name: 'You', kind: 'local', look: save.look(), levels: save.lv() };
    if (mode === 'trial') return { mode, trackId, seed: 1, laps: 3, solo: true, live: false, coins: false, entrants: [me], trial: { best: save.best[trackId] ?? null, ref: save.ref(trackId), own: save.ghost(trackId) } };
    if (mode === 'daily') { const d = this.daily(), rivals = dailyRivals(d, save.unlocked); return { mode, day: d, trackId, seed: d.seed, twist: d.twist, dark: d.twist === 'dark', entrants: [...rivals.slice(0, 5), { ...me, ...dailyCar(d, save.look(), save.lv()) }, ...rivals.slice(5)] }; }
    if (mode === 'cup') { const { id, round } = save.cup, f = cupField(cupById(id), round), r = f.rivals; return { mode, trackId, cup: { id, round, duel: f.duel }, seed: (Math.random() * 1e9) | 0, entrants: f.duel ? [...r, me] : [...r.slice(0, 5), me, ...r.slice(5)] }; }
    const rivals = makeRivals(def, i);
    return { mode, trackId, seed: (Math.random() * 1e9) | 0, entrants: [...rivals.slice(0, 5), me, ...rivals.slice(5)] };
  }
  async race(trackId, mode = 'race') {
    const own = trackId.startsWith('own-'); if (this.busy || (own && !readyOwn(trackId))) return; this.busy = true; if (!own && !['daily', 'cup'].includes(mode)) save.last = trackId; save.write(); document.activeElement?.blur?.(); this.load(0.04, mode === 'daily' ? `${this.daily().name}: ${this.daily().blurb}` : HINTS[(Math.random() * HINTS.length) | 0]); await wait(260); this.menus.clear(); this.audio.engine(null); this.view?.dispose();
    const v = this.view = new RaceView(this.engine, this.audio, this.input, this.hud); v.auto = params.has('auto');
    try { await v.load(this.raceConfig(trackId, mode), (k) => this.load(k * 0.95)); } catch (e) { console.error(e); this.busy = false; this.view = null; this.showroom.show(); this.load(1); this.menus.home(); throw e; }
    if (save.perfect < 3 && mode !== 'trial') v.startTip = `Press ${{ touch: 'Boost', pad: 'B' }[this.input.source] ?? 'Shift'} on GO for a perfect start`; if (v.cfg.cup?.duel) v.startTip = `You against ${cupById(v.cfg.cup.id).boss.name}`; v.onperfect = () => { save.perfect++; save.write(); };
    v.onfinish = (me) => this.finish(v, me); el('touch').hidden = !isTouch; this.last = performance.now(); this.busy = false; this.load(1);
  }
  async finish(v, me) {
    const day = v.cfg.day; if (v.rec.best && !day) save.keepGhost(v.race.def.id, new Ghost({ ...v.rec.best, look: me.look }, v.race.track.length).toJSON());
    if (v.cfg.mode === 'trial') { const out = save.trial(v.race.def, me.best); el('touch').hidden = true; if (out.record) for (let i = 0; i < 3; i++) setTimeout(() => this.view === v && v.confetti(), i * 260); this.audio.play(out.record ? 'win' : 'lap'); await wait(1300); if (this.view !== v) return; el('hud').hidden = true; return this.menus.trialResults(v.race, me, out); }
    const cup = v.cfg.cup && cupById(v.cfg.cup.id), names = v.race.order.map((q) => q.name);
    const out = cup ? save.cupResult(cup, v.race.def, names, me.place, me.best, me.coins) : day ? save.dailyResult(day, me.place, me.coins) : v.race.def.own ? save.ownResult(v.race.def, v.race.track.length, me.place, me.best, me.coins) : save.result(v.race.def, me.place, me.best, me.coins); el('touch').hidden = true; this.hud.say(me.place === 1 ? 'You win!' : 'Finish!', 'hot'); this.audio.play(me.place <= 3 ? 'win' : 'lose'); if (me.place <= 3) for (let i = 0; i < 4; i++) setTimeout(() => this.view === v && v.confetti(), i * 260); if (out.opened) this.audio.play('unlock');
    await wait(1900); if (this.view !== v) return; el('hud').hidden = true; if (cup) { v.cfg.cup.won = out.won; return this.menus.cupResults(v.race, me, out, cup, names); } this.menus.results(v.race, v.me, out);
    const iv = setInterval(() => { if (this.view !== v || this.menus.view !== 'results') return clearInterval(iv); const rows = this.menus.root.querySelectorAll('.res table tr'); v.race.order.forEach((q, i) => { const c = rows[i].children, t = q.finish !== null ? `${Math.floor(q.finish / 60)}:${(q.finish % 60).toFixed(2).padStart(5, '0')}` : 'racing'; rows[i].className = q.slot === v.me ? 'me' : ''; c[1].textContent = q.name; c[2].textContent = t; }); }, 400);
  }
  async quit() { if (this.busy) return; this.busy = true; const { mode, cup } = this.view?.cfg ?? {}, own = this.view?.race.def.own && this.view.race.def.id, back = own ? null : mode === 'cup' ? (cup.won ? 'won' : 'cup') : mode === 'daily' ? 'daily' : 'tracks'; el('fade').classList.add('on'); await wait(300); this.view?.dispose(); this.view = null; el('hud').hidden = true; el('touch').hidden = true; this.audio.song(6); this.showroom.setCar(save.look()); this.showroom.show(); this.busy = false; if (own) this.menus.builder.open(own); else this.menus[back](cup?.id); el('fade').classList.remove('on'); }
}
new App().start();
