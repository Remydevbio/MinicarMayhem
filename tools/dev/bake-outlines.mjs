// Writes the track outlines the menu draws, so a phone does not have to build every track to show them.
import fs from 'node:fs';
import { ALL_TRACKS, getTrack } from '../../src/sim/tracks.js';
import { outline } from '../../src/ui/hud.js';
export const outlines = () => Object.fromEntries(ALL_TRACKS.map((t) => [t.id, outline(getTrack(t.id).track).d]));
if (import.meta.url === `file://${process.argv[1]}`) fs.writeFileSync(new URL('../../src/data/outlines.json', import.meta.url), JSON.stringify(outlines()));
