// Driftlight — keyboard/mouse state capture + screen-to-world mapping.
// The game polls held keys every frame; single-press keys are consumed once.
(function () {
  'use strict';
  window.SE = window.SE || {};
  SE.createInput = function (canvas) {
    var held = {};
    var pressed = {};
    var clicks = [];
    var mouse = { x: 0, y: 0 };
    var waypoint = null;
    var toWorld = null;
    function isTyping(e) {
      var t = e.target;
      return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    }
    function onKeyDown(e) {
      if (isTyping(e)) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) !== -1) e.preventDefault();
      if (!held[e.code]) pressed[e.code] = true;
      held[e.code] = true;
    }
    function onKeyUp(e) {
      held[e.code] = false;
    }
    function onMouseMove(e) {
      var r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    }
    function onMouseDown(e) {
      onMouseMove(e);
      if (e.button === 0) clicks.push({ x: mouse.x, y: mouse.y });
      if (e.button === 2 && toWorld) waypoint = toWorld(mouse.x, mouse.y);
    }
    function onContextMenu(e) {
      e.preventDefault();
    }
    function onBlur() {
      held = {};
      pressed = {};
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('blur', onBlur);
    return {
      held: function (code) { return !!held[code]; },
      // True once per physical press; the game consumes it.
      consume: function (code) {
        var had = !!pressed[code];
        pressed[code] = false;
        return had;
      },
      // Left clicks since last poll, in canvas CSS pixels.
      takeClicks: function () {
        var out = clicks;
        clicks = [];
        return out;
      },
      mouse: mouse,
      waypoint: function () { return waypoint; },
      clearWaypoint: function () { waypoint = null; },
      setToWorld: function (fn) { toWorld = fn; },
      // Screen (CSS px) -> world coords, using the canvas scale.
      screenToWorld: function (sx, sy) {
        if (toWorld) return toWorld(sx, sy);
        return { x: sx, y: sy };
      }
    };
  };
})();
