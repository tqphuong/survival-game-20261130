// Screenshot staging: ?shot=<scene> sets up a real game state (time of day,
// inventory, built things, wolves) so a screenshot shows the game at its
// best. The game itself renders every scene — this only picks the starting
// state, the same way loading a save would. No scene is faked or drawn by
// hand; remove the parameter and the game starts fresh at dawn.
import { CONFIG } from './config.js';
import { spawnWolf } from './enemies.js';

export function applyShotScene(game, shot) {
  const { player, world, wolves } = game;
  if (!shot) return false;
  const placeNearFire = () => {
    const fire = world.fires[0];
    if (fire) { player.x = fire.x - 60; player.y = fire.y + 30; }
  };
  if (shot === 'day') {
    game.day = 1;
    game.dayTime = 0.22;
    player.wood = 4;
    player.stone = 3;
    player.berries = 5;
    player.meals = 1;
    player.spear = true;
    world.fires.push({ x: 120, y: 60, fuelSec: 70, lit: true });
    world.fences.push({ x: 180, y: 20, hp: 6 }, { x: 60, y: 110, hp: 6 });
    placeNearFire();
    game.log.push('Day 1 — gathered wood, stone and berries; campfire built.');
    return true;
  }
  if (shot === 'night') {
    game.day = 2;
    game.dayTime = 0.72;
    player.wood = 6;
    player.stone = 2;
    player.berries = 3;
    player.meals = 1;
    player.spear = true;
    player.torch = true;
    player.torchLit = true;
    player.health = 82;
    player.hunger = 58;
    world.fires.push({ x: 100, y: 40, fuelSec: 64, lit: true });
    world.fences.push({ x: 190, y: -30, hp: 6 }, { x: 40, y: 120, hp: 4 });
    world.rain = 0.35;
    spawnWolf(wolves, 300, -40);
    spawnWolf(wolves, 260, 150);
    spawnWolf(wolves, -260, 90);
    placeNearFire();
    game.log.push('Night 2 — shadow wolves circle the firelight.');
    game.log.push('Stay in the glow, or swing your spear (click).');
    return true;
  }
  if (shot === 'gather') {
    game.day = 1;
    game.dayTime = 0.3;
    player.wood = 2;
    player.stone = 1;
    player.berries = 6;
    const bush = world.bushes.find((b) => b.berries > 0);
    if (bush) {
      player.x = bush.x - 60;
      player.y = bush.y + 40;
      player.gatherTarget = { kind: 'bush', node: bush, dist: 60 };
      player.gatherProgress = 0.6;
      // Keep the gather held so the progress ring stays on screen.
      game.holdGather = true;
    }
    game.log.push('Gathering berries — hold click near a bush, tree or rock.');
    return true;
  }
  if (shot === 'craft') {
    game.day = 1;
    game.dayTime = 0.45;
    player.wood = 8;
    player.stone = 5;
    player.berries = 4;
    player.spear = true;
    world.fires.push({ x: 130, y: 70, fuelSec: 80, lit: true });
    world.fences.push({ x: 190, y: 30, hp: 6 });
    placeNearFire();
    game.log.push('Crafted a spear and a campfire — now a fence keeps the wolves out.');
    game.log.push('Press 5 by the fire to cook a berry stew.');
    return true;
  }
  return false;
}

export { CONFIG };
