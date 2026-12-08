# lantern-cup-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/imologi-creator/lantern-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/imologi-creator/lantern-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Lantern Cup is a five-a-side night soccer match in the browser: the amber Lanterns against the teal Tide, two minutes on the clock, first whistle at 0:00 decides it. Pass, press, sprint on stamina, shoot with lift, and watch the crowd rise when the ball crosses the line.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080. No build step, no network request: every file the game loads sits under `game/`.

## Play it

- **WASD / arrows** — move (the ring marks the player you control)
- **SPACE** — pass to the best-placed teammate
- **X / ENTER / click** — shoot toward the goal (or toward the click)
- **SHIFT** — sprint, draining the stamina bar under your player
- **P** — pause · **ENTER** — kick off / play again

## How it is built

- `game/src/config.js` — every tuning number, colour and label
- `game/src/world.js` — players, ball, passing, shooting, stamina, both teams' AI, goals and the clock
- `game/src/render.js` — pitch, crowd, kits, ball, scoreboard and screens
- `game/src/input.js` — keyboard and mouse, plus the autopilot that stages screenshots
- `game/src/shots.js` — the `?shot=start|play|goal|end` scenes, played forward from the real rules
- `game/src/audio.js` — kick, whistle and goal cheer, synthesised with WebAudio
- `game/src/random.js` — the seeded random source behind every match
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?ref=imologi-creator&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
