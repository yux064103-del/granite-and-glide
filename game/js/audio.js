/* audio.js — all sound is synthesized with WebAudio; no audio assets. */
(function () {
  'use strict';
  var C = window.CURL = window.CURL || {};
  var ctx = null, slideGain = null, sweepGain = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Looping filtered noise = stone rumble / brush scrub, gain-driven.
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) {           // pinkish noise
      var w = Math.random() * 2 - 1;
      last = last * 0.94 + w * 0.06;
      data[i] = last * 3.2;
    }
    function loop(filterType, freq, q) {
      var src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      var f = ctx.createBiquadFilter();
      f.type = filterType; f.frequency.value = freq; f.Q.value = q;
      var g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(ctx.destination);
      src.start();
      return g;
    }
    slideGain = loop('lowpass', 420, 0.6);    // granite on pebble
    sweepGain = loop('bandpass', 2400, 0.8);  // brush scrub
    return ctx;
  }
  C.audioInit = ensure;

  function setGain(g, v) {
    if (g && ctx) g.gain.setTargetAtTime(v, ctx.currentTime, 0.06);
  }
  /* Call every frame: slide 0..1 by stone speed, sweep 0/1. */
  C.audioLevels = function (slide, sweep) {
    if (!ctx) return;
    setGain(slideGain, Math.min(0.22, slide * 0.22));
    setGain(sweepGain, sweep ? 0.10 : 0);
  };

  /* Granite click on collision; louder/sharper with impact. */
  C.audioClick = function (impact) {
    if (!ensure()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2100 + Math.min(900, impact * 2), t);
    osc.frequency.exponentialRampToValueAtTime(900, t + 0.07);
    g.gain.setValueAtTime(Math.min(0.5, 0.08 + impact / 500), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.13);
  };

  /* Short two-note chime for scoring / match events. */
  C.audioChime = function (good) {
    if (!ensure()) return;
    var notes = good ? [659, 880] : [392, 311];
    notes.forEach(function (freq, i) {
      var t = ctx.currentTime + i * 0.14;
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(g); g.connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.45);
    });
  };
})();
