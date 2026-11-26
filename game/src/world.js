// The world: one job — the terrain, the rings, the fuel cache, and the flight
// rules. Pure logic, no drawing: render.js only reads what this module computes.
import { FLIGHT, WORLD, RING_RADIUS, CACHE_RADIUS, PLANE_START } from './config.js';
import { mulberry32, makeNoise } from './random.js';

export const STATUS = {
  TITLE: 'title',
  BRIEF: 'brief',
  PLAY: 'play',
  PAUSED: 'paused',
  LANDED: 'landed',
  CRASHED: 'crashed',
};

/** Build a flyable mission from a course definition: terrain samples, rings, one cache. */
export function buildMission(course) {
  const rand = mulberry32(course.seed);
  const step = 80;
  const count = Math.ceil((WORLD.length + WORLD.lagoon) / step) + 1;
  const ground = new Float32Array(count);

  if (course.wall === 'canyon') {
    // A river channel between tall red-rock walls: ground is high, with a low
    // trough in the middle third where the rings hang.
    const walls = makeNoise(rand, 14, 300, 430);
    const trough = makeNoise(rand, 9, 0, 90);
    for (let i = 0; i < count; i += 1) {
      const x = i * step;
      if (x < 1500 || x > WORLD.length - 300) { ground[i] = WORLD.waterY + 6; continue; } // lagoons + takeoff bay
      const t = (x - 1500) / (WORLD.length - 1800);
      // The canyon mouth: walls taper down over the last stretch so the river
      // opens onto the landing lagoon — the course ends in the open, not in a
      // blind wall, and the last rings ride the descent to the water.
      const taper = x > 7600 ? Math.max(0.22, 1 - (x - 7600) / 1500) : 1;
      const wallH = walls(x / (WORLD.length + WORLD.lagoon)) - trough(x / 9000) * Math.sin(t * Math.PI);
      ground[i] = WORLD.waterY - wallH * taper;
    }
  } else if (course.wall === 'islands') {
    // Mostly open sea; islands poke up at random spots.
    const bumps = makeNoise(rand, 22, 0, 1);
    for (let i = 0; i < count; i += 1) {
      const x = i * step;
      if (x < 1500 || x > WORLD.length - 300) { ground[i] = WORLD.waterY + 6; continue; }
      const b = bumps(x / (WORLD.length + WORLD.lagoon));
      ground[i] = b > 0.72 ? WORLD.waterY - 60 - (b - 0.72) * 620 : WORLD.waterY + 6;
    }
  } else {
    // Peaks: high ridges with passes between them; rings ride the passes.
    const ridge = makeNoise(rand, 16, 180, 420);
    for (let i = 0; i < count; i += 1) {
      const x = i * step;
      if (x < 1500 || x > WORLD.length - 300) { ground[i] = WORLD.waterY + 6; continue; }
      const t = (x - 1500) / (WORLD.length - 1800);
      ground[i] = WORLD.waterY - ridge(x / (WORLD.length + WORLD.lagoon)) * (0.55 + 0.45 * Math.sin(t * Math.PI * 2 + 1));
    }
  }

  // Rings: evenly spaced along the course, each tucked into the flyable band
  // above the local ground and below the course ceiling.
  const rings = [];
  const first = 1800;
  const last = WORLD.length - 600;
  const flyBand = { low: WORLD.waterY - 330, high: WORLD.waterY - 120 };
  for (let i = 0; i < course.rings; i += 1) {
    const x = first + ((last - first) * i) / (course.rings - 1);
    const g = groundAt(ground, step, x);
    const top = Math.min(WORLD.waterY - course.ceiling * 0.62, g - 70);
    const y = Math.max(flyBand.low + 40, Math.min(flyBand.high - 30, top + 60 + (rand() - 0.5) * 90));
    rings.push({ x, y: Math.min(y, g - RING_RADIUS - 12), r: RING_RADIUS, hit: false });
  }

  // Fuel cache: one green ring between rings 6 and 7 (1-based), hung a little
  // below the racing line so it reads as a detour, never as the next ring.
  // It stays clear of the ground by at least its own radius plus a margin.
  // v4 fix: the old formula's Math.max(cy, waterY - 300) floor pushed the
  // Canyon cache to y=296 while the canyon wall there stands at y~270 —
  // the ring hung inside the rock, uncollectable without a hull hit (the
  // plane passed it at 70.5% fuel, so the fuel rule took the blame instead).
  // The centre is now clamped to stay above the ground line, so every
  // course's cache is reachable from the air.
  const a = rings[5];
  const b = rings[6];
  const cx = (a.x + b.x) / 2;
  const cg = groundAt(ground, step, cx);
  let cy = Math.min((a.y + b.y) / 2 + 34, cg - CACHE_RADIUS - 30);
  cy = Math.min(cy, cg - CACHE_RADIUS - 12);
  const cache = { x: cx, y: cy, r: CACHE_RADIUS, hit: false };

  return { course, ground, step, rings, cache, lagoonStart: WORLD.length };
}

