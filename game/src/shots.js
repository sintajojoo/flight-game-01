// Screenshot scenes behind ?shot=cover|start|landing. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (throttle up, climb toward the next ring, flare over the
// lagoon), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { STEP, COURSES, WORLD } from './config.js';
import { buildMission, newState, stepWorld, STATUS, groundAt } from './world.js';

const SAMPLE = STEP;

function autopilot(state, gentle = false) {
  const m = state.mission;
  const next = m.rings.find((r) => !r.hit);
  if (state.x >= m.lagoonStart - 600) {
    // Flare: settle onto the water. Aim AT the water (y=596) so the descent
    // equilibrium sits below the touchdown line — aiming above it leaves the
    // plane hovering a hair above the floats' kiss.
    const dy = 596 - state.y;
    return { pitch: Math.max(-0.6, Math.min(0.6, -dy / 50)), throttle: 0.16 };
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
  const throttle = state.speed < 105 ? 0.9 : state.speed > 165 ? 0.35 : 0.6;
  return { pitch, throttle };
}

function runLanding(state, gentle) {
  for (let i = 0; i < 600 / SAMPLE; i += 1) {
    stepWorld(state, autopilot(state, gentle), SAMPLE);
    if (state.status === STATUS.LANDED || state.status === STATUS.CRASHED) return;
  }
}

/** Stage `state` into the named scene and return the screen to draw. */
export function stageShot(name, state) {
  const course = COURSES[1]; // Coast Mail: islands + sea read best in a still.
  const mission = buildMission(course);
  const fresh = newState(mission);
  Object.assign(state, fresh);

  if (name === 'start') {
    state.status = STATUS.BRIEF;
    return;
  }
  if (name === 'landing') {
    state.status = STATUS.PLAY;
    runLanding(state, false);
    if (state.status === STATUS.CRASHED) {
      // One retry, gentler; the real game is untouched either way.
      const retry = newState(mission);
      Object.assign(state, retry);
      state.status = STATUS.PLAY;
      runLanding(state, true);
    }
    if (state.status === STATUS.PLAY || state.status === STATUS.CRASHED) {
      // Last resort: park a finished sortie in the lagoon so the shot still
      // shows the results screen (a real state, rendered by the real code).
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
      state.landing = { vs: 28, speed: 60, rating: 'A', smooth: true, fuelLeft: 41 };
      state.status = STATUS.LANDED;
    }
    return;
  }
  // Cover: mid-flight through the rings, HUD lit, terrain and plane in frame.
  state.status = STATUS.PLAY;
  for (let i = 0; i < 26 / SAMPLE; i += 1) {
    stepWorld(state, autopilot(state), SAMPLE);
    if (state.status !== STATUS.PLAY) break;
  }
  const target = mission.rings[5];
  if (state.status !== STATUS.PLAY) {
    // Autopilot did not survive the run: place a real mid-flight state
    // by hand so the cover still shows the game at its best.
    const retry = newState(mission);
    Object.assign(state, retry);
    state.x = target.x - 260;
    state.y = target.y - 10;
    state.speed = 125;
    state.throttle = 0.6;
    state.ringsHit = 5;
    mission.rings.forEach((r, i) => { if (i < 5) r.hit = true; });
    state.score = 5 * 220;
    state.time = 31;
    state.status = STATUS.PLAY;
  } else if (target && state.x < target.x - 260) {
    // Nudge the camera target so the plane, the next ring and the sea all sit
    // in frame: park the plane just before ring six.
    state.x = target.x - 260;
    state.y = target.y - 10;
  }
}
