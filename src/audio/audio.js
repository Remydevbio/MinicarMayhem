import { save } from '../save.js';
import { createAudioAssets, smoothFilter } from './synth.js';
import { UNIVERSE_SONGS, pickUniverseSong } from './music.js';
import { SongBank } from './bank.js';
import { EngineAudio, playSfx } from './sfx.js';

/**
 * Procedural Web Audio soundtrack & sound effects engine.
 * - 9 racing universes × 5 randomly selected tracks each (45 tracks) + showroom theme.
 * - Dynamic final-lap overdrive (`this.final`), mood low-pass filtering (`mood`),
 *   split-screen stereo engine synthesis (`engine`), and 34 layered sound effects (`play`).
 */
export class Audio {
  constructor() {
    this.ctx = null;
    this.track = null;
    this.final = false;
    this.open = 1;
    this.step = 0;
    this.next = 0;
    this.lastPick = {};
    this._timer = null;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); // phones also say 'interrupted', after a call or another app
      return;
    }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;

    const phone = matchMedia('(pointer: coarse)').matches; // little time to spare: bigger pieces of sound and a lighter room
    const c = this.ctx = new C(phone ? { latencyHint: 0.04 } : {});
    this.assets = createAudioAssets(c, phone);

    // Master dynamics compressor keeps dense music + SFX punchy and clip-free
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.006;
    comp.release.value = 0.16;
    comp.connect(c.destination);

    // Buses: SFX (+ engine sub-bus) and music (+ mood lowpass). A gentle high-pass keeps the music's sub-bass away from engine and impacts
    this.sfx = c.createGain();
    this.eng = c.createGain();
    this.mus = c.createGain();
    this.mf = smoothFilter(c, 'lowpass', 18000, 0.7);
    this.mus.connect(smoothFilter(c, 'highpass', 36)).connect(this.mf).connect(comp);
    this.eng.connect(this.sfx);
    this.sfx.connect(comp);

    // One room for both. Each send follows its own volume, and the music's also its mood
    this.musWet = c.createGain();
    this.sfxWet = c.createGain();
    this.wf = smoothFilter(c, 'lowpass', 18000, 0.7);
    const room = c.createConvolver();
    if (phone) { room.channelCount = 1; room.channelCountMode = 'explicit'; }
    room.buffer = this.assets.reverbIR;
    this.musWet.connect(this.wf).connect(room);
    this.sfxWet.connect(room);
    room.connect(comp);

    this.engineAudio = new EngineAudio(c, this.assets, this.sfx, this.eng);

    this.volumes();
    this.step = 0;
    this.next = c.currentTime + 0.08;
    this._timer = setInterval(() => this._music(), 25);
  }

  volumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const sfxVol = save.settings.sfx * 0.92;
    const musVol = save.settings.music * 0.56;
    this.sfx.gain.setTargetAtTime(sfxVol, t, 0.02);
    this.mus.gain.setTargetAtTime(musVol, t, 0.02);
    this.musWet.gain.setTargetAtTime(musVol * 0.42, t, 0.02);
    this.sfxWet.gain.setTargetAtTime(sfxVol * 0.3, t, 0.02);
  }

  /** Select a random track for the given universe music index (avoids immediate repeats). */
  song(i) {
    const prev = this.lastPick[i] ?? -1;
    const { track, variant } = pickUniverseSong(i, prev);
    this.lastPick[i] = variant;
    this.track = track;
    this.step = 0;
    this.final = false;
    if (this.ctx) this.next = this.ctx.currentTime + 0.06;
    this.mood(1);
    this._load();
  }

  /** Draws the notes of the current song, and lets go of the last one. */
  _load() {
    if (!this.ctx || this.bank?.song === this.track) return;
    this.bank?.close();
    this.bank = new SongBank(this.ctx, this.assets, this.track, this.mus, this.musWet);
  }

  /** 1 is the full mix, 0 is heard through a pillow: in the air, after a crash, while paused. */
  mood(open) {
    if (this.ctx && open !== this.open) {
      this.open = open;
      for (const f of [this.mf, this.wf]) f.frequency.setTargetAtTime(500 * 36 ** open, this.ctx.currentTime, open === 1 ? 0.12 : 0.05);
    }
  }

  /** One car per player: { speed, throttle, boosting, slide, air }, or null for silence. */
  engine(...cars) {
    if (!this.ctx || !this.engineAudio) return;
    this.engineAudio.update(...cars);
  }

  play(n, v = 1) {
    if (!this.ctx || !this.assets) return;
    playSfx(this.ctx, this.assets, this.sfx, this.sfxWet, n, v);
  }

  _music() {
    const c = this.ctx;
    const s = this.track;
    if (s) this._load();
    if (!s || !this.bank.ready || c.state !== 'running' || document.hidden) {
      this.next = c.currentTime + 0.08;
      return;
    }

    const F = !!this.final;
    const stepDur = 60 / (s.bpm * (F ? 1.09 : 1)) / 4;
    // after a hitch, skip what was missed: playing it late would pile notes on top of each other
    while (this.next < c.currentTime) { this.step++; this.next += stepDur; }
    while (this.next < c.currentTime + 0.25) {
      this.bank.step(this.step++, this.next, stepDur, F);
      this.next += stepDur;
    }
  }
}

export { UNIVERSE_SONGS };
