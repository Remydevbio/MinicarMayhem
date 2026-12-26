// Writes the reference lap of every track. Medal times are shares of it.
import fs from 'node:fs';
import { ALL_TRACKS } from '../../src/sim/tracks.js';
import { referenceLap } from '../../src/sim/ghost.js';
export const medalRefs = () => Object.fromEntries(ALL_TRACKS.map((t) => [t.id, Math.round(referenceLap(t.id).time * 1000) / 1000]));
if (import.meta.url === `file://${process.argv[1]}`) fs.writeFileSync(new URL('../../src/data/medals.json', import.meta.url), JSON.stringify(medalRefs(), null, 1) + '\n');
