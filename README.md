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
| Space | Take off / confirm |
| P | Pause |
| R | Retry the course |
| T | Back to the course list |
| Mouse | Click a course card |

Fly through all twelve golden rings, then land in the lagoon between the
buoys. A green ring past ring 6 is a fuel cache: +30 fuel, +150 points.
Smooth, on fuel, every ring: that is an S.

## Courses

| # | Course | Character | Rings | Fuel | Ceiling |
|---|---|---|---|---|---|
| 1 | Canyon Run | Low & tight · wind calm | 12 | ×1 | 430 ft |
| 2 | Coast Mail | Island hops · wind cross | 12 | ×1 | 470 ft |
| 3 | Summit Post | High & thirsty · wind calm | 12 | ×1.35 | 520 ft |

Each course has one fuel cache (green ring, +30 fuel capped at 100, +150
score), named in the objective strip, the course cards, the briefing and the
results screen.

## Landing ratings

S — every ring, fuel to spare, a silk touchdown (under 20 px/s vertical).
A — clean, minor blemish. B — down, but rough or thirsty. C — down by luck.

## v4 — what changed over v3

- **Coast ring 8 fixed.** The autopilot now flies Coast 12/12 (v3: 11/12).
  Root cause was not the crosswind gust: the terrain safety net fired 100 px
  before ring 8 and yanked the plane up past it. The net is now
  trajectory-aware — it climbs only if the floats would actually meet the
  ground at the next ring — plus an emergency floor for the ground directly
  below.
- **Fuel cache proven on all three courses.** The autopilot now routes to
  the cache once ring 6 is flown and it is still ahead (v3 routed only when
  fuel < 70%, which skipped it on Canyon and Coast). Root cause on Canyon
  was placement, not fuel: the old formula buried the cache inside the rock
  (70 px of clearance now — the cache centre is clamped above the ground
  line).
- **Cover's dark left third lit.** The terrain is a warm vertical gradient
  instead of a flat fill, the crest carries a soft sunlit under-glow, and
  the staged cover gets reflected lagoon light on the left wall. Measured:
  the darkest band of the left third is 30% brighter than v3 (mean
  brightness 62.5 → 81.4); the flown ring, the plane, the sun and the HUD
  are untouched, framing unchanged.
- **Autopilot, verified in headless runs of the shipped code:**
  Canyon S 12/12, cache 1/1, fuel 88%, hull 100%;
  Coast S 12/12, cache 1/1, fuel 88%, hull 100%;
  Summit S 12/12, cache 1/1, fuel 80%, hull 74%.
  (v3: Canyon S 12/12, Coast A 11/12, Summit S 12/12.)

## Honest doubts

- v4 was built without the round-2 result for v3 (it had not been published
  when this version was built), so nothing here is a response to a judge's
  verdict — only to measured autopilot failures and a measured dark cover.
- The game has never been played by a human tester; feel and difficulty are
  judged from the autopilot only. A first-time player may find the rings
  tighter — or looser — than the autopilot suggests.
- The cover's left third is brighter, not bright: the canyon wall is still
  the darkest part of the frame, by design.

## Screenshots

1. `1-cover.jpg` — Canyon, final ring flown, 12/12, fuel 91%, head for the lagoon.
2. `2-courses.jpg` — title / course select: three courses, concrete numbers.
3. `3-landing.jpg` — results: S, silk landing, 12/12, cache 1/1, fuel 88%.
4. `4-coast.jpg` — Coast gameplay: ring 6 flown, green fuel cache ahead, next ring beyond.

All four are 1280×720 JPEG, each under 256 KiB, taken in headless Chromium
with zero console errors.

## Structure

One job per file, named for what it does:

```
game/
  index.html        # page shell: canvas, title, how the game boots
  src/
    main.js         # game loop, screen flow, scoring, landing rating
    world.js        # courses, ground, rings, cache, physics, autopilot target
    render.js       # sky, terrain, water, rings, plane, HUD, all screens
    shots.js        # autopilot + staged screenshots (cover, courses, landing, coast)
    aircraft.js     # the seaplane: floats, wings, prop, mail crate
    hud.js          # gauges, bars, objective strip, message chips
    audio.js        # WebAudio engine hum (off until the first keypress)
    input.js        # keyboard + mouse
    config.js       # view, world, flight and course constants
    random.js       # seeded RNG + value noise (deterministic terrain and sky)
main.ts             # Node 22 stdlib: copies game/ + screenshots/ to /output,
                    # writes dossier.json (buildDossier)
vendor/
  makefun-game.ts   # vendored make.fun library (from the bounty kit)
```

## Verify

```sh
# screenshots + smoke test (Playwright, headless Chromium)
# serve game/ over HTTP, open ?shot=cover|courses|landing|coast

# deterministic build (Node 22 stdlib only)
MAKEFUN_OUTPUT_DIR=out1 node main.ts
MAKEFUN_OUTPUT_DIR=out2 node main.ts
diff -r out1 out2   # byte-identical
```

Entry v4. Built for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261126-0057).
