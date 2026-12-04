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
  SE.drawTopBar = function (ctx, g) {
    var C = SE.C;
    var W = C.CANVAS_W;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 24, 0.88)';
    ctx.fillRect(0, 0, W, 46);
    ctx.strokeStyle = C.COLORS.cyan;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 46.5);
    ctx.lineTo(W, 46.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'middle';
    // Fuel.
    var fx = 16;
    ctx.fillStyle = C.COLORS.slate;
    ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('FUEL', fx, 14);
    var barX = fx;
    var barY = 24;
    var barW = 150;
    ctx.fillStyle = '#131a3a';
    ctx.fillRect(barX, barY, barW, 12);
    var pct = Math.max(0, g.ship.fuel / C.FUEL_MAX);
    ctx.fillStyle = pct < 0.25 ? C.COLORS.amber : C.COLORS.cyan;
    ctx.fillRect(barX, barY, Math.round(barW * pct), 12);
    ctx.fillStyle = C.COLORS.ivory;
    ctx.font = 'bold 20px ui-monospace, Consolas, monospace';
    ctx.fillText(String(Math.floor(g.ship.fuel)), barX + barW + 10, 30);
    // Clock.
    var cx = 268;
    ctx.fillStyle = C.COLORS.slate;
    ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
    ctx.fillText('WINDOW', cx, 14);
    ctx.fillStyle = g.timeLeft < 30 ? C.COLORS.amber : C.COLORS.ivory;
    ctx.font = 'bold 22px ui-monospace, Consolas, monospace';
    ctx.fillText(fmtClock(g.timeLeft), cx, 31);
    // Cargo.
    var gx = 400;
    ctx.fillStyle = C.COLORS.slate;
    ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
    ctx.fillText('CARGO', gx, 14);
    ctx.fillStyle = C.COLORS.gold;
    ctx.font = 'bold 22px ui-monospace, Consolas, monospace';
    ctx.fillText(g.cargo + 't', gx, 31);
    // Surveyed.
    var sx = 510;
    ctx.fillStyle = C.COLORS.slate;
    ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
    ctx.fillText('CHARTED', sx, 14);
    ctx.fillStyle = C.COLORS.ivory;
    ctx.font = 'bold 22px ui-monospace, Consolas, monospace';
    ctx.fillText(g.surveyed + '/' + (g.world.sites.length - 1), sx, 31);
    // Objective reminder, right side — bright enough to read at a glance.
    ctx.textAlign = 'right';
    ctx.font = 'bold 12px ui-monospace, Consolas, monospace';
    ctx.fillStyle = C.COLORS.ivory;
    ctx.fillText('Return to Anchor before 0:00', W - 16, 18);
    ctx.font = '12px ui-monospace, Consolas, monospace';
    ctx.fillStyle = C.COLORS.cyan;
    ctx.fillText('W thrust · click site to scan · E land', W - 16, 34);
    ctx.restore();
  };
  // Sliding popup panel for scan / collect results. Returns nothing.
  SE.drawPopup = function (ctx, g) {
    var C = SE.C;
    if (!g.popup) return;
    if (g.now > g.popup.until) { g.popup = null; return; }
    var p = g.popup;
    var site = p.site;
    var t = SE.SITE_TYPES[site.type] || { color: C.COLORS.cyan, label: site.type };
    var w = 340;
    var h = p.kind === 'scan' ? 108 : (p.clue ? 112 : 92);
    var x = (C.CANVAS_W - w) / 2;
    var y = 64;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 24, 0.92)';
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
    ctx.fillStyle = t.color;
    ctx.font = 'bold 15px ui-monospace, Consolas, monospace';
    ctx.fillText((p.kind === 'scan' ? 'SCAN · ' : 'COLLECTED · ') + site.name.toUpperCase(), x + 14, y + 12);
    ctx.fillStyle = C.COLORS.ivory;
    ctx.font = '12px ui-monospace, Consolas, monospace';
    var line2 = p.kind === 'scan'
      ? t.label + '  ·  yield ~' + site.yield + 't  ·  ' + SE.dangerWord(site.danger)
      : p.text;
    // Truncate to the panel width so long clue lines never spill past the edge.
    if (ctx.measureText(line2).width > w - 28) {
      while (line2.length > 4 && ctx.measureText(line2 + '…').width > w - 28) line2 = line2.slice(0, -1);
      line2 += '…';
    }
    ctx.fillText(line2, x + 14, y + 38);
    if (p.kind === 'scan') {
      ctx.fillStyle = C.COLORS.slate;
      ctx.fillText(site.danger === 0 ? 'Calm approach. Land when docked (E).' : 'Hazard ' + site.danger + ' — landing costs extra time.', x + 14, y + 60);
      ctx.fillStyle = C.COLORS.cyan;
      ctx.fillText('Press E within 40u and under 15 u/s to land.', x + 14, y + 80);
    } else if (p.clue) {
      // The clue gets its own line so it is never truncated mid-word.
      ctx.fillStyle = C.COLORS.violet;
      ctx.fillText('CLUE → ' + p.clue.toUpperCase() + ' revealed', x + 14, y + 60);
      ctx.fillStyle = C.COLORS.slate;
      ctx.fillText('Logged to survey log.', x + 14, y + 82);
    } else {
      ctx.fillStyle = C.COLORS.slate;
      ctx.fillText('Logged to survey log.', x + 14, y + 60);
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
    ctx.fillText(g.hint.text, C.CANVAS_W / 2, 54);
    ctx.restore();
  };
})();
