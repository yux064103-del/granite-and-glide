/* main.js — game state, turn flow, match rules, main loop.
   Rules: 4 ends, 6 stones per team per end, alternating throws,
   hammer (last stone) passes to the team that did not score;
   a blank end keeps the hammer. Closest stone's team scores. */
(function () {
  'use strict';
  var C = window.CURL;
  var S = C.SHEET;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var overlay = document.getElementById('overlay');
  var endcard = document.getElementById('endcard');

  var MIN_SPEED = 170, MAX_SPEED = 560;
  var state = {
    phase: 'attract',           // attract|aim|charge|sliding|aiWait|pause|over|demo
    stones: [], particles: [],
    end: 1, totalEnds: 4, stonesPerTeam: 6,
    score: { you: 0, cpu: 0 }, endScores: [],
    hammer: 'you', current: 'you',
    left: { you: 6, cpu: 6 },
    difficulty: 'club',
    mouse: { x: 900, y: S.centerY },
    aimAngle: 0, power: 0.5, powerDir: 1, spin: 0.55,
    minSpeed: MIN_SPEED, maxSpeed: MAX_SPEED,
    preview: null, deliveryStone: null, activeStone: null,
    sweeping: false, aiSweep: false,
    brush: { x: 0, y: 0, visible: false, angle: 0 },
    message: '', hint: '', timer: 0, afterPause: null,
    keys: {}, held: false, demo: 0
  };
  window.__gameState = state;

  function other(team) { return team === 'you' ? 'cpu' : 'you'; }
  function makeStone(team, x, y, angle) {
    return { team: team, x: x, y: y, vx: 0, vy: 0, spin: 0,
             angle: angle || 0, inPlay: true };
  }
  function say(msg, hint) { state.message = msg; state.hint = hint || ''; }

  /* ---------- demo / attract scene (also used for screenshots) ---------- */
  function seedMidEnd() {
    state.stones = [
      makeStone('you', S.teeX - 12, S.centerY + 20, 0.6),   // shot stone
      makeStone('cpu', S.teeX + 44, S.centerY - 34, 2.1),
      makeStone('you', S.teeX - 92, S.centerY - 58, 1.2),
      makeStone('cpu', S.teeX + 78, S.centerY + 62, 0.2),
      makeStone('you', S.hogX + 185, S.centerY - 96, 2.8),  // guard
      makeStone('cpu', S.teeX - 158, S.centerY + 86, 1.7)
    ];
    state.end = 3; state.score = { you: 3, cpu: 2 };
    state.endScores = [{ you: 2, cpu: 0 }, { you: 1, cpu: 2 }];
    state.hammer = 'you'; state.left = { you: 2, cpu: 3 };
  }
  function seedTrail(x0, x1, y) {
    state.particles = [];
    for (var i = 0; i < 90; i++) {
      var t = i / 90;
      state.particles.push({
        x: x0 + (x1 - x0) * t + (Math.random() - 0.5) * 26,
        y: y + Math.sin(t * 9) * 13 + (Math.random() - 0.5) * 16,
        r: 2 + Math.random() * 4.5, life: 0.25 + t * 0.75,
        vx: 0, vy: 0
      });
    }
  }
  function setupDemo(n) {
    state.demo = n;
    seedMidEnd();
    state.power = 0.38; state.spin = 0.62;
    if (n === 1) {
      state.phase = 'demo';
      say('End 3 — you hold the hammer, down to the last stones.',
          'Press Play / New match to start your own match.');
      updatePreview();
    } else if (n === 2) {
      overlay.style.display = 'none';
      state.phase = 'demo'; state.spin = -0.6; state.power = 0.36;
      state.aimAngle = 0.04;
      state.deliveryStone = makeStone('you', S.hackX, S.centerY, 0.4);
      say('Your stone — draw around the guard to the button.',
          'Aim with the mouse · A/D curl · hold & release for power');
      updatePreview();
    } else if (n === 3) {
      overlay.style.display = 'none';
      state.phase = 'demo'; state.sweeping = true;
      var s = makeStone('you', 782, 302, 1.1);
      s.vx = 150; s.spin = 0.62;
      state.stones.push(s); state.activeStone = s;
      state.brush = { x: 826, y: 288, visible: true, angle: -0.15 };
      seedTrail(540, 812, 292);
      say('Sweeping! The stone runs farther and holds its line.',
          'Hold mouse / Space and move to sweep your stone.');
    } else if (n === 4) {
      overlay.style.display = 'none';
      state.phase = 'demo';
      state.stones = [
        makeStone('you', S.teeX - 6, S.centerY + 10, 0.5),
        makeStone('you', S.teeX + 52, S.centerY - 40, 2.4),
        makeStone('cpu', S.teeX + 88, S.centerY + 48, 1.1),
        makeStone('cpu', S.teeX - 118, S.centerY - 84, 0.1),
        makeStone('you', S.hogX + 150, S.centerY + 110, 2.9)
      ];
      state.left = { you: 0, cpu: 0 };
      state.score = { you: 5, cpu: 2 }; state.hammer = 'cpu';
      say('End 3: you score 2. Hammer passes to the CPU.',
          'Closest stone scores — one point per stone inside the count.');
    }
  }

  /* ---------- match flow ---------- */
  function startMatch() {
    state.demo = 0;
    C.audioInit();
    state.difficulty = document.getElementById('difficulty').value;
    state.end = 1; state.score = { you: 0, cpu: 0 };
    state.endScores = []; state.hammer = 'you';
    overlay.style.display = 'none';
    endcard.hidden = true;
    startEnd();
  }
  function startEnd() {
    state.stones = []; state.particles = [];
    state.left = { you: state.stonesPerTeam, cpu: state.stonesPerTeam };
    state.current = other(state.hammer);       // hammer throws last
    say('End ' + state.end + ' — ' +
        (state.hammer === 'you' ? 'you hold the hammer (last stone).'
                                : 'CPU holds the hammer (last stone).'),
        'Closest stone to the button scores the end.');
    nextTurn(0.7);
  }
  function nextTurn(delay) {
    if (state.left.you === 0 && state.left.cpu === 0) { scoreTheEnd(); return; }
    if (state.left[state.current] === 0) state.current = other(state.current);
    state.deliveryStone = null; state.activeStone = null;
    state.sweeping = false; state.brush.visible = false;
    if (state.current === 'you') {
      state.phase = 'aim';
      state.deliveryStone = makeStone('you', S.hackX, S.centerY, 0);
      say('Your stone' + (state.left.you === 1 && state.hammer === 'you'
            ? ' — the hammer. Make it count!' : '.'),
          'Aim with the mouse · A/D set curl · hold & release mouse/Space for power');
      updatePreview();
    } else {
      state.phase = 'aiWait'; state.timer = delay || 0.9;
      say('CPU is lining up…', '');
    }
  }
  function throwStone(team, angle, speed, spin, label) {
    var s = makeStone(team, S.hackX, S.centerY, 0);
    s.vx = Math.cos(angle) * speed;
    s.vy = Math.sin(angle) * speed;
    s.spin = spin;
    state.stones.push(s);
    state.left[team]--;
    state.activeStone = s;
    state.deliveryStone = null;
    state.preview = null;
    state.phase = 'sliding';
    state.aiSweep = team === 'cpu' && Math.random() < 0.8;
    if (label) say(label, team === 'you'
      ? 'Hold mouse / Space and move to sweep — farther and straighter!'
      : '');
  }
  function settleTurn() {
    var s = state.activeStone;
    state.sweeping = false; state.brush.visible = false;
    // Hog-line rule (simplified): a delivered stone that never crosses
    // the hog line is removed.
    if (s && s.inPlay && s.x + C.STONE_R < S.hogX) {
      s.inPlay = false;
      say('Hogged! The stone never crossed the hog line — removed.',
          'Give it a little more weight next time.');
      pauseThen(1.6, advance);
      return;
    }
    var removed = 0;
    state.stones.forEach(function (st) {
      if (st.inPlay && C.outOfPlay(st)) { st.inPlay = false; removed++; }
    });
    if (removed) say(removed > 1 ? 'Stones run out of play.' :
                     'That stone runs out of play.', '');
    advance();
  }
  function advance() {
    state.current = other(state.current);
    nextTurn(0.8);
  }
  function pauseThen(seconds, fn) {
    state.phase = 'pause'; state.timer = seconds; state.afterPause = fn;
  }
  function scoreTheEnd() {
    var r = C.scoreEnd(state.stones);
    var rec = { you: 0, cpu: 0 };
    if (r.team) { rec[r.team] = r.points; state.score[r.team] += r.points; }
    state.endScores.push(rec);
    if (r.team) state.hammer = other(r.team);  // blank end: hammer stays
    C.audioChime(r.team === 'you');
    if (!r.team) {
      say('Blank end — no score. Hammer stays with ' +
          (state.hammer === 'you' ? 'you.' : 'the CPU.'), '');
    } else {
      say('End ' + state.end + ': ' +
          (r.team === 'you' ? 'you score ' : 'CPU scores ') + r.points +
          '. Hammer passes to ' + (state.hammer === 'you' ? 'you.' : 'the CPU.'),
          'Score — You ' + state.score.you + ' : ' + state.score.cpu + ' CPU');
    }
    pauseThen(3.0, function () {
      if (state.end >= state.totalEnds) matchOver();
      else { state.end++; startEnd(); }
    });
  }
  function matchOver() {
    state.phase = 'over';
    var won = state.score.you > state.score.cpu;
    var tied = state.score.you === state.score.cpu;
    document.getElementById('endTitle').textContent =
      tied ? 'A tied match!' : (won ? '🏆 You win the match!' : 'CPU wins the match');
    document.getElementById('endText').textContent =
      'Final score — You ' + state.score.you + ' : ' + state.score.cpu +
      ' CPU over ' + state.totalEnds + ' ends.';
    endcard.hidden = false;
    C.audioChime(won);
  }

  /* ---------- aiming ---------- */
  function powerSpeed() { return MIN_SPEED + state.power * (MAX_SPEED - MIN_SPEED); }
  function updatePreview() {
    if (state.phase !== 'aim' && state.phase !== 'charge' && state.phase !== 'demo') {
      state.preview = null; return;
    }
    var v = powerSpeed();
    state.preview = C.simulatePath(S.hackX, S.centerY,
      Math.cos(state.aimAngle) * v, Math.sin(state.aimAngle) * v, state.spin);
  }
  function releaseThrow() {
    var v = powerSpeed();
    var kind = v > C.speedToReach(S.hackX, S.teeX) + 120 ? 'take-out weight'
             : v < C.speedToReach(S.hackX, S.hogX) ? 'guard weight' : 'draw weight';
    throwStone('you', state.aimAngle, v, state.spin,
      'Away it goes — ' + kind + '.');
  }

  /* ---------- input ---------- */
  C.bindInput(canvas, {
    move: function (x, y) {
      state.mouse = { x: x, y: y };
      if (state.phase === 'aim' || state.phase === 'charge') {
        var a = Math.atan2(y - S.centerY, Math.max(60, x - S.hackX));
        state.aimAngle = Math.max(-0.17, Math.min(0.17, a));
        updatePreview();
      }
    },
    press: function () {
      C.audioInit();
      state.held = true;
      if (state.phase === 'aim') {
        state.phase = 'charge'; state.power = 0.08; state.powerDir = 1;
      }
    },
    release: function () {
      state.held = false;
      if (state.phase === 'charge') releaseThrow();
    },
    key: function (code, down) {
      state.keys[code] = down;
      if (code === 'Space') {
        if (down && state.phase === 'aim') {
          C.audioInit();
          state.phase = 'charge'; state.power = 0.08; state.powerDir = 1;
        } else if (!down && state.phase === 'charge') releaseThrow();
      }
      if (down && code === 'KeyR' && state.phase !== 'attract') startMatch();
    }
  });
  document.getElementById('playBtn').addEventListener('click', startMatch);
  document.getElementById('againBtn').addEventListener('click', startMatch);

  /* ---------- per-frame update ---------- */
  function spawnSweepParticles(x, y) {
    for (var i = 0; i < 3; i++) {
      state.particles.push({
        x: x + (Math.random() - 0.5) * 44, y: y + 8 + Math.random() * 8,
        r: 1.8 + Math.random() * 3.6, life: 0.9,
        vx: -30 - Math.random() * 40, vy: (Math.random() - 0.5) * 30
      });
    }
    if (state.particles.length > 420) {
      state.particles.splice(0, state.particles.length - 420);
    }
  }
  function update(dt) {
    // Particles always drift and fade (except frozen demo scenes).
    if (!state.demo) {
      state.particles = state.particles.filter(function (p) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 0.55;
        return p.life > 0;
      });
    }
    if (state.phase === 'aim' || state.phase === 'charge') {
      if (state.keys.KeyA || state.keys.KeyQ) state.spin -= dt * 1.5;
      if (state.keys.KeyD || state.keys.KeyE) state.spin += dt * 1.5;
      state.spin = Math.max(-1, Math.min(1, state.spin));
      if (state.deliveryStone) state.deliveryStone.angle = state.spin * 0.7;
      if (state.phase === 'charge') {
        state.power += state.powerDir * dt * 0.8;
        if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
        if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
      }
      updatePreview();
    }
    if (state.phase === 'aiWait') {
      state.timer -= dt;
      if (state.timer <= 0) {
        var shot = C.aiChooseShot({
          stones: state.stones, difficulty: state.difficulty,
          stonesLeftCpu: state.left.cpu, hammer: state.hammer
        });
        throwStone('cpu', shot.angle, shot.speed, shot.spin, shot.label + '.');
      }
    }
    if (state.phase === 'pause') {
      state.timer -= dt;
      if (state.timer <= 0 && state.afterPause) {
        var fn = state.afterPause; state.afterPause = null; fn();
      }
    }
    if (state.phase === 'sliding') {
      var s = state.activeStone;
      var speed = s ? C.stoneSpeed(s) : 0;
      var playerSweep = s && s.team === 'you' &&
        (state.held || state.keys.Space) && speed > 25;
      var cpuSweep = s && s.team === 'cpu' && state.aiSweep &&
        speed > 25 && speed < 150 && s.x < 830;
      state.sweeping = !!(playerSweep || cpuSweep);
      if (s && speed > 20) {
        state.brush.visible = true;
        state.brush.x = s.x + 42;
        state.brush.y = s.y - 14 + (playerSweep
          ? Math.max(-46, Math.min(46, (state.mouse.y - s.y) * 0.7))
          : Math.sin(performance.now() / 90) * 16);
        state.brush.angle = Math.atan2(s.vy, s.vx);
        if (state.sweeping) spawnSweepParticles(state.brush.x, state.brush.y);
      } else state.brush.visible = false;
      C.stepWorld(state.stones, dt, state.sweeping ? s : null,
        function (impact, x, y) {
          C.audioClick(impact);
          for (var i = 0; i < 8; i++) {
            state.particles.push({
              x: x, y: y, r: 1.5 + Math.random() * 2.5, life: 0.7,
              vx: (Math.random() - 0.5) * 130, vy: (Math.random() - 0.5) * 130
            });
          }
        });
      C.audioLevels(Math.min(1, speed / 420), state.sweeping);
      if (C.allSettled(state.stones)) {
        C.audioLevels(0, false);
        settleTurn();
      }
    } else {
      C.audioLevels(0, false);
    }
  }

  /* ---------- boot ---------- */
  var params = new URLSearchParams(window.location.search);
  var demo = parseInt(params.get('demo') || '0', 10);
  if (demo >= 1 && demo <= 4) setupDemo(demo);
  else {
    seedMidEnd();
    state.phase = 'attract';
    state.power = 0.38;
    say('End 3 — you hold the hammer, down to the last stones.',
        'Press Play / New match to start your own match.');
    state.phase = 'demo'; state.demo = 1;   // frozen attract scene
    updatePreview();
    // Play button still starts a real match from here.
    document.getElementById('playBtn').addEventListener('click', function () {
      state.demo = 0;
    });
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    update(dt);
    C.render(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
