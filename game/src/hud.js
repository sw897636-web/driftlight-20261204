// Driftlight — HUD: fuel/clock/cargo/surveyed readouts + scan/land popups.
(function () {
  'use strict';
  window.SE = window.SE || {};
  function fmtClock(seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var mm = Math.floor(s / 60);
    var ss = s % 60;
    return mm + ':' + (ss < 10 ? '0' : '') + ss;
  }
  // Top bar: big high-contrast figures, readable when the shot is shrunk.
  // 58px tall; labels 14px bold, numbers 26px bold; every readout carries
  // an icon and a progress bar (fuel, window, cargo vs total yield, charted).
  SE.drawTopBar = function (ctx, g) {
    var C = SE.C;
    var W = C.CANVAS_W;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 24, 0.88)';
    ctx.fillRect(0, 0, W, 58);
    ctx.strokeStyle = C.COLORS.cyan;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 58.5);
    ctx.lineTo(W, 58.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    function miniBar(x, y, w, frac, color) {
      ctx.fillStyle = '#131a3a';
      ctx.fillRect(x, y, w, 6);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, frac))), 6);
    }
    // Icons are tiny canvas shapes (no emoji — monospace fonts lack them).
    function iconFuel(x, y) {
      var pct = Math.max(0, g.ship.fuel / C.FUEL_MAX);
      ctx.strokeStyle = C.COLORS.cyan;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y - 6, 10, 12);
      ctx.fillStyle = pct < 0.25 ? C.COLORS.amber : C.COLORS.cyan;
      ctx.fillRect(x + 2, y + 6 - 8 * pct, 6, 8 * pct);
    }
    function iconClock(x, y) {
      ctx.strokeStyle = C.COLORS.ivory;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x + 5, y, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 5, y); ctx.lineTo(x + 5, y - 4);
      ctx.moveTo(x + 5, y); ctx.lineTo(x + 8, y + 2);
      ctx.stroke();
    }
    function iconCargo(x, y) {
      ctx.fillStyle = C.COLORS.gold;
      ctx.beginPath();
      ctx.moveTo(x + 5, y - 6);
      ctx.lineTo(x + 11, y);
      ctx.lineTo(x + 5, y + 6);
      ctx.lineTo(x - 1, y);
      ctx.closePath();
      ctx.fill();
    }
    function iconChart(x, y) {
      ctx.strokeStyle = C.COLORS.cyan;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y - 6, 12, 12);
      ctx.beginPath();
      ctx.moveTo(x + 6, y - 6); ctx.lineTo(x + 6, y + 6);
      ctx.moveTo(x, y); ctx.lineTo(x + 12, y);
      ctx.stroke();
    }
    // Fuel.
    iconFuel(16, 14);
    ctx.fillStyle = C.COLORS.slate;
    ctx.font = 'bold 14px ui-monospace, Consolas, monospace';
    ctx.fillText('FUEL', 32, 14);
    var barX = 16;
    var barY = 24;
    var barW = 150;
    ctx.fillStyle = '#131a3a';
    ctx.fillRect(barX, barY, barW, 14);
    var pct = Math.max(0, g.ship.fuel / C.FUEL_MAX);
    ctx.fillStyle = pct < 0.25 ? C.COLORS.amber : C.COLORS.cyan;
    ctx.fillRect(barX, barY, Math.round(barW * pct), 14);
    ctx.fillStyle = C.COLORS.ivory;
    ctx.font = 'bold 26px ui-monospace, Consolas, monospace';
    ctx.fillText(String(Math.floor(g.ship.fuel)), barX + barW + 10, 32);
    // Clock.
    iconClock(268, 14);
    ctx.fillStyle = C.COLORS.slate;
    ctx.font = 'bold 14px ui-monospace, Consolas, monospace';
    ctx.fillText('WINDOW', 284, 14);
    ctx.fillStyle = g.timeLeft < 30 ? C.COLORS.amber : C.COLORS.ivory;
    ctx.font = 'bold 26px ui-monospace, Consolas, monospace';
    ctx.fillText(fmtClock(g.timeLeft), 268, 33);
    miniBar(268, 50, 110, g.timeLeft / C.MISSION_TIME, g.timeLeft < 30 ? C.COLORS.amber : C.COLORS.cyan);
    // Cargo (bar is cargo vs total recoverable yield across all sites).
    var totalYield = 0;
    for (var i = 0; i < g.world.sites.length; i++) totalYield += g.world.sites[i].yield || 0;
    iconCargo(400, 14);
    ctx.fillStyle = C.COLORS.slate;
    ctx.font = 'bold 14px ui-monospace, Consolas, monospace';
    ctx.fillText('CARGO', 416, 14);
    ctx.fillStyle = C.COLORS.gold;
    ctx.font = 'bold 26px ui-monospace, Consolas, monospace';
    ctx.fillText(g.cargo + 't', 400, 33);
    miniBar(400, 50, 110, totalYield > 0 ? g.cargo / totalYield : 0, C.COLORS.gold);
    // Surveyed.
    iconChart(540, 14);
    ctx.fillStyle = C.COLORS.slate;
    ctx.font = 'bold 14px ui-monospace, Consolas, monospace';
    ctx.fillText('CHARTED', 556, 14);
    ctx.fillStyle = C.COLORS.ivory;
    ctx.font = 'bold 26px ui-monospace, Consolas, monospace';
    ctx.fillText(g.surveyed + '/' + (g.world.sites.length - 1), 540, 33);
    miniBar(540, 50, 110, g.surveyed / (g.world.sites.length - 1), C.COLORS.cyan);
    // Objective reminder, right side — bright enough to read at a glance.
    ctx.textAlign = 'right';
    ctx.font = 'bold 13px ui-monospace, Consolas, monospace';
    ctx.fillStyle = C.COLORS.ivory;
    ctx.fillText('Return to Anchor before 0:00', W - 16, 20);
    ctx.font = '13px ui-monospace, Consolas, monospace';
    ctx.fillStyle = C.COLORS.cyan;
    ctx.fillText('W thrust · click to scan · E land', W - 16, 38);
    ctx.restore();
  };
  // Circular star-chart minimap (bottom-right): all sites as dots.
  // Explored sites are bright in their type colour; unexplored are grey '?'.
  // Geometry lives in SE.C (MM_CX/MM_CY/MM_R) — shared with the label
  // avoidance rect in renderer.js.
  SE.drawMinimap = function (ctx, g) {
    var C = SE.C;
    var cx = C.MM_CX;
    var cy = C.MM_CY;
    var R = C.MM_R;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 24, 0.82)';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.COLORS.cyan;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
    // Anchor at the centre.
    ctx.fillStyle = C.COLORS.cyan;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    var scale = (R - 10) / (C.WORLD_W / 2);
    for (var i = 0; i < g.world.sites.length; i++) {
      var s = g.world.sites[i];
      if (s.type === 'HOME') continue;
      var px = cx + (s.x - g.world.anchor.x) * scale;
      var py = cy + (s.y - g.world.anchor.y) * scale;
      var t = SE.SITE_TYPES[s.type] || { color: '#8a93a8' };
      if (s.vis === 'scanned' || s.vis === 'collected') {
        ctx.fillStyle = t.color;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = C.COLORS.slate;
        ctx.font = 'bold 9px ui-monospace, Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', px, py);
      }
    }
    // Ship marker.
    ctx.fillStyle = C.COLORS.ivory;
    ctx.beginPath();
    ctx.arc(cx + (g.ship.x - g.world.anchor.x) * scale, cy + (g.ship.y - g.world.anchor.y) * scale, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  // Sliding popup panel for scan / collect results. Returns nothing.
  // v3r2: 400 wide (the 340 box clipped the "Press E" line), near-opaque
  // background, 19px glowing title, 14px body, and the danger word in
  // colour — HAZARD red, CAUTION amber, CALM green. Geometry (w, h per
  // kind) is shared with the label avoidance in renderer.js.
  SE.drawPopup = function (ctx, g) {
    var C = SE.C;
    if (!g.popup) return;
    if (g.now > g.popup.until) { g.popup = null; return; }
    var p = g.popup;
    var site = p.site;
    var t = SE.SITE_TYPES[site.type] || { color: C.COLORS.cyan, label: site.type };
    var w = 400;
    var h = p.kind === 'scan' ? 110 : (p.clue ? 114 : 92);
    var x = (C.CANVAS_W - w) / 2;
    var y = 70;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 24, 0.97)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = t.color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    // Corner brackets, survey-console style.
    ctx.strokeStyle = C.COLORS.cyan;
    ctx.lineWidth = 2;
    var b = 10;
    ctx.beginPath();
    ctx.moveTo(x, y + b); ctx.lineTo(x, y); ctx.lineTo(x + b, y);
    ctx.moveTo(x + w - b, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + b);
    ctx.moveTo(x + w, y + h - b); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w - b, y + h);
    ctx.moveTo(x + b, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + h - b);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    // Bigger, brighter title: 19px bold with a glow in the type colour.
    ctx.save();
    ctx.shadowColor = t.color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = t.color;
    ctx.font = 'bold 19px ui-monospace, Consolas, monospace';
    ctx.fillText((p.kind === 'scan' ? 'SCAN · ' : 'COLLECTED · ') + site.name.toUpperCase(), x + 14, y + 10);
    ctx.restore();
    ctx.font = '14px ui-monospace, Consolas, monospace';
    if (p.kind === 'scan') {
      // Danger word in colour: CALM green, CAUTION amber, HAZARD red.
      var dw = SE.dangerWord(site.danger);
      var dwColor = site.danger === 0 ? C.COLORS.green : (site.danger === 1 ? C.COLORS.amber : C.COLORS.red);
      var pre = t.label + '  ·  yield ~' + site.yield + 't  ·  ';
      ctx.fillStyle = C.COLORS.ivory;
      ctx.fillText(pre, x + 14, y + 40);
      ctx.fillStyle = dwColor;
      ctx.fillText(dw, x + 14 + ctx.measureText(pre).width, y + 40);
      ctx.fillStyle = dwColor;
      ctx.fillText(site.danger === 0 ? 'Calm approach. Land when docked (E).' : 'Hazard ' + site.danger + ' — landing costs extra time.', x + 14, y + 63);
      ctx.fillStyle = C.COLORS.cyan;
      ctx.fillText('Press E within 40u and under 15 u/s to land.', x + 14, y + 84);
    } else {
      var line2 = p.text;
      // Truncate to the panel width so long clue lines never spill past the edge.
      if (ctx.measureText(line2).width > w - 28) {
        while (line2.length > 4 && ctx.measureText(line2 + '…').width > w - 28) line2 = line2.slice(0, -1);
        line2 += '…';
      }
      ctx.fillStyle = C.COLORS.ivory;
      ctx.fillText(line2, x + 14, y + 40);
      if (p.clue) {
        // The clue gets its own line so it is never truncated mid-word.
        ctx.fillStyle = C.COLORS.violet;
        ctx.fillText('CLUE → ' + p.clue.toUpperCase() + ' revealed', x + 14, y + 63);
        ctx.fillStyle = C.COLORS.slate;
        ctx.fillText('Logged to survey log.', x + 14, y + 84);
      } else {
        ctx.fillStyle = C.COLORS.slate;
        ctx.fillText('Logged to survey log.', x + 14, y + 63);
      }
    }
    ctx.restore();
  };
  // Small transient hint line under the top bar (e.g. failed scan reasons).
  SE.drawHint = function (ctx, g) {
    if (!g.hint || g.now > g.hint.until) return;
    var C = SE.C;
    ctx.save();
    ctx.font = 'bold 13px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.COLORS.amber;
    ctx.fillText(g.hint.text, C.CANVAS_W / 2, 66);
    ctx.restore();
  };
})();
