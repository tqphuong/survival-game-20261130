// Shadow wolves: the night threat. They stalk the player after dark, keep
// their distance from campfire light, and can be driven off with a spear
// or blocked by a fence. By day they slink away and despawn.
import { CONFIG } from './config.js';
import { distance, clamp } from './random.js';
import { nearestLitFire, fenceBlocks } from './world.js';

export function createWolves() {
  return [];
}

export function spawnWolf(wolves, x, y) {
  wolves.push({
    x, y,
    hp: 3,
    state: 'stalk', // stalk | lunge | flee
    stateTimer: 0,
    attackCooldownSec: 0,
    phase: Math.random() * Math.PI * 2,
    flashTimer: 0,
  });
}

export function updateWolves(wolves, player, world, dt, isNight) {
  const fire = nearestLitFire(world, player.x, player.y, 400);
  for (const wolf of wolves) {
    wolf.phase += dt * 6;
    if (wolf.attackCooldownSec > 0) wolf.attackCooldownSec -= dt;
    if (wolf.flashTimer > 0) wolf.flashTimer -= dt;
    if (wolf.stateTimer > 0) wolf.stateTimer -= dt;

    const distToPlayer = distance(wolf.x, wolf.y, player.x, player.y);
    const distToFire = fire ? distance(wolf.x, wolf.y, fire.x, fire.y) : Infinity;

    if (!isNight) {
      // Daylight: wolves flee to the treeline and vanish.
      wolf.state = 'flee';
      const away = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      wolf.x += Math.cos(away) * CONFIG.wolfSpeed * 1.4 * dt;
      wolf.y += Math.sin(away) * CONFIG.wolfSpeed * 1.4 * dt;
      continue;
    }

    if (wolf.state === 'flee') {
      const away = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      wolf.x += Math.cos(away) * CONFIG.wolfSpeed * 1.2 * dt;
      wolf.y += Math.sin(away) * CONFIG.wolfSpeed * 1.2 * dt;
      if (wolf.stateTimer <= 0 && distToPlayer > 260) wolf.state = 'stalk';
      continue;
    }

    // Firelight is a wall: a wolf inside the lit circle backs off.
    if (distToFire < CONFIG.fireLightRadius) {
      const away = Math.atan2(wolf.y - fire.y, wolf.x - fire.x);
      wolf.x += Math.cos(away) * CONFIG.wolfSpeed * 1.1 * dt;
      wolf.y += Math.sin(away) * CONFIG.wolfSpeed * 1.1 * dt;
      continue;
    }

    // Stalk: circle in, then lunge when close.
    if (distToPlayer > 90) {
      const angle = Math.atan2(player.y - wolf.y, player.x - wolf.x) + 0.55; // circling approach
      wolf.x += Math.cos(angle) * CONFIG.wolfSpeed * dt;
      wolf.y += Math.sin(angle) * CONFIG.wolfSpeed * dt;
    } else if (wolf.stateTimer <= 0) {
      wolf.state = 'lunge';
      wolf.stateTimer = 0.55;
    }

    if (wolf.state === 'lunge') {
      const angle = Math.atan2(player.y - wolf.y, player.x - wolf.x);
      wolf.x += Math.cos(angle) * CONFIG.wolfSpeed * 2.1 * dt;
      wolf.y += Math.sin(angle) * CONFIG.wolfSpeed * 2.1 * dt;
      if (wolf.stateTimer <= 0) wolf.state = 'stalk';
    }

    // A fence between wolf and player stops the lunge cold.
    const fence = fenceBlocks(world, wolf.x, wolf.y, CONFIG.wolfRadius);
    if (fence) {
      const away = Math.atan2(wolf.y - fence.y, wolf.x - fence.x);
      wolf.x = fence.x + Math.cos(away) * (14 + CONFIG.wolfRadius + 1);
      wolf.y = fence.y + Math.sin(away) * (14 + CONFIG.wolfRadius + 1);
      fence.hp -= 1;
      wolf.state = 'stalk';
      wolf.stateTimer = 0.8;
    }

    // Bite when in reach.
    if (distToPlayer < CONFIG.playerRadius + CONFIG.wolfRadius + 4 && wolf.attackCooldownSec <= 0) {
      wolf.attackCooldownSec = CONFIG.wolfAttackCooldownSec;
      return { bite: true, wolf };
    }
  }
  return { bite: false, wolf: null };
}

// Spear swing: hits every wolf inside the arc in front of the player.
export function spearHit(wolves, player) {
  let hits = 0;
  for (const wolf of wolves) {
    const d = distance(wolf.x, wolf.y, player.x, player.y);
    if (d > 95) continue;
    const angle = Math.atan2(wolf.y - player.y, wolf.x - player.x);
    const facing = player.facing === 1 ? 0 : Math.PI;
    let diff = Math.abs(angle - facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.1) continue;
    wolf.hp -= 1;
    wolf.flashTimer = 0.25;
    wolf.state = 'flee';
    wolf.stateTimer = 1.6;
    hits += 1;
  }
  return hits;
}

export function removeDeadWolves(wolves) {
  let removed = 0;
  for (let i = wolves.length - 1; i >= 0; i--) {
    const wolf = wolves[i];
    const out = Math.hypot(wolf.x, wolf.y) > CONFIG.worldRadius + 80;
    if (wolf.hp <= 0 || out) {
      wolves.splice(i, 1);
      removed += 1;
    }
  }
  return removed;
}

export { clamp };
