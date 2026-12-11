/*
  Meltemi — a seeded wind field over the hero (see art/meltemi.md).
  Prevailing NNE current + 3D gradient-noise turbulence; the pointer is a low (counter-clockwise).
  Seed = Athens date + quarter of the day, so the field is re-issued 4 times a day, like the app's wind map.
*/
(function () {
  'use strict';

  // ---- seeded PRNG + 3D gradient noise ----
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeNoise(rand) {
    var p = new Uint8Array(512), perm = [];
    for (var i = 0; i < 256; i++) perm[i] = i;
    for (i = 255; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (i = 0; i < 512; i++) p[i] = perm[i & 255];
    function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
    function lerp(a, b, t) { return a + t * (b - a); }
    function grad(h, x, y, z) {
      var u = (h & 15) < 8 ? x : y, v = (h & 15) < 4 ? y : ((h & 15) === 12 || (h & 15) === 14 ? x : z);
      return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
    }
    return function (x, y, z) {
      var X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
      x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
      var u = fade(x), v = fade(y), w = fade(z);
      var A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
      return lerp(
        lerp(lerp(grad(p[AA], x, y, z), grad(p[BA], x - 1, y, z), u), lerp(grad(p[AB], x, y - 1, z), grad(p[BB], x - 1, y - 1, z), u), v),
        lerp(lerp(grad(p[AA + 1], x, y, z - 1), grad(p[BA + 1], x - 1, y, z - 1), u), lerp(grad(p[AB + 1], x, y - 1, z - 1), grad(p[BB + 1], x - 1, y - 1, z - 1), u), v),
        w); // ~[-1, 1]
    };
  }

  function athensParts(d) {
    var f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false });
    var o = {}; f.formatToParts(d).forEach(function (x) { o[x.type] = x.value; });
    return o;
  }
  function daySeed() {
    var o = athensParts(new Date());
    var quarter = Math.floor((parseInt(o.hour, 10) % 24) / 6); // 0..3
    return { seed: parseInt(o.year + o.month + o.day, 10) * 4 + quarter, label: o.day + '.' + o.month + ' · ' + ['00', '06', '12', '18'][quarter] + ':00' };
  }

  function Meltemi(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    var s = daySeed();
    var rand = mulberry32(s.seed);
    var noise = makeNoise(rand);

    // parameters, tuned by hand; small ranges keep every seed composed
    var P = {
      heading: (200 + rand() * 30) * Math.PI / 180, // wind blowing TOWARD SSW-ish (from NNE), screen space, y down
      turbulence: 0.85 + rand() * 0.35,             // fraction of a half-turn the noise may bend the current
      scale: 0.0016 + rand() * 0.0008,              // spatial frequency of eddies
      drift: 0.00011,                                // how fast the field moves through time
      speed: 1.25,
      fade: 0.065,                                   // canvas erosion per frame
      life: [90, 220]
    };
    // map heading so streams read across the frame, leaning down-left to right: use as screen vector
    var hx = Math.sin(P.heading) * -1, hy = Math.cos(P.heading) * -1; // from NNE -> toward SSW
    // bias horizontally for composition (wide frames)
    hx = hx * 0.55 + 0.75; hy = hy * 0.55;

    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var W = 0, H = 0, parts = [], N = 0;
    var running = false, raf = 0, t = 0;
    var low = { x: -9999, y: -9999, k: 0, tk: 0 };

    function size() {
      var r = canvas.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      N = Math.round(Math.min(1600, (W * H) / 900));
      parts = []; for (var i = 0; i < N; i++) parts.push(spawn({}, true));
    }
    function spawn(p, anywhere) {
      p.x = rand() * W; p.y = rand() * H;
      if (!anywhere && rand() < 0.6) { p.x = -10; } // most new air enters upwind
      p.age = 0; p.max = P.life[0] + rand() * (P.life[1] - P.life[0]);
      return p;
    }
    function field(x, y) {
      var n = noise(x * P.scale, y * P.scale, t * P.drift * 16);
      var a = Math.atan2(hy, hx) + n * P.turbulence * Math.PI * 0.5;
      var gust = 0.65 + 0.35 * Math.sin(t * 0.004) + 0.25 * noise(t * 0.002, 3.1, 7.7);
      var vx = Math.cos(a) * P.speed * gust, vy = Math.sin(a) * P.speed * gust;
      if (low.k > 0.01) { // a low: counter-clockwise on screen (y down => (dy, -dx))
        var dx = x - low.x, dy = y - low.y, d2 = dx * dx + dy * dy, R = 220;
        var f = low.k * Math.exp(-d2 / (2 * R * R));
        var d = Math.sqrt(d2) + 1;
        vx += (dy / d) * 3.2 * f - (dx / d) * 0.6 * f;
        vy += (-dx / d) * 3.2 * f - (dy / d) * 0.6 * f;
      }
      return [vx, vy];
    }
    function step(drawIt) {
      t++;
      low.k += (low.tk - low.k) * 0.05;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,' + P.fade + ')';
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = 1;
      ctx.lineCap = 'round';
      for (var i = 0; i < N; i++) {
        var p = parts[i];
        var v = field(p.x, p.y);
        var nx = p.x + v[0], ny = p.y + v[1];
        var sp = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
        var lifeA = Math.sin(Math.PI * Math.min(1, p.age / p.max));
        var a = Math.min(0.55, 0.06 + sp * 0.16) * lifeA;
        if (drawIt !== false && a > 0.02) {
          ctx.strokeStyle = 'rgba(214,232,252,' + a.toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(nx, ny); ctx.stroke();
        }
        p.x = nx; p.y = ny; p.age++;
        if (p.age > p.max || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) spawn(p, false);
      }
    }
    function loop() { if (!running) return; step(); raf = requestAnimationFrame(loop); }

    var api = {
      seedLabel: s.label,
      start: function () { if (running) return; running = true; raf = requestAnimationFrame(loop); },
      stop: function () { running = false; cancelAnimationFrame(raf); },
      still: function (frames) { api.stop(); for (var i = 0; i < (frames || 140); i++) step(); },
      isRunning: function () { return running; },
      resize: function () { var was = running; api.stop(); size(); if (was) api.start(); else api.still(); }
    };

    size();
    var host = opts.pointerTarget || canvas.parentElement;
    var last = 0;
    if (host && !opts.still) {
      host.addEventListener('pointermove', function (e) {
        var now = performance.now(); if (now - last < 16) return; last = now;
        var r = canvas.getBoundingClientRect();
        low.x = e.clientX - r.left; low.y = e.clientY - r.top; low.tk = 1;
      }, { passive: true });
      host.addEventListener('pointerleave', function () { low.tk = 0; });
    }
    return api;
  }

  window.Meltemi = Meltemi;
})();
