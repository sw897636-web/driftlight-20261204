// Driftlight — discovery log: entries, and the side panel that renders them.
// An entry: {t (mission seconds elapsed), name, type, action, detail}.
(function () {
  'use strict';
  window.SE = window.SE || {};
  SE.createLog = function () {
    return { entries: [] };
  };
  // g supplies the mission clock (g.now counts up from launch).
  SE.addLog = function (log, g, action, site, detail) {
    log.entries.push({
      t: Math.floor(g.now),
      name: site ? site.name : '—',
      type: site ? site.type : 'HOME',
      action: action,
      detail: detail || ''
    });
  };
  SE.logCount = function (log) {
    return log.entries.length;
  };
  // Draw the newest LOG_PANEL_MAX entries in a panel at (x, y, w, h).
  // The panel shrinks to its content height (h is the cap). Every entry
  // carries a coloured icon by action; the timestamp is real game time
  // (mission seconds elapsed since launch).
  SE.renderLog = function (ctx, log, x, y, w, h) {
    var C = SE.C;
    var entries = log.entries.slice(-C.LOG_PANEL_MAX);
    var lineH = 18;
    var needH = 28 + Math.max(entries.length, 1) * lineH + 8;
    var hh = Math.min(h, needH);
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 24, 0.82)';
    ctx.fillRect(x, y, w, hh);
    ctx.strokeStyle = C.COLORS.cyan;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, hh - 1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.COLORS.cyan;
    ctx.font = 'bold 12px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SURVEY LOG', x + 10, y + 8);
    ctx.font = '12px ui-monospace, Consolas, monospace';
    var startY = y + 28;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      var rowY = startY + i * lineH;
      if (rowY + 13 > y + hh - 6) break;
      var mm = Math.floor(e.t / 60);
      var ss = e.t % 60;
      var stamp = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
      ctx.fillStyle = C.COLORS.slate;
      ctx.fillText(stamp, x + 10, rowY);
      // Coloured icon by action: SCAN cyan diamond, LAND amber square,
      // CLUE violet triangle, everything else slate dot.
      var iconColor = e.action === 'CLUE' ? C.COLORS.violet : (e.action === 'LAND' ? C.COLORS.amber : (e.action === 'SCAN' ? C.COLORS.cyan : C.COLORS.slate));
      var ix = x + 54;
      var iy = rowY + 6;
      ctx.fillStyle = iconColor;
      if (e.action === 'SCAN') {
        ctx.beginPath();
        ctx.moveTo(ix, iy - 5); ctx.lineTo(ix + 5, iy); ctx.lineTo(ix, iy + 5); ctx.lineTo(ix - 5, iy);
        ctx.closePath(); ctx.fill();
      } else if (e.action === 'LAND') {
        ctx.fillRect(ix - 4, iy - 4, 8, 8);
      } else if (e.action === 'CLUE') {
        ctx.beginPath();
        ctx.moveTo(ix, iy - 5); ctx.lineTo(ix + 5, iy + 4); ctx.lineTo(ix - 5, iy + 4);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(ix, iy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      var color = e.action === 'CLUE' ? C.COLORS.violet : (e.action === 'LAND' ? C.COLORS.amber : C.COLORS.ivory);
      ctx.fillStyle = color;
      // One line per entry: ACTION Name — short detail. Truncate once.
      var line = e.action + ' ' + e.name + (e.detail ? ' — ' + e.detail : '');
      if (ctx.measureText(line).width > w - 72) {
        while (line.length > 4 && ctx.measureText(line + '…').width > w - 72) line = line.slice(0, -1);
        line += '…';
      }
      ctx.fillText(line, x + 64, rowY);
    }
    if (log.entries.length === 0) {
      ctx.fillStyle = C.COLORS.slate;
      ctx.fillText('No surveys yet. Click a site to scan.', x + 10, startY);
    }
    ctx.restore();
  };
})();
