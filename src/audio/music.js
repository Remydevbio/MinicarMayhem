/**
 * Complete procedural soundtrack for all 9 racing universes (5 distinct tracks each = 45 tracks)
 * plus the Showroom/Menu theme (music index 6).
 *
 * Universe music indices match `THEMES[name].music` in `src/data/themes.js`:
 *   0: Playroom   1: Garden   2: Kitchen   3: Beach   4: Arcade
 *   5: Moon       6: Menu     7: Winter    8: Workshop 9: Volcano
 */

import { playInstrument, playDrum } from './synth.js';

// Scales (semitone intervals from root)
const MAJ = [0, 2, 4, 5, 7, 9, 11];
const MIN = [0, 2, 3, 5, 7, 8, 10];
const DOR = [0, 2, 3, 5, 7, 9, 10];
const MIX = [0, 2, 4, 5, 7, 9, 10];
const LYD = [0, 2, 4, 6, 7, 9, 11];
const PHR = [0, 1, 3, 5, 7, 8, 10];
const HMIN = [0, 2, 3, 5, 7, 8, 11];
const BLUES = [0, 3, 5, 6, 7, 10];

/** Convert a scale degree (can be negative or > scale length) to semitones. */
export function degToSemi(scale, d) {
  const n = scale.length;
  const oct = Math.floor(d / n);
  const idx = ((d % n) + n) % n;
  return oct * 12 + scale[idx];
}

// Reusable 16-step drum grooves ('k'=kick, 's'=snare, 'h'=hat, 'o'=open hat, 'x'=accent)
const DRUMS = {
  popDrive:  { k: 'k...k...k..k....', s: '....s.......s...', h: 'h.h.h.h.h.h.h.o.', x: '..............x.' },
  bounce:    { k: 'k.....k.k.....k.', s: '....s.......s..s', h: 'h.o.h.h.h.o.h.h.', x: '..x.......x.....' },
  fourFloor: { k: 'k...k...k...k...', s: '....s.......s...', h: '..o...o...o...o.', x: '..........x.....' },
  funk:      { k: 'k..k..k...k.....', s: '....s..s....s...', h: 'h.h.h.h.h.o.h.h.', x: '..x..........x..' },
  swing:     { k: 'k.....k.k.......', s: '....s.......s...', h: 'h..hh.o.h..hh.o.', x: '..........x.....' },
  bossa:     { k: 'k..k..k...k..k..', s: '......x...x...x.', h: 'h.h.h.h.h.h.h.h.', x: '..x......x......' },
  ska:       { k: 'k.......k..k....', s: '....s.......s...', h: '..o...o...o...o.', x: '..x...x...x...x.' },
  surf:      { k: 'k.k...k.k.k.....', s: '....s.......s..s', h: 'h.h.h.h.h.h.h.o.', x: '...........x....' },
  reggae:    { k: '........k.......', s: '........s.......', h: 'h.h.o.h.h.h.o.h.', x: '..x.......x...x.' },
  arcade:    { k: 'k..k....k.k.....', s: '....s.......s...', h: 'hhhhhhhhhhhho.hh', x: '..............x.' },
  breakbeat: { k: 'k.....k...k.....', s: '....s.......s..s', h: 'h.h.h.o.h.h.h.h.', x: '..x.......x.....' },
  space:     { k: 'k...k.....k.....', s: '....s.......s...', h: 'h.h...h.h.o.h...', x: '......x.......x.' },
  winter:    { k: 'k...k...k..k....', s: '....s.......s...', h: 'h.h.o.h.h.h.o.h.', x: '....x.......x...' },
  garage:    { k: 'k..k..k.k..k....', s: '....s.......s..s', h: 'h.h.h.h.o.h.h.o.', x: '..x...x...x.....' },
  stomp:     { k: 'k.k.....k.k.....', s: '....s.......s...', h: 'h...h...h...o...', x: '..x.......x...x.' },
  metal:     { k: 'k.k.k.k.k.k.k.k.', s: '....s.......s...', h: 'h.h.h.h.o.h.h.o.', x: '..............x.' },
  volcGroove:{ k: 'k..kk.....k.k...', s: '....s.......s...', h: 'h.o.h.h.h.o.h.h.', x: '......x.......x.' },
  lounge:    { k: 'k.....k...k.....', s: '....x.......x...', h: 'h.h.o.h.h.h.o.h.', x: '.............x..' },
};

// Reusable 16-step bass patterns (offsets relative to chord root degree; null = rest)
const BASS = {
  pump8:    [0, null, 0, null, 0, null, 4, null, 0, null, 0, null, 4, null, 2, null],
  octave:   [0, null, 7, null, 0, null, 7, null, 0, null, 7, null, 4, null, 5, null],
  bounce:   [0, null, null, 0, null, null, 4, null, 0, null, 2, null, 4, null, 5, null],
  funk:     [0, null, null, 0, null, 7, 0, null, null, 0, 4, null, 5, null, 6, null],
  walk:     [0, null, null, null, 2, null, null, null, 4, null, null, null, 5, null, 6, null],
  surf:     [0, null, 0, 2, 4, null, 5, null, 4, null, 2, null, 0, null, 4, null],
  bossa:    [0, null, null, 0, null, null, 4, null, 0, null, null, 4, null, null, 5, null],
  reggae:   [0, null, null, null, null, null, 4, null, 0, null, 2, null, null, null, 4, null],
  driving16:[0, 0, null, 0, 0, null, 0, 4, 0, 0, null, 0, 4, null, 5, 4],
  pulse:    [0, null, 0, null, 7, null, 0, null, 0, null, 4, null, 5, null, 4, null],
  rock:     [0, null, 0, 0, 4, null, 0, null, 0, null, 2, 0, 4, null, 5, null],
  chug:     [0, 0, 0, null, 0, 0, 4, null, 0, 0, 0, null, 5, null, 4, 2],
  lounge:   [0, null, null, null, null, null, 4, null, 0, null, 2, null, null, null, 4, null],
};

// Reusable 16-step chord rhythm patterns (duration in steps; 0 = rest)
const CHORD = {
  offbeat:  [0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0],
  stab:     [2, 0, 0, 2, 0, 0, 2, 0, 0, 0, 2, 0, 0, 2, 0, 0],
  pad:      [14, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  halfPad:  [7, 0, 0, 0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 0, 0, 0],
  funkComp: [0, 0, 1, 0, 0, 0, 2, 0, 0, 1, 0, 0, 2, 0, 0, 1],
  bossa:    [3, 0, 0, 2, 0, 0, 3, 0, 0, 0, 2, 0, 3, 0, 0, 0],
  power:    [3, 0, 0, 3, 0, 0, 2, 0, 3, 0, 0, 3, 0, 0, 2, 0],
  galop:    [2, 0, 2, 0, 2, 0, 2, 0, 2, 0, 2, 0, 2, 0, 2, 0],
  waltzPop: [4, 0, 0, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 2, 0],
};

// Helper to parse compact 32-step melody strings:
// Tokens separated by spaces: '.' = rest, '-' = hold previous note, integer = scale degree
function parseMel(str) {
  const toks = str.trim().split(/\s+/);
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk === '.' || tk === '-') {
      out.push(null);
    } else {
      const val = Number(tk);
      let len = 1;
      while (i + len < toks.length && toks[i + len] === '-') len++;
      out.push({ d: val, len });
    }
  }
  return out;
}

