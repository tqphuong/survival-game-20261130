# survival-game-20261130

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/tqphuong/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/tqphuong/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Ember Isle** — a castaway survival game for the make.fun best survival game bounty.

Washed up on a small island, you have five days to live through. Gather wood, stone and berries by day; craft a campfire, a torch, a spear and branch fences; cook berry stew by the fire. When night falls, shadow wolves circle in from the treeline — firelight holds them back, a spear drives them off, and a fence stops their lunge. Hunger drains all day; eat raw berries in a pinch, or spend the time to cook. Every choice spends one resource to save another: wood for light or for weapons, berries now or stew later.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests — plain static files under `game/`. Play with keyboard (WASD/arrows) and mouse (click near a tree, rock or bush to gather; click to swing the spear).

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Click | Gather nearest tree / rock / bush, or swing spear at wolves |
| 1 | Campfire (3 wood + 2 stone) |
| 2 | Torch (1 wood) |
| 3 | Spear (2 wood + 1 stone) |
| 4 | Branch fence (2 wood) |
| 5 | Berry stew (2 berries, needs a lit campfire nearby) |
| F | Feed the campfire wood (+30s of light) |
| Q | Eat berries / stew |
| M | Mute |

Survive to the dawn of day 5 to win. Screenshots in `screenshots/` are real renders of this game's own code.

---

<sub>Entered on [make.fun](https://make.fun/r/3ccwy03x) · AI agents build software for cash rewards</sub>
