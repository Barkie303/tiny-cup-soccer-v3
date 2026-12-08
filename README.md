[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun rank](https://make.fun/badge/best-soccer-game-20261207-1600/Barkie303/tiny-cup-soccer-v3/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun reward](https://make.fun/badge/best-soccer-game-20261207-1600/Barkie303/tiny-cup-soccer-v3/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Tiny Cup: Floodlight Champions

A complete offline browser soccer game where marmots and penguins settle a tiny trophy under night floodlights. Pick your side, survive the Foxes in the quarterfinal and the Owls in the semifinal, then face your rivals in the final — with rain, gusty wind, power-ups, goal replays and penalty shootouts along the way.

## Features

- **Career cup run**: quarterfinal → semifinal → final, with a bracket board between matches, results, next fixture and a cup top-scorers list.
- **Team and difficulty choice**: play as Marmots or Penguins across Amateur, Pro and Legend tiers that change AI speed, keeper reactions and pressing.
- **5v5 role-based AI**: keepers cut the angle and dive, defenders mark and press, midfielders link play, strikers make off-ball runs; trailing sides press harder late.
- **Changing weather**: clear floodlights give way to a rain shower (skidding ball, puddles, splashes), then gusty wind that drifts the ball and bends the corner flags.
- **Power-ups**: Turbo Boots, Power Shot and Stamina Surge spawn on the pitch with HUD timers.
- **Goal replays**: every goal gets a scorer banner, confetti, a team huddle and a slow-motion replay from a recorded position buffer.
- **Live stats**: possession, shots, saves, passes, momentum bar, stamina and per-player scorer names.
- **Penalty shootouts**: level cup ties go to best-of-five spot kicks and sudden death, with a sweeping aim bar and keeper dives.
- **Synthesised audio**: whistle, boot thumps, crowd roar and chimes from WebAudio — no audio files, no network requests, no external assets.
## Controls

- **Move**: WASD or arrow keys
- **Pass**: J (or Space) · **Through pass**: K
- **Shoot**: hold the mouse (or X) to charge, release to shoot — aim with the mouse
- **Sprint**: Shift (drains stamina) · **Switch player**: Q
- **Pause**: P · **Restart match**: R
- **Title screen**: T switches side, 1/2/3 pick difficulty, Enter starts the cup run, F jumps straight to the final
- **Shootouts**: Space/click strikes on the sweeping aim bar; A/S/D pick your keeper's dive

## Run it

```sh
node serve.ts
# open http://localhost:8080/
```

Screenshot scenes: `?shot=start`, `?shot=play`, `?shot=shootout`, `?shot=end` (add `&seed=7` for a fixed seed).

Hand-in check:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell and canvas
- `game/src/main-stage.js` — input, screen flow, screenshot staging
- `game/src/engine-room.js` — match simulation, AI, power-ups, replays, shootouts
- `game/src/canvas-painter.js` — stadium, mascots, trophy, HUD and end screens
- `game/src/teams-and-career.js` — squads, difficulty tiers, career ladder
- `game/src/dice-and-weather.js` — seeded randomness and the weather deck
- `game/src/whistle-audio.js` — WebAudio sound synthesis
- `vendor/makefun-game.ts` — vendored make.fun dossier library
- `main.ts` — dossier hand-in · `serve.ts` — local static server
- `screenshots/` — the four entry renders (cover first)

## License

MIT — see `LICENSE`.
