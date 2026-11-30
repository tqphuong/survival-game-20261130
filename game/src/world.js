// World generation and world state: the island, its trees, rocks, berry
// bushes, campfires and fences. Nothing here draws or moves the player.
import { CONFIG } from './config.js';
import { mulberry32, randomInRange, randomPointInCircle, clamp, distance } from './random.js';

export function createWorld(seed = 20261130) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    fires: [], // {x, y, fuelSec, lit}
    fences: [], // {x, y, hp}
    rain: 0, // 0..1 rain intensity this frame
    raindrops: [],
    fireflies: [],
  };

  const place = (minR, maxR) => {
    for (let tries = 0; tries < 40; tries++) {
      const p = randomPointInCircle(rng, maxR);
      const r = Math.hypot(p.x, p.y);
      if (r < minR) continue;
      if (Math.abs(p.x) < 70 && Math.abs(p.y) < 70) continue; // keep spawn clear
      return p;
    }
    return randomPointInCircle(rng, maxR);
  };

  for (let i = 0; i < 26; i++) {
    const p = place(90, CONFIG.worldRadius - 90);
    world.trees.push({ x: p.x, y: p.y, wood: 3, sway: rng() * Math.PI * 2, size: randomInRange(rng, 0.85, 1.25) });
  }
  for (let i = 0; i < 16; i++) {
    const p = place(110, CONFIG.worldRadius - 70);
    world.rocks.push({ x: p.x, y: p.y, stone: 3, size: randomInRange(rng, 0.8, 1.3) });
  }
  for (let i = 0; i < 14; i++) {
    const p = place(90, CONFIG.worldRadius - 100);
    world.bushes.push({ x: p.x, y: p.y, berries: 4, size: randomInRange(rng, 0.9, 1.2) });
  }
  for (let i = 0; i < 26; i++) {
    const p = randomPointInCircle(rng, CONFIG.worldRadius - 60);
    world.fireflies.push({ x: p.x, y: p.y, phase: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 90; i++) {
    world.raindrops.push({ x: randomInRange(rng, -700, 700), y: randomInRange(rng, -500, 500), speed: randomInRange(rng, 420, 620) });
  }
  return world;
}

// The nearest gatherable node of any kind within range of a point.
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestDist = range;
  const consider = (list, kind) => {
    for (const node of list) {
      const amount = kind === 'tree' ? node.wood : kind === 'rock' ? node.stone : node.berries;
      if (amount <= 0) continue;
      const d = distance(x, y, node.x, node.y);
      if (d < bestDist) { bestDist = d; best = { kind, node, dist: d }; }
    }
  };
  consider(world.trees, 'tree');
  consider(world.rocks, 'rock');
  consider(world.bushes, 'bush');
  return best;
}

// A campfire within range of a point (for cooking and warmth).
export function nearestLitFire(world, x, y, range) {
  let best = null;
  let bestDist = range;
  for (const fire of world.fires) {
    if (!fire.lit || fire.fuelSec <= 0) continue;
    const d = distance(x, y, fire.x, fire.y);
    if (d < bestDist) { bestDist = d; best = fire; }
  }
  return best;
}

// Does a fence segment block movement between two points? Fences are small
// posts the player builds; wolves cannot cross them either.
export function fenceBlocks(world, x, y, radius) {
  for (const fence of world.fences) {
    if (fence.hp <= 0) continue;
    if (distance(x, y, fence.x, fence.y) < radius + 14) return fence;
  }
  return null;
}

// Keep a point on the island (the shore stops player and wolves alike).
export function clampToIsland(x, y, radius) {
  const r = Math.hypot(x, y);
  const max = CONFIG.worldRadius - radius - 6;
  if (r > max) {
    const s = max / r;
    return { x: x * s, y: y * s };
  }
  return { x, y };
}

export { clamp };
