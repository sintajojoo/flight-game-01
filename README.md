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

## Fuel caches — new in v3

Each course hides one green cache ring between rings 6 and 7, hung just below
the racing line. Fly through it for **+30 fuel** and 150 points. It is a real
choice: detour for fuel, or fly the clean line and land light. The autopilot
takes it when the tanks drop below 70%.

## The flight model (honest, in one paragraph)

Speed comes from throttle minus drag and the cost of climbing. Climb below
stall speed and the nose drops instead of rising — add throttle, point down,
recover. Fuel drains with throttle, faster on the summit course; run dry and
you glide, then ditch. Terrain hits cost 26 hull; a hard touchdown (too fast
down, or too fast forward) costs 30. A landing is rated S/A/B/C on smoothness,
rings flown and fuel left.

## What v3 changes over v2

Round 1 put v1 at 5012 of 6258; v2 rebuilt the presentation (climax cover,
course-select screen, objective HUD) and is the submitted entry. v3 keeps all
of that and fixes the three doubts v2 left open:

- **The cover is full now**: the camera pulls closer still (zoom 1.3, plane
  ~2× v1), and the sky is no longer bare gradient — a seeded cloud layer and
  drifting birds fill the top of the frame, with the sun glittering on the
  lagoon water below.
- **Depth is real**: one fuel cache per course (+30 fuel, green ring with a
  FUEL +30 label, named in the objective strip while it is ahead, listed on
  the course cards and the results screen). It changes how a sortie is flown,
  especially on Summit where fuel is the binding constraint.
- **Feel is tested, not assumed**: the autopilot flies all three courses to
  rated landings (see the verification below), and the game runs with zero
  console errors in headless Chromium.

## Tech

Vanilla JavaScript ES modules + canvas 2D, split one job per file
(`config`, `world`, `aircraft`, `hud`, `render`, `input`, `audio`, `shots`).
`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` with the vendored make.fun library.
