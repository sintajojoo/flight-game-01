// Golden Hour Mail v4 — shared constants and the three courses.
// One file, one job: every number the game balances lives here, so a reader
// can retune the whole flight model without touching the physics or the renderer.
//
// v3 added one thing to v2's model: a fuel cache. Each course hides one green
// cache ring between rings 6 and 7, slightly off the racing line. Fly through
// it and the tanks gain 30 fuel — a real choice (detour for fuel, or fly the
// clean line and land light) that the autopilot takes once ring 6 is flown.
// v4 changes no number here: the fixes live in world.js (cache placement)
// and shots.js (autopilot routing and terrain look-ahead).
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;

// Flight model (units are game units; the HUD converts to knots / feet).
export const FLIGHT = {
  minSpeed: 38, // below this the wing stops flying
  maxSpeed: 205,
  stallSpeed: 62, // climbing below this drops the nose
  climbRate: 150, // px/s at full pitch up, before the speed penalty
  sinkRate: 118, // px/s at full pitch down
  accel: 46, // px/s^2 at full throttle
  drag: 0.055, // quadratic-ish drag, per speed unit
  turnPenalty: 0.32, // climbing bleeds this much speed per pitch unit
  gustStrength: 26, // coast-course wind, px/s
  thinAirFuel: 1.35, // summit-course fuel multiplier
  fuelCapacity: 100,
  fuelBurnBase: 0.22, // %/s at idle
  fuelBurnThrottle: 1.05, // %/s at full throttle (x thinAirFuel on summit)
  hullMax: 100,
  terrainHitDamage: 26,
  hardLandingDamage: 30,
  hardLandingVs: 95, // vertical speed (px/s) above which a touchdown hurts
  perfectVs: 34, // vertical speed at or below this is a "silk" landing
  landSpeedMax: 118, // above this speed the floats skip and it counts as rough
  cacheFuel: 30, // fuel a cache ring gives when flown through
  cacheScore: 150, // score for collecting a cache
};

// The world is a side-scrolling strip; the plane flies left to right.
export const WORLD = {
  length: 9200, // px of flyable course, then the landing lagoon
  lagoon: 1500, // px of flat water runway at the end
  waterY: 596, // y of the water surface at the start lagoon
  groundClear: 8, // px the floats may dip below waterY on a good landing
};

export const COURSES = [
  {
    id: 'canyon',
    name: 'Canyon Run',
    tagline: 'Twelve low rings through a narrow red-rock canyon.',
    seed: 11,
    rings: 12,
    wind: 0,
    fuelMul: 1.0,
    wall: 'canyon', // tall rock walls, low ceiling
    ceiling: 430,
    difficulty: 'LOW & TIGHT',
    windLabel: 'WIND CALM',
    brief:
      'Thread the canyon low and slow — rings hang just above the river.',
  },
  {
    id: 'coast',
    name: 'Coast Mail',
    tagline: 'Island hops down the Saltmire coast in a crosswind.',
    seed: 23,
    rings: 12,
    wind: 1,
    fuelMul: 1.0,
    wall: 'islands', // scattered islands rising from the sea
    ceiling: 470,
    difficulty: 'ISLAND HOPS',
    windLabel: 'WIND CROSS',
    brief:
      'Hop the islands by beacon light; the sea breeze pushes you sideways.',
  },
  {
    id: 'summit',
    name: 'Summit Post',
    tagline: 'Thin air over the high peaks to the mountain lake.',
    seed: 37,
    rings: 12,
    wind: 0,
    fuelMul: 1.35,
    wall: 'peaks', // high mountain ridges, high rings
    ceiling: 520,
    difficulty: 'HIGH & THIRSTY',
    windLabel: 'WIND CALM',
    brief:
      'Climb high and stay there. Thin air drinks fuel — fly clean and fast.',
  },
];

export const RING_RADIUS = 46;
export const CACHE_RADIUS = 40;
export const PLANE_START = { x: 120, y: WORLD.waterY - 26 };
