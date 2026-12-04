// Driftlight — world: site generation, camera, fog-of-war visibility.
// rng: function returning [0,1). Pass a seeded rng for deterministic capture;
// default is Math.random (each run a fresh cluster).
(function () {
  'use strict';
  window.SE = window.SE || {};
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  SE.makeRng = function (seed) {
    if (typeof seed === 'number' && isFinite(seed)) return mulberry32(seed);
    return Math.random;
  };
  SE.createWorld = function (seed) {
    var C = SE.C;
    var rng = SE.makeRng(seed);
    var cx = C.WORLD_W / 2;
    var cy = C.WORLD_H / 2;
    var sites = [];
    var anchor = {
      id: 'anchor', type: 'HOME', name: 'Anchor',
      x: cx, y: cy, radius: C.ANCHOR_RADIUS,
      yield: 0, danger: 0, clueLocked: false, clueTargetId: null,
      vis: 'visible', seed: 1, justUnlocked: 0
    };
    sites.push(anchor);
    var counters = {};
    function nextName(type) {
      var label = SE.SITE_TYPES[type].label;
      counters[type] = (counters[type] || 0) + 1;
      return label + ' ' + String.fromCharCode(64 + counters[type]);
    }
    var placed = 0;
    var guard = 0;
    while (placed < C.SITE_COUNT && guard < C.SITE_COUNT * 40) {
      guard++;
      var angle = rng() * Math.PI * 2;
      var dist = C.SITE_MIN_DIST_ANCHOR + rng() * (C.SITE_MAX_DIST_ANCHOR - C.SITE_MIN_DIST_ANCHOR);
      var x = cx + Math.cos(angle) * dist;
      var y = cy + Math.sin(angle) * dist;
      if (x < 80 || x > C.WORLD_W - 80 || y < 80 || y > C.WORLD_H - 80) continue;
      var ok = true;
      for (var i = 0; i < sites.length; i++) {
        if (Math.hypot(sites[i].x - x, sites[i].y - y) < C.SITE_MIN_SPACING) { ok = false; break; }
      }
      if (!ok) continue;
      // Distance-weighted type pick: the farther a site sits from the
      // Anchor, the richer its type mix (see SE.DIST_WEIGHTS in site.js),
      // so the map rewards going further.
      var distFrac = (dist - C.SITE_MIN_DIST_ANCHOR) / (C.SITE_MAX_DIST_ANCHOR - C.SITE_MIN_DIST_ANCHOR);
      var tries = 0;
      var type = SE.pickSiteType(rng, distFrac);
      // Retry the pick a few times so the cluster is not all rocks.
      while (type === 'EMBER_ROCK' && tries < 2 && rng() < 0.3) {
        type = SE.pickSiteType(rng, distFrac);
        tries++;
      }
      var site = {
        id: 'site' + (placed + 1),
        type: type,
        name: nextName(type),
        x: x, y: y,
        radius: C.SITE_RADIUS,
        yield: SE.rollYield(type, rng),
        danger: SE.SITE_TYPES[type].danger,
        clueLocked: false, clueTargetId: null,
        vis: 'hidden',
        seed: 10 + placed * 7,
        justUnlocked: 0
      };
      sites.push(site);
      placed++;
    }
    // Clue wiring: every clue source (Hulk / Fracture) points at one locked site.
    var sources = sites.filter(function (s) {
      var t = SE.SITE_TYPES[s.type];
      return t && t.clue;
    });
    var lockable = sites.filter(function (s) {
      var t = SE.SITE_TYPES[s.type];
      return s.type !== 'HOME' && t && !t.clue;
    });
    // Shuffle lockable with the same rng.
    for (var j = lockable.length - 1; j > 0; j--) {
      var k = Math.floor(rng() * (j + 1));
      var tmp = lockable[j];
      lockable[j] = lockable[k];
      lockable[k] = tmp;
    }
    var lockedCount = Math.min(3, sources.length, lockable.length);
    for (var n = 0; n < lockedCount; n++) {
      var target = lockable[n];
      target.clueLocked = true;
      target.vis = 'hidden';
      sources[n].clueTargetId = target.id;
    }
    return { sites: sites, anchor: anchor, rng: rng };
  };
  SE.findSite = function (world, id) {
    for (var i = 0; i < world.sites.length; i++) {
      if (world.sites[i].id === id) return world.sites[i];
    }
    return null;
  };
  // Fog of war: hidden -> dim (sensor) -> visible (scan range).
  // Clue-locked sites stay hidden at any distance until their clue fires.
  SE.updateVisibility = function (world, ship) {
    var C = SE.C;
    for (var i = 0; i < world.sites.length; i++) {
      var s = world.sites[i];
      if (s.type === 'HOME') { s.vis = 'visible'; continue; }
      if (s.clueLocked) { s.vis = 'hidden'; continue; }
      if (s.vis === 'scanned' || s.vis === 'collected') continue;
      var d = Math.hypot(s.x - ship.x, s.y - ship.y);
      if (d <= C.SCAN_RANGE) s.vis = 'visible';
      else if (d <= C.SENSOR_RADIUS) s.vis = 'dim';
      else s.vis = 'hidden';
    }
  };
  // Zoomed camera (CAM_ZOOM): the visible window is smaller than the canvas,
  // so the frame holds the ship and several sites at once. The focus eases
  // toward a point slightly ahead of the ship (visual only — no logic
  // reads the camera, so gameplay is untouched).
  SE.getCamera = function (ship, viewW, viewH) {
    var C = SE.C;
    var w = viewW / C.CAM_ZOOM;
    var h = viewH / C.CAM_ZOOM;
    var targetX = ship.x + Math.cos(ship.angle) * 55 - w / 2;
    var targetY = ship.y + Math.sin(ship.angle) * 55 - h / 2;
    var prev = SE._camFocus || null;
    var fx = prev ? prev.x + (targetX - prev.x) * 0.12 : targetX;
    var fy = prev ? prev.y + (targetY - prev.y) * 0.12 : targetY;
    SE._camFocus = { x: fx, y: fy };
    var x = Math.max(0, Math.min(C.WORLD_W - w, fx));
    var y = Math.max(0, Math.min(C.WORLD_H - h, fy));
    return { x: x, y: y, w: w, h: h };
  };
  SE.unlockById = function (world, id, now) {
    var s = SE.findSite(world, id);
    if (!s) return null;
    s.clueLocked = false;
    s.vis = 'dim';
    s.justUnlocked = now;
    return s;
  };
})();
