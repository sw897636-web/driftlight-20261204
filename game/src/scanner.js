// Driftlight — scanner: scan pulse (cheap info before you commit fuel)
// and land/collect (bank the yield, fire clues).
(function () {
  'use strict';
  window.SE = window.SE || {};
  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  // g: the game object (ship, world, log, timeLeft, cargo, surveyed, popup, ping).
  SE.tryScan = function (g, site) {
    var C = SE.C;
    if (!site) return { ok: false, reason: 'NO SITE' };
    if (site.type === 'HOME') return { ok: false, reason: 'HOME BASE — LAND (E) TO REFUEL' };
    if (site.vis === 'hidden' || site.clueLocked) return { ok: false, reason: 'NO SIGNAL' };
    if (dist(g.ship, site) > C.SCAN_RANGE) return { ok: false, reason: 'OUT OF RANGE' };
    if (site.vis === 'scanned' || site.vis === 'collected') return { ok: false, reason: 'ALREADY CHARTED' };
    if (g.ship.fuel < C.SCAN_COST_FUEL) return { ok: false, reason: 'FUEL TOO LOW' };
    g.ship.fuel = Math.max(0, g.ship.fuel - C.SCAN_COST_FUEL);
    g.timeLeft = Math.max(0, g.timeLeft - C.SCAN_COST_TIME);
    site.vis = 'scanned';
    g.surveyed++;
    var t = SE.SITE_TYPES[site.type];
    var detail = '~' + site.yield + 't · ' + SE.dangerWord(site.danger);
    SE.addLog(g.log, g, 'SCAN', site, detail);
    g.popup = {
      kind: 'scan', site: site, text: detail,
      until: g.now + C.POPUP_SECONDS
    };
    g.ping = { x: site.x, y: site.y, t: 0 };
    return { ok: true, site: site, detail: detail };
  };
  // Land on a scanned site while docked: bank yield, pay time, fire its clue.
  SE.tryLand = function (g, site) {
    var C = SE.C;
    if (!site) return { ok: false, reason: 'NO SITE' };
    if (site.vis !== 'scanned') return { ok: false, reason: 'SCAN IT FIRST' };
    if (!SE.isDocked(g.ship, site)) return { ok: false, reason: 'TOO FAST OR TOO FAR' };
    site.vis = 'collected';
    var hazard = site.danger * 3;
    g.timeLeft = Math.max(0, g.timeLeft - C.LAND_COST_TIME - hazard);
    var gained = 0;
    var detail = '';
    if (SE.SITE_TYPES[site.type].cache) {
      var before = g.ship.fuel;
      g.ship.fuel = Math.min(C.FUEL_MAX, g.ship.fuel + C.CACHE_FUEL);
      gained = Math.round((g.ship.fuel - before) * 10) / 10;
      detail = 'fuel +' + gained;
    } else {
      gained = site.yield;
      g.cargo += gained;
      detail = '+' + gained + 't cargo' + (hazard > 0 ? ' · +' + hazard + 's' : '');
    }
    // The log line is narrower than the popup: keep the hazard suffix in
    // the popup but drop it from the log so the line fits whole.
    var logDetail = detail;
    if (!SE.SITE_TYPES[site.type].cache && hazard > 0) logDetail = '+' + gained + 't cargo';
    SE.addLog(g.log, g, 'LAND', site, logDetail);
    g.popup = {
      kind: 'collect', site: site, text: detail, clue: null,
      until: g.now + C.POPUP_SECONDS
    };
    g.ping = { x: site.x, y: site.y, t: 0 };
    var unlocked = null;
    if (site.clueTargetId) {
      unlocked = SE.unlockById(g.world, site.clueTargetId, g.now);
      if (unlocked) {
        SE.addLog(g.log, g, 'CLUE', unlocked, 'revealed');
        g.popup.clue = unlocked.name;
      }
    }
    return { ok: true, site: site, detail: detail, unlocked: unlocked };
  };
  // Nearest site to a world point, within maxDist (world units).
  SE.nearestSite = function (world, x, y, maxDist) {
    var best = null;
    var bestD = maxDist;
    for (var i = 0; i < world.sites.length; i++) {
      var s = world.sites[i];
      var d = Math.hypot(s.x - x, s.y - y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  };
})();
