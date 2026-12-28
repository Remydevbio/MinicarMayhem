/**
 * Core Web Audio DSP primitives, shared buffers, waveshapers,
 * procedural reverb, expressive melodic instruments, and universe drum kits.
 */

export const midiToHz = (m) => 440 * 2 ** ((m - 69) / 12);

/** A filter whose settings move once per block of 128 samples: just as smooth to the ear, and far less work than once per sample. */
export function smoothFilter(ctx, type, f, q = 1) {
  const b = ctx.createBiquadFilter();
  for (const p of [b.frequency, b.Q, b.gain, b.detune]) p.automationRate = 'k-rate';
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

/** Build reusable noise buffers and the room impulse response once per AudioContext. `light` is for phones: a shorter room, in mono. */
export function createAudioAssets(ctx, light = false) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 2);

  // White noise
  const white = ctx.createBuffer(1, len, sr);
  const wd = white.getChannelData(0);
  for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;

  // Pink noise (Paul Kellet's filter) — warmer for wind, fire, snares, impacts
  const pink = ctx.createBuffer(1, len, sr);
  const pd = pink.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.96900 * b2 + w * 0.1538520;
    b3 = 0.86650 * b3 + w * 0.3104856;
    b4 = 0.55000 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.0168980;
    pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }

  // Short bright room impulse response (~0.95s stereo, 0.5s mono when light) for cohesion without mud
  const revLen = Math.floor(sr * (light ? 0.5 : 0.95));
  const reverbIR = ctx.createBuffer(light ? 1 : 2, revLen, sr);
  for (let ch = 0; ch < reverbIR.numberOfChannels; ch++) {
    const d = reverbIR.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < revLen; i++) {
      const t = i / revLen;
      const env = Math.pow(1 - t, 2.8) * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
      const raw = (Math.random() * 2 - 1) * env;
      // Gentle high-frequency damping over time
      lp += (raw - lp) * (0.45 - t * 0.3);
      d[i] = lp * 0.65;
    }
  }

  // Distortion curves
  const makeCurve = (drive) => {
    const n = 512;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
    }
    return curve;
  };

  return {
    white,
    pink,
    reverbIR,
    curves: {
      warm: makeCurve(2.2),
      crunch: makeCurve(5.5),
      fuzz: makeCurve(11.0),
    },
  };
}

/** Smoothly schedule an ADSR-like envelope on a GainNode. */
function envGain(param, t, dur, peak, { a = 0.008, d = 0.08, s = 0.65, r = 0.06 } = {}) {
  const hold = Math.max(a + 0.005, dur);
  const decEnd = Math.min(hold, a + d);
  const sus = Math.max(0.0005, peak * s);
  param.setValueAtTime(0.0001, t);
  param.linearRampToValueAtTime(Math.max(0.0005, peak), t + a);
  if (decEnd > a + 0.002) param.exponentialRampToValueAtTime(sus, t + decEnd);
  param.setValueAtTime(sus, t + hold);
  param.exponentialRampToValueAtTime(0.0001, t + hold + r);
  return t + hold + r + 0.02;
}

/** Play a single noise burst through a filter. */
export function noiseBurst(ctx, assets, dest, t, dur, {
  pink = false,
  type = 'bandpass',
  f = 1200,
  to = f,
  q = 1,
  g = 0.3,
  a = 0.003,
} = {}) {
  const src = ctx.createBufferSource();
  src.buffer = pink ? assets.pink : assets.white;
  src.loop = true;
  const flt = smoothFilter(ctx, type, Math.max(25, f), q);
  flt.frequency.setValueAtTime(Math.max(25, f), t);
  if (to !== f) flt.frequency.exponentialRampToValueAtTime(Math.max(25, to), t + dur);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(Math.max(0.0005, g), t + Math.min(a, dur * 0.4));
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(flt).connect(amp).connect(dest);
  src.start(t, Math.random() * 1.4);
  src.stop(t + dur + 0.03);
}

/** Optional stereo panner helper (safe if unavailable). */
function connectOut(ctx, node, dest, pan = 0, wetDest = null, wetAmt = 0) {
  let last = node;
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    last.connect(p);
    last = p;
  }
  last.connect(dest);
  if (wetDest && wetAmt > 0) {
    const wg = ctx.createGain();
    wg.gain.value = wetAmt;
    last.connect(wg).connect(wetDest);
  }
}

