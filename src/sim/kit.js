import { TrackBuilder, START_STRAIGHT, turnShift, F_GAP } from './trackBuilder.js';
import { rng } from './rng.js';

/**
 * The construction kit behind the track builder. A track is a list of pieces, `[letter, option, option, ...]`, every option
 * an index into the choices below. That keeps a track small enough to send as a short code, and nothing in a code is ever
 * more than a number from a fixed list. Codes are positions: add choices and pieces, but never reorder them or add an option to an old piece. The way back to the start line is found here, so a track is always a closed lap.
 */
const SIDE = { name: 'Side', of: ['Left', 'Right'] }, SLOPE = { name: 'Height', of: ['Down', 'Flat', 'Up'], start: 1 }, sg = (v) => (v ? 1 : -1);
export const PIECES = {
  S: { name: 'Straight', opts: [{ name: 'Length', of: ['Short', 'Medium', 'Long'], start: 1 }, SLOPE, { name: 'Rails', of: ['On', 'Off'] }], lay: (b, l, h, o) => b.straight([50, 90, 150][l], { rise: (h - 1) * [10, 18, 28][l], open: !!o }) },
  T: { name: 'Turn', opts: [SIDE, { name: 'Angle', of: ['45°', '90°', '135°', '180°', '270°'], start: 1 }, { name: 'Curve', of: ['Tight', 'Normal', 'Wide'], start: 1 }, SLOPE, { name: 'Bank', of: ['Banked', 'Wall ride', 'Overhang'] }], lay: (b, s, a, r, h, w) => b.turn(sg(s) * [45, 90, 135, 180, 270][a], [60, 75, 95][r], { rise: (h - 1) * [8, 14, 18, 22, 28][a], bank: [45, 80, 112][w] }) },
  H: { name: 'Spiral', opts: [SIDE, { name: 'Height', of: ['Down', 'Up'], start: 1 }, { name: 'Curve', of: ['Tight', 'Normal', 'Wide'], start: 1 }], lay: (b, s, h, r) => b.turn(sg(s) * 360, [62, 72, 90][r], { rise: sg(h) * 32 }) },
  O: { name: 'Loop', opts: [{ name: 'Size', of: ['Small', 'Medium', 'Large', 'Giant'], start: 1 }, { ...SIDE, name: 'Exit', start: 1 }], lay: (b, z, s) => b.straight(24).loop([25, 29, 34, 42][z], sg(s) * [20, 20, 20, 24][z]).straight(12) },
  C: { name: 'Corkscrew', opts: [{ ...SIDE, name: 'Roll', start: 1 }], lay: (b, s) => b.cork(200, 12, sg(s)) },
  J: { name: 'Jump', opts: [{ name: 'Length', of: ['Short', 'Medium', 'Long', 'Huge'], start: 1 }, { name: 'Landing', of: ['Lower', 'Level'], start: 1 }], lay: (b, l, d) => b.pad(0).straight(28).jump([56, 78, 104, 134][l], { up: [8, 9, 10, 11][l], dy: d ? 0 : -[10, 16, 22, 30][l], land: [90, 105, 125, 145][l] }) },
  B: { name: 'Hills', opts: [{ name: 'Number', of: ['2', '3', '4'], start: 1 }, { name: 'Size', of: ['Low', 'High'] }], lay: (b, n, h) => b.bumps(n + 2, 64, h ? 7.5 : 5) },
  Z: { name: 'Chicane', opts: [{ ...SIDE, name: 'First' }, { name: 'Bends', of: ['2', '4'] }], lay: (b, s, n) => b.slalom(n ? 4 : 2, sg(s) * 52, 60) },
  P: { name: 'Boost', opts: [{ name: 'Place', of: ['Left', 'Middle', 'Right'], start: 1 }], lay: (b, d) => b.straight(14).pad((d - 1) * 3.4).straight(26) },
  R: { name: 'Barrel roll', opts: [{ ...SIDE, name: 'Roll', start: 1 }, { name: 'Turns', of: ['1', '2', '3'] }], lay: (b, s, n) => b.twist(n + 1, sg(s)) },
  U: { name: 'Upside down', opts: [{ ...SIDE, name: 'Roll', start: 1 }, { name: 'Length', of: ['Short', 'Medium', 'Long'], start: 1 }], lay: (b, s, l) => b.ceiling([40, 100, 190][l], sg(s)) },
  I: { name: 'Half loop', opts: [{ name: 'Way', of: ['Up', 'Down'] }, { ...SIDE, name: 'Roll', start: 1 }], lay: (b, w, s) => b.straight(16).halfLoop(!w, sg(s)).straight(12) },
  V: { name: 'Cliff', opts: [{ name: 'Way', of: ['Down', 'Up'] }, { name: 'Size', of: ['Small', 'Medium', 'Large'] }], lay: (b, w, z) => b.straight(12).cliff((w ? 1 : -1) * [32, 50, 70][z]).straight(16) },
  F: { name: 'Fire jump', opts: [{ name: 'Length', of: ['Short', 'Medium', 'Long'], start: 1 }], lay: (b, l) => b.pad(0).straight(28).jump([56, 78, 104][l], { up: [8, 9, 10][l], land: [90, 105, 125][l], ring: true }) },
  M: { name: 'Gloves', opts: [{ name: 'Number', of: ['2', '3', '4'], start: 1 }, { ...SIDE, name: 'First' }], lay: (b, n, s) => b.gloves(n + 2, sg(s)) },
  N: { name: 'Tunnel', opts: [{ name: 'Shape', of: ['Straight', 'Left', 'Right'] }, { name: 'Length', of: ['Short', 'Long'], start: 1 }], lay: (b, d, l) => b.tunnel(() => { if (d) b.pad(0).turn((d > 1 ? 1 : -1) * [90, 180][l], 85).pad(0).straight(30); else for (let i = 0; i < [2, 4][l]; i++) b.pad(0).straight(46); }) },
  K: { name: 'Plank', opts: [{ name: 'Length', of: ['Short', 'Medium', 'Long'], start: 1 }], lay: (b, l) => b.straight(18).plank([60, 100, 150][l]).straight(18) },
  W: { name: 'Wobble', opts: [{ name: 'Number', of: ['2', '3', '4'], start: 1 }, { ...SIDE, name: 'First' }], lay: (b, n, s) => b.wobble(n + 2, sg(s)) },
};
export const MAX_PIECES = 32, MAX_LENGTH = 7000;
/** A new piece with its usual options; `set` overrides some of them by position. */
export const piece = (k, set = {}) => [k, ...PIECES[k].opts.map((o, i) => set[i] ?? o.start ?? 0)];
/** Turns anything into a valid piece list: unknown pieces are dropped, options are forced into range. */
export const clean = (list) => (Array.isArray(list) ? list : []).filter((p) => Array.isArray(p) && Object.hasOwn(PIECES, p[0])).slice(0, MAX_PIECES).map(([k, ...v]) => [k, ...PIECES[k].opts.map((o, i) => (Number.isInteger(v[i]) && v[i] >= 0 && v[i] < o.of.length ? v[i] : o.start ?? 0))]);

// ---- finding the way back -------------------------------------------------------------------------------------------
const RADII = [75, 62, 95], LEADS = [0, 70, 150, 260], FAR = [420, 640, 900], DA = 0.06, TAU = Math.PI * 2, RAD = Math.PI / 180, tables = new Map();
const slight = (a, r) => Math.abs(a) > 0.01 && Math.abs(a) * r < 33; // too short a bend to bank smoothly
const wrap = (a) => ((a % TAU) + TAU) % TAU, rot = ([x, z], yaw) => [x * Math.cos(yaw) - z * Math.sin(yaw), x * Math.sin(yaw) + z * Math.cos(yaw)];
/** turnShift() from a table: close enough to see where a solution lies, and a few hundred times faster. */
function quick(a, r) {
  if (!tables.has(r)) tables.set(r, Array.from({ length: Math.ceil(TAU / DA) + 2 }, (_, i) => turnShift(i * DA, r)));
  const t = tables.get(r), q = Math.abs(a) / DA, i = Math.floor(q), u = q - i, A = t[i], B = t[i + 1]; return [Math.sign(a) * (A[0] + (B[0] - A[0]) * u), A[1] + (B[1] - A[1]) * u];
}
/** Every turn, straight, turn that leads from the end of the road to the start line, shortest first. */
function waysBack(b, leads = LEADS) {
  const out = [];
  for (const lead of leads) {
    const x0 = b.x - Math.sin(b.yaw) * lead, z0 = b.z + Math.cos(b.yaw) * lead;
    for (const r of RADII) for (const [s1, s2] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const at = (a, move) => {
        const a1 = s1 * a, y1 = b.yaw + a1, a2 = s2 * wrap(-s2 * y1), A = rot(move(a1, r), b.yaw), B = rot(move(a2, r), y1), dx = -x0 - A[0] - B[0], dz = -START_STRAIGHT - z0 - A[1] - B[1], fx = -Math.sin(y1), fz = Math.cos(y1);
        return { a1, a2, cross: dx * fz - dz * fx, L: dx * fx + dz * fz };
      };
      let p = null;
      for (let a = 0; a <= 6.2; a += DA) { const c = at(a, quick); if (p && p.cross * c.cross < 0 && Math.abs(p.a2 - c.a2) < 1 && c.L > 40 && !slight(c.a1, r) && !slight(c.a2, r)) out.push({ lead, r, at, a: a - DA, L: c.L, cost: c.L + lead + r * (Math.abs(c.a1) + Math.abs(c.a2)), a1: c.a1, a2: c.a2 }); p = c; }
    }
  }
  return out.sort((p, q) => p.cost - q.cost);
}
/** The road already points at the start line: straight on is all it takes. The search above looks for crossings and misses it. */
function ahead(b) { const L = -START_STRAIGHT - b.z; return Math.abs(Math.sin(b.yaw)) < 1e-6 && Math.cos(b.yaw) > 0 && Math.abs(b.x) < 0.01 && L > 60 ? { lead: 0, r: RADII[0], a1: 0, a2: 0, L, cost: L } : null; }
/** Pins a rough solution down to where both ends meet. */
function exact(w) {
  let lo = w.a, hi = w.a + DA; const move = (a, r) => turnShift(a, r); let cl = w.at(lo, move).cross; if (cl * w.at(hi, move).cross > 0) { lo -= 0.01; hi += 0.01; cl = w.at(lo, move).cross; if (cl * w.at(hi, move).cross > 0) return null; }
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, c = w.at(m, move).cross; if (cl * c <= 0) hi = m; else { lo = m; cl = c; } }
  const s = w.at((lo + hi) / 2, move); return Math.abs(s.cross) < 0.05 && s.L > 36 ? { ...w, ...s } : null;
}
/** Ways to spend the height on the way back: evenly, late, early, or over a bridge of some height first. */
const HEIGHTS = [['even', 0], ['late', 0], ['early', 0], ['even', 14], ['even', 28]], STEEP = 0.23;
/** The climb of each part of the way back, or null when it would be too steep. `up` is the height to gain in the end. */
function climbs(up, lens, [how, over]) {
  const sum = lens.reduce((a, l) => a + l, 0), n = lens.length; if (Math.abs(up) > sum * STEEP) return null;
  if (over) { // up on the first half of the road, down on the rest
    let k = 0, run = 0; while (k < n - 1 && run + lens[k] / 2 < sum / 2) run += lens[k++]; if (!k) return null;
    if (over + Math.max(0, up) > run * STEEP || Math.abs(up - over) > (sum - run) * STEEP) return null; return lens.map((l, i) => (i < k ? (over * l) / run : ((up - over) * l) / (sum - run)));
  }
  if (how === 'even') return lens.map((l) => (up * l) / sum);
  const out = lens.map(() => 0); let rest = up; for (const i of how === 'late' ? [...lens.keys()].reverse() : lens.keys()) { const q = Math.sign(rest) * Math.min(Math.abs(rest), lens[i] * STEEP); out[i] = q; rest -= q; } return out;
}
/** Lays a way back. Returns false when the heights do not work out, unless it is only `forced` to have something to draw. */
function layWay(b, w, height = HEIGHTS[0], forced = false) {
  const bend = (a) => (Math.abs(a) > 0.01 ? Math.abs(a) * w.r : 0), half = w.L > 220 ? w.L / 2 : 0;
  const parts = [w.lead && [w.lead, (h) => b.straight(w.lead, { rise: h })], bend(w.a1) && [bend(w.a1) * 0.65, (h) => b.turn(w.a1 / RAD, w.r, { rise: h })], ...(half ? [half, half] : [w.L]).map((l, i) => [l, (h) => { if (!i && w.L > 150) b.pad(0); b.straight(l, { rise: h }); }]), bend(w.a2) && [bend(w.a2) * 0.65, (h) => b.turn(w.a2 / RAD, w.r, { rise: h })]].filter(Boolean);
  const lens = parts.map((p) => p[0]), up = climbs(b.y0 - b.y, lens, height) ?? (forced && lens.map((l) => ((b.y0 - b.y) * l) / lens.reduce((q, x) => q + x, 0))); if (!up) return false; parts.forEach((p, i) => p[1](up[i])); b.straight(START_STRAIGHT); return true;
}

