# Architecture

## Simulation

`Race` (`src/sim/race.js`) takes `{ trackId, seed, laps, entrants }` and advances with `step()` at `TICK` (1/120 s). Each entrant is `local`, `ai` or `remote`; all are driven by the same input struct `{ steer, throttle, brake, drift, boost }` in `race.inputs[slot]`. The same seed and inputs give bit-identical results on the same engine (tested).

Cars on the deck live in track coordinates (`s` along, `d` across, `psi` heading), so loops and wall rides need no collision meshes. In the air a car is a ballistic body matched against the ribbon until it lands.

## Adding a track

Append to `TRACKS` (circuits) or `STUNTS` (stunt tracks) in `src/sim/tracks.js` using the builder pieces: `straight, right, left, loop, cork, jump, bumps, pad, width, slalom, drop, close`, and for stunts `twist, cliff, ceiling, halfLoop, gloves, tunnel, wobble, plank`. The two groups open on their own (`unlockedCount`), so a new track never shifts what a save has already opened. The place in `TRACKS` sets the rivals; a stunt track names a `tier` instead. Cups and the daily race use the circuits only. `close()` solves the way back to the start line. Then:

```sh
node tools/dev/check-tracks.mjs   # reports decks that overlap
node tools/dev/sim-all.mjs        # AI pace and crash spots
npm run bake                      # outlines for the track menu
npm test
```

Finding a layout that closes without collisions by hand is slow. Write a sketch in `tools/dev/layouts.txt` with `~` before the numbers that may bend and run `node tools/dev/find-layouts.mjs 40 <id>`; it also races each candidate and prints the best to `.cache/layouts.json`. Full-width decks need loops shifted by 20 or more.

## Track builder

A home-made track is data: `{ id, name, theme, laps, pieces }`, each piece a letter and a few option numbers.

- `src/sim/kit.js` has the pieces (`PIECES`), and `assemble(pieces)` turns them into a normal `Track`. It lays the pieces with the same `TrackBuilder` as the built-in tracks, checks that no deck cuts into the space above another, and looks for a way back: turn, straight, turn, tried with several radii, detours and height profiles, including a bridge. It returns the problem and the pieces involved when something does not fit. `repair` and `surprise` search for pieces that do. To add a piece, add it to `PIECES`; its options appear in the builder by themselves. Never reorder pieces' options or `THEMES`, and never give an old piece another option: share codes store their positions. More choices at the end of an option and new pieces are fine; `tests/parts.test.mjs` holds a few old codes to the exact road they made. Tall tracks get a longer run home (`FAR`), and only when the usual ways fail, for the same reason.
- `src/data/own.js` makes names safe and reads and writes share codes. Everything that comes from a code or from storage goes through `cleanOwn`.
- `shelfFile` and `decodeAll` (same file) write and read a text with all tracks: plain share codes with a readable line above each, so any code in any text works. `save.addOwn` skips tracks that are there already. `src/ui/files.js` saves the file, by a normal download or, inside a claude.ai artifact, through its `downloads` capability.
- `src/game/own.js` registers a track (`addTrack`) under its `own-<n>` id just before a race, so `Race`, ghosts and the room moments need no special case. A server for online races can do the same with a code.
- `src/ui/builder.js` holds the screens, `src/render/trackModel.js` the toy on the table.
- `save.keepOwn` drops lap times and ghost when the pieces change. `save.ownResult` pays by distance and never more than the easiest built-in track; medals on own tracks pay nothing.

### Stunt parts

- Shapes that leave the ground plane (`twist`, `ceiling`, `halfLoop`, `cliff`) share `TrackBuilder._space`: a bend in the vertical plane plus a turn around the road's own centre line. They are `F_STICKY`, so cars hold on at any speed.
- `F_BUILT` marks road with a tunnel or a machine on it; gates and room moments stay away from it.
- `src/sim/machines.js` moves the boxing gloves and checks the rings of fire. Everything follows from the race clock, so there is no state to store or send, and it also runs in time trials. `race.hazards` is what drivers avoid: room moments and machines together.
- `src/render/trackParts.js` draws tunnels, rings and gloves, in races and on the builder's table.

