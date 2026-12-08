// A small seeded generator (mulberry32) so that a match, and every screenshot state, is repeatable.

/** Returns a function giving floats in [0, 1) from a 32-bit seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [lo, hi) from `rng`. */
export function range(rng, lo, hi) {
  return lo + (hi - lo) * rng();
}

/** A whole number in [lo, hi] from `rng`. */
export function pick(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}
