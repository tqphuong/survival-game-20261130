// Ember Isle — tuning and palette. One palette for world and HUD so the
// whole game reads as a single place: deep teal water, moss-green island,
// warm amber firelight, parchment HUD.
export const CONFIG = {
  worldRadius: 560, // island radius in world units
  viewWidth: 1280,
  viewHeight: 800,
  dayLengthSec: 120, // one full day+night cycle
  nightStart: 0.55, // fraction of the day when dusk begins
  nightEnd: 0.95, // fraction when dawn breaks
  playerSpeed: 170,
  playerRadius: 16,
  gatherRange: 78,
  gatherTimeSec: 0.55,
  wolfSpeed: 118,
  wolfRadius: 15,
  wolfDamage: 9,
  wolfAttackCooldownSec: 0.9,
  fireLightRadius: 190,
  torchLightRadius: 130,
  fireFuelMaxSec: 90,
  hungerDrainPerSec: 0.55, // hunger 0..100, drains over a day
  starveDamagePerSec: 2.2,
  healthRegenPerSec: 1.6, // only while fed and near fire
  winDay: 5, // survive to the dawn of day 5 to win
  startWood: 0,
  startStone: 0,
  startBerries: 2,
};

export const PALETTE = {
  waterDeep: '#0e3a44',
  water: '#14606b',
  waterShallow: '#1d7d84',
  sand: '#d9c08a',
  sandWet: '#bfa468',
  grass: '#4d7a3a',
  grassDark: '#3c6130',
  grassLight: '#6b9a4a',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#4c8a3a',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berryBush: '#2e5d33',
  berry: '#c94f6d',
  fireCore: '#ffd76a',
  fireMid: '#ff9a3d',
  fireOuter: '#e4572e',
  ember: '#ff7a3d',
  wolf: '#23232e',
  wolfEye: '#ff5d5d',
  nightTint: 'rgba(8, 12, 42, 0.62)',
  duskTint: 'rgba(64, 28, 64, 0.30)',
  hudPanel: 'rgba(20, 26, 20, 0.82)',
  hudPanelLight: 'rgba(246, 236, 205, 0.94)',
  hudText: '#f6eccd',
  hudTextDark: '#2b2417',
  hudAccent: '#ffb347',
  hudDanger: '#ff5d5d',
  hudGood: '#7ddb7d',
  playerSkin: '#e8b88a',
  playerShirt: '#c96f3f',
  playerHat: '#7a5a34',
};
