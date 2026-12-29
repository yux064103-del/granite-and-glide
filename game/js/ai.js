/* ai.js — opponent shot selection: draws, guards and take-outs.
   The AI picks a target, then solves aim angle by simulating the
   same physics the player gets (including curl), then adds an
   execution error scaled by difficulty. */
(function () {
  'use strict';
  var C = window.CURL = window.CURL || {};
  var S = C.SHEET;

  function gauss() {  // approx normal, mean 0, sd 1
    return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  }

  /* Find the launch angle whose simulated stone finishes at targetY
     when thrown at `speed` with `spin`. Two correction passes. */
  function solveAngle(targetX, targetY, speed, spin) {
    var angle = Math.atan2(targetY - S.centerY, targetX - S.hackX);
    for (var i = 0; i < 3; i++) {
      var end = C.simulatePath(S.hackX, S.centerY,
        Math.cos(angle) * speed, Math.sin(angle) * speed, spin).end;
      var err = targetY - end.y;
      if (Math.abs(err) < 2) break;
      angle += err / Math.max(200, targetX - S.hackX);
    }
    return angle;
  }

  function makeShot(kind, label, targetX, targetY, speed, spin, err) {
    var angle = solveAngle(targetX, targetY, speed, spin);
    angle += gauss() * err.angle;
    speed *= 1 + gauss() * err.speed;
    return { kind: kind, label: label, angle: angle, speed: speed, spin: spin };
  }

  var ERRORS = {
    casual: { angle: 0.013, speed: 0.045 },
    club:   { angle: 0.0065, speed: 0.022 },
    pro:    { angle: 0.003, speed: 0.010 }
  };

  /* state: {stones, difficulty, stonesLeftCpu, hammer} -> shot */
  C.aiChooseShot = function (state) {
    var err = ERRORS[state.difficulty] || ERRORS.club;
    var mine = state.stones.filter(function (s) { return s.inPlay && s.team === 'cpu'; });
    var theirs = state.stones.filter(function (s) { return s.inPlay && s.team === 'you'; });
    var house = state.stones.filter(C.inHouse)
      .sort(function (a, b) { return C.distToButton(a) - C.distToButton(b); });
    var shotStone = house[0];
    var lastStone = state.stonesLeftCpu <= 1;

    // 1) Opponent is counting: take out their shot stone (hit weight).
    //    More likely with hammer / late in the end; sometimes draws instead.
    if (shotStone && shotStone.team === 'you') {
      var wantTakeout = lastStone || house.length > 1 || Math.random() < 0.72;
      if (wantTakeout) {
        var spinT = shotStone.y < S.centerY ? 0.22 : -0.22;
        var speedT = C.speedToReach(S.hackX, shotStone.x) + 185;
        return makeShot('takeout', 'CPU plays the take-out',
          shotStone.x, shotStone.y, speedT, spinT, err);
      }
    }

    // 2) CPU is counting with a stone to spare: throw a guard in front.
    if (shotStone && shotStone.team === 'cpu' && !lastStone &&
        mine.length >= 1 && Math.random() < 0.55) {
      var guardY = S.centerY + (shotStone.y - S.centerY) * 0.55;
      var spinG = guardY < S.centerY ? -0.5 : 0.5;
      return makeShot('guard', 'CPU throws a guard',
        S.teeX - 215, guardY,
        C.speedToReach(S.hackX, S.teeX - 215) + 6, spinG, err);
    }

    // 3) Otherwise draw into the house, favouring the open side and
    //    curling around any guard sitting on the centre line.
    var guards = theirs.concat(mine).filter(function (s) {
      return s.x > S.hogX && s.x < S.teeX - 90 &&
             Math.abs(s.y - S.centerY) < 70;
    });
    var side = 1;
    if (house.length) side = house[0].y < S.centerY ? 1 : -1;
    if (Math.random() < 0.3) side = -side;
    var targetY = S.centerY + side * (26 + Math.random() * 34);
    var targetX = S.teeX - 8 + Math.random() * 46;
    // Curl toward the button from the open side; more curl past a guard.
    var spin = side > 0 ? 0.62 : -0.62;
    if (guards.length) spin = side > 0 ? 0.95 : -0.95;
    return makeShot('draw', 'CPU draws to the house',
      targetX, targetY, C.speedToReach(S.hackX, targetX) + 4, spin, err);
  };
})();
