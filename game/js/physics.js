/* physics.js — stone motion: friction, curl, collisions, settling.
   Pure functions over plain stone objects {x,y,vx,vy,spin,angle,team,inPlay}.
   Units are canvas pixels and seconds. */
(function () {
  'use strict';
  var C = window.CURL = window.CURL || {};

  C.SHEET = {
    left: 36, right: 1244, top: 96, bottom: 634,      // ice bounds
    centerY: 365,
    hackX: 150,                                        // delivery point
    hogX: 712,                                         // hog line
    teeX: 1052,                                        // house centre x
    backX: 1196,                                       // back line
    houseR: 124,                                       // 12-foot ring radius
    sideTop: 128, sideBottom: 602                     // sidelines (stone centre)
  };
  C.STONE_R = 25;   // big granite: readable at thumbnail size, chunky hits
  C.FRICTION = 52;          // px/s^2 deceleration on clean ice
  C.SWEEP_FRICTION = 0.52;  // friction multiplier while sweeping
  C.SWEEP_CURL = 0.32;      // curl multiplier while sweeping
  C.CURL_K = 0.055;         // lateral accel = spin * CURL_K * speed
  C.RESTITUTION = 0.93;
  /* Three championship sheets: same rules, different ice. Friction and
     curl really change, so a draw weight learned on one sheet dies on
     another — the venue select is a gameplay choice, not a skin. */
  C.VENUES = [
    { id:'aurora', name:'AURORA SHEET', friction:46, curl:0.068,
      ice:['#eefaf4','#cfeee2','#e6f7ef'], board:'#0d4a3a', glow:'rgba(87,255,190,0.20)' },
    { id:'glacier', name:'GLACIER SHEET', friction:58, curl:0.044,
      ice:['#f2f8fc','#d3e8f7','#eaf4fa'], board:'#14506e', glow:'rgba(140,210,255,0.20)' },
    { id:'midnight', name:'MIDNIGHT SHEET', friction:52, curl:0.058,
      ice:['#e8e9fb','#c9cdf2','#e2e4fa'], board:'#2a2456', glow:'rgba(180,160,255,0.22)' }
  ];
  C.venue = C.VENUES[0];
  C.setVenue = function(i){ C.venue=C.VENUES[i]||C.VENUES[0];
    C.FRICTION=C.venue.friction; C.CURL_K=C.venue.curl; return C.venue; };

  function speed(s) { return Math.hypot(s.vx, s.vy); }
  C.stoneSpeed = speed;

  /* Advance one stone. opts: {sweeping:boolean} */
  function stepStone(s, dt, opts) {
    var v = speed(s);
    if (v <= 0) return;
    var sweeping = !!(opts && opts.sweeping);
    // Curl: lateral acceleration perpendicular to travel, proportional
    // to spin and speed, so the stone bends more as it slows late.
    var lat = s.spin * C.CURL_K * v * (sweeping ? C.SWEEP_CURL : 1);
    var px = -s.vy / v, py = s.vx / v;               // left-hand normal
    s.vx += px * lat * dt;
    s.vy += py * lat * dt;
    // Friction: constant deceleration opposing motion.
    var dec = C.FRICTION * (sweeping ? C.SWEEP_FRICTION : 1);
    var nv = Math.max(0, speed(s) - dec * dt);
    if (nv === 0) { s.vx = 0; s.vy = 0; }
    else {
      var k = nv / speed(s);
      s.vx *= k; s.vy *= k;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;                    // visible rotation
  }

  /* Elastic collision between equal-mass stones. Returns impact speed. */
  function collide(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var d = Math.hypot(dx, dy), min = C.STONE_R * 2;
    if (d === 0 || d >= min) return 0;
    var nx = dx / d, ny = dy / d;
    // Separate overlap, half each.
    var push = (min - d) / 2;
    a.x -= nx * push; a.y -= ny * push;
    b.x += nx * push; b.y += ny * push;
    // Exchange normal velocity components (equal mass), with restitution.
    var avn = a.vx * nx + a.vy * ny;
    var bvn = b.vx * nx + b.vy * ny;
    var rel = avn - bvn;
    if (rel <= 0) return 0;                          // already separating
    var imp = rel * (1 + C.RESTITUTION) / 2;
    a.vx -= imp * nx; a.vy -= imp * ny;
    b.vx += imp * nx; b.vy += imp * ny;
    // A struck stone picks up a little rotation; the shooter keeps some.
    b.spin += (a.spin - b.spin) * 0.25;
    return rel;
  }

  /* Step every moving stone, resolving collisions. onHit(impact, x, y). */
  C.stepWorld = function (stones, dt, sweepStone, onHit) {
    var sub = 4, h = dt / sub, i, j;
    for (var n = 0; n < sub; n++) {
      for (i = 0; i < stones.length; i++) {
        var s = stones[i];
        if (s.inPlay && speed(s) > 0) {
          stepStone(s, h, { sweeping: s === sweepStone });
        }
      }
      for (i = 0; i < stones.length; i++) {
        for (j = i + 1; j < stones.length; j++) {
          if (stones[i].inPlay && stones[j].inPlay) {
            var hit = collide(stones[i], stones[j]);
            if (hit > 12 && onHit) {
              onHit(hit, (stones[i].x + stones[j].x) / 2,
                    (stones[i].y + stones[j].y) / 2);
            }
          }
        }
      }
    }
  };

  C.allSettled = function (stones) {
    return stones.every(function (s) { return !s.inPlay || speed(s) < 1.5; });
  };

  /* Simulate a lone stone's path for the trajectory preview.
     Returns {points:[{x,y}...], end:{x,y}}. */
  C.simulatePath = function (x, y, vx, vy, spin) {
    var s = { x: x, y: y, vx: vx, vy: vy, spin: spin, angle: 0, inPlay: true };
    var pts = [{ x: x, y: y }], t = 0;
    while (speed(s) > 2 && t < 14) {
      stepStone(s, 1 / 60, null);
      t += 1 / 60;
      if (pts.length === 0 ||
          Math.hypot(s.x - pts[pts.length - 1].x, s.y - pts[pts.length - 1].y) > 26) {
        pts.push({ x: s.x, y: s.y });
      }
      if (s.x > C.SHEET.right + 30) break;
    }
    return { points: pts, end: { x: s.x, y: s.y } };
  };

  /* Speed needed to slide from x to targetX and just stop there. */
  C.speedToReach = function (fromX, targetX) {
    var d = Math.max(0, targetX - fromX);
    return Math.sqrt(2 * C.FRICTION * d);
  };

  /* Is a settled stone still in play? (sidelines / back line) */
  C.outOfPlay = function (s) {
    return s.y < C.SHEET.sideTop - C.STONE_R ||
           s.y > C.SHEET.sideBottom + C.STONE_R ||
           s.x - C.STONE_R > C.SHEET.backX ||
           s.x > C.SHEET.right + C.STONE_R;
  };

  C.distToButton = function (s) {
    return Math.hypot(s.x - C.SHEET.teeX, s.y - C.SHEET.centerY);
  };
  C.inHouse = function (s) {
    return s.inPlay && C.distToButton(s) <= C.SHEET.houseR + C.STONE_R;
  };

  /* Score an end: closest stone's team scores one per stone closer
     than the opponent's best. Returns {team: 'you'|'cpu'|null, points}. */
  C.scoreEnd = function (stones) {
    var inHouse = stones.filter(C.inHouse)
      .sort(function (a, b) { return C.distToButton(a) - C.distToButton(b); });
    if (!inHouse.length) return { team: null, points: 0 };
    var winner = inHouse[0].team, points = 0;
    for (var i = 0; i < inHouse.length; i++) {
      if (inHouse[i].team !== winner) break;
      points++;
    }
    return { team: winner, points: points };
  };
})();
