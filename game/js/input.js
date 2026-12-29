/* input.js — mouse + keyboard, converted to canvas coordinates. */
(function () {
  'use strict';
  var C = window.CURL = window.CURL || {};

  C.bindInput = function (canvas, handlers) {
    function pos(e) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * canvas.width / r.width,
        y: (e.clientY - r.top) * canvas.height / r.height
      };
    }
    canvas.addEventListener('mousemove', function (e) {
      var p = pos(e); handlers.move(p.x, p.y);
    });
    canvas.addEventListener('mousedown', function (e) {
      var p = pos(e); handlers.press(p.x, p.y);
    });
    window.addEventListener('mouseup', function () { handlers.release(); });
    canvas.addEventListener('touchstart', function (e) {
      e.preventDefault();
      var p = pos(e.touches[0]); handlers.move(p.x, p.y); handlers.press(p.x, p.y);
    }, { passive: false });
    canvas.addEventListener('touchmove', function (e) {
      e.preventDefault();
      var p = pos(e.touches[0]); handlers.move(p.x, p.y);
    }, { passive: false });
    canvas.addEventListener('touchend', function (e) {
      e.preventDefault(); handlers.release();
    }, { passive: false });

    var held = {};
    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space') e.preventDefault();
      if (held[e.code]) return;
      held[e.code] = true;
      handlers.key(e.code, true);
    });
    window.addEventListener('keyup', function (e) {
      held[e.code] = false;
      handlers.key(e.code, false);
    });
  };
})();
