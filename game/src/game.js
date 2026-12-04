// Driftlight — state machine (TITLE / PLAYING / PAUSED / SUCCESS / FAILURE),
// update/render orchestration, win/lose checks, click routing.
(function () {
  'use strict';
  window.SE = window.SE || {};
  SE.createGame = function (canvas, opts) {
    opts = opts || {};
    var C = SE.C;
    var input = SE.createInput(canvas);
    var world = SE.createWorld(opts.seed);
    var ship = SE.createShip(world.anchor.x, world.anchor.y);
    var g = {
      canvas: canvas,
      input: input,
      world: world,
      ship: ship,
      log: SE.createLog(),
      status: 'TITLE',
      endReason: null,
      timeLeft: typeof opts.clock === 'number' ? opts.clock : C.MISSION_TIME,
      now: 0,
      cargo: 0,
      surveyed: 0,
      popup: null,
      hint: null,
      ping: null,
      waypoint: null,
      particles: [],
      ripples: [],
      lastVis: {},
      adriftTimer: 0,
      ui: {},
      cam: { x: 0, y: 0, w: C.CANVAS_W, h: C.CANVAS_H },
      enterHeld: 0
    };
    input.setToWorld(function (sx, sy) {
      var rect = canvas.getBoundingClientRect();
      // CSS px -> canvas px -> world units (divide out the camera zoom).
      var scaleX = C.CANVAS_W / rect.width / C.CAM_ZOOM;
      var scaleY = C.CANVAS_H / rect.height / C.CAM_ZOOM;
      return {
        x: sx * scaleX + g.cam.x,
        y: sy * scaleY + g.cam.y
      };
    });
    g.reset = function () {
      world = SE.createWorld(opts.seed);
      ship = SE.createShip(world.anchor.x, world.anchor.y);
      g.world = world;
      g.ship = ship;
      g.log = SE.createLog();
      g.status = 'TITLE';
      g.endReason = null;
      g.timeLeft = typeof opts.clock === 'number' ? opts.clock : C.MISSION_TIME;
      g.now = 0;
      g.cargo = 0;
      g.surveyed = 0;
      g.popup = null;
      g.hint = null;
      g.ping = null;
      g.waypoint = null;
      g.particles = [];
      g.ripples = [];
      g.adriftTimer = 0;
      g.enterHeld = 0;
      g.ui = {};
      // Seed the visibility baseline so ripples only fire on real
      // transitions (not on every already-visible site at launch).
      SE.updateVisibility(world, ship);
      g.lastVis = {};
      for (var lv = 0; lv < world.sites.length; lv++) {
        g.lastVis[world.sites[lv].id] = world.sites[lv].vis;
      }
    };
    g.start = function () {
      g.status = 'PLAYING';
      SE.addLog(g.log, g, 'LAUNCH', world.anchor, 'Wisp away');
    };
    function inRect(px, py, r) {
      return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }
    function handleClicks() {
      var clicks = input.takeClicks();
      var rect = canvas.getBoundingClientRect();
      var kx = SE.C.CANVAS_W / rect.width;
      var ky = SE.C.CANVAS_H / rect.height;
      for (var i = 0; i < clicks.length; i++) {
        var c = { x: clicks[i].x * kx, y: clicks[i].y * ky };
        if (g.status === 'TITLE') {
          if (inRect(c.x, c.y, g.ui.launch)) g.start();
          continue;
        }
        if (g.status === 'PAUSED') {
          if (inRect(c.x, c.y, g.ui.resume)) { g.status = 'PLAYING'; continue; }
          if (inRect(c.x, c.y, g.ui.restart)) { g.reset(); g.start(); continue; }
          continue;
        }
        if (g.status === 'SUCCESS' || g.status === 'FAILURE') {
          if (inRect(c.x, c.y, g.ui.again)) { g.reset(); g.start(); }
          continue;
        }
        // PLAYING: click a site to scan it.
        // NOTE: screenToWorld expects CSS pixels and converts internally,
        // so pass the raw click coords here (button rects above use canvas px).
        var w = input.screenToWorld(clicks[i].x, clicks[i].y);
        var site = SE.nearestSite(g.world, w.x, w.y, 60);
        if (site) {
          var res = SE.tryScan(g, site);
          if (!res.ok) {
            g.hint = { text: res.reason, until: g.now + 2 };
          }
        }
      }
    }
    function spawnThrustParticles() {
      if (!g.ship.thrusting) return;
      var back = g.ship.angle + Math.PI;
      for (var i = 0; i < 3; i++) {
        g.particles.push({
          x: g.ship.x + Math.cos(back) * 16 + (Math.random() - 0.5) * 6,
          y: g.ship.y + Math.sin(back) * 16 + (Math.random() - 0.5) * 6,
          vx: Math.cos(back) * 40 + (Math.random() - 0.5) * 20,
          vy: Math.sin(back) * 40 + (Math.random() - 0.5) * 20,
          age: 0, life: 0.7 + Math.random() * 0.5,
          r: 1.5 + Math.random() * 1.5,
          color: Math.random() < 0.6 ? '#f2a93b' : '#4fd6c8'
        });
      }
    }
    g.update = function (dt) {
      g.now += dt;
      // One-press keys, any state.
      if (input.consume('Escape')) {
        if (g.status === 'PLAYING') g.status = 'PAUSED';
        else if (g.status === 'PAUSED') g.status = 'PLAYING';
      }
      handleClicks();
      if (input.consume('Enter')) {
        if ((g.status === 'SUCCESS' || g.status === 'FAILURE')) {
          g.reset();
          g.start();
          return;
        }
      }
      if (g.status !== 'PLAYING') return;
      // Docked at Anchor refuels; hold Enter there to end early (win).
      var anchor = g.world.anchor;
      var dockedAnchor = SE.isDocked(g.ship, anchor);
      g.ship.dockedAt = null;
      for (var i = 0; i < g.world.sites.length; i++) {
        if (SE.isDocked(g.ship, g.world.sites[i])) { g.ship.dockedAt = g.world.sites[i]; break; }
      }
      if (dockedAnchor) {
        SE.refuel(g.ship);
        if (input.held('Enter')) {
          g.enterHeld += dt;
          if (g.enterHeld > 0.5) {
            g.status = 'SUCCESS';
            g.endReason = 'early';
            SE.addLog(g.log, g, 'RETURN', anchor, 'closed early');
            return;
          }
        } else {
          g.enterHeld = 0;
        }
      } else {
        g.enterHeld = 0;
      }
      // E: land on the docked scanned site.
      if (input.consume('KeyE')) {
        var target = null;
        for (var j = 0; j < g.world.sites.length; j++) {
          var s = g.world.sites[j];
          if (s.vis === 'scanned' && SE.isDocked(g.ship, s)) { target = s; break; }
        }
        if (target) {
          SE.tryLand(g, target);
        } else {
          g.hint = { text: 'NO DOCKABLE SCANNED SITE — SCAN FIRST, SLOW DOWN', until: g.now + 2 };
        }
      }
      var keys = {
        left: input.held('KeyA') || input.held('ArrowLeft'),
        right: input.held('KeyD') || input.held('ArrowRight'),
        thrust: input.held('KeyW') || input.held('ArrowUp'),
        retro: input.held('KeyS') || input.held('ArrowDown')
      };
      SE.updateShip(g.ship, keys, dt);
      spawnThrustParticles();
      for (var p = g.particles.length - 1; p >= 0; p--) {
        var pt = g.particles[p];
        pt.age += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.age >= pt.life) g.particles.splice(p, 1);
      }
      if (g.ping) g.ping.t += dt;
      for (var rp2 = g.ripples.length - 1; rp2 >= 0; rp2--) {
        g.ripples[rp2].t += dt;
        if (g.ripples[rp2].t >= 0.9) g.ripples.splice(rp2, 1);
      }
      SE.updateVisibility(g.world, g.ship);
      // Scan ripple: when a site newly enters scan range, a fan-shaped
      // ripple sweeps from the ship toward it (visual only, 3s per site).
      for (var v = 0; v < g.world.sites.length; v++) {
        var vs = g.world.sites[v];
        var prevVis = g.lastVis[vs.id];
        if (vs.vis === 'visible' && prevVis !== 'visible' && prevVis !== 'scanned' && prevVis !== 'collected' && !vs.clueLocked) {
          var throttled = false;
          for (var rp = 0; rp < g.ripples.length; rp++) {
            if (g.ripples[rp].siteId === vs.id && g.now - g.ripples[rp].at < 3) { throttled = true; break; }
          }
          if (!throttled) g.ripples.push({ x: vs.x, y: vs.y, t: 0, at: g.now, siteId: vs.id });
        }
        g.lastVis[vs.id] = vs.vis;
      }
      g.waypoint = input.waypoint();
      // Mission clock.
      g.timeLeft -= dt;
      if (g.timeLeft <= 0) {
        g.timeLeft = 0;
        if (dockedAnchor) {
          g.status = 'SUCCESS';
          g.endReason = 'window';
          SE.addLog(g.log, g, 'RETURN', anchor, 'window closed');
        } else {
          g.status = 'FAILURE';
          g.endReason = 'lost';
          SE.addLog(g.log, g, 'LOST', null, 'window closed');
        }
        return;
      }
      // Adrift: no fuel, nearly stopped, not docked, sustained.
      if (g.ship.fuel <= 0 && SE.shipSpeed(g.ship) < SE.C.ADRIFT_SPEED && !g.ship.dockedAt) {
        g.adriftTimer += dt;
        if (g.adriftTimer >= SE.C.ADRIFT_SECONDS) {
          g.status = 'FAILURE';
          g.endReason = 'adrift';
          SE.addLog(g.log, g, 'ADRIFT', null, 'fuel empty');
          return;
        }
      } else {
        g.adriftTimer = 0;
      }
    };
    g.render = function () {
      var ctx = canvas.getContext('2d');
      var C = SE.C;
      g.cam = SE.getCamera(g.ship, C.CANVAS_W, C.CANVAS_H);
      // v3.1: survey log sits bottom-left, bottom-anchored, shrinking to
      // its entries (same height formula as renderLog). The rect is shared
      // with the label-avoidance pass so labels never dock onto the panel.
      var logN = Math.max(g.log.entries.slice(-C.LOG_PANEL_MAX).length, 1);
      var logH = Math.min(C.LOG_H, 28 + logN * 20 + 8);
      SE._logRect = { x: C.LOG_X, y: C.LOG_BOTTOM - logH, w: C.LOG_W, h: logH };
      // Diagnostics for the label pass and capture scripts.
      SE._siteScreens = [];
      SE._placedLabels = [];
      SE._labels = [];
      SE._labelDebug = [];
      ctx.clearRect(0, 0, C.CANVAS_W, C.CANVAS_H);
      // Backdrop in screen space, then the world layer under the zoom.
      SE.drawSky(ctx, g.now);
      ctx.save();
      ctx.scale(C.CAM_ZOOM, C.CAM_ZOOM);
      SE.drawStars(ctx, g.cam, g.now);
      // Diagnostic: sites the renderer replaced with an edge arrow this
      // frame (read-only, for capture scripts). Reset before the site loop.
      SE._edgeArrows = [];
      for (var i = 0; i < g.world.sites.length; i++) {
        SE.drawSite(ctx, g.world.sites[i], g.cam, g.now, g.ship,
          g.popup && g.now <= g.popup.until ? g.popup : null);
      }
      // Labels in a second pass so no site body ever covers another
      // site's label.
      for (var j = 0; j < g.world.sites.length; j++) {
        SE.drawSiteLabel(ctx, g.world.sites[j], g.cam, g.now, g.ship,
          g.popup && g.now <= g.popup.until ? g.popup : null);
      }
      SE.drawScanRing(ctx, g.ship, g.cam);
      SE.drawWaypoint(ctx, g, g.cam);
      SE.drawPing(ctx, g, g.cam);
      SE.drawRipples(ctx, g, g.cam);
      SE.drawParticles(ctx, g, g.cam);
      SE.drawShip(ctx, g.ship, g.cam, g.now);
      ctx.restore();
      if (g.status === 'TITLE') {
        SE.drawTitle(ctx, g);
        return;
      }
      SE.drawTopBar(ctx, g);
      if (g.status === 'SUCCESS' || g.status === 'FAILURE') {
        // End screen carries its own summary + log; hide the in-play HUD
        // panels so nothing shows through behind it.
        SE.drawEnd(ctx, g);
        return;
      }
      SE.renderLog(ctx, g.log, SE._logRect.x, SE._logRect.y, SE._logRect.w, C.LOG_H);
      SE.drawMinimap(ctx, g);
      SE.drawHint(ctx, g);
      SE.drawPopup(ctx, g);
      if (g.status === 'PAUSED') SE.drawPause(ctx, g);
    };
    // Snapshot for capture/playtest scripts (read-only).
    g.debugState = function () {
      var sites = [];
      for (var i = 0; i < g.world.sites.length; i++) {
        var s = g.world.sites[i];
        sites.push({
          id: s.id, type: s.type, name: s.name,
          x: s.x, y: s.y, sx: (s.x - g.cam.x) * C.CAM_ZOOM, sy: (s.y - g.cam.y) * C.CAM_ZOOM,
          vis: s.vis, clueLocked: s.clueLocked, clueTargetId: s.clueTargetId,
          yield: s.yield, danger: s.danger
        });
      }
      return {
        status: g.status,
        ship: { x: g.ship.x, y: g.ship.y, vx: g.ship.vx, vy: g.ship.vy, angle: g.ship.angle, fuel: g.ship.fuel, speed: SE.shipSpeed(g.ship) },
        timeLeft: g.timeLeft, cargo: g.cargo, surveyed: g.surveyed,
        logCount: g.log.entries.length,
        sites: sites,
        arrows: (SE._edgeArrows || []).slice(),
        labels: (SE._labels || []).slice(),
        labelDebug: (SE._labelDebug || []).slice(),
        logRect: SE._logRect || null,
        ui: g.ui,
        cam: g.cam
      };
    };
    return g;
  };
})();
