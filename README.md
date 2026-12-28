# Minicar Mayhem

A 3D toy-car racer for the browser: customisable die-cast cars on plastic track with loops, corkscrews, wall rides, 45° banks and jumps over the track itself. Built with three.js (WebGPU, falling back to WebGL 2 by itself).

**Play it:** https://remydevbio.github.io/MinicarMayhem/

## Run

```sh
npm install
npm run dev          # http://localhost:5173
npm run dev:phone    # HTTPS on the local network, open the printed address on a phone
npm run build        # static site in dist/, host it anywhere
npm test             # simulation, track, shop and golden tests, about 5 seconds
npm run test:ui      # plays the built game in a real browser, about a minute
npm run check        # both; run it before every commit
node tools/dev/icons.mjs   # redraw the app icons from public/icon.svg (needs CHROME=<browser>)
npm run bake         # redraw the menu outlines and reset the medal times after changing a track
```

Browsers only offer WebGPU on secure origins. On a phone use `dev:phone` (accept the self-signed certificate) or any HTTPS host. Over plain HTTP the game still runs, on WebGL 2.

## Install it

The game can be installed and then opens without browser bars, starts without a connection (with everything that has been played before) and always takes the newest version when there is one.

- **iPhone and iPad:** Share > Add to Home Screen, then open "Minicar" from the Home Screen. iPhones do not let web pages fill the screen, so this is the only way to a full screen there; the "Full screen" button shows these steps.
- **Android and PC:** Settings > Install the game, or the browser's own install button.
- **Taking your progress along:** on an iPhone the installed game has a store of its own and starts empty. Settings > Progress > "Copy or paste" copies everything as one code to paste in the other place. It works between any two devices and asks before it replaces anything. Ghosts and settings stay behind.
- **Known iOS 27 fault:** an app opened while the phone lies on its side can come up a strip too short ([WebKit bug 336512](https://bugs.webkit.org/show_bug.cgi?id=336512)). Turning the phone upright and back fixes it until the next start; the game says so when it happens.

## Publish

Every push to `main` runs the unit tests, builds the game and puts it on GitHub Pages (`.github/workflows/pages.yml`). This needs one setting, once: in the repository, Settings > Pages > Source: "GitHub Actions". To publish again without a push, use "Run workflow" on the Actions tab.

## Controls

| | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Steer | Arrows / WASD | Left stick | Stick under the left thumb, or two buttons (Settings and pause menu), or tilt (Settings) |
| Throttle | Up / W | RT or A | Automatic |
| Brake | Down / S | LT | Brake |
| Drift, barrel roll in the air | Space | X or RB | Drift |
| Boost | Shift | B or LB | Boost |
| Look back | B | R3 | |
| Camera / reset car | C / R | Y / Select | |
| Pause | Esc | Start | II |

Two on one keyboard: player 1 has W A S D, Space (drift), Left Shift (boost), C and R; player 2 the arrows, `/` (drift), Enter (boost), O and L.

Drifting, air time, rolls, slipstreaming and coins fill the boost bar.

- **Perfect start:** press boost exactly on GO. Too early and the chance is gone.
- **Chains:** drifts, finished rolls, clean landings and near misses within three seconds of each other form a chain that pays more the longer it gets. A hard hit, a crash or landing upside down breaks it.
- **Rooms that come alive:** a cat swipes at the road, a toaster fires, balls, tyres and snowballs roll in, crabs and invaders cross, fireballs and meteors land. The first lap is calm, the last one has it all, and in the volcano the lava rises. There is always a warning and always a free side; a hit costs speed and your chain, never the race.
- **Knocks:** spoilers, toppers and bumpers pop off in hard hits, and wheels too when you leave the track. They click back on by themselves and cost nothing.

## Progression

Thirty circuits in nine worlds, three open at the start. Each new track you finish in the top 3 opens the next one.

**Stunt tracks:** six more under the "Stunts" tab, each with barrel rolls, cliffs and rings of fire: Barrel of Fun, Ring Leader, Cliffhanger, Topsy Turvy, Knockout Alley and Inferno Drop. The first is open from the start and they open one after another, whatever you have reached on the circuits. Coins, lap medals and ghosts work as usual; cups and the daily race stay on the circuits.

Coins come from pickups, clean drifts (longer and more sideways pays more, hitting the rail forfeits it), prize money and a bonus for the first win on a track. They buy 21 of the 30 cars (three are yours from the start, six are cup prizes): from the hot hatch, open roadster, pickup, rally saloon and fast estate to the grand tourer, wedge supercar and electric hypercar, exposed engines, spoilers, exhausts, bumpers, wheels, toppers, finishes, decals and tuning: motor, gears, tyres and turbo, ten steps each, every step dearer than the last. Tuning everything to the top takes about as long as the whole race list. Parts and tuning fit every car. Rivals tune their cars as the game goes on, and follow half way when you are far ahead. Anything can be tried on before buying. Prices and payouts are in `src/data/garage.js`. Progress is stored in the browser. To start over, use Settings, Progress, Reset: it asks twice, offers a copy first, and keeps your sound, graphics and control settings.

**My tracks:** build your own track from 19 parts on two tabs. Road: straights, turns, spirals, hills, chicanes, boost pads, glass boost tunnels, a narrow plank without rails and a road that wobbles from side to side. Stunts: loops, corkscrews, barrel rolls in place (up to three turns), an upside-down road, half loops that send you back the way you came, cliffs, jumps, jumps through a ring of fire and boxing gloves that punch across the road. The road back to the start is always built for you. If the road runs into itself, the pieces in the way turn red and "Fix it" finds a version that fits. Pick a world and the number of laps, then race seven rivals or your own ghost. Every track has a short code to send to a friend, who pastes it under "Enter a code" (or opens the game with `?code=...`). "Surprise me" makes a random one. "Save or load" puts the whole shelf in one text file, as a backup or to take it to another device; loading adds tracks and never replaces any. Lap times and ghosts stay behind.

**2 players:** split screen on a PC, laptop or TV, on any open track, stunt track or track of your own, with six rivals or just the two of you. Play on one keyboard, with keyboard and gamepad, or with two gamepads. Both use the cars of the same garage and all coins go there; the better result of the two opens tracks and wins the prize money. Whoever loses starts ahead in the next race. Phones stay single player, their screens are too small for two.

**Cups:** six cups of four races each, points for every place. Finish in the top 3 and the boss challenges you one on one; win and the boss's car is yours. Boss cars (a toaster, a sleigh, a shark, a flying saucer, a pixel car and a dragon) cannot be bought. Beating a boss opens the next cup.

**Daily race:** one race a day with a twist (coin rush, endless boost, loaner cars, lights out, wild room), the same for everybody and open even on tracks you have not reached. The first podium of the day pays 120 coins, 20 more for each day in a row up to 220. Rivals are as fast as your progress so far.

**Time trial:** switch on the track screen. Three flying laps alone, with your own best lap and the next medal driving along as ghosts and the gap to both on screen. Bronze, silver and gold laps pay 20, 40 and 80 coins once per track; laps set in races count too.

## Tests

- `tests/golden.json` holds facts that must not change by accident: lap times, track shapes, rivals, handling, prices, prizes. After a deliberate change run `npm run golden` and review the diff.
- `tests/tracks-*.test.mjs` races every car on every track. `tests/shop.test.mjs` covers buying, prizes and old saves.
- `tests/ui/` builds the game and plays it with real keys, touches and a mocked gamepad. It needs `CHROME=<path to Chrome or Chromium>` and is skipped without it.

Each feature is developed on its own `feature/...` branch, brings its own tests, and is merged into `dev` once `npm run check` passes.

## Layout

- `src/sim/`: the race itself. No three.js, no DOM, fixed 120 Hz tick, deterministic
- `src/render/`: track mesh, worlds, cars, effects, camera, post-processing
- `src/game/`: `raceView.js` presents a race, `showroom.js` is the menu backdrop
- `src/net/protocol.js`: transport interface and packet formats for multiplayer
- `src/data/`: cars, parts, themes
- `tools/blender/`: scripts that generate every model (`blender -b -P tools/blender/cars.py`)
- `tools/dev/`: track checker, layout search, AI-only races, income measurement, thumb-sized touch test, headless screenshots

See `docs/ARCHITECTURE.md` for adding tracks and for the multiplayer plan.

## Credits

HDRIs and textures: [Poly Haven](https://polyhaven.com) (CC0): empty_play_room, suburban_garden, wooden_lounge, umhlanga_sunrise, neon_photostudio, laminate_floor_02, leafy_grass, marble_01, coast_sand_01, rubber_tiles, moon_01. Fonts: Bowlby One, Barlow Condensed (OFL). Models are generated by the scripts in this repository; sound and music are synthesised in the browser.
