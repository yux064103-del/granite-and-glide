/* render.js — all canvas drawing: arena, ice, house, stones, HUD, effects.
   Everything is drawn in code (no image assets): a spotlit sheet with
   crowd rows and clean rink boards, pebbled ice, big granite stones
   with rotating handles, two sweepers and a deliverer drawn as little
   rink figures, a fading stone trail, impact ice shards, trajectory
   preview, clean sweep streaks, result banners, confetti and a
   scoreboard with per-end history. The signature moment is the last
   stone of the match: banner, trail and shards all sell the take-out. */
(function () {
  'use strict';
  var C = window.CURL = window.CURL || {};
  var S = C.SHEET;
  C.TEAM_COLORS = { you: '#d63a2f', cpu: '#f2b705' };
  C.TEAM_NAMES = { you: 'YOU', cpu: 'CPU' };
  var FONT = '"Segoe UI", system-ui, sans-serif';

  /* Deterministic pseudo-random scatter (pebble, crowd) so textures
     never flicker between frames. */
  var seed = 1234567;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  var pebble = [], crowd = [], frost = [];
  for (var i = 0; i < 1150; i++) {
    pebble.push({ x: S.left + rnd() * (S.right - S.left),
      y: S.top + rnd() * (S.bottom - S.top),
      r: 0.7 + rnd() * 1.5, a: 0.04 + rnd() * 0.09 });
  }
  var CROWD_COLORS = ['#5b7d9e', '#8a6f5c', '#6e8f7a', '#9e5b5b', '#7a6ea8',
                      '#b0a58e', '#4e6e8e', '#a87a4e'];
  for (var cx = 14; cx < 1280; cx += 13) {
    crowd.push({ x: cx + rnd() * 5, c: CROWD_COLORS[(rnd() * 8) | 0], r: 3 + rnd() * 1.4 });
  }
  for (var f = 0; f < 9; f++) {
    frost.push({ x: 120 + rnd() * 1040, y: 150 + rnd() * 430,
      rx: 60 + rnd() * 130, ry: 14 + rnd() * 26, a: 0.05 + rnd() * 0.07 });
  }

  /* Clean rink boards: one quiet strip each side, no sponsor clutter.
     The boards carry the game's own name and its signature moment. */
  function boardWords(state) {
    var v = (C.venue && C.venue.name) || 'AURORA SHEET';
    return ['GRANITE & GLIDE', v, '8 ENDS · 16 STONES',
            'LAST STONE', 'SWEEP IT HOME', 'ONE HAMMER'];
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function line(ctx, x1, y1, x2, y2) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function circle(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.284); ctx.fill();
  }

  /* ---------- arena + ice ---------- */
  function drawBoards(ctx, y, flip, state) {
    ctx.save();
    // One deep-teal board with a gold kick strip; words spaced quietly.
    var g = ctx.createLinearGradient(0, y, 0, y + 26);
    var bc = (C.venue && C.venue.board) || '#14506e';
    g.addColorStop(0, flip ? '#081826' : bc);
    g.addColorStop(1, flip ? bc : '#081826');
    ctx.fillStyle = g;
    ctx.fillRect(S.left, y, S.right - S.left, 26);
    ctx.fillStyle = 'rgba(255,184,77,0.85)';
    ctx.fillRect(S.left, flip ? y : y + 23, S.right - S.left, 3);
    ctx.font = '800 13px ' + FONT;
    ctx.textAlign = 'center';
    var words = boardWords(state);
    var w = (S.right - S.left) / words.length;
    words.forEach(function (word, idx) {
      ctx.fillStyle = idx % 2 ? 'rgba(255,217,138,0.92)' : 'rgba(238,244,250,0.88)';
      ctx.fillText(word, S.left + idx * w + w / 2, y + 17);
    });
    ctx.restore();
  }

  function drawCrowd(ctx) {
    ctx.save();
    ctx.globalAlpha = 0.8;
    crowd.forEach(function (p, idx) {
      ctx.fillStyle = p.c;
      circle(ctx, p.x, 87 + (idx % 2) * 2, p.r);   // row above the sheet
      circle(ctx, p.x, 643 - (idx % 2) * 2, p.r);  // row below the sheet
    });
    ctx.restore();
  }

  function drawIce(ctx, state) {
    // Dark arena surround with a soft centre glow.
    var bg = ctx.createRadialGradient(640, 365, 180, 640, 365, 860);
    bg.addColorStop(0, '#1d4062'); bg.addColorStop(0.55, '#122c46');
    bg.addColorStop(1, '#081826');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 720);
    drawCrowd(ctx);
    if (C.venue && C.venue.id === 'aurora') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      [['rgba(60,255,170,0.20)',0],['rgba(120,90,255,0.16)',26],
       ['rgba(60,200,255,0.14)',52]].forEach(function(rb){
        ctx.fillStyle = rb[0]; ctx.beginPath(); ctx.moveTo(0, 58 + rb[1]);
        for (var ax = 0; ax <= 1280; ax += 80)
          ctx.lineTo(ax, 34 + rb[1] + Math.sin(ax / 210 + rb[1]) * 22);
        ctx.lineTo(1280, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      }); ctx.restore();
    }

    // Ice sheet with a drop shadow onto the arena floor.
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
    var ice = ctx.createLinearGradient(0, S.top, 0, S.bottom);
    var pal = (C.venue && C.venue.ice) || ['#f2f8fc','#d9ecf7','#eaf4fa'];
    ice.addColorStop(0, pal[0]); ice.addColorStop(0.5, pal[1]);
    ice.addColorStop(1, pal[2]);
    roundRect(ctx, S.left, S.top, S.right - S.left, S.bottom - S.top, 14);
    ctx.fillStyle = ice; ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, S.left, S.top, S.right - S.left, S.bottom - S.top, 14);
    ctx.clip();
    // Skate-worn sheen bands + frost patches.
    ctx.fillStyle = 'rgba(255,255,255,0.34)';
    ctx.fillRect(S.left, S.centerY - 72, S.right - S.left, 48);
    ctx.fillRect(S.left, S.centerY + 30, S.right - S.left, 30);
    frost.forEach(function (p) {
      ctx.fillStyle = 'rgba(255,255,255,' + p.a + ')';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 6.284); ctx.fill();
    });
    // Long diagonal light reflections.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    [[180, 634, 420, 96, 520, 96, 280, 634],
     [760, 634, 1000, 96, 1060, 96, 820, 634]].forEach(function (q) {
      ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]);
      ctx.lineTo(q[4], q[5]); ctx.lineTo(q[6], q[7]); ctx.closePath(); ctx.fill();
    });
    // Pebbled texture.
    pebble.forEach(function (p) {
      ctx.fillStyle = 'rgba(110,155,190,' + p.a + ')';
      circle(ctx, p.x, p.y, p.r);
    });

    // Far house at the delivery end, faint under the hack: a real sheet
    // has a house at both ends, and it fills the quiet half of the ice.
    [[96, 'rgba(46,111,183,0.20)'], [64, 'rgba(246,250,252,0.55)'],
     [36, 'rgba(207,59,49,0.20)'], [12, 'rgba(246,250,252,0.6)']].forEach(function (ring) {
      ctx.fillStyle = ring[1];
      circle(ctx, S.hackX, S.centerY, ring[0]);
      ctx.strokeStyle = 'rgba(25,60,95,0.16)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(S.hackX, S.centerY, ring[0], 0, 6.284); ctx.stroke();
    });

    // House rings (12ft blue, 8ft white, 4ft red, button) with shading.
    var rings = [[S.houseR, '#2e6fb7'], [86, '#f6fafc'], [48, '#cf3b31'], [15, '#f6fafc']];
    rings.forEach(function (ring) {
      var g = ctx.createRadialGradient(S.teeX - 30, S.centerY - 34, 10,
                                       S.teeX, S.centerY, ring[0]);
      g.addColorStop(0, ring[1]); g.addColorStop(1, ring[1]);
      ctx.fillStyle = g;
      circle(ctx, S.teeX, S.centerY, ring[0]);
      ctx.strokeStyle = 'rgba(25,60,95,0.28)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(S.teeX, S.centerY, ring[0], 0, 6.284); ctx.stroke();
    });
    // Spotlight pool over the house.
    var spot = ctx.createRadialGradient(S.teeX, S.centerY, 20, S.teeX, S.centerY, 240);
    spot.addColorStop(0, 'rgba(255,246,214,0.20)');
    spot.addColorStop(1, 'rgba(255,246,214,0)');
    ctx.fillStyle = spot;
    ctx.beginPath(); ctx.ellipse(S.teeX, S.centerY, 250, 215, 0, 0, 6.284); ctx.fill();

    // Lines: centre, tee, hog, back, sidelines.
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(46,111,183,0.5)';
    line(ctx, S.left, S.centerY, S.right, S.centerY);
    line(ctx, S.teeX, S.top + 30, S.teeX, S.bottom - 30);
    ctx.strokeStyle = 'rgba(207,59,49,0.85)'; ctx.lineWidth = 5;
    line(ctx, S.hogX, S.top + 28, S.hogX, S.bottom - 28);
    ctx.strokeStyle = 'rgba(46,111,183,0.75)'; ctx.lineWidth = 3;
    line(ctx, S.backX, S.top + 28, S.backX, S.bottom - 28);
    ctx.strokeStyle = 'rgba(46,111,183,0.45)'; ctx.lineWidth = 2;
    line(ctx, S.left + 8, S.sideTop, S.right - 8, S.sideTop);
    line(ctx, S.left + 8, S.sideBottom, S.right - 8, S.sideBottom);
    // Hack.
    ctx.fillStyle = '#33566f';
    roundRect(ctx, S.hackX - 36, S.centerY - 16, 14, 32, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(S.hackX - 36, S.centerY - 16, 14, 5);
    // Vignette so the sheet edges fall into arena shadow.
    var vg = ctx.createRadialGradient(640, 365, 420, 640, 365, 820);
    vg.addColorStop(0, 'rgba(8,24,40,0)'); vg.addColorStop(1, 'rgba(8,24,40,0.26)');
    ctx.fillStyle = vg; ctx.fillRect(S.left, S.top, S.right - S.left, S.bottom - S.top);
    ctx.restore();

    // Clean rink boards in the margins beyond the sidelines.
    drawBoards(ctx, S.top + 1, false, state);
    drawBoards(ctx, S.bottom - 27, true, state);

    // Floodlight cones from the top corners.
    ctx.save();
    ctx.fillStyle = 'rgba(255,240,200,0.05)';
    [[70, 78, 240, 634, 560, 634], [1210, 78, 720, 634, 1040, 634]].forEach(function (q) {
      ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]);
      ctx.lineTo(q[4], q[5]); ctx.closePath(); ctx.fill();
    });
    ctx.restore();

    // Line labels on small ice-coloured tags below the top boards.
    ctx.font = '700 12px ' + FONT; ctx.textAlign = 'center';
    [['HOG LINE', S.hogX], ['BACK LINE', S.backX]].forEach(function (t) {
      ctx.fillStyle = 'rgba(240,248,252,0.85)';
      roundRect(ctx, t[1] - 42, 130, 84, 18, 9); ctx.fill();
      ctx.fillStyle = 'rgba(40,80,115,0.9)';
      ctx.fillText(t[0], t[1], 143);
    });
    ctx.fillStyle = 'rgba(40,80,115,0.8)';
    ctx.fillText('HACK', S.hackX - 29, S.centerY + 40);
    ctx.textAlign = 'left';
  }

  /* ---------- stones ---------- */
  function drawStone(ctx, s, mark) {  // mark: 0 none, 1 counting, 2 shot stone
    var r = C.STONE_R;
    ctx.save();
    ctx.translate(s.x, s.y);
    // Settling wobble: a decaying squash after a collision / stop.
    if (s.wobble > 0.02) {
      var w = Math.sin((s.wobblePhase || 0) * 26) * 0.045 * s.wobble;
      ctx.scale(1 + w, 1 - w);
    }
    // Soft shadow, offset away from the floodlights.
    ctx.fillStyle = 'rgba(25,55,85,0.30)';
    ctx.beginPath(); ctx.ellipse(4, 6, r + 1, (r + 1) * 0.9, 0, 0, 6.284); ctx.fill();
    ctx.fillStyle = 'rgba(25,55,85,0.16)';
    ctx.beginPath(); ctx.ellipse(7, 9, r + 4, (r + 4) * 0.88, 0, 0, 6.284); ctx.fill();
    if (mark) {
      ctx.strokeStyle = mark === 2 ? 'rgba(255,170,30,0.98)' : 'rgba(255,196,80,0.55)';
      ctx.lineWidth = mark === 2 ? 3.5 : 2.5;
      ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, 6.284); ctx.stroke();
    }
    // Granite body with a lit upper-left face.
    var g = ctx.createRadialGradient(-7, -8, 3, 0, 0, r);
    g.addColorStop(0, '#c2cdd6'); g.addColorStop(0.55, '#8b99a5');
    g.addColorStop(0.85, '#66737f'); g.addColorStop(1, '#4c5863');
    ctx.fillStyle = g; circle(ctx, 0, 0, r);
    ctx.strokeStyle = 'rgba(35,50,62,0.65)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.284); ctx.stroke();
    // Granite speckle (fixed pattern, rotates with the stone).
    ctx.save(); ctx.rotate(s.angle * 0.6);
    ctx.fillStyle = 'rgba(50,65,78,0.35)';
    [[-11, -4], [6, -12], [12, 5], [-5, 11], [2, 3], [-14, 7]].forEach(function (p) {
      circle(ctx, p[0], p[1], 1.3);
    });
    ctx.restore();
    // Running band + top cap + specular crescent.
    ctx.strokeStyle = 'rgba(235,242,248,0.55)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, r - 3.5, 0, 6.284); ctx.stroke();
    var cap = ctx.createRadialGradient(-4, -5, 2, 0, 0, 14);
    cap.addColorStop(0, '#d3dde5'); cap.addColorStop(1, '#93a2ae');
    ctx.fillStyle = cap; circle(ctx, 0, 0, 13.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r - 6, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
    // Handle (rotates with the stone, so the curl is visible).
    ctx.rotate(s.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    roundRect(ctx, -15, -1.5, 30, 7.6, 3.8); ctx.fill();
    ctx.fillStyle = C.TEAM_COLORS[s.team];
    roundRect(ctx, -15, -4, 30, 8, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    roundRect(ctx, -14, -3.6, 28, 2.4, 1.2); ctx.fill();
    ctx.fillStyle = '#eef3f7'; circle(ctx, 0, 0, 3.6);
    ctx.restore();
    if (mark === 2) {
      ctx.save();
      ctx.font = '800 10px ' + FONT; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(122,72,0,0.95)';
      ctx.fillText('★ SHOT', s.x, s.y - r - 11);
      ctx.restore();
    }
  }

  /* Which stones are currently counting (shot team, inside the count). */
  function countingStones(state) {
    var house = state.stones.filter(C.inHouse)
      .sort(function (a, b) { return C.distToButton(a) - C.distToButton(b); });
    if (!house.length) return { team: null, stones: [] };
    var team = house[0].team, list = [];
    for (var i = 0; i < house.length && house[i].team === team; i++) list.push(house[i]);
    return { team: team, stones: list };
  }

  /* ---------- trajectory / particles / brush / effects ---------- */
  function drawTrajectory(ctx, state) {
    if (!state.preview) return;
    var pts = state.preview.points;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // Glowing underlay line, then bright dots with white cores.
    ctx.strokeStyle = 'rgba(240,140,30,0.20)'; ctx.lineWidth = 9;
    ctx.beginPath();
    pts.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
    ctx.stroke();
    for (var i = 1; i < pts.length; i++) {
      var a = 0.85 * (1 - i / pts.length) + 0.15;
      ctx.fillStyle = 'rgba(240,140,30,' + a.toFixed(2) + ')';
      circle(ctx, pts[i].x, pts[i].y, 4.6);
      ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.9).toFixed(2) + ')';
      circle(ctx, pts[i].x, pts[i].y, 1.9);
    }
    // Pulsing target reticle where the stone would stop.
    var end = state.preview.end;
    var pulse = 13 + Math.sin((state.time || 0) * 5) * 2;
    ctx.strokeStyle = 'rgba(240,140,30,0.95)'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(end.x, end.y, pulse, 0, 6.284); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(end.x - pulse - 6, end.y); ctx.lineTo(end.x - 6, end.y);
    ctx.moveTo(end.x + 6, end.y); ctx.lineTo(end.x + pulse + 6, end.y);
    ctx.moveTo(end.x, end.y - pulse - 6); ctx.lineTo(end.x, end.y - 6);
    ctx.moveTo(end.x, end.y + 6); ctx.lineTo(end.x, end.y + pulse + 6);
    ctx.stroke();
    ctx.restore();
  }

  var PARTICLE_COLORS = ['150,195,228', '255,255,255', '255,190,90'];
  function drawParticles(ctx, state) {
    ctx.save();
    ctx.lineCap = 'round';
    (state.particles || []).forEach(function (p) {
      var a = Math.max(0, Math.min(1, p.life));
      if (p.kind === 3) {
        // Impact ice shard: a bright little triangle flying off the hit.
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy || 0, p.vx || 1));
        ctx.fillStyle = 'rgba(235,248,255,' + (a * 0.95).toFixed(2) + ')';
        ctx.beginPath();
        ctx.moveTo(p.r * 2.1, 0); ctx.lineTo(-p.r, -p.r * 0.8);
        ctx.lineTo(-p.r * 0.4, p.r * 0.9); ctx.closePath(); ctx.fill();
        ctx.restore();
        return;
      }
      var rgb = PARTICLE_COLORS[p.kind || 0];
      // Streak tail opposite the spray direction, plus a bright head.
      ctx.strokeStyle = 'rgba(' + rgb + ',' + (a * 0.55).toFixed(2) + ')';
      ctx.lineWidth = Math.max(1, p.r * 0.7);
      line(ctx, p.x, p.y, p.x - (p.vx || 0) * 0.16, p.y - (p.vy || 0) * 0.16);
      ctx.fillStyle = 'rgba(' + rgb + ',' + (a * 0.95).toFixed(2) + ')';
      circle(ctx, p.x, p.y, p.r);
    });
    ctx.restore();
  }

  /* Fading ribbon behind the sliding stone: its whole journey on the
     ice, so a still frame shows where the shot came from and how it
     curled. Points are recorded while the stone slides. */
  function drawStoneTrail(ctx, state) {
    var pts = state.trail || [];
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var i = 1; i < pts.length; i++) {
      var t = i / pts.length;
      ctx.strokeStyle = 'rgba(70,150,210,' + (0.05 + t * 0.30).toFixed(2) + ')';
      ctx.lineWidth = 3 + t * 10;
      line(ctx, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    pts.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
    ctx.stroke();
    ctx.restore();
  }

  /* One rink figure seen from above-ish: head, team jacket, legs in a
     skating stride, and a broom reaching to (bx, by) when sweeping.
     dir is +1 facing right (down the sheet), -1 facing left. */
  function drawFigure(ctx, x, y, team, dir, lean, broomTo) {
    var jacket = C.TEAM_COLORS[team];
    ctx.save();
    ctx.translate(x, y);
    // Shadow.
    ctx.fillStyle = 'rgba(25,55,85,0.28)';
    ctx.beginPath(); ctx.ellipse(5, 16, 20, 8, 0, 0, 6.284); ctx.fill();
    // Legs in a skating stride: front knee bent, back leg trailing.
    ctx.strokeStyle = '#22303e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    line(ctx, 0, 4, dir * 9, 12); line(ctx, dir * 9, 12, dir * 11, 23);
    line(ctx, 0, 4, -dir * 11, 13); line(ctx, -dir * 11, 13, -dir * 17, 21);
    ctx.fillStyle = '#10181f';
    circle(ctx, dir * 13, 24, 4); circle(ctx, -dir * 19, 22, 4);
    // Jacket torso, leaning into the sweep.
    ctx.save();
    ctx.rotate(dir * (lean || 0));
    var g = ctx.createLinearGradient(0, -20, 0, 12);
    g.addColorStop(0, jacket); g.addColorStop(0.75, jacket);
    g.addColorStop(1, '#1c2b3a');
    ctx.fillStyle = g;
    roundRect(ctx, -11, -18, 22, 30, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(-11, -5, 22, 4.5);             // team stripe
    ctx.restore();
    // Head with a team cap.
    ctx.fillStyle = '#e8b48c'; circle(ctx, dir * 3, -24, 8);
    ctx.fillStyle = jacket;
    ctx.beginPath(); ctx.arc(dir * 3, -25, 8.4, Math.PI * 1.02, Math.PI * 2.02);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(dir * 3 + (dir > 0 ? 2 : -13), -27, 11, 3.4);  // cap brim
    // Arms to the broom, or tucked when just standing by.
    ctx.strokeStyle = jacket; ctx.lineWidth = 6;
    if (broomTo) {
      var bx = broomTo.x - x, by = broomTo.y - y;
      line(ctx, dir * 6, -8, bx * 0.45, by * 0.45 - 6);
      line(ctx, dir * 2, 0, bx * 0.72, by * 0.72 - 2);
    } else {
      line(ctx, dir * 8, -8, dir * 14, 6);
      line(ctx, -dir * 8, -8, -dir * 13, 5);
    }
    ctx.restore();
  }

  /* The people on the ice: two sweepers work the sliding stone (or
     wait beside the delivery stone while aiming), and the deliverer
     crouches at the hack. They follow the live stone, so the sheet
     reads as a played sport, not stones on an empty diagram. */
  function drawPeople(ctx, state) {
    var active = state.activeStone;
    var delivery = state.deliveryStone;
    if (active && active.inPlay && state.phase !== 'demo' ||
        active && active.inPlay && state.demo) {
      var team = active.team;
      var dir = (active.vx || 1) >= 0 ? 1 : -1;
      var brush = state.brush && state.brush.visible
        ? state.brush : { x: active.x + 46 * dir, y: active.y - 16 };
      var work = state.sweeping ? 0.18 : 0.08;
      drawFigure(ctx, active.x + 2 * dir, active.y - 74, team, dir, work, brush);
      drawFigure(ctx, active.x + 20 * dir, active.y + 78, team, dir, work,
                 { x: brush.x + 6, y: brush.y + 34 });
    } else if (delivery) {
      // Sweepers waiting down-sheet, deliverer low at the hack.
      drawFigure(ctx, S.hackX + 128, S.centerY - 74, delivery.team, 1, 0.05, null);
      drawFigure(ctx, S.hackX + 158, S.centerY + 78, delivery.team, 1, 0.05, null);
      drawFigure(ctx, S.hackX - 44, S.centerY + 26, delivery.team, 1, 0.5,
                 { x: delivery.x - 8, y: delivery.y + 10 });
    }
  }

  function drawRings(ctx, state) {
    ctx.save();
    (state.rings || []).forEach(function (ring) {
      var t = 1 - ring.t / ring.max;               // 0 at impact → 1 faded
      ctx.fillStyle = 'rgba(255,214,120,' + (0.35 * (1 - t)).toFixed(2) + ')';
      circle(ctx, ring.x, ring.y, 14 + t * 16);
      ctx.strokeStyle = 'rgba(255,170,40,' + (0.9 * (1 - t)).toFixed(2) + ')';
      ctx.lineWidth = 3.5 * (1 - t) + 0.6;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, 16 + t * 46, 0, 6.284); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - t)).toFixed(2) + ')';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, 10 + t * 30, 0, 6.284); ctx.stroke();
    });
    ctx.restore();
  }

  function drawConfetti(ctx, state) {
    ctx.save();
    (state.confetti || []).forEach(function (p) {
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    ctx.restore();
  }

  function drawBrush(ctx, state) {
    if (!state.brush || !state.brush.visible) return;
    var b = state.brush;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle || 0);
    ctx.fillStyle = 'rgba(25,55,85,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 12, 34, 8, 0, 0, 6.284); ctx.fill();
    // Handle with grip.
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    line(ctx, 0, 0, -68, -56);
    ctx.strokeStyle = '#3a3f45'; ctx.lineWidth = 8;
    line(ctx, -56, -46, -68, -56);
    // Brush head + bristles.
    ctx.fillStyle = state.sweeping ? '#f08c1e' : '#2e6fb7';
    roundRect(ctx, -26, -8, 52, 16, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    roundRect(ctx, -24, -7, 48, 5, 2.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (var i = -21; i <= 21; i += 6) ctx.fillRect(i, 8, 3.4, 7);
    ctx.restore();
    if (state.sweeping) {
      ctx.save();
      ctx.font = '800 18px ' + FONT; ctx.textAlign = 'center';
      var label = 'SWEEP!';
      var w = ctx.measureText(label).width + 26;
      ctx.fillStyle = 'rgba(240,140,30,0.95)';
      roundRect(ctx, b.x - w / 2, b.y - 58, w, 28, 14); ctx.fill();
      ctx.fillStyle = '#2a1802';
      ctx.fillText(label, b.x, b.y - 38);
      ctx.restore();
    }
  }

  /* ---------- HUD pieces ---------- */
  function pill(ctx, x, y, text, fill, fg, fontPx) {
    ctx.font = '800 ' + (fontPx || 13) + 'px ' + FONT;
    var w = ctx.measureText(text).width + 20;
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w, (fontPx || 13) + 13, ((fontPx || 13) + 13) / 2); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'left';
    ctx.fillText(text, x + 10, y + (fontPx || 13) + 3.5);
    return w;
  }
  function pillCentered(ctx, cx, cy, text, fill, fg, fontPx) {
    ctx.font = '800 ' + fontPx + 'px ' + FONT;
    var w = ctx.measureText(text).width + 28;
    ctx.fillStyle = fill;
    roundRect(ctx, cx - w / 2, cy - fontPx * 0.85, w, fontPx * 1.7, fontPx * 0.85);
    ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'center';
    ctx.fillText(text, cx, cy + fontPx * 0.36);
    return w;
  }

  /* Per-end score history grid: one column per end, current end lit. */
  function drawEndGrid(ctx, state, x, y, labelW, cellW, rowH, fontPx) {
    ctx.save();
    ctx.font = '700 ' + fontPx + 'px ' + FONT;
    ctx.textAlign = 'center';
    var teams = ['you', 'cpu'];
    for (var e = 0; e < state.totalEnds; e++) {
      var cx = x + labelW + e * cellW;
      var isCurrent = e + 1 === state.end && !state.summary;
      var isDone = e < state.endScores.length;
      ctx.fillStyle = isCurrent ? 'rgba(255,184,77,0.30)'
                    : isDone ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
      roundRect(ctx, cx + 1, y, cellW - 2, rowH * 3, 5); ctx.fill();
      ctx.fillStyle = isCurrent ? '#ffd98a' : '#8fb0ca';
      ctx.fillText('E' + (e + 1), cx + cellW / 2, y + rowH - 4);
      teams.forEach(function (team, ti) {
        var v = isDone ? String(state.endScores[e][team]) : '·';
        ctx.fillStyle = isDone ? C.TEAM_COLORS[team] : '#5d7d99';
        ctx.font = '800 ' + fontPx + 'px ' + FONT;
        ctx.fillText(v, cx + cellW / 2, y + rowH * (ti + 2) - 4);
        ctx.font = '700 ' + fontPx + 'px ' + FONT;
      });
    }
    teams.forEach(function (team, ti) {
      ctx.fillStyle = C.TEAM_COLORS[team];
      ctx.textAlign = 'right';
      ctx.font = '800 ' + fontPx + 'px ' + FONT;
      ctx.fillText(C.TEAM_NAMES[team], x + labelW - 5, y + rowH * (ti + 2) - 4);
    });
    ctx.restore();
  }

  /* Stones-remaining pips: filled = still to throw, hollow = thrown. */
  function drawPips(ctx, state, rightX, y, team) {
    ctx.save();
    ctx.font = '800 12px ' + FONT; ctx.textAlign = 'right';
    ctx.fillStyle = C.TEAM_COLORS[team];
    ctx.fillText(C.TEAM_NAMES[team], rightX - state.stonesPerTeam * 19 - 6, y + 4);
    for (var i = 0; i < state.stonesPerTeam; i++) {
      var x = rightX - 8 - i * 19;
      if (i < state.left[team]) {
        ctx.fillStyle = C.TEAM_COLORS[team];
        circle(ctx, x, y, 7);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        circle(ctx, x - 2, y - 2, 2.2);
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.30)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y, 6.4, 0, 6.284); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawPower(ctx, state) {
    var x = 848, y = 666, w = 246, h = 16;
    ctx.font = '800 13px ' + FONT;
    ctx.fillStyle = '#cfe3f2'; ctx.textAlign = 'left';
    ctx.fillText('POWER', x, y - 7);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, x, y, w, h, 8); ctx.fill();
    var p = Math.max(0, Math.min(1, state.power));
    var grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#57c785'); grad.addColorStop(0.62, '#ffb84d');
    grad.addColorStop(1, '#e5484d');
    ctx.fillStyle = grad;
    if (p > 0.01) { roundRect(ctx, x, y, w * p, h, 8); ctx.fill(); }
    // Weight markers: draw / take-out (guard weight sits too close to
    // draw weight on this scale to label without overlap).
    [['draw weight', C.speedToReach(S.hackX, S.teeX)],
     ['take-out', C.speedToReach(S.hackX, S.teeX) + 185]].forEach(function (m) {
      var mx = x + w * Math.max(0, Math.min(1,
        (m[1] - state.minSpeed) / (state.maxSpeed - state.minSpeed)));
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      line(ctx, mx, y - 4, mx, y + h + 4);
      ctx.font = '600 11px ' + FONT; ctx.fillStyle = '#9fbcd4';
      ctx.textAlign = 'center';
      ctx.fillText(m[0], mx, y + h + 17);
    });
    ctx.textAlign = 'left';
  }

  function drawSpin(ctx, state) {
    var cx = 1188, cy = 678;
    ctx.font = '800 13px ' + FONT;
    ctx.fillStyle = '#cfe3f2'; ctx.textAlign = 'center';
    ctx.fillText('CURL', cx, cy - 26);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy + 2, 17, 0, 6.284); ctx.stroke();
    var spin = state.spin;
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + 2, 12, Math.PI * 0.75,
      Math.PI * 0.75 + spin * Math.PI * 1.15, spin < 0);
    ctx.stroke();
    ctx.fillStyle = '#9fbcd4'; ctx.font = '600 11px ' + FONT;
    ctx.fillText(spin === 0 ? 'straight' : (spin > 0 ? 'bends down' : 'bends up'),
      cx, cy + 34);
    ctx.textAlign = 'left';
  }

  function drawHUD(ctx, state) {
    // Top bar with a gold rule.
    var top = ctx.createLinearGradient(0, 0, 0, 78);
    top.addColorStop(0, '#0e2438'); top.addColorStop(1, '#081826');
    ctx.fillStyle = top; ctx.fillRect(0, 0, 1280, 78);
    ctx.fillStyle = 'rgba(255,184,77,0.75)'; ctx.fillRect(0, 76, 1280, 2);
    ctx.fillStyle = '#7fc4ea';
    ctx.font = '800 24px ' + FONT; ctx.textAlign = 'left';
    ctx.fillText('Granite & Glide', 26, 36);
    ctx.fillStyle = '#9fbcd4'; ctx.font = '600 14px ' + FONT;
    ctx.fillText('End ' + state.end + ' of ' + state.totalEnds + ' · ' +
      ((C.venue && C.venue.name) || 'AURORA SHEET'), 26, 61);

    // Per-end history grid.
    drawEndGrid(ctx, state, 218, 9, 34, 27, 20, 12);

    // Scoreboard centre (counts up after an end is scored).
    var disp = state.displayScore || state.score;
    ctx.textAlign = 'center';
    ctx.font = '800 31px ' + FONT;
    ctx.fillStyle = C.TEAM_COLORS.you;
    ctx.fillText('YOU  ' + Math.round(disp.you), 566, 42);
    ctx.fillStyle = '#eef4fa'; ctx.fillText('—', 656, 42);
    ctx.fillStyle = C.TEAM_COLORS.cpu;
    ctx.fillText(Math.round(disp.cpu) + '  CPU', 752, 42);
    if (state.scorePop) {
      ctx.font = '800 17px ' + FONT; ctx.fillStyle = '#ffd98a';
      ctx.fillText(state.scorePop, state.scorePopTeam === 'you' ? 636 : 700, 24);
    }
    // Hammer badge under the team holding the last stone.
    var hx = state.hammer === 'you' ? 478 : 688;
    ctx.save();
    ctx.shadowColor = 'rgba(255,184,77,0.8)'; ctx.shadowBlur = 10;
    pill(ctx, hx, 50, '🔨 HAMMER — last stone', 'rgba(255,184,77,0.95)', '#2a1802', 13);
    ctx.restore();

    // Stones remaining, top right.
    ctx.textAlign = 'right';
    ctx.font = '800 14px ' + FONT; ctx.fillStyle = '#cfe3f2';
    ctx.fillText('Stones left', 1254, 24);
    drawPips(ctx, state, 1254, 42, 'you');
    drawPips(ctx, state, 1254, 64, 'cpu');

    // Bottom bar: message, hint, power + curl meters.
    var bot = ctx.createLinearGradient(0, 648, 0, 720);
    bot.addColorStop(0, '#081826'); bot.addColorStop(1, '#0e2438');
    ctx.fillStyle = bot; ctx.fillRect(0, 648, 1280, 72);
    ctx.fillStyle = 'rgba(255,184,77,0.75)'; ctx.fillRect(0, 648, 1280, 2);
    ctx.textAlign = 'left';
    ctx.font = '700 19px ' + FONT; ctx.fillStyle = '#eef4fa';
    ctx.fillText(state.message || '', 26, 683);
    ctx.font = '600 13px ' + FONT; ctx.fillStyle = '#8fb0ca';
    ctx.fillText(state.hint || '', 26, 706);
    if (state.phase === 'aim' || state.phase === 'charge' ||
        (state.phase === 'demo' && state.demo === 2)) {
      drawPower(ctx, state);
      drawSpin(ctx, state);
    }
  }

  /* Floating shot-type badge above the delivery stone while aiming. */
  function drawShotBadge(ctx, state) {
    var aiming = state.phase === 'aim' || state.phase === 'charge' ||
                 (state.phase === 'demo' && state.demo === 2);
    if (!aiming || !state.shotLabel) return;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    pillCentered(ctx, S.hackX + 6, S.centerY - 72,
      'SHOT · ' + state.shotLabel, 'rgba(10,32,52,0.92)', '#ffd98a', 16);
    ctx.restore();
    if (state.shotHint) {
      ctx.font = '600 12.5px ' + FONT; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(30,70,110,0.95)';
      ctx.fillText(state.shotHint, S.hackX + 6, S.centerY - 44);
    }
  }

  /* Who is counting right now, tagged above the house. */
  function drawCountingTag(ctx, state) {
    var c = countingStones(state);
    var text = c.team
      ? (c.team === 'you' ? 'YOU COUNTING ×' : 'CPU COUNTING ×') + c.stones.length
      : 'HOUSE OPEN';
    var fill = c.team === 'you' ? 'rgba(214,58,47,0.92)'
             : c.team === 'cpu' ? 'rgba(242,183,5,0.92)' : 'rgba(46,111,183,0.85)';
    var fg = c.team === 'cpu' ? '#2a1e02' : '#ffffff';
    pillCentered(ctx, S.teeX, 206, text, fill, fg, 14);
  }

  /* Big last-shot / scoring result banner. */
  function drawBanner(ctx, state) {
    var b = state.banner;
    if (!b || b.t <= 0) return;
    var age = b.max - b.t;
    var pop = b.max > 10 ? 1
            : age < 0.22 ? 0.8 + (age / 0.22) * 0.2 : 1;      // scale-in
    var alpha = Math.min(1, b.t / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(455, 158); ctx.scale(pop, pop);
    ctx.font = '800 30px ' + FONT;
    var titleW = ctx.measureText(b.text).width + 64;
    ctx.font = '600 15px ' + FONT;
    var subW = b.sub ? ctx.measureText(b.sub).width + 56 : 0;
    ctx.font = '800 30px ' + FONT;
    var w = Math.max(titleW, subW, 300);
    var h = b.sub ? 84 : 62;
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
    ctx.fillStyle = 'rgba(8,26,43,0.92)';
    roundRect(ctx, -w / 2, -h / 2, w, h, 16); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = b.team ? C.TEAM_COLORS[b.team] : '#ffb84d';
    ctx.lineWidth = 3;
    roundRect(ctx, -w / 2, -h / 2, w, h, 16); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.text, 0, b.sub ? -2 : 12);
    if (b.sub) {
      ctx.font = '600 15px ' + FONT; ctx.fillStyle = '#bcd6ea';
      ctx.fillText(b.sub, 0, 26);
    }
    ctx.restore();
  }

  /* End-summary card over the quiet end of the sheet. */
  function drawSummary(ctx, state) {
    if (!state.summary) return;
    var x = 64, y = 196, w = 352, h = 244;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    ctx.fillStyle = 'rgba(8,26,43,0.93)';
    roundRect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(255,184,77,0.8)'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 16); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7fc4ea'; ctx.font = '800 21px ' + FONT;
    ctx.fillText('End ' + state.end + ' summary', x + 24, y + 38);
    ctx.fillStyle = '#9fbcd4'; ctx.font = '600 13px ' + FONT;
    ctx.fillText('Points by end', x + 24, y + 60);
    drawEndGrid(ctx, state, x + 24, y + 72, 38, 62, 26, 15);
    var last = state.endScores[state.endScores.length - 1] || { you: 0, cpu: 0 };
    ctx.font = '700 16px ' + FONT; ctx.fillStyle = '#eef4fa';
    var verdict = last.you > last.cpu ? 'You take the end ' + last.you + '–' + last.cpu + '.'
                : last.cpu > last.you ? 'CPU takes the end ' + last.cpu + '–' + last.you + '.'
                : 'Blank end — nobody scores.';
    ctx.fillText(verdict, x + 24, y + 196);
    ctx.font = '600 14px ' + FONT; ctx.fillStyle = '#ffd98a';
    ctx.fillText('🔨 Hammer next: ' + (state.hammer === 'you' ? 'YOU' : 'CPU') +
      '   ·   Match ' + state.score.you + '–' + state.score.cpu, x + 24, y + 222);
    ctx.restore();
  }

  C.render = function (ctx, state) {
    drawIce(ctx, state);
    drawStoneTrail(ctx, state);
    drawTrajectory(ctx, state);
    drawParticles(ctx, state);
    var counting = countingStones(state);
    state.stones.forEach(function (s) {
      if (!s.inPlay) return;
      var mark = counting.stones[0] === s ? 2
               : counting.stones.indexOf(s) >= 0 ? 1 : 0;
      drawStone(ctx, s, mark);
    });
    if (state.deliveryStone) drawStone(ctx, state.deliveryStone, 1);
    drawRings(ctx, state);
    drawPeople(ctx, state);
    drawBrush(ctx, state);
    drawConfetti(ctx, state);
    drawCountingTag(ctx, state);
    drawShotBadge(ctx, state);
    drawSummary(ctx, state);
    drawBanner(ctx, state);
    drawHUD(ctx, state);
  };
})();
