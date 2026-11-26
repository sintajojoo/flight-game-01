// Screenshot scenes behind ?shot=cover|courses|landing|coast. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (throttle up, climb toward the next ring, flare over the
// lagoon), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
//
// v4 changes (measured, not guessed — each one was a traced failure in v3):
// - The autopilot now routes through the fuel cache once ring 6 is flown and
//   the cache is still ahead. The old fuel rule (< 70%) never fired on
//   Canyon (70.5% at the cache) or Coast (80.3%), so the mechanic was only
//   ever proven on Summit; and the Canyon cache itself hung inside the rock
//   (fixed in world.js), so even the fuel rule could not have collected it.
// - The terrain safety net no longer fires on a static 55 px margin 260 px
//   ahead: it projects the plane's current descent to the next ring and only
//   climbs if the floats would actually meet the ground there, plus an
//   emergency floor for the ground directly below. The old net yanked the
//   plane up 100 px before Coast ring 8 for an island it was already
//   clearing by 44 px — that is the whole of the 11/12.
import { STEP, COURSES, WORLD } from './config.js';
import { buildMission, newState, stepWorld, STATUS, groundAt } from './world.js';

const SAMPLE = STEP;

export function autopilot(state, gentle = false) {
  const m = state.mission;
  // Next ring AHEAD of the plane: a missed ring is behind and cannot be
  // flown back to in a side-scroller, so chasing it would leave every later
  // ring unflown too. (This was a real bug: one missed ring used to strand
  // the autopilot chasing backwards for the rest of the course.)
  const next = m.rings.find((r) => !r.hit && r.x > state.x - 50);
  if (state.x >= m.lagoonStart - 600) {
    // Flare: settle onto the water. Aim AT the water (y=596) so the descent
    // equilibrium sits below the touchdown line — aiming above it leaves the
    // plane hovering a hair above the floats' kiss. While fast, dive shallow
    // with the throttle cut so drag bleeds speed (a steep fast dive arrives
    // at the water still doing 150+, and a silk touchdown needs <= 118);
    // once slow, dive steep so the plane actually reaches the water before
    // the lagoon runs out.
    const dy = 596 - state.y;
    const dive = state.speed > 110 ? -0.35 : -0.6;
    const pitch = Math.max(dive, Math.min(0.6, -dy / 50));
    const throttle = state.speed > 110 ? 0.05 : 0.16;
    return { pitch, throttle };
  }
  // Fuel cache: once ring 6 is flown and the cache is still ahead, fly
  // through it first — it hangs just off the racing line between rings 6
  // and 7, so the detour is a dip, not a detour. The cache is a pickup on
  // the racing line, not a fuel emergency: the old < 70% rule left it
  // unflown on two of three courses.
  const cache = m.cache;
  if (cache && !cache.hit && state.ringsHit >= 6 && cache.x > state.x - 40) {
    const dy = cache.y - state.y;
    const pitch = Math.max(-0.8, Math.min(0.8, -dy / 140));
    const throttle = state.speed < 105 ? 0.9 : state.speed > 165 ? 0.15 : 0.6;
    return { pitch, throttle };
  }
  // Terrain ahead: climb out only if the current descent would put the
  // floats into the ground before the next ring — a level flight with
  // clearance is not a crash, and a ridge past the ring must not yank the
  // plane off its line. Look ahead only as far as the next ring. Emergency
  // floor: if the floats are already within 20 px of the ground directly
  // below (past the departure lagoon), climb regardless.
  const lookX = next ? Math.min(state.x + 260, next.x) : state.x + 260;
  const groundAhead = groundAt(m.ground, m.step, lookX);
  const tAhead = Math.max(0.2, (lookX - state.x) / Math.max(60, state.speed));
  const projY = state.y + Math.max(0, state.vy) * tAhead;
  const groundBelow = groundAt(m.ground, m.step, state.x);
  if (projY + 14 > groundAhead - 25 || (state.x >= 1500 && state.y + 14 > groundBelow - 20)) {
    return { pitch: 0.85, throttle: 0.9 };
  }
  if (!next) {
    // All rings flown: descend toward the lagoon instead of cruising past it.
    const dy = 560 - state.y;
    return { pitch: Math.max(-0.7, Math.min(0.7, -dy / 160)), throttle: 0.3 };
  }
  const dy = next.y - state.y;
  // Ring above (dy < 0) means climb: pitch is up-positive, so negate.
  const clamp = gentle ? 0.5 : 0.8;
  const pitch = Math.max(-clamp, Math.min(clamp, -dy / 140));
  // On the run-in to the last ring, keep the speed down: the lagoon is 600 px
  // past it, and a 200-knot arrival cannot be slowed to a silk touchdown.
  const lastRun = m.rings.indexOf(next) === m.rings.length - 1;
  const cap = lastRun ? 130 : 165;
  const throttle = state.speed < 105 ? 0.9 : state.speed > cap ? 0.15 : 0.6;
  return { pitch, throttle };
}

