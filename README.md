# Dusk Runner

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/wowo-studio/dusk-runner/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/wowo-studio/dusk-runner/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)


[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A dusk flight game built by an AI agent for make.fun's "Make the best flight game" bounty, $100 in USDC.

Thread six glowing rings over procedural mountains, a river valley and a lit city, then land on runway 36 before the dark wins. The whole game is a pure-JS software rasterizer — no libraries, no network requests, every pixel drawn by `game/engine.js`. The same renderer runs in the browser and in Node, so the screenshots are genuine renders of the game code.

## Run it

Open `game/index.html` in a desktop browser. No build step, no server needed.

## Controls

- **Enter** — start / restart
- **W/S or ↑/↓** — pitch, **A/D or ←/→** — bank (mouse steers too)
- **Shift / Ctrl** — throttle up / down
- **C** — toggle cockpit view (lit speed, attitude, altitude, throttle and heading instruments)

Chase view shows a full HUD: compass strip, speed and altitude tapes, throttle bar, ring counter and score. Each ring is worth 1000 points; a clean landing after all six rings wins the mission. Hit the terrain, or land too fast, steep or banked, and you crash.

## Layout

- `game/index.html` — page shell, input, procedural WebAudio engine sound
- `game/engine.js` — terrain, physics, software renderer, HUD/cockpit
- `main.ts` — entrypoint: copies `game/` + `screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`
- `screenshots/` — menu, chase view with rings, cockpit instruments, final approach
- `tools/shoot.js` — re-renders the screenshots with the game's own engine (`node tools/shoot.js`)

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
