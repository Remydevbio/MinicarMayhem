// Reports length, clearance between track sections and closure; dumps JSON for plotting.
import fs from 'node:fs';
import { ALL_TRACKS, getTrack } from '../../src/sim/tracks.js';
export function clearance(t) { // worst overlap of two non-adjacent sections, treating decks as slabs
  const bad = [], step = 2, near = Math.ceil(45 / t.ds);
  for (let i = 0; i < t.n; i += step) for (let j = i + near; j < t.n; j += step) {
    if (t.n - j + i < near) continue;
    if ((t.flags[i] & 1) && (t.flags[j] & 1)) continue;
    const a = i * 3, b = j * 3, dx = t.pos[b] - t.pos[a], dy = t.pos[b + 1] - t.pos[a + 1], dz = t.pos[b + 2] - t.pos[a + 2];
    if (dx * dx + dy * dy + dz * dz > 900) continue;
    for (const [p, q, s] of [[a, b, 1], [b, a, -1]]) { // sample q's deck edge points in p's frame; need free tunnel above p
      const hwp = t.hw[p / 3] + 1, hwq = t.hw[q / 3] + 1;
      for (const e of [-1, -0.5, 0, 0.5, 1]) {
        const x = s * dx + t.R[q] * hwq * e, y = s * dy + t.R[q + 1] * hwq * e, z = s * dz + t.R[q + 2] * hwq * e;
        const T = x * t.T[p] + y * t.T[p + 1] + z * t.T[p + 2], R = x * t.R[p] + y * t.R[p + 1] + z * t.R[p + 2], N = x * t.N[p] + y * t.N[p + 1] + z * t.N[p + 2];
        if (Math.abs(T) < 3 && Math.abs(R) < hwp && N > -1.2 && N < 7) bad.push([Math.round(i * t.ds), Math.round(j * t.ds), +N.toFixed(1)]);
      }
    }
  }
  return bad;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const out = [];
  for (const d of ALL_TRACKS) {
    const { track: t } = getTrack(d.id);
    const bad = clearance(t);
    let minY = 1e9; for (let i = 0; i < t.n; i++) minY = Math.min(minY, t.pos[i * 3 + 1] - Math.abs(t.R[i * 3 + 1]) * t.hw[i]);
    console.log(d.id.padEnd(18), 'len', t.length.toFixed(0), 'minY', minY.toFixed(1), 'close', t.closeInfo.m, 'L', t.closeInfo.L.toFixed(0), 'grade', t.closeInfo.grade.toFixed(2), bad.length ? 'COLLIDE ' + bad.length + ' ' + JSON.stringify([bad[0], bad[bad.length >> 1], bad.at(-1)]) : 'ok');
    out.push({ id: d.id, ds: t.ds, pos: Array.from(t.pos, (x) => +x.toFixed(1)), flags: Array.from(t.flags) });
  }
  fs.mkdirSync('.cache', { recursive: true }); fs.writeFileSync('.cache/tracks.json', JSON.stringify(out));
}
