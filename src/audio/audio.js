import { save } from '../save.js';
import { createAudioAssets } from './synth.js';
import { UNIVERSE_SONGS, pickUniverseSong, scheduleMusicStep } from './music.js';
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
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;

    const c = this.ctx = new C();
    this.assets = createAudioAssets(c);

    // Master dynamics compressor keeps dense music + SFX punchy and clip-free
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.006;
    comp.release.value = 0.16;
    comp.connect(c.destination);

    // Buses: SFX (+ engine sub-bus), Music (+ mood lowpass), and shared subtle room reverb
    this.sfx = c.createGain();
    this.eng = c.createGain();
    this.mus = c.createGain();

    const mf = this.mf = c.createBiquadFilter();
    mf.type = 'lowpass';
    mf.frequency.value = 18000;
    mf.Q.value = 0.7;

    // Gentle high-pass on music prevents sub-bass rumble from clashing with engine/impacts
    const mhp = c.createBiquadFilter();
    mhp.type = 'highpass';
    mhp.frequency.value = 36;

    // Shared stereo room convolver for musical glue & SFX depth
    const conv = c.createConvolver();
    conv.buffer = this.assets.reverbIR;
    this.musWet = c.createGain();
    this.musWet.gain.value = 0.38;
    this.sfxWet = c.createGain();
    this.sfxWet.gain.value = 0.3;

    // Separate wet sends so music reverb respects music volume & mood filter, SFX respects SFX volume
    const musConv = c.createConvolver();
    musConv.buffer = this.assets.reverbIR;
    this.musWet.connect(musConv).connect(mf);
    this.mus.connect(mhp).connect(mf).connect(comp);

    this.sfxWet.connect(conv).connect(this.sfx);
    this.eng.connect(this.sfx);
    this.sfx.connect(comp);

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
    if (this.musWet) this.musWet.gain.setTargetAtTime(musVol * 0.42, t, 0.02);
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
  }

  /** 1 is the full mix, 0 is heard through a pillow: in the air, after a crash, while paused. */
  mood(open) {
    if (this.ctx && open !== this.open) {
      this.open = open;
      this.mf.frequency.setTargetAtTime(500 * 36 ** open, this.ctx.currentTime, open === 1 ? 0.12 : 0.05);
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
    if (!c || !s || c.state !== 'running' || document.hidden) {
      if (c) this.next = c.currentTime + 0.08;
      return;
    }

    const F = !!this.final;
    const stepDur = 60 / (s.bpm * (F ? 1.09 : 1)) / 4;
    if (this.next < c.currentTime - 0.25) this.next = c.currentTime + 0.04;

    while (this.next < c.currentTime + 0.14) {
      scheduleMusicStep(c, this.assets, this.mus, this.musWet, s, this.step++, this.next, stepDur, F);
      this.next += stepDur;
    }
  }
}

export { UNIVERSE_SONGS };
