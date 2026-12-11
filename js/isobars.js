/*
  Isobars — a still surface-pressure chart behind chosen sections ([data-isobars]).
  A seeded pressure field (smooth noise + a couple of highs and lows) is contoured with
  marching squares every 2 hPa; every 4th line is bolder and labelled, H and L mark the centres.
  Same seed family as the Meltemi wind field: the chart is re-issued four times a day.
  Drawn once (and again on resize); nothing animates.
*/
(function () {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seedNow() {
    var f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false });
    var o = {}; f.formatToParts(new Date()).forEach(function (x) { o[x.type] = x.value; });
    return parseInt(o.year + o.month + o.day, 10) * 4 + Math.floor((parseInt(o.hour, 10) % 24) / 6);
  }

  // smooth 2D value noise on a lattice, bicubic-ish via smoothstep
  function makeNoise(rand) {
    var N = 64, g = new Float32Array(N * N);
    for (var i = 0; i < g.length; i++) g[i] = rand() * 2 - 1;
    function at(x, y) { return g[((y % N + N) % N) * N + ((x % N + N) % N)]; }
    function sm(t) { return t * t * (3 - 2 * t); }
    return function (x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi);
      var a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
    };
  }

  function draw(canvas, seed) {
    var host = canvas.parentElement;
    var W = host.clientWidth, H = host.clientHeight;
    if (!W || !H) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var iso = (getComputedStyle(host).getPropertyValue('--iso') || '160, 205, 248').trim();
    var light = iso.indexOf('29') === 0;
    function col(a) { return 'rgba(' + iso + ',' + (light ? a * 1.35 : a).toFixed(3) + ')'; }

    var rand = mulberry32(seed);
    var noise = makeNoise(rand);
    // pressure centres: one or two highs, one or two lows, placed away from the centre of the frame
    var centres = [];
    var nc = 2 + Math.floor(rand() * 3);
    for (var k = 0; k < nc; k++) {
      centres.push({ x: (0.1 + rand() * 0.8) * W, y: (0.1 + rand() * 0.8) * H, a: (k % 2 ? -1 : 1) * (7 + rand() * 9), r: (0.22 + rand() * 0.25) * Math.max(W, H) });
    }
    var cell = W < 700 ? 10 : 8;
    var cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1;
    var f = new Float32Array(cols * rows);
    var sc = 1 / 260, min = 1e9, max = -1e9, minI = 0, maxI = 0;
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
      var px = x * cell, py = y * cell;
      var v = 1013 + noise(px * sc, py * sc) * 7 + noise(px * sc * 2.3 + 11, py * sc * 2.3 + 5) * 2.2;
      for (k = 0; k < centres.length; k++) {
        var c = centres[k], dx = px - c.x, dy = py - c.y;
        v += c.a * Math.exp(-(dx * dx + dy * dy) / (2 * c.r * c.r));
      }
      var idx = y * cols + x; f[idx] = v;
      if (v < min) { min = v; minI = idx; } if (v > max) { max = v; maxI = idx; }
    }

    var step = 2;
    var first = Math.ceil(min / step) * step;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    var labels = [];
    for (var lvl = first; lvl <= max; lvl += step) {
      var major = lvl % 8 === 0;
      ctx.strokeStyle = major ? col(.2) : col(.09);
      ctx.lineWidth = major ? 1.2 : 0.8;
      ctx.beginPath();
      var segs = 0, lx = 0, ly = 0, pick = Math.floor(rand() * 400);
      for (y = 0; y < rows - 1; y++) for (x = 0; x < cols - 1; x++) {
        var i0 = y * cols + x;
        var a = f[i0], b = f[i0 + 1], c2 = f[i0 + cols + 1], d = f[i0 + cols];
        var code = (a > lvl ? 8 : 0) | (b > lvl ? 4 : 0) | (c2 > lvl ? 2 : 0) | (d > lvl ? 1 : 0);
        if (code === 0 || code === 15) continue;
        var X = x * cell, Y = y * cell;
        var top = [X + cell * (lvl - a) / (b - a), Y];
        var right = [X + cell, Y + cell * (lvl - b) / (c2 - b)];
        var bottom = [X + cell * (lvl - d) / (c2 - d), Y + cell];
        var left = [X, Y + cell * (lvl - a) / (d - a)];
        var pairs;
        switch (code) {
          case 1: case 14: pairs = [[left, bottom]]; break;
          case 2: case 13: pairs = [[bottom, right]]; break;
          case 3: case 12: pairs = [[left, right]]; break;
          case 4: case 11: pairs = [[top, right]]; break;
          case 6: case 9: pairs = [[top, bottom]]; break;
          case 7: case 8: pairs = [[left, top]]; break;
          case 5: pairs = [[left, top], [bottom, right]]; break;
          case 10: pairs = [[top, right], [left, bottom]]; break;
        }
        for (var p = 0; p < pairs.length; p++) {
          ctx.moveTo(pairs[p][0][0], pairs[p][0][1]); ctx.lineTo(pairs[p][1][0], pairs[p][1][1]);
          segs++;
          if (segs === pick || (segs < pick && segs % 97 === 0)) { lx = pairs[p][0][0]; ly = pairs[p][0][1]; }
        }
      }
      ctx.stroke();
      if (major && segs > 30 && lx > 30 && lx < W - 60 && ly > 30 && ly < H - 30) labels.push([lvl, lx, ly]);
    }

    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    labels.forEach(function (l) {
      var t = String(l[0]);
      var w = ctx.measureText(t).width + 8;
      ctx.clearRect(l[1] - w / 2, l[2] - 7, w, 14);
      ctx.fillStyle = col(.42);
      ctx.fillText(t, l[1], l[2]);
    });
    function mark(i, ch, colour) {
      var mx = (i % cols) * cell, my = Math.floor(i / cols) * cell;
      if (mx < 40 || mx > W - 40 || my < 40 || my > H - 40) return;
      ctx.font = '600 26px "Commissioner", system-ui, sans-serif';
      ctx.fillStyle = colour; ctx.fillText(ch, mx, my);
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = col(.42); ctx.fillText(String(Math.round(i === maxI ? max : min)), mx, my + 22);
    }
    mark(maxI, 'H', col(.46));
    mark(minI, 'L', light ? 'rgba(198, 45, 37, .5)' : 'rgba(255, 120, 108, .42)');
  }

  function init() {
    var base = seedNow();
    var list = Array.prototype.slice.call(document.querySelectorAll('[data-isobars]'));
    list.forEach(function (sec, n) {
      var cv = document.createElement('canvas');
      cv.className = 'isobars'; cv.setAttribute('aria-hidden', 'true');
      sec.insertBefore(cv, sec.firstChild);
      sec._iso = function () { draw(cv, base * 7 + n * 131); };
      sec._iso();
    });
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { list.forEach(function (s) { s._iso(); }); }, 250); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { list.forEach(function (s) { s._iso(); }); });
    document.addEventListener('themechange', function () { list.forEach(function (s) { s._iso(); }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