export function groundAt(ground, step, x) {
  const t = Math.max(0, Math.min(ground.length - 1.001, x / step));
  const i = Math.floor(t);
  const f = t - i;
  return ground[i] * (1 - f) + ground[i + 1] * f;
}

export function newState(mission) {
  return {
    mission,
    x: PLANE_START.x,
    y: PLANE_START.y,
    speed: 0,
    pitch: 0,
    throttle: 0.35,
    fuel: FLIGHT.fuelCapacity,
    hull: FLIGHT.hullMax,
    score: 0,
    ringsHit: 0,
    cachesHit: 0,
    time: 0,
    status: STATUS.TITLE,
    events: [],
    gust: 0,
    vy: 0,
    lastHit: -10, // seconds: one scrape per 0.6s at most, so a slope can't kill in one touch
    landing: null, // { vs, speed, rating, smooth, fuelLeft } once touched down
    reason: '',
  };
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/**
 * One fixed physics step. `input` is { pitch: -1..1 (up positive), throttle: 0..1 }.
 * Returns an array of event names fired this step ('ring', 'cache', 'damage', 'stall').
 */
export function stepWorld(state, input, dt) {
  const events = [];
  const m = state.mission;
  const c = m.course;
  state.time += dt;

  // Gusts on the coast course: slow sine, pushes the plane sideways and up/down.
  if (c.wind) {
    state.gust = Math.sin(state.time * 0.7) * FLIGHT.gustStrength;
  } else state.gust = 0;

  const throttled = state.fuel > 0 ? input.throttle : 0;
  state.throttle = throttled;
  state.pitch += (input.pitch - state.pitch) * Math.min(1, dt * 6);

  // Speed: throttle pushes, drag and climbing pull back.
  const climbDrag = Math.max(0, state.pitch) * FLIGHT.turnPenalty * state.speed;
  state.speed += (throttled * FLIGHT.accel - FLIGHT.drag * state.speed - climbDrag) * dt;
  state.speed = clamp(state.speed, 0, FLIGHT.maxSpeed);

  // Vertical speed: pitch converts speed into climb; below stall speed the
  // nose drops instead of climbing.
  const speedRatio = clamp(state.speed / FLIGHT.maxSpeed, 0.25, 1);
  let vy = -state.pitch * FLIGHT.climbRate * speedRatio - 14 + state.gust * 0.4;
  if (state.speed < FLIGHT.stallSpeed && state.pitch > 0.1) {
    vy += (FLIGHT.stallSpeed - state.speed) * 2.1;
    if (state.speed < FLIGHT.stallSpeed * 0.75) events.push('stall');
  }
  state.vy = vy;
  state.x += state.speed * dt;
  state.y += vy * dt;

  // Ceiling: the course tops out — above it the air will not hold a climb.
  const ceilingY = WORLD.waterY - c.ceiling;
  if (state.y < ceilingY) {
    state.y = ceilingY;
    state.vy = Math.max(0, state.vy);
  }

  // Fuel: throttle is what drinks it; the summit course drinks faster.
  state.fuel = Math.max(0, state.fuel - (FLIGHT.fuelBurnBase + throttled * FLIGHT.fuelBurnThrottle) * c.fuelMul * dt);

  // Rings: fly through the centre and it counts.
  for (const ring of m.rings) {
    if (ring.hit) continue;
    const dx = state.x - ring.x;
    const dy = state.y - ring.y;
    if (dx * dx + dy * dy < ring.r * ring.r) {
      ring.hit = true;
      state.ringsHit += 1;
      state.score += 100 + Math.round(state.speed);
      events.push('ring');
    }
  }

  // Fuel cache: one per course, worth 30 fuel and 150 points. It only counts
  // while the sortie is still flying — a cache flown through after landing
  // (there is none past the lagoon) would be a bookkeeping lie.
  const cache = m.cache;
  if (!cache.hit && state.status === STATUS.PLAY) {
    const dx = state.x - cache.x;
    const dy = state.y - cache.y;
    if (dx * dx + dy * dy < cache.r * cache.r) {
      cache.hit = true;
      state.cachesHit += 1;
      state.fuel = Math.min(FLIGHT.fuelCapacity, state.fuel + FLIGHT.cacheFuel);
      state.score += FLIGHT.cacheScore;
      events.push('cache');
    }
  }

  const inLagoon = state.x >= m.lagoonStart;
  const ground = groundAt(m.ground, m.step, state.x);
  const floor = inLagoon ? WORLD.waterY : Math.min(ground, WORLD.waterY + 6);

  // Floating on the departure lagoon: a floatplane taxis on the water until it
  // has flying speed, and can settle back down without breaking the hull.
  if (state.x < 1500 && state.y + 14 >= WORLD.waterY) {
    state.y = WORLD.waterY - 14;
    state.vy = 0;
  }

  // Touching terrain or water outside the lagoons: hull damage + bounce.
  // One scrape per 0.6s at most, and a damaging hit pops the plane clear of
  // the slope — otherwise a rising ridge would eat the hull in a single second.
  if (state.y + 14 > floor && !inLagoon && state.x >= 1500) {
    state.y = floor - 14;
    if (state.time - state.lastHit >= 0.6) {
      state.lastHit = state.time;
      state.hull -= FLIGHT.terrainHitDamage;
      state.speed *= 0.55;
      state.y = floor - 56;
      events.push('damage');
      if (state.hull <= 0) {
        state.hull = 0;
        state.status = STATUS.CRASHED;
        state.reason = 'Hull torn open on the rocks — the mail goes down with the plane.';
      }
    }
  }

  // The landing lagoon: a touchdown is judged the moment the floats kiss water.
  if (inLagoon && state.y + 14 >= WORLD.waterY) {
    const vs = Math.abs(state.vy);
    const smooth = vs <= FLIGHT.perfectVs && state.speed <= FLIGHT.landSpeedMax;
    const rough = vs > FLIGHT.hardLandingVs || state.speed > FLIGHT.landSpeedMax + 40;
    if (rough) state.hull -= FLIGHT.hardLandingDamage;
    state.y = WORLD.waterY - 14;
    state.speed = Math.max(0, state.speed - 60 * dt * 10);
    const fuelLeft = Math.round(state.fuel);
    let rating = 'C';
    if (smooth && state.ringsHit === m.rings.length && fuelLeft >= 25) rating = 'S';
    else if (smooth && state.ringsHit >= m.rings.length - 2) rating = 'A';
    else if (state.hull > 40) rating = 'B';
    state.landing = { vs: Math.round(vs), speed: Math.round(state.speed), rating, smooth, fuelLeft };
    state.status = state.hull <= 0 ? STATUS.CRASHED : STATUS.LANDED;
    if (state.status === STATUS.CRASHED) state.reason = 'The landing broke the floats apart.';
    events.push('land');
  }

  // Ran out of fuel and fell in the drink, or flew past the lagoon.
  if (state.fuel <= 0 && state.speed < FLIGHT.minSpeed && state.status === STATUS.PLAY) {
    state.status = STATUS.CRASHED;
    state.reason = 'Out of fuel over open water — the mail is lost at sea.';
  }
  if (state.x > WORLD.length + WORLD.lagoon + 200 && state.status === STATUS.PLAY) {
    state.status = STATUS.CRASHED;
    state.reason = 'You flew past the lagoon and ran out of sky.';
  }
  return events;
}
