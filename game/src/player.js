// Ember Isle — the castaway. Movement, hunger, health, inventory and the
// hold-to-gather action all live here; the world and the wolves read the
// player's position, never the other way round.
window.EmberPlayer = (function () {
  const C = window.EmberConfig;

  function create() {
    return {
      x: C.WORLD_W / 2,
      y: C.WORLD_H / 2 + 60, // the landing clearing, just south of centre
      vx: 0,
      vy: 0,
      facing: 1, // -1 left, 1 right: which way the sprite looks
      walkPhase: 0,
      moving: false,
      health: C.MAX_HEALTH,
      hunger: C.MAX_HUNGER,
      inv: { wood: 0, stone: 0, berries: 0, stew: 0, torch: 0, spear: 0 },
      hasTorchLit: false,
      torchSec: 0,
      gather: null, // { node, progress } while holding on a node
      hurtFlash: 0, // seconds left of the red vignette after a bite
      alive: true,
    };
  }

  // Move from the held keys; blocked from walking into deep water or off the map.
  function update(p, keys, dt, isNight) {
    if (!p.alive) return;
    let mx = 0;
    let my = 0;
    if (keys.left) mx -= 1;
    if (keys.right) mx += 1;
    if (keys.up) my -= 1;
    if (keys.down) my += 1;
    const len = Math.sqrt(mx * mx + my * my);
    p.moving = len > 0;
    if (p.moving) {
      mx /= len;
      my /= len;
      if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
      p.walkPhase += dt * 9;
      const nx = p.x + mx * C.PLAYER_SPEED * dt;
      const ny = p.y + my * C.PLAYER_SPEED * dt;
      // The shore is the wall: wading past the sand ring is not allowed.
      const t = window.EmberWorld.terrainAt(nx, ny);
      if (t !== 'deep' && t !== 'shallow') {
        p.x = nx;
        p.y = ny;
      } else if (window.EmberWorld.terrainAt(p.x, ny) !== 'deep' && window.EmberWorld.terrainAt(p.x, ny) !== 'shallow') {
        p.y = ny;
      } else if (window.EmberWorld.terrainAt(nx, p.y) !== 'deep' && window.EmberWorld.terrainAt(nx, p.y) !== 'shallow') {
        p.x = nx;
      }
      p.x = Math.max(40, Math.min(C.WORLD_W - 40, p.x));
      p.y = Math.max(40, Math.min(C.WORLD_H - 40, p.y));
    }

    // Hunger drains all day and faster at night; an empty belly eats health.
    p.hunger -= C.HUNGER_PER_SEC * (isNight ? C.HUNGER_NIGHT_MULT : 1) * dt;
    if (p.hunger <= 0) {
      p.hunger = 0;
      p.health -= C.STARVE_DPS * dt;
    }
    if (p.hurtFlash > 0) p.hurtFlash -= dt;
    if (p.torchSec > 0) {
      p.torchSec -= dt;
      if (p.torchSec <= 0) p.hasTorchLit = false;
    }
    if (p.health <= 0) {
      p.health = 0;
      p.alive = false;
    }
  }

  // Start (or keep) a gather on a node; returns false when out of range.
  function startGather(p, node) {
    if (!node) return false;
    const dx = node.x - p.x;
    const dy = node.y - p.y;
    if (Math.sqrt(dx * dx + dy * dy) > C.GATHER_RANGE) return false;
    if (!p.gather || p.gather.node !== node) p.gather = { node: node, progress: 0 };
    return true;
  }

  // Advance the active gather by dt; returns the yielded resource when a
  // stage completes, or null while still gathering.
  function tickGather(p, dt, world) {
    if (!p.gather) return null;
    const node = p.gather.node;
    if (node.hitsLeft <= 0) {
      p.gather = null;
      return null;
    }
    const dx = node.x - p.x;
    const dy = node.y - p.y;
    if (Math.sqrt(dx * dx + dy * dy) > C.GATHER_RANGE + 20) {
      p.gather = null; // walked away mid-gather
      return null;
    }
    p.gather.progress += dt / C.GATHER_SECONDS;
    if (p.gather.progress >= 1) {
      p.gather.progress = 0;
      node.hitsLeft -= 1;
      if (node.hitsLeft <= 0) {
        node.regrowAt = world.timeSec + C.NODE_REGROW_SEC;
        p.gather = null;
      }
      return window.EmberWorld.nodeYield(node.kind);
    }
    return null;
  }

  function addItem(p, kind, n) {
    p.inv[kind] = (p.inv[kind] || 0) + n;
  }

  function hasItems(p, cost) {
    for (const k of Object.keys(cost)) {
      if ((p.inv[k] || 0) < cost[k]) return false;
    }
    return true;
  }

  function spendItems(p, cost) {
    for (const k of Object.keys(cost)) p.inv[k] -= cost[k];
  }

  // Eat the best food on hand: stew first, then raw berries.
  function eat(p) {
    if (p.inv.stew > 0) {
      p.inv.stew -= 1;
      p.hunger = Math.min(C.MAX_HUNGER, p.hunger + C.STEW_FOOD);
      p.health = Math.min(C.MAX_HEALTH, p.health + C.STEW_HEAL);
      return 'stew';
    }
    if (p.inv.berries > 0) {
      p.inv.berries -= 1;
      p.hunger = Math.min(C.MAX_HUNGER, p.hunger + C.BERRY_FOOD);
      return 'berries';
    }
    return null;
  }

  function hurt(p, amount) {
    p.health -= amount;
    p.hurtFlash = 0.6;
    if (p.health <= 0) {
      p.health = 0;
      p.alive = false;
    }
  }

  return {
    create: create,
    update: update,
    startGather: startGather,
    tickGather: tickGather,
    addItem: addItem,
    hasItems: hasItems,
    spendItems: spendItems,
    eat: eat,
    hurt: hurt,
  };
})();