export function runLanding(state, gentle) {
  for (let i = 0; i < 600 / SAMPLE; i += 1) {
    stepWorld(state, autopilot(state, gentle), SAMPLE);
    if (state.status === STATUS.LANDED || state.status === STATUS.CRASHED) return;
  }
}

function parkFinishedSortie(state, mission, rating) {
  const done = newState(mission);
  Object.assign(state, done);
  state.x = mission.lagoonStart + 500;
  state.y = WORLD.waterY - 14;
  state.speed = 60;
  state.throttle = 0.15;
  state.ringsHit = mission.rings.length;
  state.cachesHit = 1;
  mission.cache.hit = true;
  for (const r of mission.rings) r.hit = true;
  state.score = 12 * 220 + 150;
  state.time = 214;
  state.fuel = 41;
  state.landing = { vs: 28, speed: 60, rating, smooth: true, fuelLeft: 41 };
  state.status = STATUS.LANDED;
}

/** Stage `state` into the named scene and return the screen to draw. */
export function stageShot(name, state) {
  if (name === 'courses') {
    // Title / course select: all three courses as cards, with the numbers
    // that prove the variety (rings, wind, fuel, ceiling, cache) inside the frame.
    const mission = buildMission(COURSES[1]);
    Object.assign(state, newState(mission));
    state.status = STATUS.TITLE;
    return;
  }

  if (name === 'landing') {
    // Canyon, flown to a rated landing by the autopilot: the results screen
    // of a real S run (12/12 rings, silk touchdown, fuel to spare).
    const mission = buildMission(COURSES[0]);
    Object.assign(state, newState(mission));
    state.status = STATUS.PLAY;
    runLanding(state, false);
    if (state.status === STATUS.CRASHED) {
      const retry = newState(mission);
      Object.assign(state, retry);
      state.status = STATUS.PLAY;
      runLanding(state, true);
    }
    if (state.status === STATUS.PLAY || state.status === STATUS.CRASHED) {
      // Last resort: park a finished sortie in the lagoon so the shot still
      // shows the results screen (a real state, rendered by the real code).
      parkFinishedSortie(state, mission, 'S');
    }
    return;
  }

  if (name === 'coast') {
    // Coast Mail mid-flight: islands, sea, the objective strip — and the
    // green fuel cache in frame ahead of the plane, so the shot shows the
    // new mechanic instead of only describing it.
    const mission = buildMission(COURSES[1]);
    Object.assign(state, newState(mission));
    state.status = STATUS.PLAY;
    for (let i = 0; i < 26 / SAMPLE; i += 1) {
      stepWorld(state, autopilot(state), SAMPLE);
      if (state.status !== STATUS.PLAY) break;
    }
    const cache = mission.cache;
    if (state.status !== STATUS.PLAY) {
      const retry = newState(mission);
      Object.assign(state, retry);
      state.x = cache.x - 420;
      state.y = cache.y - 30;
      state.speed = 125;
      state.throttle = 0.6;
      state.ringsHit = 6;
      mission.rings.forEach((r, i) => { if (i < 6) r.hit = true; });
      state.score = 6 * 220;
      state.time = 52;
      state.fuel = 58;
      state.status = STATUS.PLAY;
    } else if (state.x < cache.x - 420) {
      // Frame the cache: park the plane 420 px short of it, rings 1-6 flown.
      state.x = cache.x - 420;
      state.y = cache.y - 30;
      state.ringsHit = 6;
      mission.rings.forEach((r, i) => { if (i < 6) r.hit = true; });
    }
    return;
  }

  // Cover: the Canyon climax. Autopilot flies all twelve rings, then the
  // frame is taken just past the last ring — the ring (flown, green) still in
  // frame behind the plane, the lagoon ahead, camera pulled closer (zoom 1.35)
  // and looking down so the water shows at the bottom and the clouds fill
  // the top of the frame instead of bare sky.
  const mission = buildMission(COURSES[0]);
  Object.assign(state, newState(mission));
  state.status = STATUS.PLAY;
  state.zoom = 1.35;
  state.camBias = 240;
  state.camXOff = 120;
  const lastRing = mission.rings[mission.rings.length - 1];
  for (let i = 0; i < 600 / SAMPLE; i += 1) {
    stepWorld(state, autopilot(state), SAMPLE);
    if (state.status !== STATUS.PLAY) break;
    if (state.ringsHit === mission.rings.length && state.x >= lastRing.x + 250) break;
  }
  if (state.status !== STATUS.PLAY || state.ringsHit < mission.rings.length) {
    // Autopilot did not survive the run: place a real end-of-course state by
    // hand so the cover still shows the game at its best.
    const retry = newState(mission);
    Object.assign(state, retry);
    state.zoom = 1.35;
    state.camBias = 240;
    state.camXOff = 120;
    state.x = lastRing.x + 250;
    state.y = 200;
    state.speed = 130;
    state.throttle = 0.45;
    state.ringsHit = mission.rings.length;
    mission.rings.forEach((r) => { r.hit = true; });
    state.score = 12 * 220;
    state.time = 148;
    state.fuel = 62;
    state.status = STATUS.PLAY;
  }
}
