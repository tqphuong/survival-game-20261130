// Ember Isle — shadow wolves. They slip out of the treeline at night, circle
// the castaway just outside the firelight, and lunge when the light is gone.
// A lit campfire holds them back, a fence blocks a lunge, a spear click
// drives one off for good.
window.EmberEnemies = (function () {
  const C = window.EmberConfig;
  const R = window.EmberRandom;

  function createWolf(x, y) {
    return {
      x: x,
      y: y,
      state: 'circle', // circle | stalk | lunge | flee
      angle: R.range(0, Math.PI * 2), // position on the circling ring
      lungeX: 0,
      lungeY: 0,
      lungeT: 0,
      fleeT: 0,
      bobPhase: R.range(0, Math.PI * 2),
      biteCooldown: 0,
    };
  }

  function spawnNightPack(world, player, day) {
    const pack = [];
    const n = Math.min(C.WOLF_COUNT_NIGHT + Math.floor(day / 2), 5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R.range(-0.4, 0.4);
      pack.push(
        createWolf(
          player.x + Math.cos(a) * C.WOLF_SPAWN_DIST,
          player.y + Math.sin(a) * C.WOLF_SPAWN_DIST
        )
      );
    }
    return pack;
  }

  // Is (x, y) inside any lit fire's hold radius, or inside the player's torch?
  function inFirelight(world, player, x, y) {
    for (const f of world.campfires) {
      if (!f.lit) continue;
      const dx = f.x - x;
      const dy = f.y - y;
      if (dx * dx + dy * dy < C.FIRE_HOLD_RADIUS * C.FIRE_HOLD_RADIUS) return true;
    }
    if (player.hasTorchLit) {
      const dx = player.x - x;
      const dy = player.y - y;
      if (dx * dx + dy * dy < 150 * 150) return true;
    }
    return false;
  }

  // Does the segment from the wolf to the player cross a fence?
  function fenceBetween(world, wx, wy, px, py) {
    for (const f of world.fences) {
      // Treat each fence as a short wall; check the distance from the fence
      // centre to the wolf->player segment.
      const dx = px - wx;
      const dy = py - wy;
      const len2 = dx * dx + dy * dy;
      let t = 0;
      if (len2 > 0) t = Math.max(0, Math.min(1, ((f.x - wx) * dx + (f.y - wy) * dy) / len2));
      const cx = wx + dx * t;
      const cy = wy + dy * t;
      const ddx = f.x - cx;
      const ddy = f.y - cy;
      if (ddx * ddx + ddy * ddy < C.FENCE_BLOCK_RADIUS * C.FENCE_BLOCK_RADIUS) return true;
    }
    return false;
  }

  function update(pack, world, player, dt, isNight, onBite) {
    for (const w of pack) {
      w.bobPhase += dt * 6;
      if (w.biteCooldown > 0) w.biteCooldown -= dt;
      const dx = player.x - w.x;
      const dy = player.y - w.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;

      if (w.state === 'flee') {
        w.fleeT -= dt;
        w.x -= (dx / dist) * C.WOLF_SPEED * 1.6 * dt;
        w.y -= (dy / dist) * C.WOLF_SPEED * 1.6 * dt;
        if (w.fleeT <= 0) w.state = 'circle';
        continue;
      }

      if (!isNight) {
        // Daylight sends the pack back to the trees.
        w.x -= (dx / dist) * C.WOLF_SPEED * dt;
        w.y -= (dy / dist) * C.WOLF_SPEED * dt;
        continue;
      }

      if (w.state === 'circle') {
        // Orbit the player just outside the firelight, looking for an opening.
        w.angle += dt * 0.35;
        const tx = player.x + Math.cos(w.angle) * C.WOLF_CIRCLE_RADIUS;
        const ty = player.y + Math.sin(w.angle) * C.WOLF_CIRCLE_RADIUS;
        const tdx = tx - w.x;
        const tdy = ty - w.y;
        const td = Math.sqrt(tdx * tdx + tdy * tdy) || 1;
        w.x += (tdx / td) * C.WOLF_SPEED * dt;
        w.y += (tdy / td) * C.WOLF_SPEED * dt;
        // An opening: the player is out of the firelight and no fence stands
        // between wolf and prey.
        if (!inFirelight(world, player, player.x, player.y) && !fenceBetween(world, w.x, w.y, player.x, player.y)) {
          if (R.chance(dt * 0.5)) {
            w.state = 'stalk';
          }
        }
      } else if (w.state === 'stalk') {
        // Close in slowly, belly low.
        w.x += (dx / dist) * C.WOLF_SPEED * 0.9 * dt;
        w.y += (dy / dist) * C.WOLF_SPEED * 0.9 * dt;
        if (dist < 150) {
          w.state = 'lunge';
          w.lungeX = dx / dist;
          w.lungeY = dy / dist;
          w.lungeT = 0.45;
        }
        if (inFirelight(world, player, w.x, w.y)) w.state = 'circle';
      } else if (w.state === 'lunge') {
        w.lungeT -= dt;
        w.x += w.lungeX * C.WOLF_LUNGE_SPEED * dt;
        w.y += w.lungeY * C.WOLF_LUNGE_SPEED * dt;
        // A fence in the way stops the lunge cold and sends the wolf back.
        if (fenceBetween(world, w.x - w.lungeX * 30, w.y - w.lungeY * 30, w.x, w.y)) {
          w.state = 'flee';
          w.fleeT = 2.5;
          continue;
        }
        if (dist < C.PLAYER_RADIUS + 18 && w.biteCooldown <= 0) {
          w.biteCooldown = 1.2;
          w.state = 'flee';
          w.fleeT = 2;
          onBite(C.WOLF_BITE);
        }
        if (w.lungeT <= 0) w.state = 'circle';
      }
    }
    // Drop wolves that have fled far off into the dark.
    for (let i = pack.length - 1; i >= 0; i--) {
      const w = pack[i];
      const dx = w.x - player.x;
      const dy = w.y - player.y;
      if (w.state === 'flee' && dx * dx + dy * dy > 900 * 900) pack.splice(i, 1);
      if (!isNight && dx * dx + dy * dy > 1100 * 1100) pack.splice(i, 1);
    }
  }

  // A spear click near a wolf drives it off; returns true when one was hit.
  function spearHit(pack, x, y, range) {
    for (const w of pack) {
      const dx = w.x - x;
      const dy = w.y - y;
      if (dx * dx + dy * dy < range * range) {
        w.state = 'flee';
        w.fleeT = 4;
        return true;
      }
    }
    return false;
  }

  return {
    createWolf: createWolf,
    spawnNightPack: spawnNightPack,
    inFirelight: inFirelight,
    fenceBetween: fenceBetween,
    update: update,
    spearHit: spearHit,
  };
})();
