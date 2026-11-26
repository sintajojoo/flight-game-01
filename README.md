# Golden Hour Mail — seaplane airmail

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/sintajojoo/flight-game-01/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/sintajojoo/flight-game-01/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

A golden-hour seaplane mail run. Fly a floatplane through twelve golden rings
across one of three courses, watch your fuel and your hull, then put her down
gently in the lagoon — landings are rated.

## How to play

Open `game/index.html` in a desktop browser (keyboard + mouse, offline, no
install). Pick a course on the title screen, read the briefing, take off.

| Control | Action |
|---|---|
| W / ↑ | Climb (pitch up) |
| S / ↓ | Dive (pitch down) |
| A / ← | Throttle down |
| D / → | Throttle up |
| 1 / 2 / 3 | Pick a course on the title screen |
| Space / Enter | Take off / confirm |
| P / Esc | Pause |
| R | Fly the same course again |
| T | Back to the title screen |
| M | Mute |
| Mouse | Click a course card, or click to take off / resume |

## The three courses

- **Canyon Run** — twelve low rings through a narrow red-rock canyon. Fly low
  and slow; the walls punish a careless wing.
- **Coast Mail** — island hops down the coast in a crosswind. The sea breeze
  pushes you sideways through every ring.
- **Summit Post** — thin air over the high peaks to a mountain lake. Fuel burns
  35% faster up there, so fly clean and fast.

## The flight model (honest, in one paragraph)

Speed comes from throttle minus drag and the cost of climbing. Climb below
stall speed and the nose drops instead of rising — add throttle, point down,
recover. Fuel drains with throttle, faster on the summit course; run dry and
you glide, then ditch. Terrain hits cost 26 hull; a hard touchdown (too fast
down, or too fast forward) costs 30. A landing is rated S/A/B/C on smoothness,
rings flown and fuel left.

## What v1 is — and is not

v1 is a complete, playable game: three courses, rings, fuel/hull stakes, rated
landings, WebAudio engine hum and ring chimes, and three real rendered
screenshots. It is 2D canvas, deliberately — no engine, no network, no assets
to download. What it does not yet have: more than three courses, a wind sock
that changes with the weather, or a career mode with persistent mail routes.
Those are v2 work, after round 1 tells us where the game stands.

## Tech

Vanilla JavaScript ES modules + canvas 2D, split one job per file
(`config`, `world`, `aircraft`, `hud`, `render`, `input`, `audio`, `shots`).
`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` with the vendored make.fun library.
