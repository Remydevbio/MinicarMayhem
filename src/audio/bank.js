import { playInstrument, playDrum } from './synth.js';
import { scheduleMusicStep } from './music.js';

// how much of each voice goes to the room reverb; basses stay dry
const SEND = { marimba: 0.22, kalimba: 0.28, flute: 0.34, toyBrass: 0.22, jazzBrass: 0.22, epiano: 0.3, organ: 0.24, surfGuitar: 0.42, steelDrum: 0.3, chipLead: 0.18, fmSynth: 0.3, spacePad: 0.48, celesta: 0.45, fuzzGuitar: 0.18, metalLead: 0.34, s: 0.3, t: 0.25 };
const LOOP = 256, HEAD = 64, CHUNK = 4, TAIL = 0.3; // steps in a song, steps that must be ready before it starts, seconds drawn in one go, seconds a note may ring on
const LIFT = 2 ** (2 / 12); // the last lap plays a tone higher
const noteKey = (voice, midi, steps) => `${voice} ${midi} ${steps.toFixed(2)}`, drumKey = (piece, vel) => (piece === 't' ? `t ${vel}` : piece); // a tom's pitch follows how hard it is hit

/**
 * All notes of one song, each drawn once into a buffer in the background.
 * Playing a note is then a single buffer source. Built live it takes up to a dozen nodes, and a phone's audio thread cannot keep up: it crackles.
 */
export class SongBank {
  constructor(ctx, assets, song, dry, wet) {
    this.ctx = ctx; this.song = song; this.slots = new Map(); this.strips = new Map();
    this.out = ctx.createGain(); this.echo = ctx.createGain(); this.out.connect(dry); this.echo.connect(wet);
    const jobs = new Map(), sec = 60 / song.bpm / 4;
    const list = {
      note: (voice, midi, late, steps) => { const k = noteKey(voice, midi, steps); if (!jobs.has(k)) jobs.set(k, { k, len: steps * sec + TAIL, draw: (c, t) => playInstrument(c, assets, c.destination, null, voice, midi, t, steps * sec, 1, 0) }); },
      drum: (piece, late, vel) => { const k = drumKey(piece, vel); if (!jobs.has(k)) jobs.set(k, { k, len: TAIL, draw: (c, t) => playDrum(c, assets, c.destination, null, song.kit, piece, t, piece === 't' ? vel : 1) }); },
    };
    for (const final of [false, true]) for (let i = 0; i < LOOP; i++) { scheduleMusicStep(list, song, i, final); if (!final && i === HEAD - 1) this.need = jobs.size; }
    this.done = this._draw([...jobs.values()]);
  }

  get ready() { return this.slots.size >= this.need; }

  async _draw(jobs) {
    const sr = this.ctx.sampleRate;
    while (jobs.length && !this.closed) {
      const part = []; let n = 0; // whole samples, so that every note starts exactly where it was drawn
      while (jobs.length && (n < CHUNK * sr)) { const j = jobs.shift(); part.push([j, n]); n += Math.ceil(j.len * sr); }
      const c = new OfflineAudioContext(1, n, sr); for (const [j, at] of part) j.draw(c, at / sr);
      const buf = await c.startRendering(); for (const [j, at] of part) this.slots.set(j.k, { buf, at: at / sr, len: j.len });
    }
  }

  /** A channel per loudness, place and reverb amount: they stay, so a note brings nothing but its source. */
  _strip(vel, pan, send) {
    const k = `${vel} ${pan} ${send}`; let g = this.strips.get(k); if (g) return g;
    const c = this.ctx; g = c.createGain(); g.gain.value = vel; let end = g; if (pan && c.createStereoPanner) { end = c.createStereoPanner(); end.pan.value = pan; g.connect(end); }
    end.connect(this.out); if (send) { const w = c.createGain(); w.gain.value = send; end.connect(w).connect(this.echo); } this.strips.set(k, g); return g;
  }

  _play(k, at, rate, strip) {
    const s = this.slots.get(k); if (!s) return; const n = this.ctx.createBufferSource(); n.buffer = s.buf; n.playbackRate.value = rate; n.connect(strip); n.start(at, s.at, s.len);
  }

  /** Plays step `i` of the song at time `t`. */
  step(i, t, dt, final) {
    scheduleMusicStep({
      note: (voice, midi, late, steps, vel, pan) => this._play(noteKey(voice, midi, steps), t + late * dt, final ? LIFT : 1, this._strip(vel, pan, SEND[voice] ?? 0)),
      drum: (piece, late, vel) => this._play(drumKey(piece, vel), t + late * dt, 1, this._strip(piece === 't' ? 1 : vel, 0, SEND[piece] ?? 0)),
    }, this.song, i, final);
  }

  /** Fades out, notes already on their way included. */
  close() {
    this.closed = true; const t = this.ctx.currentTime; for (const g of [this.out, this.echo]) g.gain.setTargetAtTime(0, t, 0.02); setTimeout(() => { this.out.disconnect(); this.echo.disconnect(); }, 400);
  }
}
