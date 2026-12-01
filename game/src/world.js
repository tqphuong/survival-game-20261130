// Ember Isle — the island itself: terrain bands, resource nodes, campfires
// and fences. The world owns placement and gathering state; it never draws.
window.EmberWorld = (function () {
  const C = window.EmberConfig;
  const R = window.EmberRandom;

  // Terrain is decided by distance from the island centre: water outside the
  // island, a sand ring, then grass. A soft wobble keeps the shore organic.
  function shoreRadius(angle) {
    return 640 + Math.sin(angle * 3.1) * 55 + Math.sin(angle * 7.7 + 1.3) * 28;
  }

  function terrainAt(x, y) {
    const cx = C.WORLD_W / 2;
    const cy = C.WORLD_H / 2;
    const dx = x - cx;
    const dy = y - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);
    const shore = shoreRadius(angle);
    if (dist > shore + 150) return 'deep';
    if (dist > shore + 30) return 'shallow';
    if (dist > shore - 55) return 'sand';
    return 'grass';
  }

  function makeNode(kind, x, y) {
    return {
      kind: kind, // 'tree' | 'rock' | 'bush'
      x: x,
      y: y,
      hitsLeft: C.NODE_HITS,
      regrowAt: 0, // game-time seconds when a spent node sprouts again
      sway: R.range(0, Math.PI * 2), // per-node phase so trees sway out of step
    };
  }

  function scatterNodes() {
    const nodes = [];
    const tries = { tree: 26, rock: 16, bush: 14 };
    for (const kind of Object.keys(tries)) {
      let placed = 0;
      let attempts = 0;
      while (placed < tries[kind] && attempts < 400) {
        attempts++;
        const x = R.range(180, C.WORLD_W - 180);
        const y = R.range(180, C.WORLD_H - 180);
        if (terrainAt(x, y) !== 'grass') continue;
        // Keep the landing clearing near the centre free of clutter.
        const dx = x - C.WORLD_W / 2;
        const dy = y - C.WORLD_H / 2;
        if (Math.sqrt(dx * dx + dy * dy) < 120) continue;
        let crowded = false;
        for (const n of nodes) {
          const ddx = n.x - x;
          const ddy = n.y - y;
          if (ddx * ddx + ddy * ddy < 70 * 70) {
            crowded = true;
            break;
          }
        }
        if (crowded) continue;
        nodes.push(makeNode(kind, x, y));
        placed++;
      }
    }
    return nodes;
  }

  // A few decorative tufts and shells that never interact with the player.
  function scatterDecor() {
    const decor = [];
    for (let i = 0; i < 90; i++) {
      const x = R.range(60, C.WORLD_W - 60);
      const y = R.range(60, C.WORLD_H - 60);
      const t = terrainAt(x, y);
      if (t === 'deep') continue;
      decor.push({ x: x, y: y, kind: t === 'sand' ? 'shell' : 'tuft', s: R.range(0.6, 1.4) });
    }
    return decor;
  }

  function create() {
    R.reseed(20261130);
    return {
      nodes: scatterNodes(),
      decor: scatterDecor(),
      campfires: [], // { x, y, fuelSec, lit }
      fences: [], // { x, y, angle }
      timeSec: 0, // total seconds since landing, drives regrowth
    };
  }

  function nodeYield(kind) {
    if (kind === 'tree') return 'wood';
    if (kind === 'rock') return 'stone';
    return 'berries';
  }

  // The nearest live node of any kind within reach of (x, y).
  function nearestNode(world, x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const n of world.nodes) {
      if (n.hitsLeft <= 0) continue;
      const dx = n.x - x;
      const dy = n.y - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  // Tick regrowth: spent nodes sprout again after their timer elapses.
  function update(world, dt) {
    world.timeSec += dt;
    for (const n of world.nodes) {
      if (n.hitsLeft <= 0 && world.timeSec >= n.regrowAt) {
        n.hitsLeft = C.NODE_HITS;
      }
    }
    for (const f of world.campfires) {
      if (f.lit) {
        f.fuelSec -= dt;
        if (f.fuelSec <= 0) {
          f.lit = false;
          f.fuelSec = 0;
        }
      }
    }
  }

  function addCampfire(world, x, y) {
    const fire = { x: x, y: y, fuelSec: C.CAMPFIRE_LIGHT_SEC, lit: true };
    world.campfires.push(fire);
    return fire;
  }

  function addFence(world, x, y, angle) {
    const fence = { x: x, y: y, angle: angle };
    world.fences.push(fence);
    return fence;
  }

  // The nearest lit campfire within `radius` of (x, y), or null.
  function nearestLitFire(world, x, y, radius) {
    let best = null;
    let bestD = radius;
    for (const f of world.campfires) {
      if (!f.lit) continue;
      const dx = f.x - x;
      const dy = f.y - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }

  return {
    create: create,
    terrainAt: terrainAt,
    shoreRadius: shoreRadius,
    nodeYield: nodeYield,
    nearestNode: nearestNode,
    update: update,
    addCampfire: addCampfire,
    addFence: addFence,
    nearestLitFire: nearestLitFire,
  };
})();
