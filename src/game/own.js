import { assemble } from '../sim/kit.js';
import { addTrack, TRACKS } from '../sim/tracks.js';
import { referenceLap } from '../sim/ghost.js';
import { save } from '../save.js';

/** Gets a home-made track ready to be raced under its id. Rivals drive at the level the player has reached. Returns false when the road does not fit. */
export function readyOwn(id) {
  const t = save.own.find((q) => q.id === id), a = t && assemble(t.pieces); if (!a?.ok) return false;
  addTrack({ id, name: t.name, theme: t.theme, laps: t.laps, ai: TRACKS[save.unlocked - 1].ai, stars: 1, blurb: '', own: true }, a.track);
  if (!t.ref) { t.ref = Math.round(referenceLap(id).time * 1000) / 1000; save.write(); }
  return true;
}
