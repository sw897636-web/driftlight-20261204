// Driftlight — all tuning numbers and palette in one place.
(function () {
  'use strict';
  window.SE = window.SE || {};
  SE.C = {
    CANVAS_W: 960,
    CANVAS_H: 600,
    CAM_ZOOM: 1.17, // camera zoom, visual only: gameplay radii stay in world units
    // v3r2: pulled back ~35% from 1.8 so a frame holds a big planet + 2
    // secondary sites + the ship, and the ship reads small vs the giant.
    WORLD_W: 2400,
    WORLD_H: 1500,
    FUEL_MAX: 100,
    THRUST_ACCEL: 140,
    THRUST_BURN: 9,
    RETRO_BURN: 5,
    RETRO_FACTOR: 0.6,
    ROTATE_SPEED: 3,
    DRAG: 0.985,
    SCAN_RANGE: 220,
    SCAN_COST_FUEL: 3,
    SCAN_COST_TIME: 2.5,
    SENSOR_RADIUS: 380,
    DOCK_RADIUS: 40,
    LAND_COST_TIME: 7,
    MISSION_TIME: 240,
    DOCK_SPEED: 15,
    ADRIFT_SPEED: 2,
    ADRIFT_SECONDS: 4,
    DT_MAX: 0.05,
    SITE_RADIUS: 20,
    ANCHOR_RADIUS: 28,
    SITE_COUNT: 13,
    SITE_MIN_DIST_ANCHOR: 250,
    SITE_MAX_DIST_ANCHOR: 1150,
    SITE_MIN_SPACING: 160,
    SITE_PLACE_TRIES: 30,
    CACHE_FUEL: 30,
    POPUP_SECONDS: 3.2,
    LOG_PANEL_MAX: 8,
    // Survey-log panel geometry (screen px, canvas 960x600): 360 wide is
    // 37.5% of the frame (>=28%). v3.1: bottom-LEFT, bottom edge 16px
    // above the canvas bottom, so it never covers a planet at top-right
    // (the centred popup ends at y=184 and the minimap owns
    // bottom-right). LOG_Y is computed at render time from the content
    // height (the panel shrinks to its entries); LOG_BOTTOM is the fixed
    // bottom edge. Shared with game.js, hud.js, renderer.js.
    LOG_X: 16,
    LOG_BOTTOM: 584,
    LOG_W: 360,
    LOG_H: 210,
    // Minimap geometry (screen px): R=72 circle, bottom-right.
    MM_CX: 876,
    MM_CY: 508,
    MM_R: 72,
    COLORS: {
      bg: '#0b0e2a',
      bgDeep: '#070818',
      cyan: '#4fd6c8',
      amber: '#f2a93b',
      violet: '#c792ea',
      rock: '#8a93a8',
      gold: '#e8c27a',
      ivory: '#f2ead8',
      slate: '#5a6a86',
      red: '#e05d5d',
      green: '#6fd67a'
    }
  };
})();