// ---- does the road run into itself? ---------------------------------------------------------------------------------
const EVERY = 8, NEAR = 45, WIDE = 30; // look at every 8th raw point, 4 units apart
function thin(pts, from, to, out = []) {
  for (let i = Math.ceil(from / EVERY) * EVERY; i < to; i += EVERY) {
    const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[i + 1 < pts.length ? i : i - 1]; let x = q.x - o.x, y = q.y - o.y, z = q.z - o.z, l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    out.push({ i, x: p.x, y: p.y, z: p.z, tx: x, ty: y, tz: z, nx: p.nx, ny: p.ny, nz: p.nz, rx: y * p.nz - z * p.ny, ry: z * p.nx - x * p.nz, rz: x * p.ny - y * p.nx, hw: p.hw, gap: p.flags & F_GAP });
  }
  return out;
}
/** The straight before the start line is always there: numbered backwards from the line. */
const START = thin(new TrackBuilder().straight(START_STRAIGHT).pts, 0, START_STRAIGHT * 2).map((p) => ({ ...p, i: p.i - START_STRAIGHT * 2, z: p.z - START_STRAIGHT }));
/** Would road `q` cut into the space a car needs above `p`? */
function cuts(p, q) {
  const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
  for (let k = -2; k <= 2; k++) { const e = (k / 2) * (q.hw + 1), x = dx + q.rx * e, y = dy + q.ry * e, z = dz + q.rz * e, n = x * p.nx + y * p.ny + z * p.nz; if (n > -1.6 && n < 8.2 && Math.abs(x * p.tx + y * p.ty + z * p.tz) < 4.2 && Math.abs(x * p.rx + y * p.ry + z * p.rz) < p.hw + 1.2) return true; }
  return false;
}
/** Pairs of raw point numbers where list A meets list B. `n` is the length of the closed lap in points, or 0 while it is open. */
function clashes(A, B, n, most = 1) {
  const out = [], near = NEAR / 0.5;
  for (const p of A) for (const q of B) {
    const d = Math.abs(p.i - q.i); if (d < near || (n && n - d < near) || (A === B && q.i < p.i) || (p.gap && q.gap)) continue;
    const x = p.x - q.x, z = p.z - q.z, y = p.y - q.y; if (x * x + z * z > WIDE * WIDE || y > WIDE || y < -WIDE) continue;
    if (cuts(p, q) || cuts(q, p)) { out.push([p.i, q.i]); if (out.length >= most) return out; }
  }
  return out;
}

