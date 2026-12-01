// Ember Isle — rendering. Canvas 2D, camera follows the player, and the
// night is drawn as a translucent overlay with light cut out around every
// flame — the world is always drawn first, the dark laid over it after, so
// firelight never erases the island. The HUD is DOM (crisp text, readable
// at a glance in a screenshot); this module only updates its numbers.
window.EmberRender = (function () {
  const C = window.EmberConfig;
  const P = C.PALETTE;

  let canvas = null;
  let ctx = null;
  let lightCanvas = null;
  let lightCtx = null;
  let hud = {};

  function init(canvasEl, hudEls) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = C.VIEW_W;
    lightCanvas.height = C.VIEW_H;
    lightCtx = lightCanvas.getContext('2d');
    hud = hudEls;
  }

  // Camera: centred on the player, clamped so it never shows past the map edge.
  function cameraFor(player) {
    let cx = player.x - C.VIEW_W / 2;
    let cy = player.y - C.VIEW_H / 2;
    cx = Math.max(0, Math.min(C.WORLD_W - C.VIEW_W, cx));
    cy = Math.max(0, Math.min(C.WORLD_H - C.VIEW_H, cy));
    return { x: cx, y: cy };
  }

  function drawWater(cam) {
    ctx.fillStyle = P.waterDeep;
    ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
    // Shallow ring: a soft band hugging the shore.
    ctx.fillStyle = P.waterShallow;
    ctx.beginPath();
    const cx = C.WORLD_W / 2 - cam.x;
    const cy = C.WORLD_H / 2 - cam.y;
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.08) {
      const r = window.EmberWorld.shoreRadius(a) + 150;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawIsland(cam, timeSec) {
    const cx = C.WORLD_W / 2 - cam.x;
    const cy = C.WORLD_H / 2 - cam.y;
    // Sand ring.
    ctx.fillStyle = P.sand;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.08) {
      const r = window.EmberWorld.shoreRadius(a) + 30;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    // Grass interior.
    ctx.fillStyle = P.grass;
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.08) {
      const r = window.EmberWorld.shoreRadius(a) - 55;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    // Grass mottling: darker and lighter patches for texture.
    ctx.fillStyle = P.grassDark;
    for (let i = 0; i < 40; i++) {
      const a = i * 2.39996; // golden angle: even spread, no RNG needed
      const r = (i * 137) % 560;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.72;
      ctx.beginPath();
      ctx.ellipse(x, y, 46, 30, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = P.grassLight;
    for (let i = 0; i < 26; i++) {
      const a = i * 2.39996 + 1.1;
      const r = (i * 173 + 90) % 520;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.7;
      ctx.beginPath();
      ctx.ellipse(x, y, 34, 22, a, 0, Math.PI * 2);
      ctx.fill();
    }
    void timeSec;
  }

  function drawDecor(world, cam) {
    for (const d of world.decor) {
      const x = d.x - cam.x;
      const y = d.y - cam.y;
      if (x < -20 || x > C.VIEW_W + 20 || y < -20 || y > C.VIEW_H + 20) continue;
      if (d.kind === 'tuft') {
        ctx.strokeStyle = P.grassDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 4 * d.s, y);
        ctx.lineTo(x - 5 * d.s, y - 8 * d.s);
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 10 * d.s);
        ctx.moveTo(x + 4 * d.s, y);
        ctx.lineTo(x + 5 * d.s, y - 8 * d.s);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#f2e6c8';
        ctx.beginPath();
        ctx.arc(x, y, 3 * d.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawNode(n, cam, timeSec) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    if (x < -80 || x > C.VIEW_W + 80 || y < -80 || y > C.VIEW_H + 80) return;
    const spent = n.hitsLeft <= 0;
    ctx.globalAlpha = spent ? 0.35 : 1;
    if (n.kind === 'tree') {
      const sway = Math.sin(timeSec * 1.2 + n.sway) * 3;
      ctx.fillStyle = P.treeTrunk;
      ctx.fillRect(x - 4, y - 6, 8, 26);
      ctx.fillStyle = P.treeLeaf;
      ctx.beginPath();
      ctx.arc(x + sway, y - 22, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = P.treeLeafLight;
      ctx.beginPath();
      ctx.arc(x - 8 + sway, y - 30, 16, 0, Math.PI * 2);
      ctx.arc(x + 10 + sway, y - 32, 13, 0, Math.PI * 2);
      ctx.fill();
    } else if (n.kind === 'rock') {
      ctx.fillStyle = P.rockDark;
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = P.rock;
      ctx.beginPath();
      ctx.ellipse(x - 3, y, 20, 13, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b9b9c0';
      ctx.beginPath();
      ctx.ellipse(x - 7, y - 5, 8, 4, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Berry bush: a low shrub dotted with red berries.
      ctx.fillStyle = '#2c5b26';
      ctx.beginPath();
      ctx.arc(x, y - 6, 22, 0, Math.PI * 2);
      ctx.arc(x - 14, y, 14, 0, Math.PI * 2);
      ctx.arc(x + 14, y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = P.berry;
      const spots = [[-8, -14], [6, -18], [14, -4], [-14, -2], [0, -8]];
      for (const s of spots) {
        ctx.beginPath();
        ctx.arc(x + s[0], y + s[1], 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawFire(f, cam, timeSec) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    if (x < -120 || x > C.VIEW_W + 120 || y < -120 || y > C.VIEW_H + 120) return;
    // Stone ring.
    ctx.fillStyle = P.rock;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 22, y + Math.sin(a) * 22, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Log teepee.
    ctx.strokeStyle = P.treeTrunk;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 8);
    ctx.lineTo(x + 10, y - 8);
    ctx.moveTo(x + 12, y + 8);
    ctx.lineTo(x - 10, y - 8);
    ctx.stroke();
    if (!f.lit) return;
    // Flame: three layered teardrops that flicker with time.
    const fl = 1 + Math.sin(timeSec * 9 + f.x) * 0.12 + Math.sin(timeSec * 17) * 0.06;
    const flame = function (r, color, h) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y - 34 * fl * h);
      ctx.quadraticCurveTo(x + r, y - 6, x, y + 6);
      ctx.quadraticCurveTo(x - r, y - 6, x, y - 34 * fl * h);
      ctx.fill();
    };
    flame(15, P.fireEdge, 1);
    flame(10, P.fireMid, 0.75);
    flame(5, P.fireCore, 0.5);
    // Embers rising.
    ctx.fillStyle = P.fireMid;
    for (let i = 0; i < 4; i++) {
      const t = (timeSec * 0.5 + i * 0.25) % 1;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(x + Math.sin(i * 7 + timeSec) * 8, y - 20 - t * 46, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFence(f, cam) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    if (x < -60 || x > C.VIEW_W + 60 || y < -60 || y > C.VIEW_H + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(f.angle);
    ctx.strokeStyle = '#7a5a33';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-22, -8);
    ctx.lineTo(22, -8);
    ctx.moveTo(-22, 8);
    ctx.lineTo(22, 8);
    ctx.stroke();
    ctx.fillStyle = '#5d4225';
    ctx.fillRect(-24, -14, 5, 28);
    ctx.fillRect(-2, -14, 5, 28);
    ctx.fillRect(19, -14, 5, 28);
    ctx.restore();
  }

  function drawWolf(w, cam, timeSec, playerX) {
    const x = w.x - cam.x;
    const y = w.y - cam.y;
    if (x < -60 || x > C.VIEW_W + 60 || y < -60 || y > C.VIEW_H + 60) return;
    const bob = Math.sin(w.bobPhase) * 2;
    const crouch = w.state === 'stalk' || w.state === 'lunge' ? 4 : 0;
    const dir = playerX >= w.x ? 1 : -1; // wolves always face their prey
    ctx.save();
    ctx.translate(x, y + bob + crouch);
    ctx.scale(dir, 1);
    // Body, head, ears, tail: a low dark silhouette.
    ctx.fillStyle = P.wolf;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(24, -8, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(18, -16);
    ctx.lineTo(22, -26);
    ctx.lineTo(27, -16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-22, -2);
    ctx.quadraticCurveTo(-38, -10, -34, 4);
    ctx.quadraticCurveTo(-26, 2, -22, 4);
    ctx.closePath();
    ctx.fill();
    // Legs, mid-stride.
    ctx.strokeStyle = P.wolf;
    ctx.lineWidth = 4;
    const stride = Math.sin(timeSec * 10 + w.bobPhase) * 5;
    ctx.beginPath();
    ctx.moveTo(-14, 8);
    ctx.lineTo(-14 + stride, 18);
    ctx.moveTo(14, 8);
    ctx.lineTo(14 - stride, 18);
    ctx.stroke();
    // Glowing eyes — the thing you see first at night.
    ctx.fillStyle = P.wolfEye;
    ctx.beginPath();
    ctx.arc(27, -11, 2.4, 0, Math.PI * 2);
    ctx.arc(31, -10, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(p, cam, timeSec) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(timeSec * 2) * 1;
    const swing = p.moving ? Math.sin(p.walkPhase) * 6 : 0;
    ctx.save();
    ctx.translate(x, y - bob);
    // Soft shadow on the ground.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, bob + 16, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = P.playerPants;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-4, 2);
    ctx.lineTo(-4 + swing, 16);
    ctx.moveTo(4, 2);
    ctx.lineTo(4 - swing, 16);
    ctx.stroke();
    // Body (shirt) and head.
    ctx.fillStyle = P.playerShirt;
    ctx.beginPath();
    ctx.roundRect(-11, -14, 22, 18, 6);
    ctx.fill();
    ctx.fillStyle = P.playerSkin;
    ctx.beginPath();
    ctx.arc(0, -22, 10, 0, Math.PI * 2);
    ctx.fill();
    // Hair and a headband: the castaway's silhouette.
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath();
    ctx.arc(0, -24, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c832';
    ctx.fillRect(-10, -24, 20, 3);
    // Spear in hand when carrying one.
    if (p.inv.spear > 0) {
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(12 * p.facing, -12);
      ctx.lineTo(20 * p.facing, -34);
      ctx.stroke();
      ctx.fillStyle = '#c8c8d0';
      ctx.beginPath();
      ctx.moveTo(20 * p.facing, -34);
      ctx.lineTo(24 * p.facing, -26);
      ctx.lineTo(16 * p.facing, -26);
      ctx.closePath();
      ctx.fill();
    }
    // Torch glow in hand when lit.
    if (p.hasTorchLit) {
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-12 * p.facing, -10);
      ctx.lineTo(-18 * p.facing, -26);
      ctx.stroke();
      ctx.fillStyle = P.fireMid;
      ctx.beginPath();
      ctx.arc(-18 * p.facing, -30, 5 + Math.sin(timeSec * 11) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Gather progress ring above the head.
    if (p.gather) {
      const g = p.gather;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y - 48, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(x, y - 48, 13, -Math.PI / 2, -Math.PI / 2 + g.progress * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawGatherHint(world, player, cam, isNight) {
    // A pulsing ring on the nearest gatherable node, so the player always
    // knows what can be picked up right now.
    const n = window.EmberWorld.nearestNode(world, player.x, player.y, C.GATHER_RANGE);
    if (!n) return;
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    const pulse = 1 + Math.sin(performance.now() / 300) * 0.08;
    ctx.strokeStyle = isNight ? 'rgba(255,210,62,0.9)' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 6, 30 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Night overlay on a scratch canvas: fill dark, punch a light hole at every
  // flame and at the player, then stamp it over the world.
  function drawNight(cam, world, player, nightAlpha) {
    if (nightAlpha <= 0.01) return;
    const lc = lightCtx;
    lc.clearRect(0, 0, C.VIEW_W, C.VIEW_H);
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = 'rgba(8, 16, 52, ' + nightAlpha.toFixed(3) + ')';
    lc.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
    lc.globalCompositeOperation = 'destination-out';
    const hole = function (x, y, r) {
      const g = lc.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(x, y, r, 0, Math.PI * 2);
      lc.fill();
    };
    for (const f of world.campfires) {
      if (f.lit) hole(f.x - cam.x, f.y - cam.y, 210);
    }
    if (player.hasTorchLit) hole(player.x - cam.x, player.y - cam.y, 150);
    hole(player.x - cam.x, player.y - cam.y, 90); // the player is never pitch black
    ctx.drawImage(lightCanvas, 0, 0);
  }

  function drawMoon(cam, nightAlpha, dayFraction) {
    if (nightAlpha <= 0.01) return;
    // The moon slides across the sky as the night wears on.
    const mx = 120 + dayFraction * (C.VIEW_W - 240);
    ctx.fillStyle = 'rgba(240, 236, 200, 0.95)';
    ctx.beginPath();
    ctx.arc(mx, 66, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(210, 205, 170, 0.9)';
    ctx.beginPath();
    ctx.arc(mx - 8, 60, 5, 0, Math.PI * 2);
    ctx.arc(mx + 9, 74, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(state) {
    const world = state.world;
    const player = state.player;
    const cam = cameraFor(player);
    const timeSec = state.timeSec;
    drawWater(cam);
    drawIsland(cam, timeSec);
    drawDecor(world, cam);
    for (const n of world.nodes) drawNode(n, cam, timeSec);
    for (const f of world.fences) drawFence(f, cam);
    for (const f of world.campfires) drawFire(f, cam, timeSec);
    for (const w of state.wolves) drawWolf(w, cam, timeSec, player.x);
    drawPlayer(player, cam, timeSec);
    drawGatherHint(world, player, cam, state.isNight);
    drawNight(cam, world, player, state.nightAlpha);
    // The moon is drawn after the night overlay so it stays bright in the dark.
    drawMoon(cam, state.nightAlpha, state.dayFraction);
    // Hurt vignette.
    if (player.hurtFlash > 0) {
      ctx.fillStyle = 'rgba(200, 30, 20, ' + (player.hurtFlash * 0.35).toFixed(3) + ')';
      ctx.fillRect(0, 0, C.VIEW_W, C.VIEW_H);
    }
    updateHud(state);
  }

  function bar(el, value, max) {
    if (!el) return;
    el.style.width = Math.max(0, Math.min(100, (value / max) * 100)) + '%';
  }

  function updateHud(state) {
    const p = state.player;
    if (hud.healthFill) bar(hud.healthFill, p.health, C.MAX_HEALTH);
    if (hud.healthText) hud.healthText.textContent = Math.ceil(p.health) + ' / ' + C.MAX_HEALTH;
    if (hud.hungerFill) bar(hud.hungerFill, p.hunger, C.MAX_HUNGER);
    if (hud.hungerText) hud.hungerText.textContent = Math.ceil(p.hunger) + ' / ' + C.MAX_HUNGER;
    if (hud.dayText) {
      const day = state.day;
      const label = state.isNight ? 'Night' : 'Day';
      hud.dayText.textContent = label + ' ' + day + ' / ' + C.DAYS_TO_WIN;
    }
    if (hud.clockText) hud.clockText.textContent = state.clockLabel;
    if (hud.invText) {
      hud.invText.textContent =
        'Wood ' + p.inv.wood + '  ·  Stone ' + p.inv.stone + '  ·  Berries ' + p.inv.berries +
        '  ·  Stew ' + p.inv.stew + '  ·  Torch ' + p.inv.torch + '  ·  Spear ' + p.inv.spear;
    }
    if (hud.fireText) {
      const lit = state.world.campfires.filter(function (f) {
        return f.lit;
      }).length;
      hud.fireText.textContent = lit > 0 ? 'Campfire lit (' + lit + ')' : 'No fire — craft one (key 1)';
    }
    if (hud.wolfText) {
      hud.wolfText.textContent = state.wolves.length > 0 ? 'Wolves near: ' + state.wolves.length + ' — stay by the fire!' : '';
    }
    if (hud.message) hud.message.textContent = state.message || '';
  }

  return {
    init: init,
    draw: draw,
    cameraFor: cameraFor,
  };
})();
