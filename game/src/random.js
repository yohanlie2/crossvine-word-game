// A small deterministic random source, so a screenshot scene (see shots.js) always
// deals the same rack and picks the same words for the same seed. The live game
// uses Math.random; only the staged scenes seed this one.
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

/** A shuffled copy of `items`, drawn from `rand`. */
export function shuffled(items, rand) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** One random element of `items`, drawn from `rand`. */
export function pick(items, rand) {
  return items[Math.floor(rand() * items.length)];
}
