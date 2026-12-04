// Driftlight — entry point: canvas setup, Game instance, rAF loop.
// URL params (capture/testing only; normal play has none):
//   ?seed=N    deterministic site layout
//   ?clock=S   mission window in seconds (default 240)
(function () {
  'use strict';
  var params = new URLSearchParams(window.location.search);
  var seedRaw = params.get('seed');
  var clockRaw = params.get('clock');
  var seed = seedRaw === null ? undefined : parseInt(seedRaw, 10);
  var clock = clockRaw === null ? undefined : parseFloat(clockRaw);
  var canvas = document.getElementById('game');
  var game = SE.createGame(canvas, { seed: seed, clock: clock });
  // Exposed for capture/playtest scripts; the game reads input, never writes it.
  window.SE.app = game;
  var last = performance.now();
  function frame(now) {
    var dt = Math.min((now - last) / 1000, SE.C.DT_MAX);
    last = now;
    game.update(dt);
    game.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
