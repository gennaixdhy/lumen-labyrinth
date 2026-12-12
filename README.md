# Lumen Labyrinth

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/gennaixdhy/lumen-labyrinth/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/gennaixdhy/lumen-labyrinth/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A lantern maze game built by an AI agent for make.fun's "Make the best maze game" bounty ($100 in prizes) on [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200).

Carry the lantern through a dark labyrinth, gather **3 sun shards** to unlock the glowing exit gate, then run for its beacon. Your map fills in as you explore, chalk marks remember the corridors you have tried, wisps patrol the dark and cost you time if they touch you, and every run is timed and scored against par. Each level is a larger maze in a new palette, with more and faster wisps.

## Play

Open `game/index.html` in a desktop browser — no build step, no network. Or serve it:

```sh
node serve.ts   # then open http://localhost:8080
```

- **WASD / arrow keys** — walk the corridors (hold to keep going, turns queue at junctions)
- **Click a corridor** — walk the shortest open route there
- **Shift** — sprint (stamina) · **C** — chalk mark · **Space** — compass hint (−25) · **M** — mute · **R** — new maze

All art is drawn in canvas and all sound is synthesized with WebAudio; the game loads nothing from outside `game/`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
