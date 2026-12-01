// Ember Isle — the game loop. Owns the clock, the day/night rhythm, wolf
// spawns, win/lose, and the wiring between input, player, world, enemies,
// crafting, audio and the renderer. Everything else is a module; this file
// is the glue.
(function () {
  const C = window.EmberConfig;

  const canvas = document.getElementById('game');
  const hud = {
    healthFill: document.getElementById('health-fill'),
    healthText: document.getElementById('health-text'),
    hungerFill: document.getElementById('hunger-fill'),
    hungerText: document.getElementById('hunger-text'),
    dayText: document.getElementById('day-text'),
    clockText: document.getElementById('clock-text'),
    invText: document.getElementById('inv-text'),
    fireText: document.getElementById('fire-text'),
    wolfText: document.getElementById('wolf-text'),
    message: document.getElementById('message'),
    overlay: document.getElementById('overlay'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayBody: document.getElementById('overlay-body'),
  };

  let world = window.EmberWorld.create();
  let player = window.EmberPlayer.create();
  let wolves = [];
  let day = 1;
  let dayFraction = 0.08; // just after dawn on day 1
  let nightSpawned = false;
  let phase = 'title'; // title | playing | won | lost
  let message = '';
  let messageUntil = 0;
  let timeSec = 0;
  let lastTs = 0;
  let mouseHeld = false;
  let gatherByMouse = false; // only a real held click is cancelled on release
  let mouseWorld = null;
  let growlCooldown = 0;

  window.EmberRender.init(canvas, hud);
  window.EmberInput.attach(canvas, function () {
    window.EmberAudio.unlock();
  });
  window.EmberShots.bind(api());
  window.EmberShots.install();

  // -- clock helpers -------------------------------------------------------
  function isNight() {
    return dayFraction >= C.NIGHT_START;
  }

  function nightAlpha() {
    // Dusk ramps in over the first 8% of the night, dawn ramps out the same.
    if (!isNight()) return 0;
    const into = (dayFraction - C.NIGHT_START) / (1 - C.NIGHT_START);
    if (into < 0.08) return (into / 0.08) * 0.62;
    if (into > 0.94) return ((1 - into) / 0.06) * 0.62;
    return 0.62;
  }

  function clockLabel() {
    // 06:00 at fraction 0, 18:00 at fraction 0.5, 06:00 again at 1.
    const hours = 6 + dayFraction * 24;
    const h = Math.floor(hours) % 24;
    const m = Math.floor((hours - Math.floor(hours)) * 60);
    const pad = function (n) {
      return (n < 10 ? '0' : '') + n;
    };
    return pad(h) + ':' + pad(m);
  }

  function showMessage(text, seconds) {
    message = text;
    messageUntil = timeSec + (seconds || 3);
  }

  function setOverlay(title, body) {
    hud.overlayTitle.textContent = title;
    hud.overlayBody.innerHTML = body;
    hud.overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    hud.overlay.classList.add('hidden');
  }

  function startGame() {
    world = window.EmberWorld.create();
    player = window.EmberPlayer.create();
    wolves = [];
    day = 1;
    dayFraction = 0.08;
    nightSpawned = false;
    phase = 'playing';
    message = '';
    hideOverlay();
    showMessage('Day 1 — gather wood, stone and berries before dark.', 5);
  }

  function winGame() {
    phase = 'won';
    window.EmberAudio.win();
    setOverlay(
      'You survived Ember Isle!',
      'Dawn of day 5 breaks over the island. A rescue sail appears on the horizon — ' +
        'five days of fire, fences and foraging, and you are going home.<br><br>' +
        'Press R to play again.'
    );
  }

  function loseGame(reason) {
    phase = 'lost';
    window.EmberAudio.lose();
    setOverlay(
      'The island claims another castaway',
      reason + '<br><br>Press R to try again.'
    );
  }

  // -- actions ---------------------------------------------------------------
  function handleClick(viewX, viewY) {
    if (phase !== 'playing') return;
    const cam = window.EmberRender.cameraFor(player);
    const wx = viewX + cam.x;
    const wy = viewY + cam.y;
    // A spear click near a wolf drives it off.
    if (player.inv.spear > 0) {
      const dx = wx - player.x;
      const dy = wy - player.y;
      if (Math.sqrt(dx * dx + dy * dy) < 260) {
        if (window.EmberEnemies.spearHit(wolves, wx, wy, 90)) {
          window.EmberAudio.wolfFlee();
          showMessage('The spear drives the wolf back into the dark!', 2.5);
          return;
        }
      }
    }
    // Otherwise a click starts gathering on the nearest node.
    const node = window.EmberWorld.nearestNode(world, wx, wy, 90);
    if (node && window.EmberPlayer.startGather(player, node)) {
      mouseHeld = true;
      gatherByMouse = true;
      mouseWorld = { x: wx, y: wy };
    }
  }

  function handleKey(code) {
    if (code === 'KeyM') {
      const muted = window.EmberAudio.toggleMute();
      showMessage(muted ? 'Sound muted (M to unmute).' : 'Sound on.', 2);
      return;
    }
    if (code === 'KeyR' && (phase === 'won' || phase === 'lost')) {
      startGame();
      return;
    }
    if (phase === 'title' && (code === 'Enter' || code === 'Space')) {
      startGame();
      return;
    }
    if (phase !== 'playing') return;
    if (code === 'KeyF') {
      const res = window.EmberCrafting.feedFire(world, player);
      if (res.ok) {
        window.EmberAudio.fire();
        showMessage('You feed the fire. It burns brighter (+30 s).', 2.5);
      } else {
        window.EmberAudio.denied();
        showMessage('Cannot feed the fire: ' + res.why + '.', 2.5);
      }
      return;
    }
    if (code === 'KeyQ') {
      const ate = window.EmberPlayer.eat(player);
      if (ate === 'stew') {
        window.EmberAudio.eat();
        showMessage('Berry stew: warm, filling, +12 health.', 2.5);
      } else if (ate === 'berries') {
        window.EmberAudio.eat();
        showMessage('You eat a handful of berries.', 2);
      } else {
        window.EmberAudio.denied();
        showMessage('Nothing to eat — gather berries first.', 2.5);
      }
      return;
    }
    if (code >= 'Digit1' && code <= 'Digit5') {
      const res = window.EmberCrafting.craft(world, player, code.slice(-1));
      if (res.ok) {
        window.EmberAudio.craft();
        showMessage('Crafted: ' + res.made + '.', 2.5);
      } else {
        window.EmberAudio.denied();
        showMessage('Cannot craft: ' + res.why + '.', 3);
      }
    }
  }

  // -- the debug-hook API (window.__ember) ------------------------------------
  function api() {
    return {
      setClock: function (d, frac) {
        day = d;
        dayFraction = frac;
        nightSpawned = false;
        if (phase === 'title') startGame();
        // Re-apply the requested clock after startGame resets it.
        day = d;
        dayFraction = frac;
      },
      teleport: function (x, y) {
        player.x = x;
        player.y = y;
      },
      give: function (items) {
        for (const k of Object.keys(items)) window.EmberPlayer.addItem(player, k, items[k]);
      },
      spawnWolfNear: function (dist) {
        const w = window.EmberEnemies.createWolf(player.x + dist, player.y + 40);
        w.state = 'stalk';
        wolves.push(w);
        return true;
      },
      buildCampfireHere: function () {
        window.EmberWorld.addCampfire(world, player.x + 60, player.y + 30);
        return true;
      },
      buildFenceHere: function () {
        window.EmberWorld.addFence(world, player.x + 70, player.y, 0);
        return true;
      },
      gatherNearest: function () {
        const node = window.EmberWorld.nearestNode(world, player.x, player.y, C.GATHER_RANGE);
        if (!node) return false;
        window.EmberPlayer.startGather(player, node);
        mouseHeld = true;
        return true;
      },
      snapshot: function () {
        return {
          phase: phase,
          day: day,
          dayFraction: dayFraction,
          isNight: isNight(),
          health: player.health,
          hunger: player.hunger,
          inv: Object.assign({}, player.inv),
          wolves: wolves.length,
          campfires: world.campfires.length,
          fences: world.fences.length,
          x: Math.round(player.x),
          y: Math.round(player.y),
          nodes: world.nodes
            .filter(function (n) {
              return n.hitsLeft > 0;
            })
            .map(function (n) {
              return { kind: n.kind, x: Math.round(n.x), y: Math.round(n.y) };
            }),
        };
      },
    };
  }

  // -- main loop ---------------------------------------------------------------
  function tick(ts) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    if (phase === 'playing') {
      timeSec += dt;
      dayFraction += dt / C.DAY_LENGTH_SEC;
      if (dayFraction >= 1) {
        dayFraction -= 1;
        day += 1;
        nightSpawned = false;
        if (day > C.DAYS_TO_WIN - 1 && dayFraction < 0.02) {
          // Dawn of day 5: survived.
          if (day >= C.DAYS_TO_WIN) {
            winGame();
          }
        }
        if (phase === 'playing') showMessage('Day ' + Math.min(day, C.DAYS_TO_WIN) + ' dawns. ' + (C.DAYS_TO_WIN - day) + ' more to survive.', 4);
      }

      const night = isNight();
      if (night && !nightSpawned) {
        nightSpawned = true;
        const pack = window.EmberEnemies.spawnNightPack(world, player, day);
        wolves.push.apply(wolves, pack);
        window.EmberAudio.growl();
        showMessage('Night falls — shadow wolves slip out of the trees. Stay by the fire!', 4);
      }

      window.EmberPlayer.update(player, window.EmberInput.keys, dt, night);
      window.EmberWorld.update(world, dt);
      window.EmberEnemies.update(wolves, world, player, dt, night, function (dmg) {
        window.EmberPlayer.hurt(player, dmg);
        window.EmberAudio.hurt();
        showMessage('A wolf bites you! (-' + dmg + ' health)', 2.5);
      });

      // Held-mouse gathering: stops the moment the button is released.
      // (A gather started by the screenshot hooks is not a mouse hold, so
      // it is left alone — the hook drives it instead.)
      if (gatherByMouse && !window.EmberInput.isMouseDown()) {
        mouseHeld = false;
        gatherByMouse = false;
        if (player.gather) player.gather = null;
      }
      if (mouseHeld && player.gather) {
        const got = window.EmberPlayer.tickGather(player, dt, world);
        if (got) {
          window.EmberPlayer.addItem(player, got, 1);
          window.EmberAudio.pickup();
          showMessage('Gathered 1 ' + got + '.', 1.5);
        }
      }

      // Wolf growls drift in while the pack circles.
      growlCooldown -= dt;
      if (night && wolves.length > 0 && growlCooldown <= 0) {
        growlCooldown = 7 + Math.random() * 6;
        window.EmberAudio.growl();
      }

      if (!player.alive) {
        const reason =
          player.hunger <= 0
            ? 'Hunger took you in the end — the island gives, but only to those who gather.'
            : 'The wolves got you in the dark.';
        loseGame(reason);
      }
    }

    // Consume input every frame, whatever the phase.
    let click;
    while ((click = window.EmberInput.takeClick()) !== null) {
      if (phase === 'title') {
        startGame();
      } else {
        handleClick(click.x, click.y);
      }
    }
    let key;
    while ((key = window.EmberInput.takeKey()) !== null) handleKey(key);

    if (timeSec > messageUntil) message = '';
    window.EmberRender.draw({
      world: world,
      player: player,
      wolves: wolves,
      day: Math.min(day, C.DAYS_TO_WIN),
      dayFraction: dayFraction,
      isNight: isNight(),
      nightAlpha: nightAlpha(),
      clockLabel: clockLabel(),
      message: message,
      timeSec: timeSec,
    });
  }

  // The title overlay sits above the canvas, so it needs its own click:
  // a click anywhere on it starts the game, exactly like Enter does.
  hud.overlay.addEventListener('click', function () {
    window.EmberAudio.unlock();
    if (phase === 'title') startGame();
  });

  // Title screen over a live island backdrop.
  setOverlay(
    'Ember Isle',
    'Shipwrecked on a wild island. Gather by day, keep the fire lit by night, ' +
      'and survive until the dawn of day 5.<br><br>' +
      '<b>WASD / arrows</b> move &nbsp;·&nbsp; <b>Click</b> a tree, rock or bush to gather<br>' +
      '<b>1–5</b> craft &nbsp;·&nbsp; <b>F</b> feed fire &nbsp;·&nbsp; <b>Q</b> eat &nbsp;·&nbsp; <b>M</b> mute<br><br>' +
      'Click anywhere or press Enter to begin.'
  );
  requestAnimationFrame(tick);
})();
