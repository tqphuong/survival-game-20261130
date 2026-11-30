// Ember Isle — game loop and rules: the day/night clock, wolf spawning,
// gathering, crafting keys, eating, winning and losing.
import { CONFIG } from './config.js';
import { createInput } from './input.js';
import { createWorld, nearestNode, nearestLitFire, clampToIsland } from './world.js';
import { createPlayer, movePlayer, tickNeeds, eatBerries, gatherFrom, damagePlayer } from './player.js';
import { createWolves, spawnWolf, updateWolves, spearHit, removeDeadWolves } from './enemies.js';
import { RECIPES, craft, feedFire } from './crafting.js';
import { createRenderer, daylight } from './render.js';
import { createAudio } from './audio.js';
import { applyShotScene } from './shots.js';
import { clamp, distance } from './random.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const audio = createAudio();

const game = {
  state: 'title', // title | playing | won | lost
  day: 1,
  dayTime: 0.08, // 0..1 through the day
  world: createWorld(20261130),
  player: createPlayer(),
  wolves: createWolves(),
  log: ['Washed up on Ember Isle. Gather wood, stone and berries — survive 5 days.'],
  wolvesSpawnedTonight: 0,
  wolvesTonight: 0,
  timeSec: 0,
  lastFrameSec: 0,
  shotMode: false,
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  game.shotMode = applyShotScene(game, shot);
  if (game.shotMode) game.state = 'playing';
}

function log(message) {
  game.log.push(message);
  if (game.log.length > 8) game.log.shift();
  statusEl.textContent = message;
}

function startGame() {
  game.state = 'playing';
  log('Day 1 — gather by day, keep a fire burning by night.');
}

function winGame() {
  game.state = 'won';
  log(`You survived ${CONFIG.winDay} days on Ember Isle!`);
}

function loseGame(reason) {
  game.state = 'lost';
  game.loseReason = reason;
  log(reason);
}

function isNight() {
  return game.dayTime >= CONFIG.nightStart && game.dayTime < CONFIG.nightEnd;
}

function update(dt) {
  const { player, world } = game;
  game.timeSec += dt;

  // Rain drifts in and out; it never puts the fire out, but it is weather.
  const rainTarget = isNight() && Math.sin(game.timeSec * 0.05) > 0.2 ? 0.4 : 0;
  world.rain += (rainTarget - world.rain) * dt * 0.3;
  for (const drop of world.raindrops) {
    drop.y += drop.speed * dt;
    if (drop.y > 520) { drop.y = -520; drop.x = (Math.random() - 0.5) * 1400; }
  }

  // The clock: a full day/night cycle every dayLengthSec seconds.
  game.dayTime += dt / CONFIG.dayLengthSec;
  if (game.dayTime >= 1) {
    game.dayTime -= 1;
    game.day += 1;
    game.wolvesSpawnedTonight = 0;
    if (game.day > CONFIG.winDay) { winGame(); return; }
    log(`Dawn of day ${game.day} — you survived the night.`);
    if (game.day === 3) log('The wolves grow bolder from tonight.');
  }

  // Campfires burn fuel; an unfed fire goes out.
  for (const fire of world.fires) {
    if (fire.lit) {
      fire.fuelSec -= dt;
      if (fire.fuelSec <= 0) {
        fire.lit = false;
        log('Your campfire burned out — feed it wood (F) before dark.');
      }
    }
  }

  // Movement.
  const axis = input.moveAxis();
  movePlayer(player, axis, dt, world);
  const clamped = clampToIsland(player.x, player.y, CONFIG.playerRadius);
  player.x = clamped.x;
  player.y = clamped.y;

  // Hunger, health, and recovery by the fire.
  const fireNear = nearestLitFire(world, player.x, player.y, 150);
  tickNeeds(player, dt, Boolean(fireNear));
  if (player.health <= 0) { loseGame(player.hunger <= 0 ? 'You starved on Ember Isle.' : 'The wolves got you.'); return; }

  // Night spawning: more wolves each night, capped.
  if (isNight()) {
    game.wolvesTonight = Math.min(2 + game.day, 6);
    if (game.wolvesSpawnedTonight < game.wolvesTonight && game.wolves.length < game.wolvesTonight) {
      const angle = Math.random() * Math.PI * 2;
      const r = CONFIG.worldRadius - 40;
      spawnWolf(game.wolves, Math.cos(angle) * r, Math.sin(angle) * r);
      game.wolvesSpawnedTonight += 1;
      if (game.wolvesSpawnedTonight === 1) {
        log('Something moves in the dark — shadow wolves!');
        audio.wolfHowl();
      }
    }
  }

  // Wolves hunt; a bite hurts.
  const result = updateWolves(game.wolves, player, world, dt, isNight());
  if (result.bite) {
    damagePlayer(player, CONFIG.wolfDamage);
    audio.hurt();
    log('A wolf bit you! Get back to the firelight or fight back (click).');
    if (player.health <= 0) { loseGame('The wolves got you.'); return; }
  }
  const removed = removeDeadWolves(game.wolves);
  if (removed > 0) {
    audio.wolfDie();
    log(`Drove off a shadow wolf. ${game.wolves.length} still out there.`);
  }

  // Mouse: click gathers the nearest node, or swings the spear at wolves.
  if (input.consumeClick()) {
    const wolfNear = game.wolves.some((w) => distance(w.x, w.y, player.x, player.y) < 95);
    if (player.spear && wolfNear) {
      player.swingTimer = 0.3;
      const hits = spearHit(game.wolves, player);
      audio.chop();
      if (hits > 0) log(`Spear swing hit ${hits} ${hits === 1 ? 'wolf' : 'wolves'}!`);
      else log('Spear swing missed — the wolf circled away.');
    } else {
      const target = nearestNode(world, player.x, player.y, CONFIG.gatherRange);
      if (target) {
        player.gatherTarget = target;
        player.gatherProgress = 0;
      }
    }
  }

  // Hold mouse to keep gathering the targeted node. A staged screenshot
  // scene (shots.js) holds the gather down the same way, so its progress
  // ring shows in the render.
  const gathering = input.mouse.down || game.holdGather;
  if (gathering && player.gatherTarget) {
    const target = player.gatherTarget;
    const amount = target.kind === 'tree' ? target.node.wood : target.kind === 'rock' ? target.node.stone : target.node.berries;
    if (amount <= 0 || distance(player.x, player.y, target.node.x, target.node.y) > CONFIG.gatherRange + 30) {
      player.gatherTarget = null;
      player.gatherProgress = 0;
    } else {
      player.gatherProgress += dt / CONFIG.gatherTimeSec;
      if (player.gatherProgress >= 1) {
        const got = gatherFrom(player, target);
        audio.pickup();
        if (got) log(`${got} — ${target.kind === 'tree' ? 'chop another?' : target.kind === 'rock' ? 'mine another?' : 'pick another?'}`);
        player.gatherProgress = 0;
        const left = target.kind === 'tree' ? target.node.wood : target.kind === 'rock' ? target.node.stone : target.node.berries;
        if (left <= 0) player.gatherTarget = null;
      }
    }
  } else {
    player.gatherProgress = 0;
    if (!gathering) player.gatherTarget = null;
  }

  // Crafting keys, eating, feeding the fire, sound toggle.
  for (const recipe of RECIPES) {
    if (input.wasPressed(recipe.key)) {
      const message = craft(player, world, recipe);
      if (message) log(message);
      if (message && !message.startsWith('need') && !message.startsWith('you already') && !message.startsWith('stew needs')) audio.craft();
      else if (message) audio.denied();
    }
  }
  if (input.wasPressed('q')) {
    const message = eatBerries(player);
    if (message) { log(message); audio.eat(); }
    else { log('Nothing to eat — gather berries first.'); audio.denied(); }
  }
  if (input.wasPressed('f')) {
    const message = feedFire(player, world);
    if (message) log(message);
    if (message && message.startsWith('fed')) audio.fire();
  }
  if (input.wasPressed('m')) {
    const on = audio.toggle();
    log(on ? 'Sound on.' : 'Sound off.');
  }
  input.consumePressed();

  // Torch burns only while carried; it is the light you take with you.
  player.torchLit = player.torch;
}

