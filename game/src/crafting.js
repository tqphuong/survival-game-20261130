// Crafting: every recipe spends one resource to answer a danger.
// Campfire (light + warmth + cooking) answers the night; torch answers the
// dark away from camp; spear answers wolves; fence answers their lunge;
// stew answers hunger better than raw berries, but only by a fire.
import { CONFIG } from './config.js';
import { nearestLitFire } from './world.js';

export const RECIPES = [
  {
    key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 3, stone: 2 },
    hint: 'Light + warmth. Wolves will not cross its glow. Burns wood as fuel.',
  },
  {
    key: '2', id: 'torch', name: 'Torch', cost: { wood: 1 },
    hint: 'Carry light with you. Wolves keep a little distance from it.',
  },
  {
    key: '3', id: 'spear', name: 'Wooden spear', cost: { wood: 2, stone: 1 },
    hint: 'Click to swing. Drives a wolf off, three hits to kill.',
  },
  {
    key: '4', id: 'fence', name: 'Branch fence', cost: { wood: 2 },
    hint: 'A post wolves cannot cross. They chew it down over time.',
  },
  {
    key: '5', id: 'stew', name: 'Berry stew', cost: { berries: 2 },
    hint: 'Needs a lit campfire nearby. +45 food, +8 health. Raw berries give only +14.',
  },
];

export function canAfford(player, recipe) {
  for (const [item, amount] of Object.entries(recipe.cost)) {
    if ((player[item] ?? 0) < amount) return false;
  }
  return true;
}

export function missingFor(player, recipe) {
  const missing = [];
  for (const [item, amount] of Object.entries(recipe.cost)) {
    const have = player[item] ?? 0;
    if (have < amount) missing.push(`${amount - have} more ${item}`);
  }
  return missing;
}

// Try to craft. Returns a message for the log, or null when it cannot be done.
export function craft(player, world, recipe) {
  if (recipe.id === 'torch' && player.torch) return 'you already carry a torch';
  if (recipe.id === 'spear' && player.spear) return 'you already carry a spear';
  if (!canAfford(player, recipe)) return `need ${missingFor(player, recipe).join(', ')}`;
  if (recipe.id === 'stew' && !nearestLitFire(world, player.x, player.y, 130)) {
    return 'stew needs a lit campfire nearby';
  }
  for (const [item, amount] of Object.entries(recipe.cost)) player[item] -= amount;

  if (recipe.id === 'campfire') {
    world.fires.push({ x: player.x + player.facing * 34, y: player.y + 26, fuelSec: CONFIG.fireFuelMaxSec, lit: true });
    return 'campfire built — its light holds the night back';
  }
  if (recipe.id === 'torch') {
    player.torch = true;
    player.torchLit = true;
    return 'torch lit — carry the light with you';
  }
  if (recipe.id === 'spear') {
    player.spear = true;
    return 'spear crafted — click to swing at wolves';
  }
  if (recipe.id === 'fence') {
    world.fences.push({ x: player.x + player.facing * 40, y: player.y, hp: 6 });
    return 'branch fence raised — wolves cannot cross it';
  }
  if (recipe.id === 'stew') {
    player.meals += 1;
    return 'berry stew cooked — press Q to eat it';
  }
  return null;
}

// Feed the nearest campfire with wood to keep it burning.
export function feedFire(player, world) {
  const fire = nearestLitFire(world, player.x, player.y, 120);
  if (!fire) return null;
  if (player.wood < 1) return 'no wood to feed the fire with';
  if (fire.fuelSec >= CONFIG.fireFuelMaxSec) return 'the fire is already well fed';
  player.wood -= 1;
  fire.fuelSec = Math.min(CONFIG.fireFuelMaxSec, fire.fuelSec + 30);
  return 'fed the fire (+30s of light)';
}
