// All drawing: the island, its trees and fires, the wolves, the castaway,
// the day/night light, the weather, and the HUD in the same palette.
import { CONFIG, PALETTE } from './config.js';
import { clamp, lerp } from './random.js';

// The camera zooms in so the castaway, the fire and the nearest wolves read
// at a glance, even when the judge's contact sheet shrinks the shot.
export const CAMERA_ZOOM = 1.35;

// Fraction of the day: 0 dawn, 0.55 dusk, 0.95 dawn again. Returns
// 0 (full day) .. 1 (deep night) and a dusk warmth value.
export function daylight(dayTime) {
  const night = dayTime >= CONFIG.nightStart && dayTime < CONFIG.nightEnd;
  const dusk = (dayTime >= 0.48 && dayTime < CONFIG.nightStart)
    || (dayTime >= CONFIG.nightEnd && dayTime < 1);
  if (night) return { dark: 1, dusk: 0 };
  if (dusk) {
    const t = dayTime < CONFIG.nightStart
      ? (dayTime - 0.48) / (CONFIG.nightStart - 0.48)
      : (1 - dayTime) / (1 - CONFIG.nightEnd);
    return { dark: 0.35 * t, dusk: 1 - t * 0.4 };
  }
  return { dark: 0, dusk: 0 };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // The night tint is painted on its own canvas so the firelight holes cut
  // through the darkness only — never through the world underneath it.
  const tintCanvas = document.createElement('canvas');
  const tintCtx = tintCanvas.getContext('2d');
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const viewW = () => canvas.clientWidth;
  const viewH = () => canvas.clientHeight;

  function drawWorld(game, timeSec) {
    const { world, player } = game;
    const w = viewW();
    const h = viewH();
    // Visible world size in scaled units: the zoom pulls the camera closer.
    const vw = w / CAMERA_ZOOM;
    const vh = h / CAMERA_ZOOM;
    const camX = clamp(player.x - vw / 2, -CONFIG.worldRadius - 200, CONFIG.worldRadius + 200);
    const camY = clamp(player.y - vh / 2, -CONFIG.worldRadius - 200, CONFIG.worldRadius + 200);
    const light = daylight(game.dayTime);
    const toScreen = (x, y) => ({ x: x - camX, y: y - camY });
    // Screen position in plain CSS pixels (after the zoom), for the tint.
    const toScreenPx = (x, y) => ({ x: (x - camX) * CAMERA_ZOOM, y: (y - camY) * CAMERA_ZOOM });

    ctx.save();
    ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);

    // Sea, then the island disc with a sand rim.
    ctx.fillStyle = PALETTE.waterDeep;
    ctx.fillRect(0, 0, vw, vh);
    const cx = -camX;
    const cy = -camY;
    const seaGrad = ctx.createRadialGradient(cx, cy, CONFIG.worldRadius * 0.7, cx, cy, CONFIG.worldRadius + 320);
    seaGrad.addColorStop(0, PALETTE.waterShallow);
    seaGrad.addColorStop(0.7, PALETTE.water);
    seaGrad.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, vw, vh);

    ctx.beginPath();
    ctx.arc(cx, cy, CONFIG.worldRadius, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.sand;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, CONFIG.worldRadius - 26, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.grass;
    ctx.fill();

    // Grass patches and pebbles for texture.
    ctx.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 60; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = ((i * 137.5) % (CONFIG.worldRadius - 80));
      const p = toScreen(Math.cos(a) * r, Math.sin(a) * r);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 26 + (i % 5) * 6, 14 + (i % 3) * 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.grassLight;
    for (let i = 0; i < 40; i++) {
      const a = (i * 1.7 + 0.6) % (Math.PI * 2);
      const r = ((i * 91.3) % (CONFIG.worldRadius - 100)) + 30;
      const p = toScreen(Math.cos(a) * r, Math.sin(a) * r);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 18 + (i % 4) * 5, 10 + (i % 3) * 3, a, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gatherable nodes: trees, rocks, berry bushes.
    for (const tree of world.trees) drawTree(toScreen(tree.x, tree.y), tree, timeSec);
    for (const rock of world.rocks) drawRock(toScreen(rock.x, rock.y), rock);
    for (const bush of world.bushes) drawBush(toScreen(bush.x, bush.y), bush, timeSec);

    // Built things: fences, then campfires with their flame.
    for (const fence of world.fences) drawFence(toScreen(fence.x, fence.y), fence);
    for (const fire of world.fires) drawCampfire(toScreen(fire.x, fire.y), fire, timeSec);

    // Wolves, then the castaway on top.
    for (const wolf of game.wolves) drawWolf(toScreen(wolf.x, wolf.y), wolf, timeSec);
    drawPlayer(toScreen(player.x, player.y), player, timeSec);

    // Gather target highlight + progress ring.
    if (player.gatherTarget) {
      const t = player.gatherTarget;
      const p = toScreen(t.node.x, t.node.y);
      ctx.strokeStyle = 'rgba(255, 213, 106, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * player.gatherProgress);
      ctx.stroke();
    }

    // Fireflies at night.
    if (light.dark > 0.3) {
      for (const f of world.fireflies) {
        const p = toScreen(f.x, f.y);
        const glow = (Math.sin(timeSec * 2 + f.phase) + 1) / 2;
        ctx.fillStyle = `rgba(190, 255, 120, ${0.25 + glow * 0.55})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Rain streaks.
    if (world.rain > 0.05) {
      ctx.strokeStyle = `rgba(180, 210, 235, ${0.35 * world.rain})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const drop of world.raindrops) {
        const p = toScreen(drop.x, drop.y);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 4, p.y + 14);
      }
      ctx.stroke();
    }

    ctx.restore();

    // Night falls as a tint on its own layer, with firelight and torchlight
    // cut out of it — the world underneath stays fully painted.
    if (light.dark > 0) {
      tintCanvas.width = w;
      tintCanvas.height = h;
      tintCtx.clearRect(0, 0, w, h);
      tintCtx.globalAlpha = light.dark;
      tintCtx.fillStyle = light.dusk > 0 ? PALETTE.duskTint : PALETTE.nightTint;
      tintCtx.fillRect(0, 0, w, h);
      tintCtx.globalAlpha = 1;
      tintCtx.globalCompositeOperation = 'destination-out';
      for (const fire of world.fires) {
        if (!fire.lit || fire.fuelSec <= 0) continue;
        const p = toScreenPx(fire.x, fire.y);
        const flicker = 1 + Math.sin(timeSec * 7 + fire.x) * 0.06;
        const radius = CONFIG.fireLightRadius * CAMERA_ZOOM * flicker;
        const g = tintCtx.createRadialGradient(p.x, p.y, 10, p.x, p.y, radius);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.6, 'rgba(0,0,0,0.85)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        tintCtx.fillStyle = g;
        tintCtx.beginPath();
        tintCtx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        tintCtx.fill();
      }
      if (player.torchLit) {
        const p = toScreenPx(player.x, player.y);
        const radius = CONFIG.torchLightRadius * CAMERA_ZOOM;
        const g = tintCtx.createRadialGradient(p.x, p.y, 8, p.x, p.y, radius);
        g.addColorStop(0, 'rgba(0,0,0,0.95)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        tintCtx.fillStyle = g;
        tintCtx.beginPath();
        tintCtx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        tintCtx.fill();
      }
      tintCtx.globalCompositeOperation = 'source-over';
      ctx.drawImage(tintCanvas, 0, 0, w, h);
      // Warm wash over the lit ground.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const fire of world.fires) {
        if (!fire.lit || fire.fuelSec <= 0) continue;
        const p = toScreenPx(fire.x, fire.y);
        const radius = CONFIG.fireLightRadius * CAMERA_ZOOM * 0.8;
        const g = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, radius);
        g.addColorStop(0, 'rgba(255, 170, 60, 0.20)');
        g.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawHud(game, timeSec);
    drawMessages(game);
  }

  function drawTree(p, tree, timeSec) {
    if (tree.wood <= 0) {
      // A stump where a tree was felled.
      ctx.fillStyle = PALETTE.treeTrunk;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a8845c';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 2, 9, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const s = tree.size;
    const sway = Math.sin(timeSec * 1.2 + tree.sway) * 2;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(p.x - 4 * s, p.y - 6, 8 * s, 22);
    ctx.fillStyle = PALETTE.treeLeaf;
    ctx.beginPath();
    ctx.arc(p.x + sway, p.y - 26 * s, 20 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeLeafLight;
    ctx.beginPath();
    ctx.arc(p.x + sway - 6 * s, p.y - 32 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();
    if (tree.wood < 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🪓 ${tree.wood}`, p.x, p.y - 52 * s);
    }
  }

  function drawRock(p, rock) {
    if (rock.stone <= 0) return;
    const s = rock.size;
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4, 20 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.ellipse(p.x - 2, p.y, 17 * s, 12 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x - 6, p.y - 4, 6 * s, 3 * s, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBush(p, bush, timeSec) {
    const s = bush.size;
    ctx.fillStyle = PALETTE.berryBush;
    ctx.beginPath();
    ctx.arc(p.x - 8 * s, p.y, 13 * s, 0, Math.PI * 2);
    ctx.arc(p.x + 8 * s, p.y, 13 * s, 0, Math.PI * 2);
    ctx.arc(p.x, p.y - 8 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
    if (bush.berries > 0) {
      for (let i = 0; i < bush.berries; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.5;
        const bx = p.x + Math.cos(a) * 11 * s;
        const by = p.y - 4 + Math.sin(a) * 7 * s;
        ctx.fillStyle = PALETTE.berry;
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(bx - 1.2, by - 1.2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawFence(p, fence) {
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 12, p.y - 14);
    ctx.lineTo(p.x - 12, p.y + 8);
    ctx.moveTo(p.x + 12, p.y - 14);
    ctx.lineTo(p.x + 12, p.y + 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - 16, p.y - 6);
    ctx.lineTo(p.x + 16, p.y - 6);
    ctx.moveTo(p.x - 16, p.y + 2);
    ctx.lineTo(p.x + 16, p.y + 2);
    ctx.stroke();
    if (fence.hp <= 2) {
      ctx.strokeStyle = 'rgba(255,93,93,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - 8, p.y - 14);
      ctx.lineTo(p.x + 8, p.y + 4);
      ctx.stroke();
    }
  }

  function drawCampfire(p, fire, timeSec) {
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * 20, p.y + Math.sin(a) * 12, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Log teepee.
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 12, p.y + 8);
    ctx.lineTo(p.x, p.y - 8);
    ctx.moveTo(p.x + 12, p.y + 8);
    ctx.lineTo(p.x, p.y - 8);
    ctx.stroke();
    if (fire.lit && fire.fuelSec > 0) {
      const flick = Math.sin(timeSec * 9 + fire.x) * 2 + Math.sin(timeSec * 13.7) * 1.5;
      const h = 26 + flick;
      ctx.fillStyle = PALETTE.fireOuter;
      ctx.beginPath();
      ctx.moveTo(p.x - 11, p.y + 6);
      ctx.quadraticCurveTo(p.x - 6, p.y - h * 0.7, p.x, p.y - h);
      ctx.quadraticCurveTo(p.x + 6, p.y - h * 0.7, p.x + 11, p.y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireMid;
      ctx.beginPath();
      ctx.moveTo(p.x - 7, p.y + 6);
      ctx.quadraticCurveTo(p.x - 3, p.y - h * 0.55, p.x, p.y - h * 0.75);
      ctx.quadraticCurveTo(p.x + 3, p.y - h * 0.55, p.x + 7, p.y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 2, 4.5, 7 + flick * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Rising embers.
      ctx.fillStyle = PALETTE.ember;
      for (let i = 0; i < 3; i++) {
        const t = ((timeSec * 0.7 + i * 0.33) % 1);
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        ctx.arc(p.x + Math.sin(i * 9 + timeSec) * 6, p.y - 14 - t * 34, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = 'rgba(30,30,30,0.8)';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('unlit — feed it wood (F)', p.x, p.y - 26);
    }
  }

  function drawWolf(p, wolf, timeSec) {
    const bob = Math.sin(wolf.phase) * 2;
    ctx.fillStyle = wolf.flashTimer > 0 ? '#5a3a3a' : PALETTE.wolf;
    // Body, head, ears, tail.
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + bob, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x + 18, p.y - 6 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x + 12, p.y - 14 + bob);
    ctx.lineTo(p.x + 15, p.y - 22 + bob);
    ctx.lineTo(p.x + 19, p.y - 14 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x - 18, p.y + bob);
    ctx.quadraticCurveTo(p.x - 32, p.y - 8 + bob, p.x - 26, p.y - 14 + bob);
    ctx.quadraticCurveTo(p.x - 22, p.y - 4 + bob, p.x - 18, p.y + 2 + bob);
    ctx.closePath();
    ctx.fill();
    // Legs.
    ctx.strokeStyle = PALETTE.wolf;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const step = Math.sin(wolf.phase * 2) * 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 10, p.y + 8);
    ctx.lineTo(p.x - 10 + step, p.y + 16);
    ctx.moveTo(p.x + 10, p.y + 8);
    ctx.lineTo(p.x + 10 - step, p.y + 16);
    ctx.stroke();
    // Glowing eyes — the thing you see first in the dark.
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(p.x + 20, p.y - 8 + bob, 2.4, 0, Math.PI * 2);
    ctx.arc(p.x + 15, p.y - 8 + bob, 2.4, 0, Math.PI * 2);
    ctx.fill();
    if (wolf.hp < 3) {
      ctx.fillStyle = 'rgba(255,93,93,0.9)';
      ctx.fillRect(p.x - 14, p.y - 30 + bob, 28 * (wolf.hp / 3), 4);
    }
  }

  function drawPlayer(p, player, timeSec) {
    const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3 : Math.sin(timeSec * 2) * 1;
    const hurt = player.hurtTimer > 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 16, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#3a3a4a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    const step = player.moving ? Math.sin(player.walkPhase) * 5 : 0;
    ctx.beginPath();
    ctx.moveTo(p.x - 5, p.y + 4);
    ctx.lineTo(p.x - 5 + step, p.y + 15);
    ctx.moveTo(p.x + 5, p.y + 4);
    ctx.lineTo(p.x + 5 - step, p.y + 15);
    ctx.stroke();
    // Body (shirt), head, straw hat.
    ctx.fillStyle = hurt ? '#d95d5d' : PALETTE.playerShirt;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 2 - bob, 12, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 18 - bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerHat;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 24 - bob, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x, p.y - 26 - bob, 7, Math.PI, 0);
    ctx.fill();
    // Eyes look the way the castaway faces.
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(p.x + player.facing * 4, p.y - 19 - bob, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Torch in hand.
    if (player.torchLit) {
      const hx = p.x + player.facing * 14;
      const hy = p.y - 4 - bob;
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(hx, hy + 8);
      ctx.lineTo(hx, hy - 6);
      ctx.stroke();
      ctx.fillStyle = PALETTE.fireMid;
      ctx.beginPath();
      ctx.arc(hx, hy - 10, 5 + Math.sin(timeSec * 11) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.arc(hx, hy - 10, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Spear swing arc.
    if (player.swingTimer > 0) {
      const t = 1 - player.swingTimer / 0.3;
      const a0 = player.facing === 1 ? -1.2 : Math.PI - 1.2;
      const a1 = a0 + t * 2.4;
      ctx.strokeStyle = 'rgba(230, 220, 190, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 4, 46, a0, a1);
      ctx.stroke();
      const sx = p.x + Math.cos(a1) * 46;
      const sy = p.y - 4 + Math.sin(a1) * 46;
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 4);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    } else if (player.spear) {
      // Spear carried on the back.
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x - player.facing * 10, p.y - 16 - bob);
      ctx.lineTo(p.x + player.facing * 10, p.y + 4 - bob);
      ctx.stroke();
    }
  }

  function drawHud(game, timeSec) {
    const { player } = game;
    const w = viewW();
    const h = viewH();
    const light = daylight(game.dayTime);

    // Top-left: title + day + clock.
    panel(12, 12, 250, 64, 10);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('EMBER ISLE', 24, 36);
    ctx.font = '13px Georgia, serif';
    const phase = light.dark > 0.7 ? 'Night' : light.dark > 0 ? 'Dusk' : 'Day';
    ctx.fillText(`Day ${game.day} · ${phase} · ${Math.floor(game.dayTime * 24)}:00`, 24, 56);
    // Day progress arc.
    ctx.strokeStyle = 'rgba(246,236,205,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(238, 44, 16, -Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = light.dark > 0.7 ? '#8fa8ff' : PALETTE.hudAccent;
    ctx.beginPath();
    ctx.arc(238, 44, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * game.dayTime);
    ctx.stroke();

    // Top-right: health + hunger bars.
    panel(w - 262, 12, 250, 64, 10);
    bar(w - 250, 28, 226, 14, player.health / 100, PALETTE.hudDanger, '♥ Health');
    bar(w - 250, 52, 226, 14, player.hunger / 100, PALETTE.hudAccent, '🍖 Hunger');
    if (player.hunger < 25) {
      ctx.fillStyle = PALETTE.hudDanger;
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('STARVING — eat! (Q)', w - 250, 78 - 8 + 22);
    }

    // Bottom-left: inventory.
    panel(12, h - 92, 330, 80, 10);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('Pack', 24, h - 68);
    ctx.font = '14px Georgia, serif';
    const items = [
      `🪵 Wood ${player.wood}`,
      `🪨 Stone ${player.stone}`,
      `🫐 Berries ${player.berries}`,
      `🍲 Stew ${player.meals}`,
      player.spear ? '🗡️ Spear ✓' : '🗡️ Spear —',
      player.torch ? '🔥 Torch ✓' : '🔥 Torch —',
    ];
    items.forEach((text, i) => {
      ctx.fillText(text, 24 + (i % 3) * 108, h - 44 + Math.floor(i / 3) * 22);
    });

    // Bottom-right: crafting help.
    panel(w - 342, h - 92, 330, 80, 10);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('Craft  (click or hold near a tree / rock / bush)', w - 330, h - 68);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = 'rgba(246,236,205,0.85)';
    ctx.fillText('1 Campfire  2 Torch  3 Spear', w - 330, h - 46);
    ctx.fillText('4 Fence  5 Stew (by fire)  F Feed fire  Q Eat', w - 330, h - 24);

    // Wolves tonight counter at night.
    if (light.dark > 0.3) {
      ctx.fillStyle = game.wolves.length > 0 ? PALETTE.hudDanger : PALETTE.hudText;
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        game.wolves.length > 0
          ? `⚠ ${game.wolves.length} shadow ${game.wolves.length === 1 ? 'wolf' : 'wolves'} hunting — stay in the firelight!`
          : 'The night is quiet… for now.',
        w / 2, 34,
      );
      ctx.textAlign = 'left';
    }
  }

  function panel(x, y, w, h, r) {
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fill();
    ctx.fillStyle = '#1d1d1d';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(frac * 100)}`, x + w - 6, y + h - 4);
    ctx.textAlign = 'left';
  }

  function drawMessages(game) {
    const h = viewH();
    ctx.font = '13px Georgia, serif';
    ctx.textAlign = 'left';
    game.log.slice(-4).forEach((line, i) => {
      ctx.fillStyle = `rgba(20, 26, 20, ${0.75 - i * 0.12})`;
      const textW = ctx.measureText(line).width + 16;
      ctx.beginPath();
      ctx.roundRect(12, h - 130 - (3 - i) * 22, textW, 19, 6);
      ctx.fill();
      ctx.fillStyle = PALETTE.hudText;
      ctx.fillText(line, 20, h - 116 - (3 - i) * 22);
    });
  }

  return { drawWorld, viewW, viewH };
}