/**
 * Helper to create a track config cleanly.
 * `progA` and `progB` are 4-bar chord root degrees in `scale`.
 * `melA` and `melB` are 32-step (2-bar) authored melodic hooks!
 */
function track(cfg) {
  return {
    swing: 0,
    chordStyle: 'triad', // 'triad' | '7th' | 'power'
    arpMode: 'up',       // 'up' | 'updown' | 'bounce'
    ...cfg,
    melA: parseMel(cfg.melA),
    melB: parseMel(cfg.melB),
  };
}

/**
 * 9 Racing Universes × 5 Distinct Tracks + Menu Theme (index 6).
 */
export const UNIVERSE_SONGS = {
  // =========================================================================
  // 0: PLAYROOM — Upbeat toy-box pop, marimba, bouncy synth-brass, kart fun
  // =========================================================================
  0: [
    track({
      id: 'playroom-1', title: 'Toybox Turbo', universe: 'playroom',
      bpm: 138, root: 48, scale: MAJ, kit: 'pop', swing: 0.06,
      inst: { lead: 'marimba', lead2: 'toyBrass', bass: 'popBass', chord: 'toyBrass', arp: 'celesta' },
      progA: [0, 4, 5, 3], progB: [3, 4, 2, 5],
      drum: DRUMS.popDrive, bass: BASS.pump8, chord: CHORD.offbeat,
      melA: '4 . 5 7 - . 4 . 2 4 5 . 4 - . . 7 . 9 7 - . 5 . 4 2 4 5 7 - . .',
      melB: '7 - 9 . 11 . 9 7 5 - 7 . 4 - . . 5 . 7 9 - 7 5 4 5 - 4 2 0 - . .',
    }),
    track({
      id: 'playroom-2', title: 'Blockbuster Bounce', universe: 'playroom',
      bpm: 126, root: 43, scale: MAJ, kit: 'pop', swing: 0.22,
      inst: { lead: 'toyBrass', lead2: 'marimba', bass: 'popBass', chord: 'organ', arp: 'kalimba' },
      progA: [0, 0, 3, 4], progB: [5, 3, 1, 4],
      drum: DRUMS.bounce, bass: BASS.bounce, chord: CHORD.stab,
      melA: '0 . 2 4 . 7 . 4 5 . 4 2 0 - . . 4 . 5 7 . 9 . 7 5 . 7 9 7 - . .',
      melB: '9 - 7 . 5 . 4 . 7 - 5 . 4 - 2 . 4 . 5 7 - 9 11 9 7 - 5 4 4 - . .',
    }),
    track({
      id: 'playroom-3', title: 'Crayon Express', universe: 'playroom',
      bpm: 146, root: 41, scale: MAJ, kit: 'pop', swing: 0,
      inst: { lead: 'chipLead', lead2: 'toyBrass', bass: 'synthBass', chord: 'epiano', arp: 'marimba' },
      progA: [0, 3, 4, 0], progB: [5, 2, 3, 4],
      drum: DRUMS.fourFloor, bass: BASS.octave, chord: CHORD.galop,
      melA: '7 7 5 4 2 4 5 7 9 - 7 5 4 - . . 7 7 9 11 9 7 5 4 5 - 7 . 7 - . .',
      melB: '11 - 9 7 9 - 7 5 7 - 5 4 2 - . . 4 5 7 9 11 - 9 7 9 - 11 12 11 - . .',
    }),
    track({
      id: 'playroom-4', title: 'Rubber Duck Rally', universe: 'playroom',
      bpm: 122, root: 50, scale: MIX, kit: 'acoustic', swing: 0.14,
      inst: { lead: 'kalimba', lead2: 'marimba', bass: 'slapBass', chord: 'epiano', arp: 'marimba' },
      progA: [0, 6, 3, 0], progB: [3, 0, 6, 4],
      drum: DRUMS.funk, bass: BASS.funk, chord: CHORD.funkComp,
      melA: '4 . 4 6 7 . 4 . 2 4 2 0 . . 2 . 4 . 6 7 . 9 7 6 4 - 2 0 0 - . .',
      melB: '7 . 9 7 6 . 4 2 4 . 6 4 2 - . . 6 . 7 9 - 7 6 4 6 4 2 0 4 - . .',
    }),
    track({
      id: 'playroom-5', title: 'Carpet Grand Prix', universe: 'playroom',
      bpm: 150, root: 46, scale: MAJ, kit: 'pop', swing: 0,
      inst: { lead: 'toyBrass', lead2: 'chipLead', bass: 'popBass', chord: 'toyBrass', arp: 'celesta' },
      progA: [0, 5, 3, 4], progB: [3, 4, 5, 4],
      drum: DRUMS.arcade, bass: BASS.driving16, chord: CHORD.stab,
      melA: '0 4 7 - 9 7 5 4 5 7 9 - 7 - . . 11 9 7 5 7 9 11 12 11 - 9 7 7 - . .',
      melB: '12 - 11 9 7 - 5 4 7 - 9 11 9 - . . 9 11 12 11 9 7 5 7 9 - 11 . 12 - . .',
    }),
  ],

  // =========================================================================
  // 1: GARDEN — Breezy folk-pop, kalimba, airy flute, marimba, sunny groves
  // =========================================================================
  1: [
    track({
      id: 'garden-1', title: 'Sunbeam Meadow', universe: 'garden',
      bpm: 126, root: 43, scale: MAJ, kit: 'acoustic', swing: 0.08,
      inst: { lead: 'flute', lead2: 'kalimba', bass: 'upright', chord: 'epiano', arp: 'kalimba' },
      progA: [0, 4, 5, 3], progB: [1, 4, 2, 5],
      drum: DRUMS.popDrive, bass: BASS.bounce, chord: CHORD.waltzPop,
      melA: '4 - 5 7 - . 9 7 5 - 4 2 4 - . . 7 - 9 11 - . 9 7 5 - 7 5 4 - . .',
      melB: '9 - 11 12 - 11 9 7 5 - 7 9 7 - . . 4 . 5 7 - 9 7 5 4 - 2 . 0 - . .',
    }),
    track({
      id: 'garden-2', title: 'Bumblebee Sprint', universe: 'garden',
      bpm: 140, root: 50, scale: MAJ, kit: 'acoustic', swing: 0.14,
      inst: { lead: 'kalimba', lead2: 'flute', bass: 'popBass', chord: 'marimba', arp: 'celesta' },
      progA: [0, 3, 0, 4], progB: [5, 3, 4, 0],
      drum: DRUMS.bounce, bass: BASS.pump8, chord: CHORD.offbeat,
      melA: '0 2 4 5 7 . 9 7 5 4 2 4 0 - . . 4 5 7 9 11 . 9 7 5 7 5 4 4 - . .',
      melB: '9 . 7 5 7 . 5 4 5 . 4 2 4 - . . 7 9 11 9 7 5 4 2 4 5 7 9 7 - . .',
    }),
    track({
      id: 'garden-3', title: 'Clover Drift', universe: 'garden',
      bpm: 116, root: 45, scale: LYD, kit: 'acoustic', swing: 0.1, chordStyle: '7th',
      inst: { lead: 'flute', lead2: 'epiano', bass: 'upright', chord: 'spacePad', arp: 'kalimba' },
      progA: [0, 1, 0, 4], progB: [3, 4, 5, 1],
      drum: DRUMS.bossa, bass: BASS.bossa, chord: CHORD.bossa,
      melA: '4 - . 6 7 - 9 . 6 - 4 2 4 - . . 7 - . 9 11 - 9 . 7 - 6 4 6 - . .',
      melB: '11 - 9 7 6 - 7 9 11 - . 9 7 - . . 6 . 7 9 - 7 6 4 2 - 4 . 4 - . .',
    }),
    track({
      id: 'garden-4', title: 'Hedgehog Hustle', universe: 'garden',
      bpm: 134, root: 40, scale: MIX, kit: 'acoustic', swing: 0.06,
      inst: { lead: 'marimba', lead2: 'flute', bass: 'surfBass', chord: 'kalimba', arp: 'marimba' },
      progA: [0, 6, 3, 0], progB: [3, 4, 6, 0],
      drum: DRUMS.surf, bass: BASS.surf, chord: CHORD.stab,
      melA: '4 4 6 7 - 6 4 2 4 2 0 . 2 - . . 7 7 9 7 6 4 6 7 9 - 7 6 4 - . .',
      melB: '9 - 7 6 7 - 6 4 6 - 4 2 4 - . . 4 6 7 9 11 9 7 6 7 - 9 . 7 - . .',
    }),
    track({
      id: 'garden-5', title: 'Dandelion Breeze', universe: 'garden',
      bpm: 122, root: 48, scale: MAJ, kit: 'acoustic', swing: 0.16, chordStyle: '7th',
      inst: { lead: 'epiano', lead2: 'flute', bass: 'upright', chord: 'epiano', arp: 'celesta' },
      progA: [0, 2, 3, 4], progB: [5, 1, 3, 4],
      drum: DRUMS.lounge, bass: BASS.walk, chord: CHORD.halfPad,
      melA: '7 - 5 4 2 - 4 5 7 - . 9 7 - . . 11 - 9 7 5 - 4 2 4 - 5 7 5 - . .',
      melB: '9 - 11 12 - 9 7 5 9 - 7 5 4 - . . 5 . 7 9 - 11 9 7 5 - 4 2 0 - . .',
    }),
  ],

  // =========================================================================
  // 2: KITCHEN — Electro-swing, jazzy funk, brass stabs, electric piano
  // =========================================================================
  2: [
    track({
      id: 'kitchen-1', title: 'Pancake Swing', universe: 'kitchen',
      bpm: 136, root: 41, scale: MAJ, kit: 'jazz', swing: 0.25, chordStyle: '7th',
      inst: { lead: 'jazzBrass', lead2: 'epiano', bass: 'upright', chord: 'epiano', arp: 'marimba' },
      progA: [0, 5, 1, 4], progB: [2, 5, 1, 4],
      drum: DRUMS.swing, bass: BASS.walk, chord: CHORD.stab,
      melA: '4 . 5 7 - . 9 7 5 . 4 2 4 - . . 7 . 9 11 - . 9 7 9 . 7 5 4 - . .',
      melB: '11 . 9 7 9 . 7 5 7 . 5 4 2 - . . 4 . 5 7 . 9 11 9 7 . 5 4 7 - . .',
    }),
    track({
      id: 'kitchen-2', title: 'Espresso Rush', universe: 'kitchen',
      bpm: 144, root: 48, scale: DOR, kit: 'pop', swing: 0.08, chordStyle: '7th',
      inst: { lead: 'epiano', lead2: 'jazzBrass', bass: 'slapBass', chord: 'organ', arp: 'epiano' },
      progA: [0, 3, 0, 6], progB: [3, 4, 5, 6],
      drum: DRUMS.funk, bass: BASS.funk, chord: CHORD.funkComp,
      melA: '0 . 2 3 5 . 7 5 3 . 2 0 5 - . . 7 . 9 7 5 . 3 2 3 5 3 2 0 - . .',
      melB: '9 - 7 5 7 - 5 3 5 . 7 9 7 - . . 10 . 9 7 5 . 7 9 7 . 5 3 5 - . .',
    }),
    track({
      id: 'kitchen-3', title: 'Butter & Brass', universe: 'kitchen',
      bpm: 126, root: 46, scale: MIX, kit: 'jazz', swing: 0.26, chordStyle: '7th',
      inst: { lead: 'jazzBrass', lead2: 'organ', bass: 'upright', chord: 'jazzBrass', arp: 'epiano' },
      progA: [0, 3, 0, 4], progB: [3, 6, 1, 4],
      drum: DRUMS.swing, bass: BASS.walk, chord: CHORD.offbeat,
      melA: '7 . 6 4 2 . 4 6 7 - . 4 2 - . . 6 . 7 9 - 7 6 4 6 . 4 2 0 - . .',
      melB: '9 - . 7 6 - 4 2 4 . 6 7 9 - . . 11 . 9 7 6 . 7 9 7 - 6 4 4 - . .',
    }),
    track({
      id: 'kitchen-4', title: 'Midnight Fridge Funk', universe: 'kitchen',
      bpm: 122, root: 43, scale: DOR, kit: 'pop', swing: 0.12, chordStyle: '7th',
      inst: { lead: 'organ', lead2: 'jazzBrass', bass: 'slapBass', chord: 'epiano', arp: 'kalimba' },
      progA: [0, 0, 3, 4], progB: [5, 3, 1, 4],
      drum: DRUMS.funk, bass: BASS.funk, chord: CHORD.funkComp,
      melA: '7 . . 5 3 5 7 . 9 . 7 5 3 - . . 5 . . 3 2 3 5 7 9 - 7 5 7 - . .',
      melB: '10 - 9 7 9 - 7 5 7 - 5 3 5 - . . 7 . 9 10 9 7 5 3 5 . 3 2 0 - . .',
    }),
    track({
      id: 'kitchen-5', title: 'Toaster Boogie', universe: 'kitchen',
      bpm: 142, root: 45, scale: MIX, kit: 'jazz', swing: 0.2,
      inst: { lead: 'epiano', lead2: 'jazzBrass', bass: 'upright', chord: 'organ', arp: 'marimba' },
      progA: [0, 0, 3, 4], progB: [3, 4, 0, 4],
      drum: DRUMS.bounce, bass: BASS.surf, chord: CHORD.stab,
      melA: '0 2 4 6 7 . 6 4 2 4 6 4 2 - . . 4 6 7 9 7 . 6 4 6 4 2 0 4 - . .',
      melB: '7 9 11 9 7 . 6 4 7 9 7 6 4 - . . 6 7 9 11 9 7 6 4 6 7 9 7 7 - . .',
    }),
  ],

  // =========================================================================
  // 3: BEACH — Surf rock, steel-drum calypso, tropical bossa, sunny ska
  // =========================================================================
  3: [
    track({
      id: 'beach-1', title: 'Pipeline Dash', universe: 'beach',
      bpm: 148, root: 40, scale: MIX, kit: 'surf', swing: 0,
      inst: { lead: 'surfGuitar', lead2: 'organ', bass: 'surfBass', chord: 'surfGuitar', arp: 'steelDrum' },
      progA: [0, 0, 3, 4], progB: [6, 3, 0, 4],
      drum: DRUMS.surf, bass: BASS.surf, chord: CHORD.galop,
      melA: '0 0 4 4 6 6 7 - 6 4 2 4 0 - . . 7 7 9 7 6 4 6 7 9 - 7 6 7 - . .',
      melB: '11 11 9 7 9 9 7 6 7 7 6 4 2 - . . 4 6 7 9 11 9 7 6 7 - 9 11 11 - . .',
    }),
    track({
      id: 'beach-2', title: 'Coconut Calypso', universe: 'beach',
      bpm: 124, root: 48, scale: MAJ, kit: 'surf', swing: 0.08,
      inst: { lead: 'steelDrum', lead2: 'marimba', bass: 'popBass', chord: 'steelDrum', arp: 'kalimba' },
      progA: [0, 3, 4, 0], progB: [5, 3, 1, 4],
      drum: DRUMS.bossa, bass: BASS.bossa, chord: CHORD.offbeat,
      melA: '4 . 5 7 . 4 . 2 4 5 7 . 5 - . . 7 . 9 11 . 9 . 7 5 7 9 . 7 - . .',
      melB: '11 . 9 7 9 . 7 5 7 . 5 4 5 - . . 4 . 5 7 9 . 7 5 4 . 5 7 7 - . .',
    }),
    track({
      id: 'beach-3', title: 'Sunset Bossa', universe: 'beach',
      bpm: 116, root: 41, scale: LYD, kit: 'acoustic', swing: 0.08, chordStyle: '7th',
      inst: { lead: 'steelDrum', lead2: 'flute', bass: 'upright', chord: 'epiano', arp: 'steelDrum' },
      progA: [0, 1, 4, 0], progB: [5, 1, 3, 4],
      drum: DRUMS.bossa, bass: BASS.bossa, chord: CHORD.bossa,
      melA: '7 - . 6 4 - 2 . 4 . 6 7 9 - . . 11 - . 9 7 - 6 . 4 . 6 7 6 - . .',
      melB: '9 - 11 9 7 - 6 4 6 - 7 9 7 - . . 6 . 7 9 - 11 9 7 6 - 4 2 4 - . .',
    }),
    track({
      id: 'beach-4', title: 'Tidal Wave Ska', universe: 'beach',
      bpm: 140, root: 45, scale: MAJ, kit: 'surf', swing: 0.06,
      inst: { lead: 'jazzBrass', lead2: 'surfGuitar', bass: 'surfBass', chord: 'organ', arp: 'steelDrum' },
      progA: [0, 4, 5, 3], progB: [3, 4, 0, 5],
      drum: DRUMS.ska, bass: BASS.walk, chord: CHORD.offbeat,
      melA: '7 . 7 9 7 . 5 4 5 . 7 5 4 - . . 9 . 9 11 9 . 7 5 7 . 9 11 9 - . .',
      melB: '12 . 11 9 7 . 9 11 9 . 7 5 4 - . . 5 . 7 9 11 . 9 7 9 . 11 12 11 - . .',
    }),
    track({
      id: 'beach-5', title: 'Sandcastle Groove', universe: 'beach',
      bpm: 128, root: 43, scale: MAJ, kit: 'surf', swing: 0.14,
      inst: { lead: 'steelDrum', lead2: 'flute', bass: 'popBass', chord: 'epiano', arp: 'kalimba' },
      progA: [0, 5, 3, 4], progB: [1, 4, 2, 5],
      drum: DRUMS.reggae, bass: BASS.reggae, chord: CHORD.offbeat,
      melA: '4 . . 5 7 . 9 . 7 . 5 4 2 - . . 5 . . 7 9 . 11 . 9 . 7 5 7 - . .',
      melB: '9 - 7 5 7 - 5 4 5 - 4 2 4 - . . 7 . 9 11 - 9 7 5 4 - 5 7 7 - . .',
    }),
  ],

  // =========================================================================
  // 4: ARCADE — 16-bit chiptune, synthwave outrun, Sega FM turbo grooves
  // =========================================================================
  4: [
    track({
      id: 'arcade-1', title: 'Insert Coin Overdrive', universe: 'arcade',
      bpm: 150, root: 40, scale: MIN, kit: 'chip', swing: 0,
      inst: { lead: 'chipLead', lead2: 'fmSynth', bass: 'synthBass', chord: 'chipLead', arp: 'chipLead' },
      progA: [0, 5, 6, 0], progB: [3, 4, 5, 6],
      drum: DRUMS.arcade, bass: BASS.driving16, chord: CHORD.stab,
      melA: '7 7 9 10 9 7 5 7 9 - 7 5 4 - . . 7 7 10 12 10 9 7 5 7 - 9 10 10 - . .',
      melB: '12 - 10 9 7 - 9 10 9 - 7 5 7 - . . 5 7 9 10 12 - 10 9 10 - 12 14 14 - . .',
    }),
    track({
      id: 'arcade-2', title: 'Neon Outrun', universe: 'arcade',
      bpm: 132, root: 45, scale: MIN, kit: 'space', swing: 0,
      inst: { lead: 'fmSynth', lead2: 'spacePad', bass: 'synthBass', chord: 'spacePad', arp: 'fmSynth' },
      progA: [0, 5, 2, 6], progB: [3, 5, 6, 4],
      drum: DRUMS.fourFloor, bass: BASS.octave, chord: CHORD.pad,
      melA: '7 - . 9 10 - 7 . 5 - 7 9 7 - . . 10 - . 12 14 - 12 . 10 - 9 7 9 - . .',
      melB: '12 - 10 9 10 - 9 7 9 - 7 5 7 - . . 7 . 9 10 - 12 10 9 7 - 9 10 12 - . .',
    }),
    track({
      id: 'arcade-3', title: 'Pixel Boss Rush', universe: 'arcade',
      bpm: 154, root: 37, scale: HMIN, kit: 'chip', swing: 0,
      inst: { lead: 'chipLead', lead2: 'fmSynth', bass: 'synthBass', chord: 'fmSynth', arp: 'chipLead' },
      progA: [0, 5, 3, 4], progB: [5, 6, 0, 4],
      drum: DRUMS.arcade, bass: BASS.chug, chord: CHORD.galop,
      melA: '0 2 3 5 7 - 6 5 3 5 6 5 3 - . . 7 9 10 12 13 - 12 10 9 7 6 7 7 - . .',
      melB: '13 - 12 10 12 - 10 9 10 - 9 7 6 - . . 7 9 10 12 13 12 10 9 10 - 12 13 14 - . .',
    }),
    track({
      id: 'arcade-4', title: 'Joystick Funk', universe: 'arcade',
      bpm: 128, root: 50, scale: DOR, kit: 'pop', swing: 0.12, chordStyle: '7th',
      inst: { lead: 'fmSynth', lead2: 'chipLead', bass: 'slapBass', chord: 'epiano', arp: 'fmSynth' },
      progA: [0, 3, 6, 0], progB: [3, 4, 5, 6],
      drum: DRUMS.funk, bass: BASS.funk, chord: CHORD.funkComp,
      melA: '7 . 9 7 5 . 3 5 7 . 9 10 9 - . . 7 . 5 3 5 . 7 9 7 . 5 3 0 - . .',
      melB: '10 . 9 7 9 . 7 5 7 . 9 10 12 - . . 10 . 9 7 5 . 7 9 7 . 9 10 9 - . .',
    }),
    track({
      id: 'arcade-5', title: 'High Score Fever', universe: 'arcade',
      bpm: 144, root: 41, scale: MIN, kit: 'chip', swing: 0,
      inst: { lead: 'chipLead', lead2: 'fmSynth', bass: 'synthBass', chord: 'spacePad', arp: 'chipLead' },
      progA: [0, 2, 5, 6], progB: [3, 6, 2, 4],
      drum: DRUMS.fourFloor, bass: BASS.pulse, chord: CHORD.offbeat,
      melA: '4 7 9 11 9 7 4 7 9 - 11 9 7 - . . 11 9 7 4 7 9 11 14 12 - 11 9 9 - . .',
      melB: '14 - 12 11 9 - 11 12 11 - 9 7 9 - . . 7 9 11 12 14 - 12 11 12 - 14 16 14 - . .',
    }),
  ],

  // =========================================================================
  // 5: MOON — Cosmic space-synth, shimmering FM pads, sci-fi pulse & electro
  // =========================================================================
  5: [
    track({
      id: 'moon-1', title: 'Low-G Glide', universe: 'moon',
      bpm: 120, root: 38, scale: DOR, kit: 'space', swing: 0.08, chordStyle: '7th',
      inst: { lead: 'fmSynth', lead2: 'spacePad', bass: 'subPulse', chord: 'spacePad', arp: 'celesta' },
      progA: [0, 3, 5, 4], progB: [2, 3, 6, 0],
      drum: DRUMS.space, bass: BASS.pulse, chord: CHORD.pad,
      melA: '7 - . 9 10 - 9 7 5 - . 7 9 - . . 12 - . 10 9 - 7 5 7 - . 5 3 - . .',
      melB: '9 - 10 12 - 14 12 10 9 - 7 9 10 - . . 7 - 9 10 - 9 7 5 7 - . 9 7 - . .',
    }),
    track({
      id: 'moon-2', title: 'Crater Circuit', universe: 'moon',
      bpm: 136, root: 42, scale: MIN, kit: 'space', swing: 0,
      inst: { lead: 'fmSynth', lead2: 'chipLead', bass: 'synthBass', chord: 'spacePad', arp: 'fmSynth' },
      progA: [0, 5, 3, 6], progB: [2, 6, 5, 4],
      drum: DRUMS.breakbeat, bass: BASS.driving16, chord: CHORD.halfPad,
      melA: '7 . 7 10 9 . 7 5 7 . 5 3 2 - . . 7 . 9 10 12 . 10 9 7 . 9 10 9 - . .',
      melB: '12 - 10 9 7 - 5 3 5 . 7 9 10 - . . 12 . 14 12 10 . 9 7 9 - 10 12 10 - . .',
    }),
    track({
      id: 'moon-3', title: 'Lunar Horizon', universe: 'moon',
      bpm: 114, root: 45, scale: LYD, kit: 'space', swing: 0, chordStyle: '7th',
      inst: { lead: 'celesta', lead2: 'spacePad', bass: 'subPulse', chord: 'spacePad', arp: 'celesta' },
      progA: [0, 1, 4, 0], progB: [5, 1, 2, 4],
      drum: DRUMS.space, bass: BASS.pulse, chord: CHORD.pad,
      melA: '4 - 6 7 - . 9 . 11 - 9 7 6 - . . 7 - 9 11 - . 13 . 11 - 9 7 9 - . .',
      melB: '14 - 13 11 9 - 7 6 7 - 9 11 9 - . . 6 - 7 9 - 11 9 7 6 - 4 2 4 - . .',
    }),
    track({
      id: 'moon-4', title: 'Orbital Velocity', universe: 'moon',
      bpm: 144, root: 48, scale: MIN, kit: 'space', swing: 0,
      inst: { lead: 'fmSynth', lead2: 'metalLead', bass: 'synthBass', chord: 'spacePad', arp: 'chipLead' },
      progA: [0, 6, 5, 6], progB: [3, 5, 2, 4],
      drum: DRUMS.fourFloor, bass: BASS.octave, chord: CHORD.galop,
      melA: '7 7 9 10 12 - 10 9 7 5 7 9 7 - . . 10 10 12 14 12 - 10 9 10 12 10 9 7 - . .',
      melB: '14 - 12 10 12 - 10 9 10 - 9 7 9 - . . 7 9 10 12 14 12 10 9 10 - 12 14 14 - . .',
    }),
    track({
      id: 'moon-5', title: 'Starlight Telemetry', universe: 'moon',
      bpm: 128, root: 40, scale: PHR, kit: 'space', swing: 0.08,
      inst: { lead: 'fmSynth', lead2: 'flute', bass: 'subPulse', chord: 'spacePad', arp: 'fmSynth' },
      progA: [0, 1, 0, 6], progB: [3, 1, 5, 1],
      drum: DRUMS.breakbeat, bass: BASS.funk, chord: CHORD.halfPad,
      melA: '7 . 8 7 5 . 3 1 0 . 1 3 5 - . . 7 . 8 10 8 . 7 5 7 . 8 7 5 - . .',
      melB: '10 - 8 7 8 - 7 5 7 - 5 3 1 - . . 3 . 5 7 8 . 7 5 7 - 8 10 8 - . .',
    }),
  ],

  // =========================================================================
  // 6: MENU / SHOWROOM — Stylish warm garage lounge-funk (never fatiguing!)
  // =========================================================================
  6: [
    track({
      id: 'menu-1', title: 'Showroom Cruise', universe: 'menu',
      bpm: 112, root: 41, scale: LYD, kit: 'jazz', swing: 0.16, chordStyle: '7th',
      inst: { lead: 'epiano', lead2: 'flute', bass: 'upright', chord: 'epiano', arp: 'kalimba' },
      progA: [0, 1, 2, 4], progB: [3, 4, 5, 1],
      drum: DRUMS.lounge, bass: BASS.lounge, chord: CHORD.bossa,
      melA: '7 - . 9 11 - 9 7 6 - . 4 7 - . . 9 - . 11 13 - 11 9 7 - 6 4 6 - . .',
      melB: '11 - 9 7 9 - 7 6 7 - . 9 11 - . . 9 - 7 6 4 - 6 7 9 - 7 6 4 - . .',
    }),
  ],

  // =========================================================================
  // 7: WINTER — Crisp alpine synth-pop, celesta bells, sleigh bells, chimes
  // =========================================================================
  7: [
    track({
      id: 'winter-1', title: 'Sleighbell Sprint', universe: 'winter',
      bpm: 142, root: 50, scale: MAJ, kit: 'winter', swing: 0.08,
      inst: { lead: 'celesta', lead2: 'toyBrass', bass: 'popBass', chord: 'epiano', arp: 'celesta' },
      progA: [0, 3, 4, 0], progB: [5, 1, 3, 4],
      drum: DRUMS.winter, bass: BASS.pump8, chord: CHORD.offbeat,
      melA: '7 . 9 11 - 9 7 5 7 . 5 4 7 - . . 9 . 11 12 - 11 9 7 9 . 7 5 7 - . .',
      melB: '12 - 11 9 11 - 9 7 9 - 7 5 4 - . . 5 . 7 9 11 . 9 7 9 - 11 12 11 - . .',
    }),
    track({
      id: 'winter-2', title: 'Icicle Waltz-Pop', universe: 'winter',
      bpm: 124, root: 43, scale: MAJ, kit: 'winter', swing: 0.14, chordStyle: '7th',
      inst: { lead: 'celesta', lead2: 'flute', bass: 'upright', chord: 'spacePad', arp: 'celesta' },
      progA: [0, 4, 5, 2], progB: [3, 0, 1, 4],
      drum: DRUMS.bounce, bass: BASS.bounce, chord: CHORD.waltzPop,
      melA: '7 - 9 7 4 - 2 4 7 - 9 11 9 - . . 12 - 11 9 7 - 5 4 5 - 7 9 7 - . .',
      melB: '11 - 12 11 9 - 7 5 7 - 9 7 4 - . . 5 - 7 9 11 - 9 7 5 - 4 2 0 - . .',
    }),
    track({
      id: 'winter-3', title: 'Frostbite Express', universe: 'winter',
      bpm: 148, root: 47, scale: MIN, kit: 'winter', swing: 0,
      inst: { lead: 'fmSynth', lead2: 'celesta', bass: 'synthBass', chord: 'spacePad', arp: 'celesta' },
      progA: [0, 5, 2, 6], progB: [3, 5, 6, 4],
      drum: DRUMS.fourFloor, bass: BASS.octave, chord: CHORD.galop,
      melA: '7 9 10 9 7 5 7 9 10 - 9 7 5 - . . 10 12 14 12 10 9 7 9 10 - 12 10 9 - . .',
      melB: '14 - 12 10 12 - 10 9 7 - 9 10 9 - . . 7 9 10 12 14 12 10 9 10 - 12 14 14 - . .',
    }),
    track({
      id: 'winter-4', title: 'Cocoa Cabin Bounce', universe: 'winter',
      bpm: 120, root: 41, scale: MAJ, kit: 'winter', swing: 0.22, chordStyle: '7th',
      inst: { lead: 'epiano', lead2: 'celesta', bass: 'upright', chord: 'epiano', arp: 'kalimba' },
      progA: [0, 5, 1, 4], progB: [3, 2, 1, 4],
      drum: DRUMS.swing, bass: BASS.walk, chord: CHORD.stab,
      melA: '4 . 5 7 - . 9 7 5 . 4 2 4 - . . 7 . 5 4 2 . 4 5 7 - 5 4 2 - . .',
      melB: '9 . 11 9 7 . 5 4 7 . 9 7 5 - . . 4 . 5 7 9 . 11 9 7 - 5 4 7 - . .',
    }),
    track({
      id: 'winter-5', title: 'Aurora Drift', universe: 'winter',
      bpm: 132, root: 45, scale: LYD, kit: 'winter', swing: 0, chordStyle: '7th',
      inst: { lead: 'celesta', lead2: 'spacePad', bass: 'subPulse', chord: 'spacePad', arp: 'celesta' },
      progA: [0, 1, 5, 4], progB: [3, 4, 0, 1],
      drum: DRUMS.space, bass: BASS.pulse, chord: CHORD.pad,
      melA: '7 - 9 11 - 9 7 6 7 - 9 11 13 - . . 11 - 9 7 6 - 7 9 7 - 6 4 6 - . .',
      melB: '14 - 13 11 9 - 11 13 14 - 13 11 9 - . . 7 - 9 11 - 13 11 9 7 - 6 4 7 - . .',
    }),
  ],

  // =========================================================================
  // 8: WORKSHOP — Garage rock, hot-rod blues, industrial funk, metallic clank
  // =========================================================================
  8: [
    track({
      id: 'workshop-1', title: 'Torque Wrench Rock', universe: 'workshop',
      bpm: 140, root: 40, scale: BLUES, kit: 'rock', swing: 0.06, chordStyle: 'power',
      inst: { lead: 'fuzzGuitar', lead2: 'organ', bass: 'rockBass', chord: 'fuzzGuitar', arp: 'organ' },
      progA: [0, 0, 2, 4], progB: [5, 2, 0, 4],
      drum: DRUMS.garage, bass: BASS.rock, chord: CHORD.power,
      melA: '0 . 1 2 3 2 1 0 2 . 1 0 4 - . . 6 . 5 4 3 2 1 0 1 2 4 5 6 - . .',
      melB: '6 - 5 4 5 - 4 2 4 - 2 1 0 - . . 2 . 3 4 5 . 4 2 4 - 5 6 6 - . .',
    }),
    track({
      id: 'workshop-2', title: 'Grease Monkey Funk', universe: 'workshop',
      bpm: 126, root: 45, scale: DOR, kit: 'rock', swing: 0.14, chordStyle: '7th',
      inst: { lead: 'organ', lead2: 'fuzzGuitar', bass: 'slapBass', chord: 'organ', arp: 'epiano' },
      progA: [0, 3, 0, 6], progB: [3, 4, 5, 6],
      drum: DRUMS.funk, bass: BASS.funk, chord: CHORD.funkComp,
      melA: '7 . 5 3 5 . 7 . 9 . 7 5 3 - . . 7 . 9 10 9 . 7 5 7 5 3 2 0 - . .',
      melB: '10 . 9 7 9 . 7 5 7 . 9 10 12 - . . 9 . 7 5 7 . 9 7 5 . 3 2 5 - . .',
    }),
    track({
      id: 'workshop-3', title: 'Spark Plug Boogie', universe: 'workshop',
      bpm: 144, root: 43, scale: MIX, kit: 'rock', swing: 0.16, chordStyle: 'power',
      inst: { lead: 'fuzzGuitar', lead2: 'jazzBrass', bass: 'rockBass', chord: 'organ', arp: 'epiano' },
      progA: [0, 0, 3, 4], progB: [3, 6, 0, 4],
      drum: DRUMS.garage, bass: BASS.surf, chord: CHORD.stab,
      melA: '0 2 4 6 7 . 6 4 6 4 2 0 4 - . . 7 6 4 2 4 6 7 9 7 - 6 4 4 - . .',
      melB: '9 . 7 6 7 . 6 4 6 . 4 2 4 - . . 6 7 9 11 9 7 6 4 6 7 9 7 7 - . .',
    }),
    track({
      id: 'workshop-4', title: 'Anvil Groove', universe: 'workshop',
      bpm: 130, root: 38, scale: MIN, kit: 'rock', swing: 0, chordStyle: 'power',
      inst: { lead: 'fuzzGuitar', lead2: 'fmSynth', bass: 'rockBass', chord: 'fuzzGuitar', arp: 'fmSynth' },
      progA: [0, 6, 5, 6], progB: [3, 5, 2, 4],
      drum: DRUMS.stomp, bass: BASS.chug, chord: CHORD.power,
      melA: '0 . 0 3 2 . 0 6 5 . 3 2 0 - . . 7 . 7 10 9 . 7 5 7 . 5 3 2 - . .',
      melB: '10 - 9 7 9 - 7 5 7 - 5 3 5 - . . 7 . 9 10 9 7 5 3 5 - 7 9 7 - . .',
    }),
    track({
      id: 'workshop-5', title: 'Chrome & Pistons', universe: 'workshop',
      bpm: 150, root: 48, scale: MIN, kit: 'rock', swing: 0, chordStyle: 'power',
      inst: { lead: 'metalLead', lead2: 'fuzzGuitar', bass: 'rockBass', chord: 'fuzzGuitar', arp: 'chipLead' },
      progA: [0, 5, 6, 4], progB: [3, 6, 5, 4],
      drum: DRUMS.arcade, bass: BASS.driving16, chord: CHORD.galop,
      melA: '7 7 5 3 5 7 9 7 10 - 9 7 5 - . . 7 7 9 10 12 10 9 7 9 - 10 12 10 - . .',
      melB: '14 - 12 10 12 - 10 9 10 - 9 7 7 - . . 9 10 12 10 9 7 5 7 9 - 10 12 14 - . .',
    }),
  ],

  // =========================================================================
  // 9: VOLCANO — Intense heavy rock, racing metal, fiery Phrygian/Harmonic Min
  // =========================================================================
  9: [
    track({
      id: 'volcano-1', title: 'Magma Meltdown', universe: 'volcano',
      bpm: 154, root: 38, scale: PHR, kit: 'metal', swing: 0, chordStyle: 'power',
      inst: { lead: 'metalLead', lead2: 'fuzzGuitar', bass: 'rockBass', chord: 'fuzzGuitar', arp: 'fmSynth' },
      progA: [0, 1, 0, 6], progB: [3, 1, 5, 1],
      drum: DRUMS.metal, bass: BASS.chug, chord: CHORD.power,
      melA: '7 7 8 7 5 7 8 10 8 - 7 5 3 - . . 7 7 8 10 12 10 8 7 8 - 10 12 12 - . .',
      melB: '14 - 12 10 12 - 10 8 10 - 8 7 5 - . . 7 8 10 12 14 12 10 8 10 - 12 14 15 - . .',
    }),
    track({
      id: 'volcano-2', title: 'Caldera Fury', universe: 'volcano',
      bpm: 144, root: 40, scale: HMIN, kit: 'metal', swing: 0, chordStyle: 'power',
      inst: { lead: 'metalLead', lead2: 'jazzBrass', bass: 'rockBass', chord: 'fuzzGuitar', arp: 'fmSynth' },
      progA: [0, 5, 3, 4], progB: [5, 2, 3, 4],
      drum: DRUMS.volcGroove, bass: BASS.driving16, chord: CHORD.power,
      melA: '7 - 6 5 7 - 9 10 9 - 7 6 7 - . . 12 - 10 9 10 - 9 7 6 - 7 9 7 - . .',
      melB: '14 - 13 12 10 - 12 13 12 - 10 9 10 - . . 9 10 12 13 14 - 13 12 13 - 14 16 14 - . .',
    }),
    track({
      id: 'volcano-3', title: 'Obsidian Highway', universe: 'volcano',
      bpm: 136, root: 37, scale: MIN, kit: 'metal', swing: 0, chordStyle: 'power',
      inst: { lead: 'fuzzGuitar', lead2: 'metalLead', bass: 'synthBass', chord: 'fuzzGuitar', arp: 'chipLead' },
      progA: [0, 6, 5, 4], progB: [2, 6, 3, 4],
      drum: DRUMS.stomp, bass: BASS.chug, chord: CHORD.power,
      melA: '0 . 0 3 5 . 3 2 0 . 3 5 7 - . . 7 . 9 10 9 . 7 5 7 . 5 3 2 - . .',
      melB: '10 - 9 7 9 - 7 5 7 - 5 3 5 - . . 7 . 9 10 12 . 10 9 10 - 12 14 12 - . .',
    }),
    track({
      id: 'volcano-4', title: 'Pyroclastic Drift', universe: 'volcano',
      bpm: 158, root: 35, scale: PHR, kit: 'metal', swing: 0, chordStyle: 'power',
      inst: { lead: 'metalLead', lead2: 'chipLead', bass: 'rockBass', chord: 'fuzzGuitar', arp: 'fmSynth' },
      progA: [0, 1, 6, 1], progB: [5, 1, 3, 4],
      drum: DRUMS.metal, bass: BASS.driving16, chord: CHORD.galop,
      melA: '7 8 7 5 3 5 7 8 10 - 8 7 5 - . . 10 12 10 8 7 8 10 12 14 - 12 10 10 - . .',
      melB: '15 14 12 10 12 10 8 7 8 10 12 10 8 - . . 7 8 10 12 14 12 10 8 10 - 12 14 15 - . .',
    }),
    track({
      id: 'volcano-5', title: 'Ember Throne', universe: 'volcano',
      bpm: 140, root: 43, scale: MIN, kit: 'metal', swing: 0, chordStyle: 'power',
      inst: { lead: 'metalLead', lead2: 'spacePad', bass: 'rockBass', chord: 'spacePad', arp: 'fmSynth' },
      progA: [0, 5, 2, 6], progB: [3, 5, 6, 4],
      drum: DRUMS.volcGroove, bass: BASS.octave, chord: CHORD.halfPad,
      melA: '7 - . 9 10 - 9 7 5 - 7 9 7 - . . 10 - . 12 14 - 12 10 9 - 10 12 10 - . .',
      melB: '14 - 12 10 9 - 10 12 10 - 9 7 9 - . . 7 - 9 10 - 12 14 12 10 - 12 14 14 - . .',
    }),
  ],
};

