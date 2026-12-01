// Emberwild — deterministic random numbers. Every roll in the game comes from one
// of these streams so a seed always rebuilds the same world and the same shot.

/** mulberry32: a small, fast seeded PRNG with a good spread for world gen. */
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

/** Roll an integer in [min, max] inclusive from `rng`. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of `items` from `rng`. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** fBm value noise in [0, 1]: 5 octaves, lacunarity 2, gain 0.5, normalised
 * by summed amplitude. Deterministic per seed; use a different seed per
 * field so elevation and moisture do not correlate into bands. */
export function fbmNoise(seed, octaves) {
  const noise = makeNoise(seed);
  const n = octaves === undefined ? 5 : octaves;
  let ampSum = 0;
  for (let i = 0; i < n; i += 1) ampSum += Math.pow(0.5, i);
  return function fbm(x, y) {
    let sum = 0;
    let amp = 1;
    let freq = 1;
    for (let i = 0; i < n; i += 1) {
      sum += noise(x * freq, y * freq) * amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / ampSum;
  };
}
export function makeNoise(seed) {
  const rng = mulberry32(seed);
  const grid = new Map();
  const at = (gx, gy) => {
    const key = gx + ',' + gy;
    if (!grid.has(key)) grid.set(key, rng());
    return grid.get(key);
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x, y) {
    const gx = Math.floor(x);
    const gy = Math.floor(y);
    const fx = smooth(x - gx);
    const fy = smooth(y - gy);
    const a = at(gx, gy);
    const b = at(gx + 1, gy);
    const c = at(gx, gy + 1);
    const d = at(gx + 1, gy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}