## Cups and bosses

`src/data/cups.js` lists the cups, the field of each race and the points; it knows nothing about screens or storage. `PACE` sets how fast each boss drives, and a test checks that every boss can be beaten by a good driver and not by a slow one. The running cup is `save.cup`, what was won is `save.cups`, and `save.cupResult` banks a race. A chassis with `prize: '<cup id>'` in `src/data/garage.js` is never for sale and never driven by ordinary rivals.

## Daily race

`src/sim/daily.js` turns a calendar day (`2027-01-31`) into track, twist and field, without a server. Twists that change the rules are the `twist` option of `Race`; `dark` is only a look (`dim` and `_headlights` in `src/game/raceView.js`). `?day=2027-01-31` in the address shows another day.

## Ghosts and medals

`src/sim/ghost.js`: `Recorder` keeps the fastest lap of one entrant as positions (20 a second, about 10 kB of text), `Ghost` plays it back and tells the gap at any distance. Positions instead of inputs, because browsers may differ in the last bit of `Math.sin`. The best lap of every race and time trial is stored per track under `minicar-ghost-<track>`. Medal ghosts are the reference lap (`referenceLap`, a tidy computer lap in a stock Comet) stretched to the medal time. `src/data/medals.json` holds those lap times; a test fails when they are out of date.

## Room moments

`src/sim/live.js` holds them: `MOMENTS` maps a world to a kind (`roll`, `drop`, `swipe`, `cross`), `findSpots` picks calm straights, and `Live.step` places the dangers in track coordinates and applies hits. They are part of the simulation and of the snapshot, so all peers see the same thing. `src/render/live.js` only draws `race.live`. Rules the tests hold on to: nothing on lap one, everything on the last lap, a warning first, more than 3.4 units of free road at any time, no crash from a hit. `new Race({ live: false })` switches them off, which the golden lap times rely on.

A new world needs one line in `MOMENTS`, a model in `tools/blender/live.py`, a call in `src/audio/audio.js` under the same name and a word in `HIT` (`src/game/raceView.js`).

## Sound

`src/audio/music.js` says which notes a song plays, `synth.js` how an instrument sounds, `sfx.js` holds motors and effects, `audio.js` the mixer. `bank.js` draws every note of a song once, in the background, before the race starts; playing it is then a single buffer source. Do not build music live from oscillators: a phone's audio thread cannot keep up and crackles. `tests/ui/sound.test.mjs` limits the number of nodes built per second.

## Keeping it smooth

A 120 Hz phone has 8 ms for a picture, and it slows down by a third once it is warm.

- `src/render/pace.js` watches how evenly pictures arrive and picks the resolution of the 3D picture (`SCALES`); effects and display stay sharp. It backs off when a try to go up fails, and gives the pixels back when fewer of them did not help.
- `Engine.warm()` builds every shader behind the loading screen, also those of hidden things. Anything that first appears during a race must be in the scene by then, with the same material and the same `receiveShadow`; otherwise the phone freezes for a moment.
- `Toys` (`src/render/world.js`) keeps one draw per kind of toy and puts only those in it that are in view or near enough to throw a shadow into it.
- `buildCar(look, { far: true })` adds a light car in one piece. It throws the shadow (layer `SHADE`, seen only by the sun) and replaces a rival far away.
- `engine.coat` is off on touch screens: no second layer of shine on road and toys.
- `tests/ui/smooth.test.mjs` limits draws and triangles per picture and fails when a shader is built while driving.

## Installed game, phones and progress codes

