/* Meteology — motion + interaction. GSAP + ScrollTrigger, Lenis as the one smooth-scroll engine. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var coarse = window.matchMedia('(pointer: coarse)').matches;
  var hasGsap = typeof window.gsap !== 'undefined';

  /* ---------- Light / dark theme ---------- */
  (function () {
    var btn = document.querySelector('[data-theme-toggle]');
    var meta = document.querySelector('meta[name="theme-color"]');
    function apply(t, animate) {
      if (animate && !reduce) { root.classList.add('theme-anim'); setTimeout(function () { root.classList.remove('theme-anim'); }, 500); }
      root.dataset.theme = t;
      if (meta) meta.setAttribute('content', t === 'light' ? '#e6eff8' : '#07111d');
      if (btn) btn.setAttribute('aria-label', t === 'light' ? 'Σκοτεινό θέμα' : 'Φωτεινό θέμα');
      document.dispatchEvent(new CustomEvent('themechange', { detail: t }));
    }
    apply(root.dataset.theme === 'light' ? 'light' : 'dark', false);
    if (btn) btn.addEventListener('click', function () {
      var t = root.dataset.theme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem('meteology-theme', t); } catch (e) {}
      apply(t, true);
    });
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function (e) {
      var saved; try { saved = localStorage.getItem('meteology-theme'); } catch (er) {}
      if (!saved) apply(e.matches ? 'light' : 'dark', true);
    });
  })();

  /* ---------- Clock (Athens time) ---------- */
  var clock = document.querySelector('[data-clock]');
  if (clock) {
    var fmt = new Intl.DateTimeFormat('el-GR', { timeZone: 'Europe/Athens', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    var tick = function () { clock.textContent = fmt.format(new Date()); };
    tick(); setInterval(tick, 1000);
  }

  /* ---------- Nav: solid after the hero, menu toggle ---------- */
  var nav = document.querySelector('[data-nav]');
  var hero = document.querySelector('.hero');
  var toggle = document.querySelector('[data-menu-toggle]');
  var menu = document.getElementById('menu');
  function onScroll() {
    var y = window.scrollY;
    var limit = hero ? hero.offsetHeight - 80 : 80;
    nav.classList.toggle('is-solid', y > limit || (menu && !menu.hidden));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.querySelector('.nav__toggle-label').textContent = open ? 'Κλείσιμο' : 'Μενού';
    menu.hidden = !open;
    nav.classList.toggle('is-solid', open || window.scrollY > (hero ? hero.offsetHeight - 80 : 80));
    if (open) { nav.classList.remove('is-solid'); nav.style.background = 'var(--night)'; nav.style.color = 'var(--on-night)'; }
    else { nav.style.background = ''; nav.style.color = ''; onScroll(); }
    if (lenis) { open ? lenis.stop() : lenis.start(); }
  }
  if (toggle && menu) {
    toggle.addEventListener('click', function () { setMenu(toggle.getAttribute('aria-expanded') !== 'true'); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); toggle.focus(); } });
  }

  /* ---------- Meltemi wind field ---------- */
  var canvas = document.querySelector('[data-meltemi]');
  var pauseBtn = document.querySelector('[data-wind-pause]');
  var wind = canvas && window.Meltemi ? window.Meltemi(canvas, { pointerTarget: hero, still: reduce }) : null;
  var userPaused = false, heroVisible = true;
  if (wind) {
    var seedEl = document.querySelector('[data-seed]');
    if (seedEl) seedEl.textContent = wind.seedLabel;
    if (reduce) { wind.still(160); userPaused = true; }
    else wind.start();
    var sync = function () {
      if (userPaused || !heroVisible || document.hidden) wind.stop(); else wind.start();
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { heroVisible = es[0].isIntersecting; sync(); }).observe(hero);
    }
    document.addEventListener('visibilitychange', sync);
    var rT; window.addEventListener('resize', function () { clearTimeout(rT); rT = setTimeout(function () { wind.resize(); sync(); }, 200); });
    if (pauseBtn) {
      if (reduce) { pauseBtn.textContent = 'Κίνηση ανέμου'; pauseBtn.setAttribute('aria-pressed', 'true'); }
      pauseBtn.addEventListener('click', function () {
        userPaused = !userPaused;
        pauseBtn.setAttribute('aria-pressed', String(userPaused));
        pauseBtn.textContent = userPaused ? 'Κίνηση ανέμου' : 'Παύση ανέμου';
        sync();
      });
    }
  } else if (pauseBtn) { pauseBtn.hidden = true; }

  /* ---------- Contact form ---------- */
  (function setupForm() {
    var form = document.querySelector('[data-contact-form]');
    if (!form) return;
    var summary = form.querySelector('[data-form-summary]');
    var status = form.querySelector('[data-form-status]');
    var submit = form.querySelector('[data-submit]');
    var rules = {
      name: function (v) { return v.trim() ? '' : 'Γράψτε το όνομά σας.'; },
      email: function (v) {
        if (!v.trim()) return 'Γράψτε το email σας, για να σας απαντήσουμε.';
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Το email δεν φαίνεται σωστό. Ελέγξτε το, π.χ. onoma@gmail.com.';
      },
      message: function (v) {
        if (!v.trim()) return 'Γράψτε το μήνυμά σας.';
        return v.trim().length < 10 ? 'Γράψτε λίγο περισσότερα (τουλάχιστον 10 χαρακτήρες).' : '';
      }
    };
    function check(input) {
      var rule = rules[input.name]; if (!rule) return '';
      var msg = rule(input.value);
      var field = input.closest('.field');
      var err = field.querySelector('[data-err]');
      field.classList.toggle('is-invalid', !!msg);
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      err.textContent = msg;
      return msg;
    }
    Object.keys(rules).forEach(function (n) {
      var input = form.elements[n];
      input.addEventListener('blur', function () { if (input.value || input.getAttribute('aria-invalid')) check(input); });
      input.addEventListener('input', function () { if (input.getAttribute('aria-invalid') === 'true') check(input); });
    });
    function setStatus(text, kind) {
      status.textContent = text;
      status.className = 'form__status' + (kind ? ' is-' + kind : '');
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      setStatus('');
      var errors = [];
      Object.keys(rules).forEach(function (n) {
        var input = form.elements[n]; var m = check(input);
        if (m) errors.push({ id: input.id, msg: m });
      });
      if (errors.length) {
        summary.innerHTML = '<strong>Διορθώστε ' + (errors.length === 1 ? 'ένα πεδίο' : errors.length + ' πεδία') + ':</strong><ul>' +
          errors.map(function (x) { return '<li><a href="#' + x.id + '">' + x.msg + '</a></li>'; }).join('') + '</ul>';
        summary.hidden = false; summary.focus();
        return;
      }
      summary.hidden = true; summary.innerHTML = '';
      var data = {
        name: form.elements.name.value.trim(), email: form.elements.email.value.trim(),
        topic: form.elements.topic.value, message: form.elements.message.value.trim()
      };
      var endpoint = form.dataset.endpoint;
      if (endpoint) {
        submit.setAttribute('aria-busy', 'true'); submit.disabled = true; submit.textContent = 'Αποστολή…';
        fetch(endpoint, { method: 'POST', headers: { 'Accept': 'application/json' }, body: new FormData(form) })
          .then(function (r) {
            if (!r.ok) throw new Error(r.status);
            form.reset();
            setStatus('Το μήνυμά σας στάλθηκε. Θα σας απαντήσουμε στο ' + data.email + '.', 'ok');
          })
          .catch(function () {
            setStatus('Το μήνυμα δεν στάλθηκε. Δοκιμάστε ξανά ή γράψτε μας στο ' + form.dataset.mailto + '.', 'err');
          })
          .then(function () { submit.removeAttribute('aria-busy'); submit.disabled = false; submit.textContent = 'Στείλτε το μήνυμα'; });
        return;
      }
      // No form service connected yet: hand the message to the visitor's email app, ready to send.
      var subject = 'Meteology: ' + data.topic;
      var body = data.message + '\n\n— ' + data.name + ' (' + data.email + ')';
      window.location.href = 'mailto:' + form.dataset.mailto + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      setStatus('Ανοίξαμε το πρόγραμμα email σας με το μήνυμα έτοιμο. Πατήστε «Αποστολή» εκεί για να φτάσει σε εμάς.', 'ok');
    });
    summary.addEventListener('click', function (e) {
      var a = e.target.closest('a'); if (!a) return;
      e.preventDefault(); var t = document.getElementById(a.getAttribute('href').slice(1)); if (t) t.focus();
    });
  })();

  if (!hasGsap) { setupToTop(); return; }
  var gsap = window.gsap;
  gsap.registerPlugin(window.ScrollTrigger);
  var ST = window.ScrollTrigger;
  gsap.defaults({ ease: 'power3.out', duration: 0.85 });

  /* ---------- Lenis ---------- */
  var lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.95, anchors: { offset: -76 } });
    lenis.on('scroll', ST.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- Back to top: ring fills with scroll progress ---------- */
  setupToTop();

  /* ---------- Word splitting (keeps an accessible name) ---------- */
  function splitWords(el) {
    if (el.dataset.split) return [];
    var text = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    var out = [];
    text.split(' ').forEach(function (word, i) {
      var m = document.createElement('span'); m.className = 'w-mask'; m.setAttribute('aria-hidden', 'true');
      var w = document.createElement('span'); w.className = 'w'; w.textContent = word;
      m.appendChild(w); el.appendChild(m);
      if (i < text.split(' ').length - 1) el.appendChild(document.createTextNode(' '));
      out.push(w);
    });
    el.dataset.split = '1';
    return out;
  }

  /* ---------- Hero entrance (once on load) ---------- */
  var h1 = document.querySelector('[data-hero-title]');
  var heroItems = document.querySelectorAll('[data-hero-item]');
  var heroImg = document.querySelector('.hero__bg img');
  if (!reduce) {
    var words = splitWords(h1);
    var tl = gsap.timeline({ delay: 0.1 });
    tl.fromTo(heroImg, { scale: 1.08 }, { scale: 1, duration: 2.2, ease: 'expo.out' }, 0)
      .fromTo(canvas, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.6, ease: 'power2.out' }, 0.2)
      .fromTo(words, { yPercent: 110 }, { yPercent: 0, duration: 1.1, ease: 'power4.out', stagger: 0.05 }, 0.25)
      .fromTo(heroItems, { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, stagger: 0.1 }, 0.7);
  }

  /* ---------- Section headings: word reveal once ---------- */
  if (!reduce) {
    document.querySelectorAll('[data-words]').forEach(function (el) {
      var ws = splitWords(el);
      gsap.fromTo(ws, { yPercent: 110 }, {
        yPercent: 0, duration: 1, ease: 'power4.out', stagger: 0.045,
        scrollTrigger: { trigger: el, start: 'top 85%', once: true }
      });
    });
  }

  /* ---------- Moment 1: liquid type on "200" ---------- */
  var liquid = document.querySelector('[data-liquid]');
  var map = document.querySelector('[data-liquid-map]');
  var noiseEl = document.querySelector('[data-liquid-noise]');
  if (liquid && map && !reduce && !coarse) {
    var state = { s: 0 }, settle = null, lastX = 0;
    var apply = function () {
      map.setAttribute('scale', state.s.toFixed(1));
      liquid.classList.toggle('is-liquid', state.s > 0.3);
    };
    liquid.closest('.statement').addEventListener('pointermove', function (e) {
      var r = liquid.getBoundingClientRect();
      if (e.clientY < r.top - 40 || e.clientY > r.bottom + 40 || e.clientX < r.left - 40 || e.clientX > r.right + 40) return;
      var v = Math.min(60, Math.abs(e.clientX - lastX) * 1.6 + 18); lastX = e.clientX;
      noiseEl.setAttribute('seed', String(Math.floor(e.clientX / 40)));
      if (settle) settle.kill();
      gsap.to(state, { s: v, duration: 0.25, ease: 'power2.out', onUpdate: apply, overwrite: true,
        onComplete: function () { settle = gsap.to(state, { s: 0, duration: 1.1, ease: 'power3.out', onUpdate: apply }); } });
    });
  }

  /* ---------- Moment 2: iris opens on the closing section ---------- */
  var iris = document.querySelector('[data-iris]');
  if (iris && !reduce) {
    var panel = iris.querySelector('[data-iris-panel]');
    var content = iris.querySelector('[data-iris-content]');
    gsap.set(panel, { clipPath: 'circle(8% at 50% 50%)' });
    gsap.timeline({
      scrollTrigger: { trigger: iris, start: 'top 85%', end: 'top 10%', scrub: 1 }
    }).to(panel, { clipPath: 'circle(75% at 50% 50%)', ease: 'none' });
  }

  window.addEventListener('load', function () { ST.refresh(); });

  function setupToTop() {
    var btn = document.querySelector('[data-to-top]');
    var ring = document.querySelector('[data-to-top-ring]');
    if (!btn || btn.dataset.ready) return;
    btn.dataset.ready = '1';
    var update = function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      ring.style.strokeDashoffset = String(1 - p);
      btn.classList.toggle('is-on', window.scrollY > window.innerHeight * 0.6);
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (lenis) lenis.scrollTo(0, { duration: 1.4 });
      else window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
      var first = document.querySelector('.brand');
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, reduce ? 0 : 1400);
    });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ST.refresh(); });
})();