/**
 * Lays the pieces and finds the way back. Returns { ok, problem, track, marks, bad }, problem being 'clash', 'back', 'high' or 'long':
 * `marks` says where each piece begins and ends (in units along the lap; the last mark is the way back),
 * `bad` lists the pieces that run into something. `track` is there even when there is a problem, so it can be drawn.
 */
export function assemble(pieces, { quick: fast = false } = {}) {
  const b = new TrackBuilder(), at = []; b.straight(40);
  for (const [k, ...v] of pieces) { const from = b.pts.length; PIECES[k].lay(b, ...v); at.push([from, b.pts.length]); }
  const end = b.pts.length, own = thin(b.pts, 0, end), grid = START.map((p) => ({ ...p, y: b.y0 })), all = [...grid, ...own], self = clashes(all, all, 0, fast ? 1 : 400), hold = { x: b.x, y: b.y, z: b.z, yaw: b.yaw, pads: b.pads.length, features: b.features.length };
  const reset = () => { b.pts.length = end; b.pads.length = hold.pads; b.features.length = hold.features; Object.assign(b, { x: hold.x, y: hold.y, z: hold.z, yaw: hold.yaw }); };
  if (fast && self.length) return { ok: false, problem: 'clash' };
  let done = false, spare = null, tries = 0; const room = MAX_LENGTH - end * 0.5, fits = (l) => l.filter((w) => w.cost + START_STRAIGHT < room), ways = room > 0 ? fits(waysBack(b)) : [], known = new Map();
  const solve = (w) => { if (!known.has(w)) known.set(w, exact(w)); return known.get(w); }, most = fast ? 60 : 160;
  const search = (list, parts) => { for (const [from, to] of parts) for (const h of HEIGHTS) for (const rough of list.slice(from, to)) {
    const w = solve(rough); if (!w) continue; reset(); if (!layWay(b, w, h)) continue; spare ??= [w, h]; if (++tries > most) return false;
    const back = thin(b.pts, end, b.pts.length); if (!clashes(back, own, b.pts.length).length && !clashes(back, back, b.pts.length).length) return true;
  } return false; };
  done = search(ways, [[0, 12], [12, 60]]); const tall = Math.abs(b.y0 - hold.y) > 55;
  if (!done && tall && room > 0) { tries = 0; reset(); done = search(fits(waysBack(b, FAR)), [[0, 40]]); } // from high up it takes a longer run to get down
  if (!done && fast) return { ok: false, problem: 'back' };
  if (!done && room > 0) { reset(); const w = ahead(b); if (w && w.cost + START_STRAIGHT < room) { known.set(w, w); done = search([w], [[0, 1]]); } }
  const high = !done && !spare; if (high) for (const rough of ways) { const w = solve(rough); if (w) { spare = [w, HEIGHTS[0], true]; break; } }
  let problem = self.length ? 'clash' : done ? null : room <= 0 ? 'long' : high && tall ? 'high' : 'back', bad = self.flat(); if (!done && spare) { reset(); layWay(b, ...spare); const back = thin(b.pts, end, b.pts.length); if (!problem || problem === 'back') bad = [...clashes(back, own, b.pts.length, 60), ...clashes(back, back, b.pts.length, 60)].flat(); }
  // everything stands high enough above the floor, however far the road went down
  let low = 1e9; for (const p of b.pts) low = Math.min(low, p.y - Math.sqrt(Math.max(0, 1 - p.ny * p.ny)) * p.hw, p.y + Math.min(0, p.ny) * 7); const lift = Math.max(0, 1.4 - low); if (lift) { for (const p of b.pts) p.y += lift; }
  if (!done && !spare) return { ok: false, problem: problem ?? 'back', track: null, bad: [], marks: [] };
  b.marks = [...at, [end, b.pts.length]]; const track = b.finish();
  return { ok: !problem, problem, track, marks: track.marks, bad: [...new Set(bad.map((i) => { const q = at.findIndex(([f, t]) => i >= f && i < t); return q < 0 ? (i >= end ? at.length : -1) : q; }))].filter((q) => q >= 0) };
}

