// Driftlight — canvas drawing: starfield, sites, ship, particles, guides.
// Draw order: sky (screen space) -> stars/sites/scan ring/waypoint/ping/
// ripples/particles/ship (world space, zoomed) -> (HUD/log/popups drawn by
// hud.js and log.js in screen space).
// Visual-only v3 pass: camera zoom 1.8x, planets drawn 3-5x with sphere
// shading, per-type colours, moons/rings, surveyed glow outlines. Logical
// radii (SITE_RADIUS, DOCK_RADIUS, SCAN_RANGE) are untouched.
(function () {
  'use strict';
  window.SE = window.SE || {};
  var TAU = Math.PI * 2;
  // Deterministic starfield, built once. Three parallax layers, each star
  // carries a tinted colour and the brightest ones get a glow + cross flare.
  var STARS = (function () {
    var layers = [];
    var seeds = [11, 23, 37];
    var counts = [200, 130, 80];
    var sizes = [1.1, 1.7, 2.4];
    for (var l = 0; l < 3; l++) {
      var arr = [];
      for (var i = 0; i < counts[l]; i++) {
        var h1 = Math.sin(seeds[l] * 127.1 + i * 311.7) * 43758.5453;
        var h2 = Math.sin(seeds[l] * 269.5 + i * 183.3) * 28001.3757;
        var h3 = (h1 * 13.7) - Math.floor(h1 * 13.7);
        arr.push({
          x: (h1 - Math.floor(h1)) * 2400,
          y: (h2 - Math.floor(h2)) * 1500,
          r: 0.5 + ((h1 * 7.3) - Math.floor(h1 * 7.3)) * sizes[l],
          tw: (h2 * 5.1 - Math.floor(h2 * 5.1)) * TAU,
          color: h3 < 0.68 ? '#f2ead8' : (h3 < 0.84 ? '#a8e6dd' : '#e8c27a'),
          bright: (l === 2 && ((h2 * 3.3) - Math.floor(h2 * 3.3)) < 0.22) ||
            (l === 1 && ((h2 * 3.3) - Math.floor(h2 * 3.3)) < 0.08)
        });
      }
      layers.push({ f: [0.15, 0.4, 0.72][l], stars: arr });
    }
    return layers;
  })();
  function hexA(hex, a) {
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + a + ')';
  }
  // Lighten (f>0, toward white) or darken (f<0, toward black) a hex colour.
  function shade(hex, f) {
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    if (f >= 0) {
      r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f;
    } else {
      r *= 1 + f; g *= 1 + f; b *= 1 + f;
    }
    return 'rgb(' + Math.round(r) + ', ' + Math.round(g) + ', ' + Math.round(b) + ')';
  }
  // Wrap a parallax coordinate so the starfield tiles across the whole world.
  function wrapStar(v, span, view) {
    var m = v % span;
    if (m < 0) m += span;
    if (m > view) m -= span;
    return m;
  }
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
  // Screen-space backdrop: vertical gradient + low-alpha nebula washes.
  // Drawn BEFORE the zoom transform, so the nebula stays put as a backdrop.
  SE.drawSky = function (ctx, now) {
    var C = SE.C;
    var g = ctx.createLinearGradient(0, 0, 0, C.CANVAS_H);
    g.addColorStop(0, '#0e1138');
    g.addColorStop(0.55, C.COLORS.bg);
    g.addColorStop(1, '#080a20');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    var washes = [
      { x: 740, y: 120, r: 520, c: '99, 102, 241', a: 0.10 },
      { x: 180, y: 500, r: 470, c: '199, 146, 234', a: 0.10 },
      { x: 500, y: 640, r: 560, c: '45, 190, 160', a: 0.08 }
    ];
    for (var w = 0; w < washes.length; w++) {
      var ws = washes[w];
      var neb = ctx.createRadialGradient(ws.x, ws.y, 10, ws.x, ws.y, ws.r);
      neb.addColorStop(0, 'rgba(' + ws.c + ', ' + ws.a + ')');
      neb.addColorStop(1, 'rgba(' + ws.c + ', 0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    }
  };
  // Parallax starfield in WORLD space (drawn inside the zoom transform).
  // cam.w/cam.h are the zoomed view size in world units.
  SE.drawStars = function (ctx, cam, now) {
    var C = SE.C;
    for (var l = 0; l < STARS.length; l++) {
      var layer = STARS[l];
      var ox = cam.x * layer.f;
      var oy = cam.y * layer.f;
      for (var i = 0; i < layer.stars.length; i++) {
        var s = layer.stars[i];
        var x = wrapStar(s.x - ox, C.WORLD_W, cam.w);
        var y = wrapStar(s.y - oy, C.WORLD_H, cam.h);
        if (x < -6 || x > cam.w + 6 || y < -6 || y > cam.h + 6) continue;
        var a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.7 + s.tw));
        ctx.globalAlpha = a;
        if (s.bright) {
          ctx.save();
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 8;
          disc(ctx, x, y, s.r + 0.8, s.color);
          ctx.restore();
          // Four-point cross flare on the brightest stars.
          if (s.r > 2.0) {
            ctx.save();
            ctx.globalAlpha = a * 0.8;
            ctx.strokeStyle = s.color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y);
            ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6);
            ctx.stroke();
            ctx.restore();
          }
        } else {
          disc(ctx, x, y, s.r, s.color);
        }
      }
    }
    ctx.globalAlpha = 1;
  };
  function drawRim(ctx, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    // Wide soft pass, then a thin bright pass — the crescent reads at a glance.
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, -Math.PI * 0.8, -Math.PI * 0.1);
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, -Math.PI * 0.8, -Math.PI * 0.1);
    ctx.stroke();
    ctx.restore();
  }
  // Soft glow halo behind a site so it reads as a place, not a flat dot.
  function drawHalo(ctx, r, color, strength) {
    var g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.4);
    g.addColorStop(0, hexA(color, 0.20 * strength));
    g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(-r * 2.4, -r * 2.4, r * 4.8, r * 4.8);
  }
  // Edge arrow (v3r2): marks a site whose body is cut by the frame edge.
  // Drawn at the clamped edge position, pointing toward the true site.
  // Recorded in SE._edgeArrows for capture-script checks.
  SE.drawEdgeArrow = function (ctx, sx, sy, cam, color, type) {
    var ax = Math.max(16, Math.min(cam.w - 16, sx));
    var ay = Math.max(16, Math.min(cam.h - 16, sy));
    var ang = Math.atan2(sy - ay, sx - ax);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(7, 8, 24, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (SE._edgeArrows) SE._edgeArrows.push({ type: type, x: ax, y: ay });
  };
  SE.drawSite = function (ctx, site, cam, now, ship, popup) {
    var C = SE.C;
    // v3.1: fog of war — a hidden (undiscovered) site is not drawn at
    // all. Without this, hidden bodies rendered as full bright planets
    // with no label (the v3r2 shot-2 cyan diamond was a hidden
    // Cold Cache). Dim blips and visible/scanned/collected bodies still
    // draw, and every drawn body gets a label in the second pass.
    if (site.vis === 'hidden') return;
    var sx = site.x - cam.x;
    var sy = site.y - cam.y;
    var r = site.radius;
    // Draw radius is VISUAL ONLY: logical radius stays SITE_RADIUS, so
    // docking, scanning and visibility are untouched.
    var dr = r * (SE.DRAW_SCALE[site.type] || 3);
    // Edge rule (v3r2): a site body is either fully in frame or replaced by
    // an edge arrow — never a half-peeking sliver. Bodies fully outside the
    // frame are skipped outright.
    var bodyR = site.vis === 'dim' ? 14 : dr;
    var fullyIn = sx - bodyR >= 0 && sx + bodyR <= cam.w && sy - bodyR >= 0 && sy + bodyR <= cam.h;
    var intersects = sx + bodyR > 0 && sx - bodyR < cam.w && sy + bodyR > 0 && sy - bodyR < cam.h;
    if (!intersects) return;
    // Record the body's screen circle (drawn, or arrow-marked when cut
    // by the edge) so the label pass can keep every label off every
    // other body. Reset each frame in game.js next to _edgeArrows.
    if (SE._siteScreens) SE._siteScreens.push({ id: site.id, x: sx * C.CAM_ZOOM, y: sy * C.CAM_ZOOM, r: bodyR * C.CAM_ZOOM, vis: site.vis });
    if (!fullyIn) {
      var at = SE.SITE_TYPES[site.type] || { color: '#8a93a8' };
      SE.drawEdgeArrow(ctx, sx, sy, cam, site.vis === 'dim' ? C.COLORS.slate : at.color, site.type);
      return;
    }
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
    // Every visible site gets a soft halo in its own colour.
    if (site.type !== 'HOME') drawHalo(ctx, dr, t.color, collected ? 0.4 : 1.1);
    // Sphere shading shared by round bodies: radial light from upper-left
    // plus a terminator shadow on the lower-right (night side).
    function sphere(base) {
      var grad = ctx.createRadialGradient(-dr * 0.35, -dr * 0.35, dr * 0.1, 0, 0, dr * 1.05);
      grad.addColorStop(0, shade(base, 0.45));
      grad.addColorStop(0.55, base);
      grad.addColorStop(1, shade(base, -0.55));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, dr, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, dr, 0, TAU);
      ctx.clip();
      var night = ctx.createLinearGradient(-dr, -dr, dr, dr);
      night.addColorStop(0, 'rgba(7, 8, 24, 0)');
      night.addColorStop(0.55, 'rgba(7, 8, 24, 0)');
      night.addColorStop(1, 'rgba(7, 8, 24, 0.55)');
      ctx.fillStyle = night;
      ctx.fillRect(-dr, -dr, dr * 2, dr * 2);
      ctx.restore();
    }
    if (site.type === 'HOME') {
      drawHalo(ctx, dr, C.COLORS.cyan, 1);
      var pulse = 1 + 0.05 * Math.sin(now * 1.8);
      disc(ctx, 0, 0, dr * 0.55, '#123a3a');
      ring(ctx, 0, 0, dr * 0.55, C.COLORS.cyan, 2);
      ring(ctx, 0, 0, dr * pulse, 'rgba(79, 214, 200, 0.7)', 1.5);
      ctx.save();
      ctx.rotate(now * 0.4);
      ctx.setLineDash([6, 8]);
      ring(ctx, 0, 0, dr * 1.25, 'rgba(79, 214, 200, 0.8)', 1.5);
      ctx.restore();
      disc(ctx, 0, 0, 5, '#f2ead8');
    } else if (site.type === 'PALE_GIANT') {
      // Warm orange-banded gas giant.
      sphere(t.color);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, dr, 0, TAU);
      ctx.clip();
      ctx.fillStyle = 'rgba(242, 169, 59, 0.5)';
      for (var b = 0; b < 4; b++) {
        ctx.fillRect(-dr, decor.bands[b] * dr, dr * 2, dr * 0.28);
      }
      ctx.fillStyle = 'rgba(242, 234, 216, 0.45)';
      ctx.fillRect(-dr, -dr * 0.55, dr * 2, dr * 0.14);
      ctx.fillStyle = 'rgba(11, 14, 42, 0.30)';
      ctx.fillRect(-dr, decor.bands[1] * dr + dr * 0.3, dr * 2, dr * 0.1);
      ctx.restore();
      ctx.save();
      ctx.rotate(decor.ringTilt);
      ctx.strokeStyle = 'rgba(242, 234, 216, 0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, dr * 1.45, dr * 0.32, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242, 234, 216, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, dr * 1.62, dr * 0.4, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
      if (decor.moon) {
        var mx = Math.cos(decor.moonAngle) * dr * decor.moonDist;
        var my = Math.sin(decor.moonAngle) * dr * decor.moonDist;
        // A moon is a small disc: skip it rather than let a sliver peek
        // in at the frame edge (same edge rule as site bodies).
        var mr = Math.max(3, dr * 0.09);
        if (sx + mx - mr >= 0 && sx + mx + mr <= cam.w && sy + my - mr >= 0 && sy + my + mr <= cam.h) {
          disc(ctx, mx, my, mr, '#f2ead8');
          ring(ctx, mx, my, mr + 1.5, 'rgba(242, 234, 216, 0.4)', 1);
        }
      }
      drawRim(ctx, dr, '#f2ead8');
    } else if (site.type === 'HOLLOW_HULK') {
      // Wreck: irregular hull plates in rust red.
      ctx.fillStyle = '#8a3b26';
      ctx.beginPath();
      ctx.moveTo(-dr * 0.9, -dr * 0.2);
      ctx.lineTo(-dr * 0.2, -dr * 0.85);
      ctx.lineTo(dr * 0.7, -dr * 0.5);
      ctx.lineTo(dr * 0.95, dr * 0.3);
      ctx.lineTo(dr * 0.1, dr * 0.9);
      ctx.lineTo(-dr * 0.8, dr * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = C.COLORS.red;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(242, 169, 59, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-dr * 0.5, -dr * 0.1);
      ctx.lineTo(dr * 0.4, -dr * 0.3);
      ctx.moveTo(-dr * 0.2, dr * 0.4);
      ctx.lineTo(dr * 0.5, dr * 0.2);
      ctx.stroke();
      var blink = 0.5 + 0.5 * Math.sin(now * 3 + site.seed);
      ctx.globalAlpha = (collected ? 0.55 : 1) * blink;
      disc(ctx, dr * 0.3, -dr * 0.4, 3, '#ffd98a');
      ctx.globalAlpha = collected ? 0.55 : 1;
    } else if (site.type === 'FRACTURE') {
      // Pulsing anomalous polygon, never a circle.
      var pr = dr * (1 + 0.12 * Math.sin(now * 2.2 + site.seed));
      ctx.save();
      ctx.shadowColor = C.COLORS.violet;
      ctx.shadowBlur = 34;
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
      ring(ctx, 0, 0, pr * 1.25, 'rgba(199, 146, 234, 0.7)', 2);
      var pulseA = 0.35 + 0.3 * Math.sin(now * 2.2 + site.seed);
      ctx.save();
      ctx.globalAlpha = pulseA;
      ring(ctx, 0, 0, pr * 1.5, C.COLORS.violet, 1.5);
      ctx.restore();
    } else if (site.type === 'COLD_CACHE') {
      // Cyan crystal diamond.
      ctx.save();
      ctx.shadowColor = C.COLORS.cyan;
      ctx.shadowBlur = 18;
      ctx.fillStyle = C.COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(0, -dr);
      ctx.lineTo(dr * 0.6, 0);
      ctx.lineTo(0, dr);
      ctx.lineTo(-dr * 0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      disc(ctx, 0, 0, dr * 0.25, '#eafffb');
    } else {
      // EMBER_ROCK: ice-blue layered rock with bands, craters, frost.
      sphere(t.color);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, dr, 0, TAU);
      ctx.clip();
      ctx.fillStyle = 'rgba(11, 14, 42, 0.38)';
      for (var bb = 0; bb < 3; bb++) {
        ctx.fillRect(-dr, decor.bands[bb] * dr, dr * 2, dr * 0.3);
      }
      ctx.fillStyle = 'rgba(168, 230, 221, 0.22)';
      ctx.fillRect(-dr, -dr * 0.85, dr * 2, dr * 0.12);
      for (var cc = 0; cc < decor.craters.length; cc++) {
        var cr = decor.craters[cc];
        disc(ctx, cr.dx * dr, cr.dy * dr, cr.r * dr, 'rgba(11, 14, 42, 0.5)');
        disc(ctx, cr.dx * dr - cr.r * dr * 0.3, cr.dy * dr - cr.r * dr * 0.3, cr.r * dr * 0.35, 'rgba(242, 234, 216, 0.25)');
      }
      ctx.restore();
      if (decor.ringed) {
        ctx.save();
        ctx.rotate(decor.ringTilt);
        ctx.strokeStyle = 'rgba(168, 230, 221, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, dr * 1.35, dr * 0.28, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      drawRim(ctx, dr, '#a8e6dd');
    }
    ctx.restore();
    // Surveyed glow outline (scanned or collected): a lit ring in type colour.
    if (site.vis === 'scanned' || collected) {
      ctx.save();
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = collected ? 0.4 : 0.9;
      ctx.beginPath();
      ctx.arc(sx, sy, dr + 4, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // Scanned corner brackets (survey-console style).
    if (site.vis === 'scanned') {
      ctx.save();
      ctx.strokeStyle = C.COLORS.cyan;
      ctx.lineWidth = 1.5;
      var m = dr + 10;
      ctx.beginPath();
      ctx.moveTo(sx - m, sy - m + 8); ctx.lineTo(sx - m, sy - m); ctx.lineTo(sx - m + 8, sy - m);
      ctx.moveTo(sx + m - 8, sy - m); ctx.lineTo(sx + m, sy - m); ctx.lineTo(sx + m, sy - m + 8);
      ctx.moveTo(sx + m, sy + m - 8); ctx.lineTo(sx + m, sy + m); ctx.lineTo(sx + m - 8, sy + m);
      ctx.moveTo(sx - m + 8, sy + m); ctx.lineTo(sx - m, sy + m); ctx.lineTo(sx - m, sy + m - 8);
      ctx.stroke();
      ctx.restore();
    }
    // Fresh clue unlock: expanding ring for a few seconds.
    if (site.justUnlocked > 0 && now - site.justUnlocked < 3) {
      var age = (now - site.justUnlocked) / 3;
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ring(ctx, sx, sy, dr + age * 46, C.COLORS.violet, 2.5);
      ctx.restore();
    }
  };
  // Site label, drawn in a SECOND pass over all sites (see game.js) so
  // no site body ever covers another site's label. v3.1 rule: a label
  // may sit ONLY at one of the four positions around its OWN site
  // (below / above / right / left). It must never dock onto, overlap,
  // or sit on another object: each candidate pill is tested against the
  // top bar, the centred popup, the survey-log panel, the minimap,
  // every other site body, the ship, and every label already placed.
  // Every site whose body is at least partly in frame gets a label
  // (dim sensor blips included); a body fully off-frame gets no label
  // at all (its edge arrow speaks for it). The chosen position and any
  // fallback are recorded in SE._labels / SE._labelDebug for
  // capture-script checks.
  SE.drawSiteLabel = function (ctx, site, cam, now, ship, popup) {
    var C = SE.C;
    var z = C.CAM_ZOOM;
    if (site.vis === 'hidden') return;
    var sx = site.x - cam.x;
    var sy = site.y - cam.y;
    var r = site.radius;
    var dr = r * (SE.DRAW_SCALE[site.type] || 3);
    // Effective body radius: dim blips draw small (14u), everything else
    // at the drawn radius.
    var br = site.vis === 'dim' ? 14 : dr;
    var fullyIn = sx - br >= 0 && sx + br <= cam.w && sy - br >= 0 && sy + br <= cam.h;
    var intersects = sx + br > 0 && sx - br < cam.w && sy + br > 0 && sy - br < cam.h;
    if (!intersects) return;
    var collected = site.vis === 'collected';
    // A body whose disc does not reach the visible play area at all
    // (below the 58px top bar) is not really visible — no label for it.
    // Without this, a dim blip hugging the top edge forces a label that
    // can only overlap the top bar.
    var px = sx * z, py = sy * z, pr = br * z;
    if (px + pr <= 0 || px - pr >= C.CANVAS_W || py + pr <= 58 || py - pr >= C.CANVAS_H) return;
    // Anchor for the four candidates: the site centre, or the clamped
    // (in-frame) centre for a body cut by the edge.
    var ax = fullyIn ? sx : Math.max(0, Math.min(cam.w, sx));
    var ay = fullyIn ? sy : Math.max(0, Math.min(cam.h, sy));
    ctx.save();
    if (collected) ctx.globalAlpha = 0.55;
    ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    var label = site.name.toUpperCase() + (collected ? ' · SURVEYED' : '');
    var lw = ctx.measureText(label).width;
    var pw = lw + 10; // pill width, world units
    var ph = 16; // pill height, world units
    // Candidate pill centres (world units) around the OWN site only.
    var cands = [
      { pos: 'below', x: ax, y: ay + br + 15 },
      { pos: 'above', x: ax, y: ay - br - 15 },
      { pos: 'right', x: ax + br + pw / 2 + 4, y: ay },
      { pos: 'left', x: ax - br - pw / 2 - 4, y: ay }
    ];
    // Blockers, all in SCREEN px (canvas 960x600).
    var W = C.CANVAS_W, H = C.CANVAS_H;
    var rects = [{ x0: 0, y0: 0, x1: W, y1: 58, what: 'topbar' }];
    if (popup) {
      var ph2 = popup.kind === 'scan' ? 110 : (popup.clue ? 114 : 92);
      rects.push({ x0: (W - 400) / 2, y0: 70, x1: (W + 400) / 2, y1: 70 + ph2, what: 'popup' });
    }
    var lr = SE._logRect || { x: 16, y: 374, w: 360, h: 210 };
    rects.push({ x0: lr.x, y0: lr.y, x1: lr.x + lr.w, y1: lr.y + lr.h, what: 'log' });
    rects.push({ x0: C.MM_CX - C.MM_R, y0: C.MM_CY - C.MM_R, x1: C.MM_CX + C.MM_R, y1: C.MM_CY + C.MM_R, what: 'minimap' });
    // Other site bodies + the ship, as circles in screen px.
    var circles = [];
    var screens = SE._siteScreens || [];
    for (var i = 0; i < screens.length; i++) {
      if (screens[i].id === site.id) continue;
      circles.push({ x: screens[i].x, y: screens[i].y, r: screens[i].r, what: 'body:' + screens[i].id });
    }
    if (ship) {
      circles.push({ x: (ship.x - cam.x) * z, y: (ship.y - cam.y) * z, r: 22, what: 'ship' });
    }
    var placed = SE._placedLabels || [];
    function pillRect(cx, cy) {
      return { x0: (cx - pw / 2) * z, y0: (cy - ph / 2) * z, x1: (cx + pw / 2) * z, y1: (cy + ph / 2) * z };
    }
    function rectHitsCircle(rc, c) {
      var nx = Math.max(rc.x0, Math.min(c.x, rc.x1));
      var ny = Math.max(rc.y0, Math.min(c.y, rc.y1));
      var dx = c.x - nx, dy = c.y - ny;
      return dx * dx + dy * dy < c.r * c.r;
    }
    function rectHitsRect(a, b) {
      return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
    }
    function violations(rc) {
      var v = [];
      if (rc.x0 < 0 || rc.x1 > W || rc.y0 < 0 || rc.y1 > H) v.push('offcanvas');
      for (var i2 = 0; i2 < rects.length; i2++) if (rectHitsRect(rc, rects[i2])) v.push(rects[i2].what);
      for (var j2 = 0; j2 < circles.length; j2++) if (rectHitsCircle(rc, circles[j2])) v.push(circles[j2].what);
      for (var k2 = 0; k2 < placed.length; k2++) if (rectHitsRect(rc, placed[k2])) v.push('label');
      return v;
    }
    // Slide a candidate pill along its own direction (below: down,
    // above: up, right: right, left: left) until it clears every HUD
    // panel it overlaps, or off-canvas (null). The pill never slides
    // past a body / the ship / another label — those still score 10 and
    // can only lose the direction, never move it.
    function slideClear(cx, cy, dir) {
      var px = cx * z, py = cy * z;
      var hw = pw / 2 * z, hh = ph / 2 * z;
      for (var s = 0; s < 3; s++) {
        var r = { x0: px - hw, y0: py - hh, x1: px + hw, y1: py + hh };
        var blocked = null;
        for (var i3 = 0; i3 < rects.length; i3++) {
          if (rectHitsRect(r, rects[i3])) { blocked = rects[i3]; break; }
        }
        if (!blocked) return [px / z, py / z];
        if (dir === 'below') py = blocked.y1 + 4 + hh;
        else if (dir === 'above') py = blocked.y0 - 4 - hh;
        else if (dir === 'right') px = blocked.x1 + 4 + hw;
        else px = blocked.x0 - 4 - hw;
        if (px - hw < 0 || px + hw > W || py - hh < 0 || py + hh > H) return null;
      }
      return null;
    }
    var best = null, bestV = null, bestScore = Infinity;
    for (var c = 0; c < cands.length; c++) {
      // Slide the candidate along its own direction until it clears
      // every HUD panel (popup / top bar / log / minimap). The label
      // stays on its own site's side — below stays below, just further
      // out — it never docks onto another object. A slide that runs
      // off-canvas kills that direction.
      var slid = slideClear(cands[c].x, cands[c].y, cands[c].pos);
      if (!slid) continue;
      var rc = pillRect(slid[0], slid[1]);
      var v = violations(rc);
      if (v.length === 0) { best = { pos: cands[c].pos, x: slid[0], y: slid[1] }; bestV = []; bestScore = 0; break; }
      // Fallback scoring: a body / ship / label hit costs 10, a panel
      // hit costs 1 — a label over a flat panel is readable and still
      // tied to its site, a label on another body is not.
      var score = 0;
      for (var m = 0; m < v.length; m++) {
        score += (v[m].indexOf('body:') === 0 || v[m] === 'ship' || v[m] === 'label') ? 10 : 1;
      }
      if (score < bestScore) { best = { pos: cands[c].pos, x: slid[0], y: slid[1] }; bestV = v; bestScore = score; }
    }
    if (!best) { ctx.restore(); return; } // no side of the site has room: no label beats a wrong one
    // Only a CLEAN placement is drawn. A fallback pill would land on
    // another body (the exact bug being fixed), under a HUD panel that
    // is painted over it (invisible), or clipped by the canvas edge —
    // all worse than no label: the edge arrow already marks a body cut
    // by the frame. The skipped fallback is still recorded in
    // _labelDebug so the capture check can flag the frame for reframing.
    if (bestV.length > 0) {
      if (SE._labelDebug) SE._labelDebug.push({ siteId: site.id, name: site.name, pos: best.pos, fallback: true, violations: bestV, skipped: true });
      ctx.restore();
      return;
    }
    var rc2 = pillRect(best.x, best.y);
    ctx.fillStyle = 'rgba(7, 8, 24, 0.72)';
    ctx.fillRect(best.x - pw / 2, best.y - ph / 2, pw, ph);
    ctx.fillStyle = site.vis === 'scanned' ? C.COLORS.cyan : C.COLORS.ivory;
    ctx.fillText(label, best.x, best.y + 3);
    ctx.restore();
    if (SE._placedLabels) SE._placedLabels.push(rc2);
    if (SE._labels) SE._labels.push({ siteId: site.id, name: site.name, x0: rc2.x0, y0: rc2.y0, x1: rc2.x1, y1: rc2.y1, pos: best.pos });
    if (SE._labelDebug) SE._labelDebug.push({ siteId: site.id, name: site.name, pos: best.pos, fallback: bestV.length > 0, violations: bestV });
  };
  SE.drawShip = function (ctx, ship, cam, now) {
    var C = SE.C;
    var sx = ship.x - cam.x;
    var sy = ship.y - cam.y;
    ctx.save();
    // Wake trail.
    if (ship.trail.length > 1) {
      ctx.strokeStyle = 'rgba(79, 214, 200, 0.45)';
      ctx.lineWidth = 2.5;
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
    // 0.6x the base draw scale: the 36u hull draws 21.6u long, about 1/6.5
    // of the 140u giant diameter, so the ship reads small against the
    // planets (v3r2 framing rule). The flame scales with it.
    ctx.scale(0.6, 0.6);
    // Thrust flame: layered gradient, amber outer -> orange -> blue-white core.
    if (ship.thrusting) {
      var flick = 0.8 + 0.4 * Math.sin(now * 31);
      var fl = 20 * flick;
      ctx.save();
      ctx.shadowColor = C.COLORS.amber;
      ctx.shadowBlur = 14;
      var fg = ctx.createLinearGradient(-13, 0, -(13 + fl), 0);
      fg.addColorStop(0, '#f2a93b');
      fg.addColorStop(0.55, '#e07b2e');
      fg.addColorStop(1, '#4fd6c8');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-13, -5);
      ctx.lineTo(-(13 + fl), 0);
      ctx.lineTo(-13, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#eaf6ff';
      ctx.beginPath();
      ctx.moveTo(-13, -2);
      ctx.lineTo(-(13 + fl * 0.55), 0);
      ctx.lineTo(-13, 2);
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
    // Hull: asymmetric dart, metallic nose-to-tail gradient.
    var hg = ctx.createLinearGradient(20, 0, -16, 0);
    hg.addColorStop(0, '#ffffff');
    hg.addColorStop(0.45, '#f2ead8');
    hg.addColorStop(1, '#8a93a8');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -6);
    ctx.lineTo(-16, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
    // Panel seam + cockpit.
    ctx.strokeStyle = 'rgba(11, 14, 42, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, -4); ctx.lineTo(2, 4);
    ctx.stroke();
    ctx.fillStyle = C.COLORS.cyan;
    ctx.beginPath();
    ctx.arc(9, 0, 2.2, 0, TAU);
    ctx.fill();
    // Oversized slanted solar sail on one side — the silhouette. Glowing.
    ctx.save();
    ctx.shadowColor = C.COLORS.cyan;
    ctx.shadowBlur = 10;
    ctx.fillStyle = C.COLORS.cyan;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(-10, -20);
    ctx.lineTo(-4, -22);
    ctx.lineTo(8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0b0e2a';
    ctx.fillRect(-8, -1, 8, 2);
    // Engine block.
    ctx.fillStyle = '#5a6a86';
    ctx.fillRect(-16, -3, 5, 6);
    ctx.restore();
    if (ship.dockedAt) {
      // Badge sits to the right of the ship, clear of the scan brackets
      // and the site label below.
      ctx.save();
      ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
      ctx.textAlign = 'left';
      var dw = ctx.measureText('DOCKED').width;
      ctx.fillStyle = 'rgba(7, 8, 24, 0.72)';
      ctx.fillRect(sx + 48, sy - 3, dw + 10, 16);
      ctx.fillStyle = C.COLORS.cyan;
      ctx.fillText('DOCKED', sx + 53, sy + 9);
      ctx.restore();
    }
  };
  SE.drawScanRing = function (ctx, ship, cam) {
    var C = SE.C;
    var sx = ship.x - cam.x;
    var sy = ship.y - cam.y;
    ctx.save();
    ctx.setLineDash([3, 7]);
    ring(ctx, sx, sy, C.SCAN_RANGE, 'rgba(79, 214, 200, 0.20)', 1.5);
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
  // Fan-shaped scan ripple: fires when a site enters scan range — a sector
  // sweeping out from the ship toward the newly revealed site, plus a ring
  // blooming on the site itself. Visual only.
  SE.drawRipples = function (ctx, g, cam) {
    if (!g.ripples) return;
    var C = SE.C;
    for (var i = 0; i < g.ripples.length; i++) {
      var rp = g.ripples[i];
      var age = rp.t / 0.9;
      if (age >= 1) continue;
      var sx = g.ship.x - cam.x;
      var sy = g.ship.y - cam.y;
      var ang = Math.atan2(rp.y - g.ship.y, rp.x - g.ship.x);
      var R = 40 + age * 260;
      ctx.save();
      ctx.globalAlpha = (1 - age) * 0.7;
      ctx.strokeStyle = C.COLORS.cyan;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, R, ang - 0.45, ang + 0.45);
      ctx.stroke();
      ctx.globalAlpha = (1 - age) * 0.16;
      ctx.fillStyle = C.COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.arc(sx, sy, R, ang - 0.45, ang + 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = (1 - age) * 0.85;
      ctx.strokeStyle = C.COLORS.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rp.x - cam.x, rp.y - cam.y, 10 + age * 40, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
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
