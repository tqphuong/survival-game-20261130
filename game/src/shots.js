// Ember Isle — debug hooks for the screenshot session. These exist so the
// maker can drive the game into a photogenic state (night, a wolf in frame,
// a lit campfire) without playing for ten minutes first. They only read and
// set the same state a player could reach by playing; they add nothing to
// the game itself.
window.EmberShots = (function () {
  let game = null;

  function bind(gameApi) {
    game = gameApi;
  }

  // Move the clock: day 1-5, fraction 0..1 through the day (0 = dawn).
  function setClock(day, fraction) {
    if (!game) return false;
    game.setClock(day, fraction);
    return true;
  }

  function teleport(x, y) {
    if (!game) return false;
    game.teleport(x, y);
    return true;
  }

  function give(items) {
    if (!game) return false;
    game.give(items);
    return true;
  }

  function spawnWolfNear(dist) {
    if (!game) return false;
    return game.spawnWolfNear(dist || 260);
  }

  function buildCampfireHere() {
    if (!game) return false;
    return game.buildCampfireHere();
  }

  function buildFenceHere() {
    if (!game) return false;
    return game.buildFenceHere();
  }

  // Start a gather on the nearest node, as a click would.
  function gatherNearest() {
    if (!game) return false;
    return game.gatherNearest();
  }

  function state() {
    if (!game) return null;
    return game.snapshot();
  }

  function install() {
    window.__ember = {
      setClock: setClock,
      teleport: teleport,
      give: give,
      spawnWolfNear: spawnWolfNear,
      buildCampfireHere: buildCampfireHere,
      buildFenceHere: buildFenceHere,
      gatherNearest: gatherNearest,
      state: state,
      ready: true,
    };
  }

  return {
    bind: bind,
    install: install,
  };
})();
