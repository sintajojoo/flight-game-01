// Seeded random numbers (mulberry32): one job — make every course, gust and
// ring layout reproducible from a seed, so the same seed always builds the
// same sky, the same terrain and the same clouds.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A tiny value-noise helper for smooth terrain: interpolate between random knots. */
export function makeNoise(rand, knots, min, max) {
  const values = [];
  for (let i = 0; i < knots; i += 1) values.push(min + rand() * (max - min));
  return function noise(x) {
    const t = Math.max(0, Math.min(knots - 1.001, x * knots));
    const i = Math.floor(t);
    const f = t - i;
    const s = f * f * (3 - 2 * f);
    return values[i] * (1 - s) + values[i + 1] * s;
  };
}