- `src/ui/device.js` is the only place that asks what the browser can do: full screen, install, installed already, iPhone or not, shown inside another page.
- `public/sw.js` keeps files for a start without a connection. The network comes first for everything except files with a hash in their name, so an old version is never played while there is a connection. The page tells it which files it uses; scripts of older versions are dropped then. It is registered in builds only, not in `npm run dev`.
- `src/data/progress.js` packs a save into one line (`MMP1.<data>.<check>`) and checks everything that comes in against what the game knows. A new field in the save has to be added to `cleanProgress`, or it does not travel. `src/ui/carry.js` has the screens.
- The engine takes its size from the canvas, not from the window: iOS reports old window sizes for a moment when the phone turns.
- `tests/ui/ios.test.mjs` opens every screen in five iPhone sizes and lists what is cut off, covered or too small for a thumb (`tests/ui/fit.mjs`). A new screen belongs in its list. This is Chrome dressed up as an iPhone, so look at big changes on a real one, too.

## Adding a car or part

Cars and parts are functions in `tools/blender/cars.py`; running it writes one GLB per car, `parts.glb`, a light set for rivals (`cars_lite.glb`) and the mounting points in `src/data/carSpecs.json`. Then add a line with a price in `src/data/garage.js`. `tests/shop.test.mjs` fails if a model is missing. The full model of a car is only downloaded when that car is shown. `blender -b -P tools/blender/cars.py -- out.png pepper razor [-b]` renders the named cars from the front (or back) into `.cache/` without exporting. Names and shapes follow a type and an era, never a real make. Keep the list in `garage.js` sorted by price: rivals pick from a window that moves down it.

## Tuning and rivals

`UPGRADE_COST` in `src/data/garage.js` holds the price of each step and with that the number of steps; `STEP` is what one is worth. `rivalLevel(track, mine)` in `src/sim/roster.js` says how far the field is tuned: about as far as a player who has come this way, plus half of what the player is ahead. Cups, bosses and the daily race use the same rule. After a change to prices, cars or pace, run `node tools/dev/balance.mjs`: it plays the race list with a player who earns and spends like most, and prints the gap to the third place. Saves and progress codes carry `steps`; without it they come from the time of three big steps and are converted once.

## Steering by touch

`src/input/stick.js` is the stick without any page around it: it is born under the thumb, steers more the further the thumb goes, and comes along past its end. `src/input/pair.js` is the other choice, two buttons in one zone, with the split where a thick thumb expects it. Both answer to `down`, `move`, `up` and `value`; `input.steerWith('stick' | 'buttons')` swaps them, from the setting `steer`.

## Split screen

Two `local` entrants make a split screen; the simulation needs no special case.

- `RaceView.seats` has one entry per person: slot, device, camera, display, ghost recorder. Code about "the player" goes through `seatOf(slot)`, `near(point)` or a loop over the seats. An entrant's `seat` decides the side, not the place on the grid.
- `Engine.use(scene, camera, halves)` draws both halves in passes of their own and puts them through one chain of effects. `RaceView._look(seat)` runs right before each half: it moves the sunlight's shadow along and hides what only that person should not see. Particles, speed lines and the marker over the other car face one camera, so they live on that half's layer.
- `Input.read(input, device)` reads one device: `left`, `right`, `keys` or `pad<index>`. Without a device it merges everything, as before. `KEYS` says why some keys are never used.
- `src/ui/duo.js` has the lobby and the results, `src/data/duo.js` the second car and the grid.

## Multiplayer plan

Already in place:

- simulation free of rendering, runnable in Node as an authoritative host
- seeded coins, scenery and AI, so a start message is enough to build the same race everywhere
- `Race.snapshot()` / `applySnapshot()` (about 32 floats per car) and 5-byte input packets (`src/net/protocol.js`)
- a `Transport` interface with a loopback implementation; `RaceView` accepts a transport and `remote` entrants
- several people in one race, with results for each (split screen)

Still to do:

1. A WebSocket relay or WebRTC data-channel transport, with a room code lobby.
2. In `RaceView.frame`: send local input every `INPUT_EVERY` ticks, apply remote input, and on host snapshots rewind and replay local input (the state is small enough to keep a one-second history).
3. Smooth corrections for remote cars; the previous/current pose blend in `_sync` is the place.
4. `Math.sin` and friends may differ in the last bit between browsers, so treat the host snapshot as the truth rather than relying on lockstep.