function drawTitle() {
  renderer.drawWorld(game, game.timeSec);
  const w = renderer.viewW();
  const h = renderer.viewH();
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6eccd';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBER ISLE', w / 2, h / 2 - 90);
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('A castaway survival game — gather by day, keep the fire lit by night.', w / 2, h / 2 - 52);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#f6eccd';
  ctx.fillText('WASD / arrows to move · click near a tree, rock or bush to gather', w / 2, h / 2 + 6);
  ctx.fillText('1 Campfire · 2 Torch · 3 Spear · 4 Fence · 5 Stew · F feed fire · Q eat · M mute', w / 2, h / 2 + 34);
  ctx.fillText('Shadow wolves hunt after dark. Firelight holds them back. Survive 5 days.', w / 2, h / 2 + 62);
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  const pulse = 0.7 + Math.sin(game.timeSec * 3) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillText('— press SPACE or click to begin —', w / 2, h / 2 + 110);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawEnd(won) {
  renderer.drawWorld(game, game.timeSec);
  const w = renderer.viewW();
  const h = renderer.viewH();
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(8, 12, 20, 0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7ddb7d' : '#ff5d5d';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'YOU SURVIVED!' : 'THE ISLE CLAIMS YOU', w / 2, h / 2 - 40);
  ctx.fillStyle = '#f6eccd';
  ctx.font = '19px Georgia, serif';
  ctx.fillText(
    won
      ? `Five dawns on Ember Isle — rescued at last, with ${game.player.wood} wood and ${game.player.stone} stone to spare.`
      : game.loseReason || 'Your journey ends here.',
    w / 2, h / 2 + 4,
  );
  ctx.fillText('Press R to wash up on the shore again.', w / 2, h / 2 + 40);
  ctx.textAlign = 'left';
}

function frame(nowMs) {
  const nowSec = nowMs / 1000;
  const dt = clamp(nowSec - (game.lastFrameSec || nowSec), 0, 0.05);
  game.lastFrameSec = nowSec;

  if (game.state === 'title') {
    game.timeSec += dt;
    if (input.wasPressed('space') || input.wasPressed('enter') || input.consumeClick()) startGame();
    input.consumePressed();
    drawTitle();
  } else if (game.state === 'playing') {
    update(dt);
    if (game.state === 'playing') renderer.drawWorld(game, game.timeSec);
    else if (game.state === 'won') drawEnd(true);
    else drawEnd(false);
  } else {
    game.timeSec += dt;
    if (input.wasPressed('r')) window.location.reload();
    input.consumePressed();
    drawEnd(game.state === 'won');
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
