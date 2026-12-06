# space-game-20261204

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/targazhao/space-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/targazhao/space-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Fly the survey ship **Kestrel** through the Veridian Reach: eight worlds to chart, three of them
uncharted until a scan pulse finds them. Thrust costs fuel, surveying a world fills the hold with
salvage, and the tank runs dry a long way from any station if the route is careless. Survey all
eight worlds — or bring home 1,000 salvage.

- **WASD / Arrows** — thrust (the ship drifts; a burn is a commitment)
- **Click** — set a nav target and let the autopilot fly the course
- **Space** — scan pulse, reveals hidden worlds
- **E** — survey a world in reach
- **P** — pause

Fuel stations refuel, asteroid fields scrape the hull, solar flares drain the tank. A discovery
log on the right records everything found, with mission timestamps. All art is drawn in canvas
code and all sounds are synthesized live with WebAudio — no images, no audio files, no network.

Run it with any static server over `game/` and open `game/index.html`. Screenshots are deterministic: `?shot=start|play|end&seed=1`.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards
