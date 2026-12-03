# Ember Circuit — Sunset Drift Racing

An original top-down circuit racer for the make.fun
`best-racing-game-20261202-2000` bounty. Four cars, three laps around a
desert circuit at sunset: a long main straight, a sweeping eastern side, a
northern S-curve section and a western hairpin.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network requests, no build step.

- **↑ / W** accelerate, **↓ / S** brake and reverse, **← → / A D** steer
- **Enter** start, **R** restart, **P** pause, **M** mute, mouse clicks the
  menu buttons
- Beat Nova, Vex and Juno over 3 laps. The chequered line is the finish:
  cross it after the quarter checkpoints and the lap counts.

## What is in the game

- A closed spline circuit with kerbs on the hard corners, a gantry over the
  start/finish line, desert scenery (cacti, rocks, dunes, tyre stacks)
- Lap counter, position, race / last / best lap times, speedometer in km/h
- Countdown lights, FINAL LAP and FINISH banners, results table
- Three AI rivals on their own lanes with corner braking and a rubber band
  that keeps the field close
- Drift skid marks, off-track dust, barrier scrapes, synthesised engine
  hum, countdown beeps and lap chimes (WebAudio, no audio files)

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `game/index.html` — the page; `game/src/` — one module per job:
  `config` (track and cars), `track` (spline geometry), `rng` (seeded
  random), `input`, `audio`, `physics`, `ai`, `game` (race logic),
  `render`, `shots` (screenshot presets via `?shot=`), `main` (boot/loop)
- `screenshots/` — real renders of the game's own code

Screenshots are taken with a headless Chromium driving the real game:
`?shot=start`, `?shot=race`, `?shot=finish`, `?shot=results`.

## License

MIT — see `LICENSE`.
