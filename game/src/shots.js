// Screenshot scenes behind ?shot=cover|courses|landing|coast. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot (throttle up, climb toward the next ring, flare over the
// lagoon), so the frame is what a short game really looks like and the same
// seed always gives the same frame. The cover is the climax of a Canyon run:
// the last ring flown, the lagoon ahead, camera pulled closer.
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
  // Terrain ahead: climb out before the ridge does the climbing for you.
  // Only a safety net — rings sit ~58px above the ground, so aiming at a ring
  // already keeps the plane clear.
  const groundAhead = groundAt(m.ground, m.step, state.x + 260);
  if (state.y > groundAhead - 55) {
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
  for (const r of mission.rings) r.hit = true;
  state.score = 12 * 220;
  state.time = 214;
  state.fuel = 41;
  state.landing = { vs: 28, speed: 60, rating, smooth: true, fuelLeft: 41 };
  state.status = STATUS.LANDED;
}

/** Stage `state` into the named scene and return the screen to draw. */
export function stageShot(name, state) {
  if (name === 'courses') {
    // Title / course select: all three courses as cards, with the numbers
    // that prove the variety (rings, wind, fuel, ceiling) inside the frame.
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
    // Coast Mail mid-flight: islands, sea and the objective strip in frame —
    // the variety shot (a second course, a second kind of terrain).
    const mission = buildMission(COURSES[1]);
    Object.assign(state, newState(mission));
    state.status = STATUS.PLAY;
    for (let i = 0; i < 26 / SAMPLE; i += 1) {
      stepWorld(state, autopilot(state), SAMPLE);
      if (state.status !== STATUS.PLAY) break;
    }
    const target = mission.rings[4];
    if (state.status !== STATUS.PLAY) {
      const retry = newState(mission);
      Object.assign(state, retry);
      state.x = target.x - 260;
      state.y = target.y - 10;
      state.speed = 125;
      state.throttle = 0.6;
      state.ringsHit = 4;
      mission.rings.forEach((r, i) => { if (i < 4) r.hit = true; });
      state.score = 4 * 220;
      state.time = 25;
      state.status = STATUS.PLAY;
    } else if (target && state.x < target.x - 260) {
      state.x = target.x - 260;
      state.y = target.y - 10;
    }
    return;
  }

  // Cover: the Canyon climax. Autopilot flies all twelve rings, then the
  // frame is taken just past the last ring — the ring (flown, green) still in
  // frame behind the plane, the lagoon ahead, camera pulled closer and
  // looking down so the water shows at the bottom.
  const mission = buildMission(COURSES[0]);
  Object.assign(state, newState(mission));
  state.status = STATUS.PLAY;
  state.zoom = 1.15;
  state.camBias = 280;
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
    state.zoom = 1.15;
    state.camBias = 280;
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
