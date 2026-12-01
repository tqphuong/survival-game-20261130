// Ember Isle — shared tuning numbers. One place for every magic number so
// balancing the game means editing this file and nothing else.
window.EmberConfig = {
  // World
  WORLD_W: 2200,
  WORLD_H: 1600,
  VIEW_W: 1280,
  VIEW_H: 720,

  // Clock: one full day is 120 seconds. Day runs 06:00-18:00, night 18:00-06:00.
  DAY_LENGTH_SEC: 120,
  NIGHT_START: 0.5, // fraction of the day when dusk falls
  DAYS_TO_WIN: 5, // survive until the dawn of day 5

  // Player
  PLAYER_SPEED: 175,
  PLAYER_RADIUS: 16,
  MAX_HEALTH: 100,
  MAX_HUNGER: 100,
  HUNGER_PER_SEC: 0.55, // hunger drains all day, faster at night
  HUNGER_NIGHT_MULT: 1.6,
  STARVE_DPS: 4, // health lost per second while hunger is empty
  WOLF_BITE: 12,

  // Gathering: hold the mouse on a node; each stage takes this long.
  GATHER_SECONDS: 0.9,
  GATHER_RANGE: 130, // how close the player must stand to a node
  NODE_HITS: 3, // gathers before a node is spent
  NODE_REGROW_SEC: 75,

  // Crafting recipes: key -> { name, cost, needs }
  RECIPES: {
    1: { name: 'Campfire', cost: { wood: 3, stone: 2 }, needs: 'open ground' },
    2: { name: 'Torch', cost: { wood: 1 }, needs: 'nothing' },
    3: { name: 'Spear', cost: { wood: 2, stone: 1 }, needs: 'nothing' },
    4: { name: 'Branch fence', cost: { wood: 2 }, needs: 'open ground' },
    5: { name: 'Berry stew', cost: { berries: 2 }, needs: 'lit campfire nearby' },
  },
  CAMPFIRE_LIGHT_SEC: 90, // a fresh campfire burns this long
  FEED_ADDS_SEC: 30, // F feeds one wood for +30 s of light
  TORCH_LIGHT_SEC: 60,
  FIRE_HOLD_RADIUS: 190, // wolves will not cross inside this of a lit fire
  FENCE_BLOCK_RADIUS: 26,

  // Wolves
  WOLF_COUNT_NIGHT: 3,
  WOLF_SPEED: 95,
  WOLF_LUNGE_SPEED: 260,
  WOLF_CIRCLE_RADIUS: 240,
  WOLF_SPAWN_DIST: 520,

  // Food
  BERRY_FOOD: 22,
  STEW_FOOD: 55,
  STEW_HEAL: 12,

  // Colours (the island's palette, reused by the renderer)
  PALETTE: {
    waterDeep: '#1d4e6b',
    waterShallow: '#2e7d9b',
    sand: '#e3cd8f',
    grass: '#5d9b4a',
    grassDark: '#4c8340',
    grassLight: '#79b25e',
    treeTrunk: '#6b4a2b',
    treeLeaf: '#2f6b2a',
    treeLeafLight: '#4c8a3c',
    rock: '#8d8d94',
    rockDark: '#6f6f76',
    berry: '#c0392b',
    playerSkin: '#e8b98a',
    playerShirt: '#b8452f',
    playerPants: '#3a4a6b',
    wolf: '#3a3a44',
    wolfEye: '#ffd23e',
    fireCore: '#ffd23e',
    fireMid: '#ff7b2f',
    fireEdge: '#e23c1e',
    nightTint: 'rgba(8, 16, 52, 0.62)',
  },
};
