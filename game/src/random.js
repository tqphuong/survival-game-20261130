// Seeded random helpers: the island layout is the same every run, so the
// game is fair and the screenshots are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRandom(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function randomInRange(rng, min, max) {
  return min + rng() * (max - min);
}

export function randomPointInCircle(rng, radius) {
  const angle = rng() * Math.PI * 2;
  const dist = Math.sqrt(rng()) * radius;
  return { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
