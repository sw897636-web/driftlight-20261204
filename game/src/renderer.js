// Driftlight — canvas drawing: starfield, sites, ship, particles, guides.
// Draw order: starfield -> sites -> scan ring / waypoint / ping -> ship -> (HUD/log/popups drawn by hud.js and log.js).
(function () {
  'use strict';
  window.SE = window.SE || {};
  var TAU = Math.PI * 2;
  // Deterministic starfield, built once.
  var STARS = (function () {
    var layers = [];
    var seeds = [11, 23, 37];
    var counts = [110, 70, 45];
    var sizes = [1.1, 1.6, 2.2];
    for (var l = 0; l < 3; l++) {
      var arr = [];
      for (var i = 0; i < counts[l]; i++) {
        var h1 = Math.sin(seeds[l] * 127.1 + i * 311.7) * 43758.5453;
        var h2 = Math.sin(seeds[l] * 269.5 + i * 183.3) * 28001.3757;
        arr.push({
          x: (h1 - Math.floor(h1)) * 2400,
          y: (h2 - Math.floor(h2)) * 1500,
          r: 0.5 + ((h1 * 7.3) - Math.floor(h1 * 7.3)) * sizes[l],
          tw: (h2 * 5.1 - Math.floor(h2 * 5.1)) * TAU
        });
      }
      layers.push({ f: [0.15, 0.4, 0.72][l], stars: arr });
    }
    return layers;
  })();
  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
  }
  function disc(ctx, x, y, r, fill) {
    circle(ctx, x, y, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function ring(ctx, x, y, r, stroke, w) {
    circle(ctx, x, y, r);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = w || 1.5;
    ctx.stroke();
  }
  SE.drawStarfield = function (ctx, cam, now) {
    var C = SE.C;
    var g = ctx.createLinearGradient(0, 0, 0, C.CANVAS_H);
    g.addColorStop(0, '#0d1033');
    g.addColorStop(0.6, C.COLORS.bg);
    g.addColorStop(1, C.COLORS.bgDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    // Two faint nebula washes, fixed in world space.
    var neb = ctx.createRadialGradient(1900, 300, 10, 1900, 300, 520);
    neb.addColorStop(0, 'rgba(79, 214, 200, 0.06)');
    neb.addColorStop(1, 'rgba(79, 214, 200, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    var neb2 = ctx.createRadialGradient(420, 1150, 10, 420, 1150, 460);
    neb2.addColorStop(0, 'rgba(199, 146, 234, 0.06)');
    neb2.addColorStop(1, 'rgba(199, 146, 234, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    for (var l = 0; l < STARS.length; l++) {
      var layer = STARS[l];
      var ox = cam.x * layer.f;
      var oy = cam.y * layer.f;
      for (var i = 0; i < layer.stars.length; i++) {
        var s = layer.stars[i];
        var x = s.x - ox;
        var y = s.y - oy;
        if (x < -4 || x > C.CANVAS_W + 4 || y < -4 || y > C.CANVAS_H + 4) continue;
        var a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.7 + s.tw));
        ctx.globalAlpha = a;
        disc(ctx, x, y, s.r, '#f2ead8');
      }
    }
    ctx.globalAlpha = 1;
  };
  function drawRim(ctx, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, -Math.PI * 0.75, -Math.PI * 0.15);
    ctx.stroke();
    ctx.restore();
  }
  SE.drawSite = function (ctx, site, cam, now) {
    var C = SE.C;
    var sx = site.x - cam.x;
    var sy = site.y - cam.y;
    var r = site.radius;
    if (sx < -r - 30 || sx > C.CANVAS_W + r + 30 || sy < -r - 30 || sy > C.CANVAS_H + r + 30) return;
    var t = SE.SITE_TYPES[site.type] || { color: '#8a93a8', label: site.type };
    var decor = SE.siteDecor(site);
    ctx.save();
    if (site.vis === 'dim') {
      // Unconfirmed blip: faint dot + question mark.
      ctx.globalAlpha = 0.5;
      disc(ctx, sx, sy, 5, C.COLORS.slate);
      ring(ctx, sx, sy, 9, 'rgba(138, 147, 168, 0.6)', 1);
      ctx.fillStyle = C.COLORS.slate;
      ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('?', sx, sy - 14);
      ctx.restore();
      return;
    }
    var collected = site.vis === 'collected';
    if (collected) ctx.globalAlpha = 0.55;
    ctx.translate(sx, sy);
    if (site.type === 'HOME') {
      var pulse = 1 + 0.05 * Math.sin(now * 1.8);
      disc(ctx, 0, 0, r * 0.55, '#123a3a');
      ring(ctx, 0, 0, r * 0.55, C.COLORS.cyan, 2);
      ring(ctx, 0, 0, r * pulse, 'rgba(79, 214, 200, 0.7)', 1.5);
      ctx.save();
      ctx.rotate(now * 0.4);
      ctx.setLineDash([6, 8]);
      ring(ctx, 0, 0, r * 1.25, 'rgba(79, 214, 200, 0.8)', 1.5);
      ctx.restore();
      disc(ctx, 0, 0, 4, '#f2ead8');
    } else if (site.type === 'PALE_GIANT') {
      disc(ctx, 0, 0, r, t.color);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.clip();
      ctx.fillStyle = 'rgba(11, 14, 42, 0.28)';
      for (var b = 0; b < 3; b++) {
        ctx.fillRect(-r, decor.bands[b] * r, r * 2, r * 0.28);
      }
      ctx.fillStyle = 'rgba(242, 234, 216, 0.35)';
      ctx.fillRect(-r, -r * 0.55, r * 2, r * 0.14);
      ctx.restore();
      ctx.save();
      ctx.rotate(decor.ringTilt);
      ctx.strokeStyle = 'rgba(242, 234, 216, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.45, r * 0.32, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
      drawRim(ctx, r, '#f2ead8');
    } else if (site.type === 'HOLLOW_HULK') {
      // Wreck: irregular hull plates in amber.
      ctx.fillStyle = '#7a5a22';
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.2);
      ctx.lineTo(-r * 0.2, -r * 0.85);
      ctx.lineTo(r * 0.7, -r * 0.5);
      ctx.lineTo(r * 0.95, r * 0.3);
      ctx.lineTo(r * 0.1, r * 0.9);
      ctx.lineTo(-r * 0.8, r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = C.COLORS.amber;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242, 169, 59, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, -r * 0.1);
      ctx.lineTo(r * 0.4, -r * 0.3);
      ctx.moveTo(-r * 0.2, r * 0.4);
      ctx.lineTo(r * 0.5, r * 0.2);
      ctx.stroke();
      var blink = 0.5 + 0.5 * Math.sin(now * 3 + site.seed);
      ctx.globalAlpha = (collected ? 0.55 : 1) * blink;
      disc(ctx, r * 0.3, -r * 0.4, 2.5, '#ffd98a');
      ctx.globalAlpha = collected ? 0.55 : 1;
    } else if (site.type === 'FRACTURE') {
      // Pulsing anomalous polygon, never a circle.
      var pr = r * (1 + 0.12 * Math.sin(now * 2.2 + site.seed));
      ctx.save();
      ctx.shadowColor = C.COLORS.violet;
      ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(199, 146, 234, 0.85)';
      ctx.beginPath();
      for (var p = 0; p < decor.spikes; p++) {
        var an = (p / decor.spikes) * TAU - Math.PI / 2;
        var rr = pr * (0.75 + 0.25 * Math.sin(p * 2.7 + site.seed));
        if (p === 0) ctx.moveTo(Math.cos(an) * rr, Math.sin(an) * rr);
        else ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      disc(ctx, 0, 0, pr * 0.35, '#2a1740');
      ring(ctx, 0, 0, pr * 1.25, 'rgba(199, 146, 234, 0.5)', 1.5);
    } else if (site.type === 'COLD_CACHE') {
      // Cyan crystal diamond.
      ctx.save();
      ctx.shadowColor = C.COLORS.cyan;
      ctx.shadowBlur = 12;
      ctx.fillStyle = C.COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.6, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      disc(ctx, 0, 0, r * 0.25, '#eafffb');
    } else {
      // EMBER_ROCK: layered flat rock with bands and craters.
      disc(ctx, 0, 0, r, t.color);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.clip();
      ctx.fillStyle = 'rgba(11, 14, 42, 0.25)';
      for (var bb = 0; bb < 3; bb++) {
        ctx.fillRect(-r, decor.bands[bb] * r, r * 2, r * 0.22);
      }
      for (var cc = 0; cc < decor.craters.length; cc++) {
        var cr = decor.craters[cc];
        disc(ctx, cr.dx * r, cr.dy * r, cr.r * r, 'rgba(11, 14, 42, 0.35)');
      }
      ctx.restore();
      drawRim(ctx, r, '#f2ead8');
    }
    ctx.restore();
    // Labels and state marks.
    ctx.save();
    if (collected) ctx.globalAlpha = 0.55;
    ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = site.vis === 'scanned' ? C.COLORS.cyan : C.COLORS.ivory;
    var label = site.name.toUpperCase() + (collected ? ' · SURVEYED' : '');
    ctx.fillText(label, sx, sy + r + 15);
    if (site.vis === 'scanned') {
      ctx.strokeStyle = C.COLORS.cyan;
      ctx.lineWidth = 1.5;
      var m = r + 6;
      ctx.beginPath();
      ctx.moveTo(sx - m, sy - m + 8); ctx.lineTo(sx - m, sy - m); ctx.lineTo(sx - m + 8, sy - m);
      ctx.moveTo(sx + m - 8, sy - m); ctx.lineTo(sx + m, sy - m); ctx.lineTo(sx + m, sy - m + 8);
      ctx.moveTo(sx + m, sy + m - 8); ctx.lineTo(sx + m, sy + m); ctx.lineTo(sx + m - 8, sy + m);
      ctx.moveTo(sx - m + 8, sy + m); ctx.lineTo(sx - m, sy + m); ctx.lineTo(sx - m, sy + m - 8);
      ctx.stroke();
    }
    ctx.restore();
    // Fresh clue unlock: expanding ring for a few seconds.
    if (site.justUnlocked > 0 && now - site.justUnlocked < 3) {
      var age = (now - site.justUnlocked) / 3;
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ring(ctx, sx, sy, r + age * 46, C.COLORS.violet, 2.5);
      ctx.restore();
    }
  };
  SE.drawShip = function (ctx, ship, cam, now) {
    var C = SE.C;
    var sx = ship.x - cam.x;
    var sy = ship.y - cam.y;
    ctx.save();
    // Wake trail.
    if (ship.trail.length > 1) {
      ctx.strokeStyle = 'rgba(79, 214, 200, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (var i = 0; i < ship.trail.length; i++) {
        var tp = ship.trail[i];
        var tx = tp.x - cam.x;
        var ty = tp.y - cam.y;
        if (i === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      }
      ctx.stroke();
    }
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    // Thrust flame: amber, flickering.
    if (ship.thrusting) {
      var flick = 0.8 + 0.4 * Math.sin(now * 31);
      ctx.fillStyle = C.COLORS.amber;
      ctx.beginPath();
      ctx.moveTo(-13, -5);
      ctx.lineTo(-(13 + 20 * flick), 0);
      ctx.lineTo(-13, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C.COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(-13, -2.5);
      ctx.lineTo(-(13 + 10 * flick), 0);
      ctx.lineTo(-13, 2.5);
      ctx.closePath();
      ctx.fill();
    }
    if (ship.retro) {
      ctx.fillStyle = C.COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(17, -3);
      ctx.lineTo(26, 0);
      ctx.lineTo(17, 3);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: asymmetric dart, ivory nose.
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -6);
    ctx.lineTo(-16, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
    // Oversized slanted solar sail on one side — the silhouette.
    ctx.fillStyle = C.COLORS.cyan;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(-10, -20);
    ctx.lineTo(-4, -22);
    ctx.lineTo(8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0b0e2a';
    ctx.fillRect(-8, -1, 8, 2);
    // Engine block.
    ctx.fillStyle = '#5a6a86';
    ctx.fillRect(-16, -3, 5, 6);
    ctx.restore();
    if (ship.dockedAt) {
      ctx.save();
      ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
      ctx.fillStyle = C.COLORS.cyan;
      ctx.textAlign = 'center';
      ctx.fillText('DOCKED', sx, sy - 28);
      ctx.restore();
    }
  };
  SE.drawScanRing = function (ctx, ship, cam) {
    var C = SE.C;
    var sx = ship.x - cam.x;
    var sy = ship.y - cam.y;
    ctx.save();
    ctx.setLineDash([3, 7]);
    ring(ctx, sx, sy, C.SCAN_RANGE, 'rgba(79, 214, 200, 0.16)', 1.5);
    ctx.setLineDash([]);
    ctx.restore();
  };
  SE.drawWaypoint = function (ctx, g, cam) {
    if (!g.waypoint) return;
    var C = SE.C;
    var ax = g.ship.x - cam.x;
    var ay = g.ship.y - cam.y;
    var bx = g.waypoint.x - cam.x;
    var by = g.waypoint.y - cam.y;
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = 'rgba(79, 214, 200, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.setLineDash([]);
    ring(ctx, bx, by, 7, C.COLORS.cyan, 2);
    var d = Math.round(Math.hypot(g.waypoint.x - g.ship.x, g.waypoint.y - g.ship.y));
    ctx.font = '11px ui-monospace, Consolas, monospace';
    ctx.fillStyle = C.COLORS.cyan;
    ctx.textAlign = 'center';
    ctx.fillText(d + ' u', (ax + bx) / 2, (ay + by) / 2 - 8);
    ctx.restore();
  };
  SE.drawPing = function (ctx, g, cam) {
    if (!g.ping) return;
    var age = g.ping.t;
    if (age > 1.1) { g.ping = null; return; }
    var sx = g.ping.x - cam.x;
    var sy = g.ping.y - cam.y;
    ctx.save();
    ctx.globalAlpha = 1 - age / 1.1;
    ring(ctx, sx, sy, 14 + age * 130, '#4fd6c8', 2);
    ring(ctx, sx, sy, 8 + age * 90, 'rgba(79, 214, 200, 0.6)', 1.5);
    ctx.restore();
  };
  SE.drawParticles = function (ctx, g, cam) {
    if (!g.particles || g.particles.length === 0) return;
    ctx.save();
    for (var i = 0; i < g.particles.length; i++) {
      var p = g.particles[i];
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      disc(ctx, p.x - cam.x, p.y - cam.y, p.r, p.color);
    }
    ctx.restore();
  };
})();
