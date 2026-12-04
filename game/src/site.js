// Driftlight — site type table: yields, danger, clue rules, draw data.
(function () {
  'use strict';
  window.SE = window.SE || {};
  // weight: share of the random pick. yieldMin/yieldMax: cargo on landing.
  // danger: 0 safe, 1 caution, 2 hazardous (landing costs extra time).
  // clue: landing here always reveals one hidden locked site.
  // cache: one-time wild refuel, no cargo.
  SE.SITE_TYPES = {
    EMBER_ROCK: { weight: 0.40, color: '#6f93a8', yieldMin: 8, yieldMax: 14, danger: 0, clue: false, cache: false, label: 'Ember Rock' },
    PALE_GIANT: { weight: 0.20, color: '#e8c27a', yieldMin: 18, yieldMax: 28, danger: 1, clue: false, cache: false, label: 'Pale Giant' },
    HOLLOW_HULK: { weight: 0.15, color: '#c65a3c', yieldMin: 10, yieldMax: 15, danger: 1, clue: true, cache: false, label: 'Hollow Hulk' },
    FRACTURE: { weight: 0.10, color: '#c792ea', yieldMin: 5, yieldMax: 40, danger: 2, clue: true, cache: false, label: 'Fracture' },
    COLD_CACHE: { weight: 0.15, color: '#4fd6c8', yieldMin: 0, yieldMax: 0, danger: 0, clue: false, cache: true, label: 'Cold Cache' }
  };
  // Draw radius multiplier per type (VISUAL ONLY — logical radius stays
  // SITE_RADIUS=20 and all gameplay radii are untouched). Planets read
  // 3-5x bigger on screen; the Anchor is a station, so it stays smaller.
  SE.DRAW_SCALE = {
    HOME: 2.2,
    PALE_GIANT: 3.5,
    EMBER_ROCK: 3,
    HOLLOW_HULK: 3,
    FRACTURE: 3,
    COLD_CACHE: 3
  };
  // Distance weighting: far sites are worth more, so the map rewards going
  // further. distFrac is 0 at the nearest ring (250u) and 1 at the farthest
  // (1150u); each weight blends linearly between its near and far value.
  // Both ends sum to 1.00 and every type stays reachable at both ends
  // (nothing drops below 0.10), so near sites are never worthless and far
  // sites are never guaranteed. PALE_GIANT / FRACTURE rise with distance,
  // EMBER_ROCK / COLD_CACHE fall, HOLLOW_HULK stays flat.
  SE.DIST_WEIGHTS = {
    EMBER_ROCK: [0.40, 0.25],
    PALE_GIANT: [0.20, 0.30],
    HOLLOW_HULK: [0.15, 0.15],
    FRACTURE: [0.10, 0.20],
    COLD_CACHE: [0.15, 0.10]
  };
  SE.pickSiteType = function (rng, distFrac) {
    var f = (typeof distFrac === 'number' && isFinite(distFrac))
      ? Math.max(0, Math.min(1, distFrac)) : 0;
    var roll = rng();
    var acc = 0;
    var keys = Object.keys(SE.SITE_TYPES);
    for (var i = 0; i < keys.length; i++) {
      var w = SE.DIST_WEIGHTS[keys[i]];
      acc += w[0] + (w[1] - w[0]) * f;
      if (roll < acc) return keys[i];
    }
    return keys[keys.length - 1];
  };
  SE.rollYield = function (type, rng) {
    var t = SE.SITE_TYPES[type];
    if (t.cache) return 0;
    return t.yieldMin + Math.floor(rng() * (t.yieldMax - t.yieldMin + 1));
  };
  SE.dangerWord = function (danger) {
    if (danger === 0) return 'CALM';
    if (danger === 1) return 'CAUTION';
    return 'HAZARD';
  };
  // Deterministic per-site decoration seeds so a site always looks the same.
  SE.siteDecor = function (site) {
    var s = site.seed;
    var rnd = function (n) {
      var x = Math.sin(s * 127.1 + n * 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    return {
      bands: [rnd(1) * 0.5 - 0.25, rnd(2) * 0.5 - 0.1, rnd(3) * 0.5 + 0.1, rnd(15) * 0.5 - 0.3],
      craters: [
        { dx: (rnd(4) - 0.5) * 0.9, dy: (rnd(5) - 0.5) * 0.9, r: 0.12 + rnd(6) * 0.12 },
        { dx: (rnd(7) - 0.5) * 0.9, dy: (rnd(8) - 0.5) * 0.9, r: 0.08 + rnd(9) * 0.1 },
        { dx: (rnd(10) - 0.5) * 0.9, dy: (rnd(11) - 0.5) * 0.9, r: 0.06 + rnd(12) * 0.08 }
      ],
      ringTilt: (rnd(13) - 0.5) * 0.5,
      spikes: 5 + Math.floor(rnd(14) * 3),
      // Some planets carry a moon or an extra ring (deterministic per site).
      moon: rnd(16) < 0.5,
      moonAngle: rnd(17) * Math.PI * 2,
      moonDist: 1.9 + rnd(18) * 0.5,
      ringed: rnd(19) < 0.35
    };
  };
})();