// ---- help for the builder -------------------------------------------------------------------------------------------
/** Changes as little as it can until the road fits: heights and sizes first, never the kind of piece. Stops after `ms`. */
export function repair(pieces, { seed = 1, ms = 400, clock = () => performance.now() } = {}) {
  const r = rng(seed), end = clock() + ms; let n = 0;
  while (clock() < end) {
    const list = pieces.map((p) => [...p]), count = 1 + Math.floor((n++ / 60) + r() * 2);
    for (let c = 0; c < count; c++) { const p = list[Math.floor(r() * list.length)]; if (!p) break; const o = PIECES[p[0]].opts, i = Math.floor(r() * o.length); if (['Rails', 'Bank', 'Place', 'Roll', 'Turns'].includes(o[i].name) || (o[i].name === 'Side' && r() < 0.7)) continue; p[i + 1] = Math.floor(r() * o[i].of.length); }
    if (assemble(list, { quick: true }).ok) return { pieces: list, tries: n };
  }
  return null;
}
/** A random track that fits. */
export function surprise(seed, { count = 6 + (seed % 5), ms = 600, clock } = {}) {
  const r = rng(seed), bag = 'SSTTTTTTHOOCJJBZPRRUIIVVFFMNNKW', end = (clock ?? (() => performance.now()))() + ms;
  for (let n = 0; n < 4000 && (clock ?? (() => performance.now()))() < end; n++) {
    const list = []; while (list.length < count) { const k = bag[Math.floor(r() * bag.length)]; if (k === list.at(-1)?.[0] && k !== 'T') continue; const p = piece(k); PIECES[k].opts.forEach((o, i) => { if (o.name === 'Rails') return; if (o.name === 'Bank' ? r() < 0.3 : r() < 0.75) p[i + 1] = Math.floor(r() * o.of.length); }); list.push(p); }
    if (assemble(list, { quick: true }).ok) return list;
  }
  return [piece('T', { 1: 3 }), piece('O'), piece('J')];
}
