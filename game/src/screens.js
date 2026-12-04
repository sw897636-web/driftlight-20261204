// Driftlight — title / pause / win / lose screens + button hit rects.
// The game stores each screen's button rects in g.ui for click handling.
(function () {
  'use strict';
  window.SE = window.SE || {};
  function button(ctx, rect, label, primary) {
    var C = SE.C;
    ctx.save();
    ctx.fillStyle = primary ? C.COLORS.cyan : 'rgba(19, 26, 58, 0.9)';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = primary ? C.COLORS.cyan : C.COLORS.slate;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.w - 1, rect.h - 1);
    ctx.fillStyle = primary ? '#0b0e2a' : C.COLORS.ivory;
    ctx.font = 'bold 16px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    ctx.restore();
  }
  function centerText(ctx, text, y, font, color) {
    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, SE.C.CANVAS_W / 2, y);
    ctx.restore();
  }
  SE.drawTitle = function (ctx, g) {
    var C = SE.C;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 24, 0.72)';
    ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    centerText(ctx, 'DRIFTLIGHT', 168, 'bold 64px ui-monospace, Consolas, monospace', C.COLORS.cyan);
    centerText(ctx, 'A SOLAR-SAIL SURVEY  ·  DRIFTLIGHT REACH', 214, 'bold 13px ui-monospace, Consolas, monospace', C.COLORS.slate);
    centerText(ctx, 'Fly the survey drone Wisp. Scan first, spend fuel only on what pays,', 268, '14px ui-monospace, Consolas, monospace', C.COLORS.ivory);
    centerText(ctx, 'and be docked at Anchor before the relay window closes.', 290, '14px ui-monospace, Consolas, monospace', C.COLORS.ivory);
    var launch = { x: C.CANVAS_W / 2 - 110, y: 330, w: 220, h: 52 };
    button(ctx, launch, 'LAUNCH', true);
    g.ui.launch = launch;
    centerText(ctx, 'W/S thrust · A/D turn · click a site to scan · E land · right-click waypoint', 424, '12px ui-monospace, Consolas, monospace', C.COLORS.slate);
    centerText(ctx, 'Esc pause · hold Enter at Anchor to end early', 446, '12px ui-monospace, Consolas, monospace', C.COLORS.slate);
    centerText(ctx, 'Fuel 100 · window 4:00 · 13 sites · 3 hidden by clues', 478, '12px ui-monospace, Consolas, monospace', C.COLORS.slate);
    ctx.restore();
  };
  SE.drawPause = function (ctx, g) {
    var C = SE.C;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 24, 0.78)';
    ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    centerText(ctx, 'PAUSED', 220, 'bold 40px ui-monospace, Consolas, monospace', C.COLORS.ivory);
    centerText(ctx, 'The window keeps ticking only when you fly.', 262, '13px ui-monospace, Consolas, monospace', C.COLORS.slate);
    var resume = { x: C.CANVAS_W / 2 - 110, y: 300, w: 220, h: 48 };
    var restart = { x: C.CANVAS_W / 2 - 110, y: 362, w: 220, h: 48 };
    button(ctx, resume, 'RESUME', true);
    button(ctx, restart, 'RESTART', false);
    g.ui.resume = resume;
    g.ui.restart = restart;
    ctx.restore();
  };
  SE.drawEnd = function (ctx, g) {
    var C = SE.C;
    var won = g.status === 'SUCCESS';
    var title = won ? 'SIGNAL RECEIVED' : (g.endReason === 'adrift' ? 'ADRIFT' : 'SIGNAL LOST');
    var titleColor = won ? C.COLORS.cyan : C.COLORS.amber;
    ctx.save();
    ctx.fillStyle = 'rgba(7, 8, 24, 0.86)';
    ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    centerText(ctx, title, 96, 'bold 44px ui-monospace, Consolas, monospace', titleColor);
    var sub = won
      ? 'You were docked at Anchor when the window closed. The survey is home.'
      : (g.endReason === 'adrift'
        ? 'Fuel gone, drift spent, no dock in reach — the window closed on an empty sky.'
        : 'The window closed while you were still out there. The rest stays dark.');
    centerText(ctx, sub, 140, '13px ui-monospace, Consolas, monospace', C.COLORS.ivory);
    // Stats row.
    var remaining = Math.max(0, Math.ceil(g.timeLeft));
    var stats = 'CARGO ' + g.cargo + 't    ·    CHARTED ' + g.surveyed + '/' + (g.world.sites.length - 1) +
      '    ·    FUEL ' + Math.floor(g.ship.fuel) + '    ·    TIME LEFT ' + remaining + 's';
    centerText(ctx, stats, 178, 'bold 15px ui-monospace, Consolas, monospace', C.COLORS.gold);
    // Full log, centred column.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = C.COLORS.cyan;
    ctx.font = 'bold 11px ui-monospace, Consolas, monospace';
    ctx.fillText('SURVEY LOG', 250, 208);
    ctx.font = '12px ui-monospace, Consolas, monospace';
    var entries = g.log.entries;
    var y = 230;
    var shown = 0;
    for (var i = Math.max(0, entries.length - 10); i < entries.length && shown < 10; i++) {
      var e = entries[i];
      var mm = Math.floor(e.t / 60);
      var ss = e.t % 60;
      var stamp = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
      ctx.fillStyle = C.COLORS.slate;
      ctx.fillText(stamp, 250, y);
      ctx.fillStyle = e.action === 'CLUE' ? C.COLORS.violet : C.COLORS.ivory;
      var eline = e.action + ' ' + e.name + ' — ' + e.detail;
      if (ctx.measureText(eline).width > 620) {
        while (eline.length > 4 && ctx.measureText(eline + '…').width > 620) eline = eline.slice(0, -1);
        eline += '…';
      }
      ctx.fillText(eline, 300, y);
      y += 19;
      shown++;
    }
    if (entries.length === 0) {
      ctx.fillStyle = C.COLORS.slate;
      ctx.fillText('No surveys logged.', 250, y);
    }
    var again = { x: C.CANVAS_W / 2 - 110, y: 470, w: 220, h: 48 };
    button(ctx, again, 'FLY AGAIN', true);
    g.ui.again = again;
    centerText(ctx, 'or press Enter', 532, '12px ui-monospace, Consolas, monospace', C.COLORS.slate);
    ctx.restore();
  };
})();
