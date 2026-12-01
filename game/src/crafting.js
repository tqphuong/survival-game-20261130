// Ember Isle — crafting. Number keys turn gathered stock into tools and
// shelter; each recipe names its cost and what it needs nearby. The module
// never touches the screen: it returns what happened and the caller reports it.
window.EmberCrafting = (function () {
  const C = window.EmberConfig;

  // Try to craft recipe `key` at the player's feet. Returns a result object
  // the game loop turns into a message and a sound.
  function craft(world, player, key) {
    const recipe = C.RECIPES[key];
    if (!recipe) return { ok: false, why: 'no recipe' };
    if (!window.EmberPlayer.hasItems(player, recipe.cost)) {
      return { ok: false, why: 'need more ' + missingList(player, recipe.cost) };
    }
    if (key === '5') {
      // Berry stew needs a lit campfire close by.
      const fire = window.EmberWorld.nearestLitFire(world, player.x, player.y, 170);
      if (!fire) return { ok: false, why: 'stew needs a lit campfire nearby' };
    }
    window.EmberPlayer.spendItems(player, recipe.cost);
    if (key === '1') {
      window.EmberWorld.addCampfire(world, player.x + 46 * player.facing, player.y + 24);
      return { ok: true, made: 'campfire' };
    }
    if (key === '4') {
      window.EmberWorld.addFence(world, player.x + 52 * player.facing, player.y, player.facing > 0 ? 0 : Math.PI);
      return { ok: true, made: 'fence' };
    }
    if (key === '2') {
      player.inv.torch += 1;
      player.hasTorchLit = true;
      player.torchSec = C.TORCH_LIGHT_SEC;
      return { ok: true, made: 'torch' };
    }
    if (key === '3') {
      player.inv.spear += 1;
      return { ok: true, made: 'spear' };
    }
    if (key === '5') {
      player.inv.stew += 1;
      return { ok: true, made: 'stew' };
    }
    return { ok: false, why: 'no recipe' };
  }

  function missingList(player, cost) {
    const missing = [];
    for (const k of Object.keys(cost)) {
      const have = player.inv[k] || 0;
      if (have < cost[k]) missing.push((cost[k] - have) + ' ' + k);
    }
    return missing.join(', ');
  }

  // F feeds the nearest lit campfire one wood for +30 s of light.
  function feedFire(world, player) {
    const fire = window.EmberWorld.nearestLitFire(world, player.x, player.y, 220);
    if (!fire) return { ok: false, why: 'no lit campfire nearby' };
    if (player.inv.wood < 1) return { ok: false, why: 'need 1 wood to feed the fire' };
    player.inv.wood -= 1;
    fire.fuelSec += C.FEED_ADDS_SEC;
    return { ok: true, made: 'fed fire' };
  }

  // A one-line summary of every recipe for the help panel.
  function helpLines() {
    return [
      '1 Campfire — 3 wood, 2 stone',
      '2 Torch — 1 wood (light)',
      '3 Spear — 2 wood, 1 stone (click a wolf)',
      '4 Fence — 2 wood (blocks lunges)',
      '5 Berry stew — 2 berries, at a lit fire',
      'F feed fire (+30 s) · Q eat · M mute',
    ];
  }

  return {
    craft: craft,
    feedFire: feedFire,
    helpLines: helpLines,
  };
})();
