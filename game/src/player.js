// The castaway: position, health, hunger, and the small inventory.
// Gathering and eating live here; crafting lives in crafting.js.
import { CONFIG } from './config.js';
import { clamp } from './random.js';

export function createPlayer() {
  return {
    x: 0,
    y: 0,
    facing: 1, // 1 right, -1 left
    moving: false,
    walkPhase: 0,
    health: 100,
    hunger: 100,
    wood: CONFIG.startWood,
    stone: CONFIG.startStone,
    berries: CONFIG.startBerries,
    meals: 0, // cooked berry meals
    spear: false,
    torch: false,
    torchLit: false,
    gatherProgress: 0, // 0..1 while holding a gather
    gatherTarget: null,
    swingTimer: 0, // spear swing animation
    hurtTimer: 0, // red flash after taking damage
    eatCooldownSec: 0,
  };
}

export function movePlayer(player, axis, dt, world) {
  const speed = CONFIG.playerSpeed;
  let nx = player.x + axis.x * speed * dt;
  let ny = player.y + axis.y * speed * dt;
  // Fences stop the player; the shore stops everyone.
  const blocked = world.fences.some((f) => f.hp > 0 && Math.hypot(nx - f.x, ny - f.y) < 16 + 14);
  if (!blocked) {
    player.x = nx;
    player.y = ny;
  }
  const r = Math.hypot(player.x, player.y);
  const max = CONFIG.worldRadius - CONFIG.playerRadius - 6;
  if (r > max) {
    const s = max / r;
    player.x *= s;
    player.y *= s;
  }
  player.moving = axis.x !== 0 || axis.y !== 0;
  if (axis.x !== 0) player.facing = axis.x > 0 ? 1 : -1;
  if (player.moving) player.walkPhase += dt * 9;
}

// Hunger ticks down; starving drains health. Eating restores hunger.
export function tickNeeds(player, dt, nearFire) {
  player.hunger = clamp(player.hunger - CONFIG.hungerDrainPerSec * dt, 0, 100);
  if (player.hunger <= 0) {
    player.health = clamp(player.health - CONFIG.starveDamagePerSec * dt, 0, 100);
  } else if (player.hunger > 40 && nearFire && player.health > 0) {
    // Warm, fed and safe by the fire: slow recovery.
    player.health = clamp(player.health + CONFIG.healthRegenPerSec * dt, 0, 100);
  }
  if (player.eatCooldownSec > 0) player.eatCooldownSec -= dt;
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
  if (player.swingTimer > 0) player.swingTimer -= dt;
}

export function eatBerries(player) {
  if (player.eatCooldownSec > 0) return null;
  if (player.berries > 0) {
    player.berries -= 1;
    player.hunger = clamp(player.hunger + 14, 0, 100);
    player.eatCooldownSec = 0.5;
    return 'ate a handful of berries (+14 food)';
  }
  if (player.meals > 0) {
    player.meals -= 1;
    player.hunger = clamp(player.hunger + 45, 0, 100);
    player.health = clamp(player.health + 8, 0, 100);
    player.eatCooldownSec = 0.5;
    return 'ate a hot berry stew (+45 food, +8 health)';
  }
  return null;
}

// Take one yield from a node; returns what was gathered, or null.
export function gatherFrom(player, target) {
  const { kind, node } = target;
  if (kind === 'tree' && node.wood > 0) {
    node.wood -= 1;
    player.wood += 1;
    return '+1 wood';
  }
  if (kind === 'rock' && node.stone > 0) {
    node.stone -= 1;
    player.stone += 1;
    return '+1 stone';
  }
  if (kind === 'bush' && node.berries > 0) {
    node.berries -= 1;
    player.berries += 1;
    return '+1 berries';
  }
  return null;
}

export function damagePlayer(player, amount) {
  if (player.health <= 0) return;
  player.health = clamp(player.health - amount, 0, 100);
  player.hurtTimer = 0.35;
}
