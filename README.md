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

## What v2 changes over v1

Round 1 put v1 at 5012 of 6258 — the game played, but the cover did not sell
it: half-empty sky, a small plane, no visible objective, a clipped throttle
bar. v2 rebuilds the presentation from the champions' playbook (one dense
frame that tells the whole game) and fixes the flight model where the
autopilot proved it:

- **Cover is the Canyon climax**: the last ring just flown, the lagoon ahead
  with buoys and windsock, camera pulled closer, objective strip and control
  legend in frame. The canyon now opens onto the lagoon (its walls taper
  down over the last stretch) so the ending reads as a shoreline, not a wall.
- **Title screen is the course select**: three cards with the numbers inside
  the frame (rings, wind, fuel multiplier, ceiling) plus the totals line.
- **A permanent objective panel in the HUD**: the mission and the next ring
  (with distance) are always visible, on every frame of play.
- **Throttle bar fixed**: it now sits with the fuel/hull bars, off the frame
  edge, with outlined labels that read on any fill.
- **Autopilot fixed (real bugs)**: it used to chase a missed ring backwards
  for the rest of the course — it now chases the next ring ahead; the flare
  bleeds speed before diving so touchdowns can be silk. Autopilot now lands
  Canyon S (12/12), Coast A (11/12), Summit S (12/12).
- **Four screenshots**: cover (Canyon climax), course select, Canyon S
  landing, Coast mid-flight.

## Tech

Vanilla JavaScript ES modules + canvas 2D, split one job per file
(`config`, `world`, `aircraft`, `hud`, `render`, `input`, `audio`, `shots`).
`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `dossier.json` with the vendored make.fun library.
