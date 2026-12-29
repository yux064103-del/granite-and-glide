/* render.js — all canvas drawing: ice, house, stones, HUD, effects. */
(function () {
  'use strict';
  var C = window.CURL = window.CURL || {};
  var S = C.SHEET;
  C.TEAM_COLORS = { you: '#d63a2f', cpu: '#f2b705' };
  C.TEAM_NAMES = { you: 'YOU', cpu: 'CPU' };

  // Deterministic pebble speckle so the ice texture never flickers.
  var pebble = [], seed = 1234567;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  for (var i = 0; i < 1500; i++) {
    pebble.push({
      x: S.left + rnd() * (S.right - S.left),
      y: S.top + rnd() * (S.bottom - S.top),
      r: 0.7 + rnd() * 1.5, a: 0.04 + rnd() * 0.10
    });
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

  function drawIce(ctx) {
    // Arena surround
    var bg = ctx.createLinearGradient(0, 0, 0, 720);
    bg.addColorStop(0, '#16324e'); bg.addColorStop(1, '#0d2238');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 720);
    // Ice sheet
    var ice = ctx.createLinearGradient(0, S.top, 0, S.bottom);
    ice.addColorStop(0, '#eef6fb'); ice.addColorStop(0.5, '#dceef8');
    ice.addColorStop(1, '#e8f3fa');
    roundRect(ctx, S.left, S.top, S.right - S.left, S.bottom - S.top, 14);
    ctx.fillStyle = ice; ctx.fill();
    ctx.save();
    roundRect(ctx, S.left, S.top, S.right - S.left, S.bottom - S.top, 14);
    ctx.clip();
    // Skate-worn sheen bands
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(S.left, S.centerY - 70, S.right - S.left, 46);
    ctx.fillRect(S.left, S.centerY + 30, S.right - S.left, 30);
    // Pebble
    for (var i = 0; i < pebble.length; i++) {
      var p = pebble[i];
      ctx.fillStyle = 'rgba(120,160,190,' + p.a + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.284); ctx.fill();
    }
    // House rings (12ft blue, 8ft white, 4ft red, button)
    var rings = [
      [S.houseR, '#2e6fb7'], [86, '#f4f9fc'], [48, '#cf3b31'], [15, '#f4f9fc']
    ];
    rings.forEach(function (ring) {
      ctx.fillStyle = ring[1];
      ctx.beginPath(); ctx.arc(S.teeX, S.centerY, ring[0], 0, 6.284); ctx.fill();
    });
    ctx.strokeStyle = 'rgba(30,70,110,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(S.teeX, S.centerY, S.houseR, 0, 6.284); ctx.stroke();
    // Lines: centre, tee, hog, back, sidelines
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(46,111,183,0.55)';
    line(ctx, S.left, S.centerY, S.right, S.centerY);
    line(ctx, S.teeX, S.top + 6, S.teeX, S.bottom - 6);
    ctx.strokeStyle = 'rgba(207,59,49,0.8)'; ctx.lineWidth = 5;
    line(ctx, S.hogX, S.top + 6, S.hogX, S.bottom - 6);          // hog line
    ctx.strokeStyle = 'rgba(46,111,183,0.7)'; ctx.lineWidth = 3;
    line(ctx, S.backX, S.top + 6, S.backX, S.bottom - 6);        // back line
    ctx.strokeStyle = 'rgba(46,111,183,0.45)'; ctx.lineWidth = 2;
    line(ctx, S.left + 8, S.sideTop, S.right - 8, S.sideTop);
    line(ctx, S.left + 8, S.sideBottom, S.right - 8, S.sideBottom);
    // Hack
    ctx.fillStyle = '#33566f';
    roundRect(ctx, S.hackX - 34, S.centerY - 16, 14, 32, 4); ctx.fill();
    ctx.restore();
    // Labels
    ctx.fillStyle = 'rgba(40,80,115,0.75)';
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOG LINE', S.hogX, S.top + 22);
    ctx.fillText('BACK LINE', S.backX, S.top + 22);
    ctx.fillText('HACK', S.hackX - 27, S.centerY + 38);
    ctx.textAlign = 'left';
  }
  function line(ctx, x1, y1, x2, y2) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawStone(ctx, s, highlight) {
    var r = C.STONE_R;
    ctx.save();
    ctx.translate(s.x, s.y);
    // Shadow
    ctx.fillStyle = 'rgba(30,60,90,0.28)';
    ctx.beginPath(); ctx.ellipse(3, 5, r, r * 0.92, 0, 0, 6.284); ctx.fill();
    if (highlight) {
      ctx.strokeStyle = 'rgba(255,184,77,0.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, 6.284); ctx.stroke();
    }
    // Granite body
    var g = ctx.createRadialGradient(-6, -7, 3, 0, 0, r);
    g.addColorStop(0, '#aeb9c2'); g.addColorStop(0.65, '#7e8b96');
    g.addColorStop(1, '#57646f');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.284); ctx.fill();
    ctx.strokeStyle = 'rgba(40,55,68,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    // Running band + top cap
    ctx.strokeStyle = 'rgba(230,238,244,0.5)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, r - 3.5, 0, 6.284); ctx.stroke();
    var cap = ctx.createRadialGradient(-4, -5, 2, 0, 0, 12);
    cap.addColorStop(0, '#c3ced7'); cap.addColorStop(1, '#8b99a5');
    ctx.fillStyle = cap;
    ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, 6.284); ctx.fill();
    // Handle (rotates with the stone, shows the curl)
    ctx.rotate(s.angle);
    ctx.fillStyle = C.TEAM_COLORS[s.team];
    roundRect(ctx, -13, -3.4, 26, 6.8, 3.4); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    roundRect(ctx, -13, 1.2, 26, 2.2, 1.1); ctx.fill();
    ctx.fillStyle = '#e8eef3';
    ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, 6.284); ctx.fill();
    ctx.restore();
  }

  function drawTrajectory(ctx, state) {
    if (!state.preview) return;
    var pts = state.preview.points;
    ctx.save();
    for (var i = 1; i < pts.length; i++) {
      var a = 0.75 * (1 - i / pts.length) + 0.12;
      ctx.fillStyle = 'rgba(240,140,30,' + a.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, 4.2, 0, 6.284); ctx.fill();
    }
    var end = state.preview.end;
    ctx.strokeStyle = 'rgba(240,140,30,0.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(end.x, end.y, 12, 0, 6.284); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(end.x - 17, end.y); ctx.lineTo(end.x - 6, end.y);
    ctx.moveTo(end.x + 6, end.y); ctx.lineTo(end.x + 17, end.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles(ctx, state) {
    ctx.save();
    state.particles.forEach(function (p) {
      ctx.fillStyle = 'rgba(150,195,228,' + (p.life * 0.9).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.284); ctx.fill();
    });
    ctx.restore();
  }

  function drawBrush(ctx, state) {
    if (!state.brush || !state.brush.visible) return;
    var b = state.brush;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle || 0);
    // Handle
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    line(ctx, 0, 0, -64, -52);
    // Brush head
    ctx.fillStyle = state.sweeping ? '#f08c1e' : '#2e6fb7';
    roundRect(ctx, -30, -8, 60, 16, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (var i = -24; i <= 24; i += 8) ctx.fillRect(i, 8, 3.5, 7);
    ctx.restore();
    if (state.sweeping) {
      ctx.save();
      ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#f08c1e'; ctx.textAlign = 'center';
      ctx.fillText('SWEEP!', b.x, b.y - 34);
      ctx.restore();
    }
  }

  function pill(ctx, x, y, text, fill, fg) {
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    var w = ctx.measureText(text).width + 18;
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w, 24, 12); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'left';
    ctx.fillText(text, x + 9, y + 16.5);
    return w;
  }

  function drawHUD(ctx, state) {
    // Top bar
    ctx.fillStyle = 'rgba(8,22,38,0.88)';
    ctx.fillRect(0, 0, 1280, 78);
    ctx.fillStyle = '#7fc4ea';
    ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Granite & Glide', 26, 36);
    ctx.fillStyle = '#9fbcd4'; ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('End ' + state.end + ' of ' + state.totalEnds +
      '   ·   ' + state.stonesPerTeam + ' stones each', 26, 60);

    // Scoreboard centre
    ctx.textAlign = 'center';
    ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = C.TEAM_COLORS.you;
    ctx.fillText('YOU  ' + state.score.you, 545, 44);
    ctx.fillStyle = '#eef4fa'; ctx.fillText('—', 640, 44);
    ctx.fillStyle = C.TEAM_COLORS.cpu;
    ctx.fillText(state.score.cpu + '  CPU', 735, 44);
    // Hammer indicator under the team holding last stone
    var hx = state.hammer === 'you' ? 470 : 680;
    pill(ctx, hx, 50, '🔨 HAMMER — last stone', 'rgba(255,184,77,0.92)', '#2a1802');
    // Per-end scores
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9fbcd4'; ctx.textAlign = 'center';
    var hist = state.endScores.map(function (e, i) {
      return 'E' + (i + 1) + ' ' + e.you + '-' + e.cpu;
    }).join('   ');
    ctx.textAlign = 'left'; if (hist) ctx.fillText(hist, 300, 60);

    // Stones remaining, top right
    ctx.textAlign = 'right';
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cfe3f2';
    ctx.fillText('Stones left', 1254, 26);
    drawPips(ctx, 1254, 40, state.left.you, C.TEAM_COLORS.you);
    drawPips(ctx, 1254, 62, state.left.cpu, C.TEAM_COLORS.cpu);

    // Bottom bar: message + meters
    ctx.fillStyle = 'rgba(8,22,38,0.88)';
    ctx.fillRect(0, 648, 1280, 72);
    ctx.textAlign = 'left';
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eef4fa';
    ctx.fillText(state.message || '', 26, 682);
    ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#8fb0ca';
    ctx.fillText(state.hint || '', 26, 705);

    if (state.phase === 'aim' || state.phase === 'charge' ||
        (state.phase === 'demo' && state.demo <= 2)) {
      drawPower(ctx, state);
      drawSpin(ctx, state);
    }
  }

  function drawPips(ctx, rightX, y, n, color) {
    for (var i = 0; i < n; i++) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(rightX - 8 - i * 19, y, 7, 0, 6.284); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  function drawPower(ctx, state) {
    var x = 880, y = 664, w = 250, h = 16;
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cfe3f2'; ctx.textAlign = 'left';
    ctx.fillText('POWER', x, y - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, x, y, w, h, 8); ctx.fill();
    var p = Math.max(0, Math.min(1, state.power));
    var grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#57c785'); grad.addColorStop(0.62, '#ffb84d');
    grad.addColorStop(1, '#e5484d');
    ctx.fillStyle = grad;
    if (p > 0.01) { roundRect(ctx, x, y, w * p, h, 8); ctx.fill(); }
    // Draw-weight marker (speed that stops on the button)
    var drawP = (C.speedToReach(S.hackX, S.teeX) - state.minSpeed) /
                (state.maxSpeed - state.minSpeed);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    line(ctx, x + w * drawP, y - 4, x + w * drawP, y + h + 4);
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9fbcd4';
    ctx.fillText('draw weight', x + w * drawP - 30, y + h + 16);
    ctx.fillText('take-out', x + w - 52, y + h + 16);
  }

  function drawSpin(ctx, state) {
    var cx = 1196, cy = 674;
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#cfe3f2'; ctx.textAlign = 'center';
    ctx.fillText('CURL', cx, cy - 24);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy + 4, 17, 0, 6.284); ctx.stroke();
    // Curved arrow showing bend direction/amount
    var spin = state.spin;
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 12, Math.PI * 0.75,
      Math.PI * 0.75 + spin * Math.PI * 1.15, spin < 0);
    ctx.stroke();
    ctx.fillStyle = '#9fbcd4'; ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(spin === 0 ? 'straight' : (spin > 0 ? 'bends down' : 'bends up'),
      cx, cy + 36);
  }

  C.render = function (ctx, state) {
    drawIce(ctx);
    drawTrajectory(ctx, state);
    drawParticles(ctx, state);
    // Shot stone gets a gold ring so counting is readable at a glance.
    var house = state.stones.filter(C.inHouse)
      .sort(function (a, b) { return C.distToButton(a) - C.distToButton(b); });
    var shot = house[0];
    state.stones.forEach(function (s) {
      if (s.inPlay) drawStone(ctx, s, s === shot);
    });
    if (state.deliveryStone) drawStone(ctx, state.deliveryStone, true);
    drawBrush(ctx, state);
    drawHUD(ctx, state);
  };
})();