/**
 * Play a musical note with rich universe-appropriate synthesis.
 * `voice` selects the instrument timbre.
 */
export function playInstrument(ctx, assets, dry, wet, voice, midi, t, dur, vel = 0.5, pan = 0) {
  const f = midiToHz(midi);
  if (!Number.isFinite(f) || f < 20 || f > 14000) return;

  switch (voice) {
    case 'marimba': {
      // Woody bar fundamental + 4th harmonic (2 octaves) click transient
      const out = ctx.createGain();
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o1.type = 'sine'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'sine'; o2.frequency.setValueAtTime(f * 4, t);
      g2.gain.setValueAtTime(0.28, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      o1.connect(out); o2.connect(g2).connect(out);
      const stop = envGain(out.gain, t, Math.min(dur, 0.24), vel * 0.34, { a: 0.003, d: 0.14, s: 0.08, r: 0.09 });
      connectOut(ctx, out, dry, pan, wet, 0.22);
      o1.start(t); o2.start(t); o1.stop(stop); o2.stop(stop);
      return;
    }

    case 'kalimba': {
      // Plucked tine: triangle body + metallic 2.93x overtone ping
      const out = ctx.createGain();
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o1.type = 'triangle'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'sine'; o2.frequency.setValueAtTime(f * 2.93, t);
      g2.gain.setValueAtTime(0.24, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o1.connect(out); o2.connect(g2).connect(out);
      const stop = envGain(out.gain, t, Math.min(dur, 0.26), vel * 0.3, { a: 0.003, d: 0.18, s: 0.06, r: 0.1 });
      connectOut(ctx, out, dry, pan, wet, 0.28);
      o1.start(t); o2.start(t); o1.stop(stop); o2.stop(stop);
      return;
    }

    case 'flute': {
      // Airy triangle+sine with gentle vibrato and soft breath onset
      const out = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(6000, f * 4.5);
      const o1 = ctx.createOscillator(), lfo = ctx.createOscillator(), lfoG = ctx.createGain();
      o1.type = 'triangle'; o1.frequency.setValueAtTime(f, t);
      lfo.frequency.value = 5.4; lfoG.gain.setValueAtTime(0, t); lfoG.gain.linearRampToValueAtTime(f * 0.012, t + 0.12);
      lfo.connect(lfoG).connect(o1.frequency);
      o1.connect(lp).connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.25, { a: 0.03, d: 0.08, s: 0.78, r: 0.1 });
      connectOut(ctx, out, dry, pan, wet, 0.34);
      o1.start(t); lfo.start(t); o1.stop(stop); lfo.stop(stop);
      noiseBurst(ctx, assets, lp, t, Math.min(0.08, dur * 0.5), { pink: true, f: f * 2, q: 3, g: vel * 0.05 });
      return;
    }

    case 'toyBrass':
    case 'jazzBrass': {
      const bright = voice === 'toyBrass';
      const out = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = bright ? 2.2 : 1.6;
      lp.frequency.setValueAtTime(f * 1.4, t);
      lp.frequency.exponentialRampToValueAtTime(Math.min(9000, f * (bright ? 6.5 : 4.8)), t + 0.035);
      lp.frequency.exponentialRampToValueAtTime(Math.min(5500, f * (bright ? 3.4 : 2.6)), t + dur + 0.05);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'sawtooth'; o2.frequency.setValueAtTime(f * (bright ? 1.005 : 1.0035), t);
      o1.connect(lp); o2.connect(lp); lp.connect(out);
      const stop = envGain(out.gain, t, dur, vel * (bright ? 0.16 : 0.18), { a: 0.015, d: 0.07, s: 0.7, r: 0.07 });
      connectOut(ctx, out, dry, pan, wet, 0.22);
      o1.start(t); o2.start(t); o1.stop(stop); o2.stop(stop);
      return;
    }

    case 'epiano': {
      // Warm Rhodes-style electric piano: sine carrier + 3x FM bell tine
      const out = ctx.createGain();
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), modG = ctx.createGain();
      car.type = 'sine'; car.frequency.setValueAtTime(f, t);
      mod.type = 'sine'; mod.frequency.setValueAtTime(f * 3, t);
      modG.gain.setValueAtTime(f * 1.6, t);
      modG.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.16);
      mod.connect(modG).connect(car.frequency);
      car.connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.24, { a: 0.005, d: 0.2, s: 0.42, r: 0.16 });
      connectOut(ctx, out, dry, pan, wet, 0.3);
      car.start(t); mod.start(t); car.stop(stop); mod.stop(stop);
      return;
    }

    case 'organ': {
      // Hammond-like drawbar organ (1x + 2x + 3x harmonics)
      const out = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(7000, f * 5);
      const stop = envGain(out.gain, t, dur, vel * 0.15, { a: 0.008, d: 0.04, s: 0.85, r: 0.05 });
      for (const [mult, amp] of [[1, 0.55], [2, 0.3], [3, 0.15]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f * mult, t);
        g.gain.value = amp;
        o.connect(g).connect(lp);
        o.start(t); o.stop(stop);
      }
      lp.connect(out);
      connectOut(ctx, out, dry, pan, wet, 0.24);
      return;
    }

    case 'surfGuitar': {
      // Twangy spring-surf lead guitar: bright saw+square pluck + quick echo repeat
      const out = ctx.createGain();
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(Math.min(5500, f * 3.8), t);
      bp.frequency.exponentialRampToValueAtTime(Math.min(2600, f * 1.9), t + dur + 0.08);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'square'; o2.frequency.setValueAtTime(f * 2.002, t);
      const g2 = ctx.createGain(); g2.gain.value = 0.22;
      o1.connect(bp); o2.connect(g2).connect(bp); bp.connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.23, { a: 0.004, d: 0.11, s: 0.45, r: 0.12 });
      connectOut(ctx, out, dry, pan, wet, 0.42);
      o1.start(t); o2.start(t); o1.stop(stop); o2.stop(stop);
      return;
    }

    case 'steelDrum': {
      // Tropical Caribbean steelpan: bright 1x + 2x + slightly detuned 3x metallic FM ring
      const out = ctx.createGain();
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
      const g2 = ctx.createGain(), g3 = ctx.createGain();
      o1.type = 'sine'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'sine'; o2.frequency.setValueAtTime(f * 2.006, t);
      o3.type = 'triangle'; o3.frequency.setValueAtTime(f * 3.01, t);
      g2.gain.setValueAtTime(0.45, t); g2.gain.exponentialRampToValueAtTime(0.06, t + 0.14);
      g3.gain.setValueAtTime(0.18, t); g3.gain.exponentialRampToValueAtTime(0.002, t + 0.09);
      o1.connect(out); o2.connect(g2).connect(out); o3.connect(g3).connect(out);
      const stop = envGain(out.gain, t, Math.min(dur, 0.26), vel * 0.28, { a: 0.004, d: 0.16, s: 0.18, r: 0.11 });
      connectOut(ctx, out, dry, pan, wet, 0.3);
      o1.start(t); o2.start(t); o3.start(t); o1.stop(stop); o2.stop(stop); o3.stop(stop);
      return;
    }

    case 'chipLead': {
      // Crisp arcade pulse-style lead with quick pitch vibrato
      const out = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'square'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'square'; o2.frequency.setValueAtTime(f * 1.004, t);
      const g2 = ctx.createGain(); g2.gain.value = 0.5;
      const lfo = ctx.createOscillator(), lfoG = ctx.createGain();
      lfo.frequency.value = 6.5; lfoG.gain.setValueAtTime(0, t); lfoG.gain.linearRampToValueAtTime(f * 0.014, t + 0.1);
      lfo.connect(lfoG).connect(o1.frequency);
      o1.connect(lp); o2.connect(g2).connect(lp); lp.connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.14, { a: 0.004, d: 0.06, s: 0.72, r: 0.04 });
      connectOut(ctx, out, dry, pan, wet, 0.18);
      o1.start(t); o2.start(t); lfo.start(t); o1.stop(stop); o2.stop(stop); lfo.stop(stop);
      return;
    }

    case 'fmSynth': {
      // Punchy 2-op FM synth lead/pluck (synthwave / Sega / sci-fi)
      const out = ctx.createGain();
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), modG = ctx.createGain();
      car.type = 'sine'; car.frequency.setValueAtTime(f, t);
      mod.type = 'sine'; mod.frequency.setValueAtTime(f * 2, t);
      modG.gain.setValueAtTime(f * 2.8, t);
      modG.gain.exponentialRampToValueAtTime(f * 0.35, t + Math.max(0.08, dur * 0.8));
      mod.connect(modG).connect(car.frequency);
      car.connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.24, { a: 0.005, d: 0.11, s: 0.58, r: 0.1 });
      connectOut(ctx, out, dry, pan, wet, 0.3);
      car.start(t); mod.start(t); car.stop(stop); mod.stop(stop);
      return;
    }

    case 'spacePad': {
      // Shimmering detuned supersaw pad with gentle filter bloom
      const out = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4;
      lp.frequency.setValueAtTime(f * 1.5, t);
      lp.frequency.exponentialRampToValueAtTime(Math.min(5500, f * 4.5), t + Math.min(0.28, dur * 0.6));
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(f * 0.994, t);
      o2.type = 'sawtooth'; o2.frequency.setValueAtTime(f * 1.006, t);
      o1.connect(lp); o2.connect(lp); lp.connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.11, { a: 0.06, d: 0.12, s: 0.72, r: 0.25 });
      connectOut(ctx, out, dry, pan, wet, 0.48);
      o1.start(t); o2.start(t); o1.stop(stop); o2.stop(stop);
      return;
    }

    case 'celesta': {
      // Winter crystalline bell / music box
      const out = ctx.createGain();
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o1.type = 'sine'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'sine'; o2.frequency.setValueAtTime(f * 4.01, t);
      g2.gain.setValueAtTime(0.32, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o1.connect(out); o2.connect(g2).connect(out);
      const stop = envGain(out.gain, t, Math.min(dur, 0.35), vel * 0.25, { a: 0.003, d: 0.24, s: 0.12, r: 0.22 });
      connectOut(ctx, out, dry, pan, wet, 0.45);
      o1.start(t); o2.start(t); o1.stop(stop); o2.stop(stop);
      return;
    }

    case 'fuzzGuitar':
    case 'metalLead': {
      // Overdriven garage / volcano rock guitar through cabinet bandpass
      const lead = voice === 'metalLead';
      const out = ctx.createGain();
      const ws = ctx.createWaveShaper(); ws.curve = lead ? assets.curves.fuzz : assets.curves.crunch;
      const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.Q.value = 1.5;
      cab.frequency.setValueAtTime(lead ? 4200 : 2800, t);
      cab.frequency.exponentialRampToValueAtTime(lead ? 2400 : 1400, t + dur + 0.06);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'sawtooth'; o2.frequency.setValueAtTime(lead ? f * 1.005 : f * 1.498, t); // power 5th for riff!
      const g2 = ctx.createGain(); g2.gain.value = lead ? 0.6 : 0.72;
      const pre = ctx.createGain(); pre.gain.value = lead ? 0.65 : 0.55;
      if (lead) {
        const lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = 5.8; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.015, t + 0.14);
        lfo.connect(lg).connect(o1.frequency);
        lfo.start(t); lfo.stop(t + dur + 0.18);
      }
      o1.connect(pre); o2.connect(g2).connect(pre);
      pre.connect(ws).connect(cab).connect(out);
      const stop = envGain(out.gain, t, dur, vel * (lead ? 0.16 : 0.15), { a: 0.005, d: 0.08, s: 0.72, r: 0.08 });
      connectOut(ctx, out, dry, pan, wet, lead ? 0.34 : 0.18);
      o1.start(t); o2.start(t); o1.stop(stop); o2.stop(stop);
      return;
    }

    // ---- Basses ----
    case 'popBass':
    case 'surfBass': {
      const out = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(f * 5.2, t);
      lp.frequency.exponentialRampToValueAtTime(f * 2.1, t + 0.12);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o1.type = 'triangle'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'sawtooth'; o2.frequency.setValueAtTime(f, t); g2.gain.value = voice === 'surfBass' ? 0.45 : 0.32;
      o1.connect(lp); o2.connect(g2).connect(lp); lp.connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.38, { a: 0.005, d: 0.1, s: 0.65, r: 0.06 });
      connectOut(ctx, out, dry, pan * 0.25);
      o1.start(t); o2.start(t); o1.stop(stop); o2.stop(stop);
      return;
    }

    case 'upright': {
      const out = ctx.createGain();
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f * 1.04, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.025);
      o.connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.42, { a: 0.005, d: 0.16, s: 0.35, r: 0.09 });
      connectOut(ctx, out, dry, pan * 0.2);
      o.start(t); o.stop(stop);
      return;
    }

    case 'slapBass': {
      const out = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3.2;
      lp.frequency.setValueAtTime(Math.min(4000, f * 12), t);
      lp.frequency.exponentialRampToValueAtTime(f * 2.4, t + 0.09);
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain();
      car.type = 'sawtooth'; car.frequency.setValueAtTime(f, t);
      mod.type = 'sine'; mod.frequency.setValueAtTime(f * 2, t);
      mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.07);
      mod.connect(mg).connect(car.frequency);
      car.connect(lp).connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.34, { a: 0.003, d: 0.11, s: 0.5, r: 0.06 });
      connectOut(ctx, out, dry, pan * 0.2);
      car.start(t); mod.start(t); car.stop(stop); mod.stop(stop);
      return;
    }

    case 'synthBass':
    case 'subPulse': {
      const deep = voice === 'subPulse';
      const out = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = deep ? 2.5 : 4.2;
      lp.frequency.setValueAtTime(f * (deep ? 5 : 8.5), t);
      lp.frequency.exponentialRampToValueAtTime(f * (deep ? 1.8 : 2.3), t + 0.12);
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o1.type = deep ? 'sine' : 'sawtooth'; o1.frequency.setValueAtTime(f, t);
      o2.type = 'square'; o2.frequency.setValueAtTime(f * (deep ? 1 : 0.5), t); g2.gain.value = deep ? 0.35 : 0.4;
      o1.connect(lp); o2.connect(g2).connect(lp); lp.connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.34, { a: 0.004, d: 0.09, s: 0.62, r: 0.05 });
      connectOut(ctx, out, dry, pan * 0.2);
      o1.start(t); o2.start(t); o1.stop(stop); o2.stop(stop);
      return;
    }

    case 'rockBass': {
      const out = ctx.createGain();
      const ws = ctx.createWaveShaper(); ws.curve = assets.curves.warm;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(f * 6.5, t);
      lp.frequency.exponentialRampToValueAtTime(f * 2.5, t + 0.1);
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t);
      o.connect(ws).connect(lp).connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.34, { a: 0.004, d: 0.08, s: 0.7, r: 0.05 });
      connectOut(ctx, out, dry, pan * 0.2);
      o.start(t); o.stop(stop);
      return;
    }

    default: {
      // Clean warm pluck fallback
      const out = ctx.createGain();
      const o = ctx.createOscillator();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
      o.connect(out);
      const stop = envGain(out.gain, t, dur, vel * 0.25, { a: 0.006, d: 0.1, s: 0.5, r: 0.08 });
      connectOut(ctx, out, dry, pan, wet, 0.2);
      o.start(t); o.stop(stop);
    }
  }
}