/**
 * Pick a random song for universe `index`, avoiding repeating `lastIdx` when multiple tracks exist.
 * Returns `{ track, variant }`.
 */
export function pickUniverseSong(index, lastIdx = -1, rand = Math.random) {
  const list = UNIVERSE_SONGS[index] ?? UNIVERSE_SONGS[6];
  if (list.length <= 1) return { track: list[0], variant: 0 };
  let variant;
  if (lastIdx >= 0 && lastIdx < list.length) {
    const r = Math.floor(rand() * (list.length - 1));
    variant = r >= lastIdx ? r + 1 : r;
  } else {
    variant = Math.floor(rand() * list.length);
  }
  return { track: list[variant], variant };
}

/**
 * Schedule a single 16th-note step `stepNum` of `song` at AudioContext time `t`.
 */
export function scheduleMusicStep(ctx, assets, dry, wet, song, stepNum, t, stepDur, isFinal) {
  const q = stepNum % 16;
  const bar = Math.floor(stepNum / 16) % 16;
  const inB = bar >= 8;
  const secondPass = (bar % 8) >= 4;
  const isTurnaround = bar % 4 === 3;
  const prog = inB ? song.progB : song.progA;
  const chordDeg = prog[bar % 4];
  const root = song.root + (isFinal ? 2 : 0);
  const sc = song.scale;

  // Apply swing to odd 16th steps
  const swingDelay = (q % 2 === 1 && song.swing) ? stepDur * song.swing : 0;
  const at = t + swingDelay;

  // ---- 1. DRUMS ----
  const d = song.drum;
  const fillZone = isTurnaround && q >= 12;
  if (fillZone && (secondPass || isFinal)) {
    // Musical drum fill into the next section
    if (q === 12) playDrum(ctx, assets, dry, wet, song.kit, 's', at, 0.75);
    if (q === 13) playDrum(ctx, assets, dry, wet, song.kit, 't', at, 0.9);
    if (q === 14) playDrum(ctx, assets, dry, wet, song.kit, 't', at, 0.55);
    if (q === 15) {
      playDrum(ctx, assets, dry, wet, song.kit, 't', at, 0.25);
      playDrum(ctx, assets, dry, wet, song.kit, 'k', at, 0.8);
    }
  } else {
    if (d.k[q] === 'k') playDrum(ctx, assets, dry, wet, song.kit, 'k', at, q === 0 ? 0.95 : 0.78);
    if (d.s[q] === 's') playDrum(ctx, assets, dry, wet, song.kit, 's', at, q === 4 || q === 12 ? 0.88 : 0.65);
    if (d.s[q] === 'x') playDrum(ctx, assets, dry, wet, song.kit, 'x', at, 0.7);
    if (d.h[q] === 'h') playDrum(ctx, assets, dry, wet, song.kit, 'h', at, q % 4 === 2 ? 0.75 : 0.52);
    if (d.h[q] === 'o') playDrum(ctx, assets, dry, wet, song.kit, 'o', at, 0.72);
    if (d.x[q] === 'x' && (secondPass || inB || isFinal)) playDrum(ctx, assets, dry, wet, song.kit, 'x', at, 0.65);
    // Final lap adds energetic driving 16th hi-hats
    if (isFinal && d.h[q] === '.' && q % 2 === 1) {
      playDrum(ctx, assets, dry, wet, song.kit, 'h', at, 0.42);
    }
  }

  // Keep every musical layer in its sweet-spot pitch register regardless of track key
  const pc = ((root % 12) + 12) % 12;
  const bassBase = 33 + ((pc - 9 + 12) % 12);   // A1 (33) .. G#2 (44) — punchy on speakers & headphones
  const chordBase = 48 + pc;                    // C3 (48) .. B3 (59)
  const leadBase = 55 + ((pc - 7 + 12) % 12);   // G3 (55) .. F#4 (66) — singing melody sweet spot
  const arpBase = 62 + ((pc - 2 + 12) % 12);    // D4 (62) .. C#5 (73)

  // ---- 2. BASS ----
  const bOff = song.bass[q];
  if (bOff !== null) {
    let bassMidi = bassBase + degToSemi(sc, chordDeg + bOff);
    while (bassMidi > 55) bassMidi -= 12;
    const bassDur = stepDur * (q % 2 === 0 ? 1.65 : 1.15);
    playInstrument(ctx, assets, dry, null, song.inst.bass, bassMidi, at, bassDur, 0.85, 0);
  }

  // ---- 3. CHORDS / COMPING ----
  const cLen = song.chord[q];
  if (cLen > 0) {
    const tones = song.chordStyle === 'power'
      ? [0, 4, 7]
      : song.chordStyle === '7th'
        ? [0, 2, 4, 6]
        : [0, 2, 4];
    const cDur = stepDur * Math.max(0.85, cLen * 0.92);
    const shift = song.chordStyle === 'power' ? -7 : 0;
    for (let i = 0; i < tones.length; i++) {
      let m = chordBase + shift + degToSemi(sc, chordDeg + tones[i]);
      while (m > 74) m -= 12;
      const pan = (i - (tones.length - 1) / 2) * 0.28;
      playInstrument(ctx, assets, dry, wet, song.inst.chord, m, at, cDur, 0.36, pan);
    }
  }

  // ---- 4. LEAD MELODY (32-step phrases over bars 0-1 & 2-3) ----
  const mel = inB ? song.melB : song.melA;
  const melIdx = (bar % 2) * 16 + q;
  const note = mel[melIdx];
  if (note) {
    const lift = (isTurnaround && q >= 8) ? 2 : 0;
    let midi = leadBase + degToSemi(sc, note.d + lift);
    while (midi > 86) midi -= 12;
    while (midi < 57) midi += 12;
    const voice = inB ? song.inst.lead2 : song.inst.lead;
    const nDur = stepDur * Math.max(0.75, note.len * 0.92);
    playInstrument(ctx, assets, dry, wet, voice, midi, at, nDur, 0.72, inB ? 0.14 : -0.14);

    // Subtle harmony double on climax bars (bars 12-15) or during final lap
    if ((inB && secondPass) || (isFinal && secondPass)) {
      let harmMidi = leadBase + degToSemi(sc, note.d + lift - 2);
      while (harmMidi > 84) harmMidi -= 12;
      while (harmMidi < 55) harmMidi += 12;
      playInstrument(ctx, assets, dry, wet, song.inst.lead, harmMidi, at, nDur * 0.85, 0.28, inB ? -0.25 : 0.25);
    }
  }

  // ---- 5. SPARKLING ARPEGGIO / COUNTER-LAYER ----
  const arpActive = isFinal || secondPass || inB;
  if (arpActive && (isFinal ? q % 2 === 0 || q % 4 === 3 : q % 2 === 0)) {
    const pat = [0, 2, 4, 7, 4, 2, 4, 6];
    const deg = chordDeg + pat[(q + bar) % pat.length];
    let arpMidi = arpBase + degToSemi(sc, deg);
    while (arpMidi > 88) arpMidi -= 12;
    const pan = (q % 4 < 2) ? -0.35 : 0.35;
    playInstrument(ctx, assets, dry, wet, song.inst.arp, arpMidi, at, stepDur * 0.8, isFinal ? 0.34 : 0.24, pan);
  }
}
