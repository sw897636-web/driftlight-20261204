// Driftlight — the ship: Newtonian thrust/turn/drag, fuel burn, docking.
(function () {
  'use strict';
  window.SE = window.SE || {};
  SE.createShip = function (x, y) {
    return {
      x: x, y: y, vx: 0, vy: 0,
      angle: -Math.PI / 2,
      fuel: SE.C.FUEL_MAX,
      thrusting: false, retro: false,
      trail: []
    };
  };
  SE.shipSpeed = function (ship) {
    return Math.hypot(ship.vx, ship.vy);
  };
  // keys: {left, right, thrust, retro} booleans for this frame.
  SE.updateShip = function (ship, keys, dt) {
    var C = SE.C;
    if (keys.left) ship.angle -= C.ROTATE_SPEED * dt;
    if (keys.right) ship.angle += C.ROTATE_SPEED * dt;
    var canBurn = ship.fuel > 0;
    ship.thrusting = false;
    ship.retro = false;
    if (canBurn && keys.thrust) {
      ship.vx += Math.cos(ship.angle) * C.THRUST_ACCEL * dt;
      ship.vy += Math.sin(ship.angle) * C.THRUST_ACCEL * dt;
      ship.fuel = Math.max(0, ship.fuel - C.THRUST_BURN * dt);
      ship.thrusting = true;
    }
    if (canBurn && keys.retro) {
      ship.vx -= Math.cos(ship.angle) * C.THRUST_ACCEL * C.RETRO_FACTOR * dt;
      ship.vy -= Math.sin(ship.angle) * C.THRUST_ACCEL * C.RETRO_FACTOR * dt;
      ship.fuel = Math.max(0, ship.fuel - C.RETRO_BURN * dt);
      ship.retro = true;
    }
    // Light drag for playability, frame-rate independent.
    var drag = Math.pow(C.DRAG, dt * 60);
    ship.vx *= drag;
    ship.vy *= drag;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Soft bounce off the world edge.
    if (ship.x < 0) { ship.x = 0; ship.vx = Math.abs(ship.vx) * 0.4; }
    if (ship.x > C.WORLD_W) { ship.x = C.WORLD_W; ship.vx = -Math.abs(ship.vx) * 0.4; }
    if (ship.y < 0) { ship.y = 0; ship.vy = Math.abs(ship.vy) * 0.4; }
    if (ship.y > C.WORLD_H) { ship.y = C.WORLD_H; ship.vy = -Math.abs(ship.vy) * 0.4; }
    // Wake trail, newest last, capped.
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 22) ship.trail.shift();
  };
  SE.isDocked = function (ship, site) {
    var d = Math.hypot(site.x - ship.x, site.y - ship.y);
    return d <= SE.C.DOCK_RADIUS && SE.shipSpeed(ship) < SE.C.DOCK_SPEED;
  };
  SE.refuel = function (ship) {
    ship.fuel = SE.C.FUEL_MAX;
  };
})();