/** Play a synthesized drum hit matched to the track's kit aesthetic. */
export function playDrum(ctx, assets, dry, wet, kit, piece, t, vel = 0.8) {
  if (piece === 'k') {
    // Kick drum
    const o = ctx.createOscillator(), g = ctx.createGain();
    const isChip = kit === 'chip', isTaiko = kit === 'metal', isJazz = kit === 'jazz';
    const startF = isChip ? 190 : isTaiko ? 145 : isJazz ? 135 : 165;
    const endF = isTaiko ? 38 : isJazz ? 48 : 42;
    const len = isTaiko ? 0.24 : isJazz ? 0.14 : 0.17;
    o.type = isChip ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(startF, t);
    o.frequency.exponentialRampToValueAtTime(endF, t + (isTaiko ? 0.09 : 0.065));
    g.gain.setValueAtTime(vel * (isJazz ? 0.45 : 0.62), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(dry);
    o.start(t); o.stop(t + len + 0.02);
    // Crisp beater click
    if (!isJazz) noiseBurst(ctx, assets, dry, t, 0.018, { f: isTaiko ? 900 : 2800, q: 1.2, g: vel * 0.16 });
    return;
  }

  if (piece === 's') {
    // Snare / clap / rim / brush
    if (kit === 'jazz') {
      // Snappy brushed snare
      noiseBurst(ctx, assets, dry, t, 0.13, { pink: true, type: 'bandpass', f: 3400, to: 2200, q: 0.9, g: vel * 0.22 });
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(130, t + 0.07);
      g.gain.setValueAtTime(vel * 0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g).connect(dry); o.start(t); o.stop(t + 0.09);
      return;
    }
    const isChip = kit === 'chip', isRock = kit === 'rock' || kit === 'metal';
    const len = isRock ? 0.18 : 0.13;
    noiseBurst(ctx, assets, dry, t, len, {
      pink: !isChip,
      type: 'highpass',
      f: isChip ? 1400 : 1200,
      to: isRock ? 700 : 1600,
      q: 0.8,
      g: vel * (isRock ? 0.34 : 0.28),
    });
    if (wet) noiseBurst(ctx, assets, wet, t, len * 0.8, { pink: true, type: 'bandpass', f: 2200, q: 0.9, g: vel * 0.12 });
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(isRock ? 230 : 200, t);
    o.frequency.exponentialRampToValueAtTime(105, t + 0.08);
    g.gain.setValueAtTime(vel * 0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    o.connect(g).connect(dry); o.start(t); o.stop(t + 0.11);
    return;
  }

  if (piece === 'h' || piece === 'o') {
    // Closed / open hi-hat (or sleighbell/shaker flavour for winter/acoustic)
    const open = piece === 'o';
    if (kit === 'winter') {
      // Shimmering sleigh bells
      const dur = open ? 0.16 : 0.07;
      noiseBurst(ctx, assets, dry, t, dur, { type: 'bandpass', f: 7800, q: 2.8, g: vel * (open ? 0.18 : 0.12) });
      for (const bf of [5200, 6950]) {
        const b = ctx.createOscillator(), bg = ctx.createGain();
        b.type = 'sine'; b.frequency.setValueAtTime(bf, t);
        bg.gain.setValueAtTime(vel * 0.045, t); bg.gain.exponentialRampToValueAtTime(0.0005, t + dur);
        b.connect(bg).connect(dry); b.start(t); b.stop(t + dur + 0.02);
      }
      return;
    }
    if (kit === 'acoustic') {
      noiseBurst(ctx, assets, dry, t, open ? 0.11 : 0.045, { pink: true, type: 'highpass', f: 5200, g: vel * (open ? 0.17 : 0.1) });
      return;
    }
    noiseBurst(ctx, assets, dry, t, open ? 0.17 : 0.038, {
      type: 'highpass',
      f: kit === 'chip' ? 6800 : 8200,
      q: 1.2,
      g: vel * (open ? 0.18 : 0.11),
    });
    return;
  }

  if (piece === 't') {
    // Tom fill hit
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = kit === 'chip' ? 'triangle' : 'sine';
    const base = 140 + vel * 120;
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 0.48, t + 0.14);
    g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(dry);
    if (wet) { const wg = ctx.createGain(); wg.gain.value = 0.25; g.connect(wg).connect(wet); }
    o.start(t); o.stop(t + 0.18);
    return;
  }

  if (piece === 'x') {
    // Universe signature accent percussion!
    if (kit === 'rock') {
      // Metallic workshop clank / anvil
      for (const mult of [1, 1.47, 2.31]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(740 * mult, t);
        g.gain.setValueAtTime(vel * 0.055, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.11);
        o.connect(g).connect(dry); o.start(t); o.stop(t + 0.12);
      }
      return;
    }
    if (kit === 'surf' || kit === 'acoustic') {
      // Woodblock / bongo pop
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(kit === 'surf' ? 540 : 680, t);
      o.frequency.exponentialRampToValueAtTime(kit === 'surf' ? 380 : 520, t + 0.055);
      g.gain.setValueAtTime(vel * 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      o.connect(g).connect(dry); o.start(t); o.stop(t + 0.08);
      return;
    }
    if (kit === 'space' || kit === 'chip') {
      // Laser / synth zap accent
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(1400, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.08);
      g.gain.setValueAtTime(vel * 0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g).connect(dry); o.start(t); o.stop(t + 0.1);
      return;
    }
    // Crisp rimshot / clap accent
    noiseBurst(ctx, assets, dry, t, 0.045, { type: 'bandpass', f: 2400, q: 2.2, g: vel * 0.22 });
  }
}
