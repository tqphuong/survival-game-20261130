// Ember Isle — deterministic randomness. The island is laid out once from a
// fixed seed so every fresh game opens on the same island; the seed only
// changes what the player does, never the map.
window.EmberRandom = (function () {
  // mulberry32: a small, fast seeded PRNG with a good spread.
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  let rng = mulberry32(20261130);

  return {
    reseed: function (seed) {
      rng = mulberry32(seed);
    },
    next: function () {
      return rng();
    },
    // Integer in [min, max] inclusive.
    int: function (min, max) {
      return min + Math.floor(rng() * (max - min + 1));
    },
    // Float in [min, max).
    range: function (min, max) {
      return min + rng() * (max - min);
    },
    // Pick one element of an array.
    pick: function (arr) {
      return arr[Math.floor(rng() * arr.length)];
    },
    // Chance roll: true with probability p.
    chance: function (p) {
      return rng() < p;
    },
  };
})();
