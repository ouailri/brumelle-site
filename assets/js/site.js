/* Brumelle: smooth scroll, shrinking logo, slow pictures, mood switch, pack chooser, cart, quiz. Only dependency: lenis.min.js */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NB = '\u00a0';
  var SCENTS = { sc: ['Secret Charm', 'pack-sc.jpg'], ls: ['Lovely Secret', 'pack-ls.jpg'], mt: ['Magic Touch', 'pack-mt.jpg'] };
  var KEYS = ['sc', 'ls', 'mt'];
  /* shop prices (brumelle.ma): 1 = 120, 2 = 180, 3 = 229 DH. Bigger baskets are a sum of these packs. */
  var price = function (n) { return Math.floor(n / 3) * 229 + [0, 120, 180][n % 3]; };

  /* ---- smooth scroll ---- */
  var lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new window.Lenis({ duration: 1.1, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); }, smoothWheel: true });
    (function raf(t) { lenis.raf(t || 0); requestAnimationFrame(raf); })();
  }

  /* ---- header: on the home page the big logo shrinks into the menu ---- */
  var header = $('.header'), home = header.classList.contains('header--home'), logo = $('.logo', header), hero = $('.hero'), lastY = 0;
  var desk = matchMedia('(min-width: 1001px)');
  var paint = function (y) {
    var navH = header.offsetHeight, end = 0;
    if (home) {
      var big = logo.offsetWidth || 1, min = (desk.matches ? 132 : 108) / big, p = Math.min(1, Math.max(0, y / 520));
      var top = (navH - 24) / 2 - 22 + (1 - p) * (desk.matches ? 62 : 52);
      logo.style.transform = 'translate3d(0,' + top.toFixed(1) + 'px,0) scale(' + (1 - (1 - min) * p).toFixed(4) + ')';
      end = hero.offsetHeight - navH;
      header.classList.toggle('is-solid', y > end);
    }
    if (y <= end + navH || y < lastY - 2) header.classList.remove('is-up');
    else if (y > lastY + 2) header.classList.add('is-up');
    lastY = y;
  };

  /* ---- big pictures move slower than the page ---- */
  var pars = $$('[data-par]');
  var size = function () {
    pars.forEach(function (el) {
      var sp = +el.dataset.par, vh = innerHeight, top = el.getBoundingClientRect().top + scrollY;
      var ext = top < 120 ? Math.abs((vh - el.offsetHeight) / 2 - top) * sp : sp * (vh + el.offsetHeight) / 2;
      el.style.setProperty('--ext', (reduce ? 0 : Math.ceil(ext + 2)) + 'px');
    });
  };
  var slow = function () {
    if (reduce) return;
    pars.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      el.style.setProperty('--ty', ((innerHeight / 2 - (r.top + r.height / 2)) * +el.dataset.par).toFixed(1) + 'px');
    });
  };
  var onScroll = function (y) { paint(y); slow(); };
  size(); onScroll(scrollY);
  if (lenis) lenis.on('scroll', function (e) { onScroll(e.scroll); });
  else addEventListener('scroll', function () { onScroll(scrollY); }, { passive: true });
  addEventListener('resize', function () { size(); onScroll(scrollY); });
  addEventListener('load', function () { size(); onScroll(scrollY); });

  /* ---- short films: loaded and played only when visible ---- */
  var vids = $$('video[data-src]');
  if (!reduce && 'IntersectionObserver' in window) {
    var vo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; var p = v.play(); if (p) p.catch(function () { /* the poster stays */ }); }
        else if (v.src) v.pause();
      });
    }, { rootMargin: '200px 0px' });
    vids.forEach(function (v) { vo.observe(v); });
  }

  /* ---- drawers ---- */
  var scrim = $('.scrim'), opened = null, back = null;
  var close = function () {
    if (!opened) return;
    opened.classList.remove('is-open'); opened.inert = true; scrim.classList.remove('is-on'); opened = null;
    if (lenis) lenis.start(); if (back) back.focus({ preventScroll: true });
  };
  var open = function (d) {
    close(); back = document.activeElement; opened = d; d.inert = false; d.classList.add('is-open'); scrim.classList.add('is-on');
    if (lenis) lenis.stop(); $('.close', d).focus({ preventScroll: true });
  };
  $$('[data-open]').forEach(function (b) { b.addEventListener('click', function () { open($('#' + b.dataset.open)); }); });
  $$('.close').forEach(function (b) { b.addEventListener('click', close); });
  scrim.addEventListener('click', close);
  addEventListener('keydown', function (e) {
    if (!opened) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      var f = $$('a[href], button:not(:disabled)', opened).filter(function (x) { return x.offsetParent; }), a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });

  /* ---- cart ---- */
  var cart = { sc: 0, ls: 0, mt: 0 };
  try { var saved = JSON.parse(localStorage.getItem('brumelle-cart') || '{}'); KEYS.forEach(function (k) { cart[k] = Math.max(0, Math.min(99, parseInt(saved[k], 10) || 0)); }); } catch (e) { /* private mode */ }
  var total = function () { return cart.sc + cart.ls + cart.mt; };
  var list = $('.cart__list'), foot = $('.cart__foot');
  var draw = function () {
    var n = total();
    $$('[data-count]').forEach(function (s) { s.textContent = n; });
    list.innerHTML = n ? KEYS.filter(function (k) { return cart[k]; }).map(function (k) {
      return '<div class="cart__row"><img src="assets/img/' + SCENTS[k][1] + '" alt=""><div><b>' + SCENTS[k][0] + '</b><span class="muted">Brume, 90' + NB + 'ml</span></div>' +
        '<div class="step"><button data-ch="' + k + '" data-d="-1" aria-label="Retirer une ' + SCENTS[k][0] + '">−</button><span>' + cart[k] + '</span><button data-ch="' + k + '" data-d="1" aria-label="Ajouter une ' + SCENTS[k][0] + '">+</button></div></div>';
    }).join('') : '<div class="cart__empty"><p class="h" style="font-size:34px">Ton panier attend sa première brume.</p><a class="btn" href="parfums.html">Voir les parfums</a></div>';
    foot.hidden = !n;
    if (!n) return;
    $('[data-total]').textContent = price(n) + NB + 'DH';
    var full = n * 120, s = $('[data-full]'); s.textContent = full > price(n) ? full + NB + 'DH' : '';
    var tip = $('.cart__tip'), more = price(n + 1) - price(n);
    tip.hidden = n % 3 === 0; tip.textContent = 'La brume suivante ne te coûte que ' + more + NB + 'DH.';
  };
  var save = function () { try { localStorage.setItem('brumelle-cart', JSON.stringify(cart)); } catch (e) { /* private mode */ } draw(); };
  var put = function (ks) { ks.forEach(function (k) { cart[k]++; }); save(); open($('#panier')); };
  list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ch]'); if (!b) return;
    var k = b.dataset.ch, d = b.dataset.d; cart[k] = Math.max(0, cart[k] + +d); save();
    var again = $('[data-ch="' + k + '"][data-d="' + d + '"]', list) || $('.close', $('#panier')); again.focus();
  });
  $$('[data-add]').forEach(function (b) { b.addEventListener('click', function () { put(b.dataset.add.split(',')); }); });
  draw();

  /* ---- product shelf ---- */
  $$('.shelf').forEach(function (sh) {
    var t = $('.track', sh), a = $$('.arrows button', sh); if (a.length < 2) return;
    var state = function () { a[0].disabled = t.scrollLeft < 4; a[1].disabled = t.scrollLeft + t.clientWidth > t.scrollWidth - 4; };
    a.forEach(function (b, i) { b.addEventListener('click', function () { t.scrollBy({ left: (i ? 1 : -1) * ($('.card', t).offsetWidth + 14), behavior: reduce ? 'auto' : 'smooth' }); }); });
    t.addEventListener('scroll', state, { passive: true }); addEventListener('resize', state); state();
  });

  /* ---- moods ---- */
  var cols = $('.cols');
  if (cols) $$('.cols__n a', cols).forEach(function (a) {
    var set = function () { $$('[data-m]', cols).forEach(function (x) { x.classList.toggle('is-on', x.dataset.m === a.dataset.m); }); };
    a.addEventListener('mouseenter', set); a.addEventListener('focus', set);
    /* touch: the first tap shows the mood, the second opens the page */
    a.addEventListener('click', function (e) { if (matchMedia('(hover: none)').matches && !a.classList.contains('is-seen')) { e.preventDefault(); $$('.is-seen', cols).forEach(function (o) { o.classList.remove('is-seen'); }); a.classList.add('is-seen'); set(); } });
  });

  /* ---- pack chooser (product pages and pack page) ---- */
  $$('[data-composer]').forEach(function (c) {
    var first = c.dataset.composer, order = [first].concat(KEYS.filter(function (k) { return k !== first; })), pick = order.slice();
    var slots = $('.slots', c), btn = $('[data-buy]', c), radios = $$('input[type=radio]', c), imgs = $$('[data-n]');
    var one = c.hasAttribute('data-one');
    var show = function () {
      var n = +radios.filter(function (r) { return r.checked; })[0].value;
      slots.hidden = n === 1 && !one;
      $('p', slots).textContent = n === 1 ? 'Choisis ta brume' : 'Choisis tes ' + n + ' brumes';
      $$('.slot', slots).forEach(function (s, i) {
        s.hidden = i >= n; s.style.display = i >= n ? 'none' : '';
        $$('button', s).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === pick[i])); });
      });
      btn.textContent = 'Ajouter au panier, ' + price(n) + NB + 'DH';
      imgs.forEach(function (m) { m.classList.toggle('is-on', m.dataset.n === String(n)); });
      btn._n = n;
    };
    radios.forEach(function (r) { r.addEventListener('change', show); });
    slots.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; pick[+b.closest('.slot').dataset.i] = b.dataset.k; show(); });
    btn.addEventListener('click', function () { put(btn._n === 1 && !one ? [first] : pick.slice(0, btn._n)); });
    var q = new URLSearchParams(location.search).get('n'); if (q) radios.forEach(function (r) { if (r.value === q) r.checked = true; });
    show();
  });

  /* ---- quiz: each answer gives one point to a scent ---- */
  var quiz = $('.quiz');
  if (quiz) {
    var qs = $$('.q', quiz), pts = {}, seen = [], step = 0, pics = $$('.quiz__img img', quiz);
    var pic = function (id) { pics.forEach(function (m) { m.classList.toggle('is-on', m.dataset.p === id); }); };
    var go = function (i, quiet) {
      step = i; qs.forEach(function (q, k) { q.hidden = k !== i; });
      $('.bar i', quiz).style.width = (i / (qs.length - 1) * 100) + '%';
      $('[data-prev]', quiz).hidden = i === 0 || i === qs.length - 1;
      if (i < qs.length - 1) pic('q' + i);
      if (!quiet) { var h = $('h1, h2', qs[i]); h.tabIndex = -1; h.focus({ preventScroll: true }); }
    };
    var end = function () {
      pts = { sc: 0, ls: 0, mt: 0 }; seen.forEach(function (k) { pts[k]++; });
      var best = KEYS.slice().sort(function (a, b) { return pts[b] - pts[a] || (seen[0] === a ? -1 : seen[0] === b ? 1 : 0); })[0];
      $$('[data-r]', quiz).forEach(function (r) { r.hidden = r.dataset.r !== best; }); go(qs.length - 1); pic(best);
    };
    quiz.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]');
      if (b) { seen[step] = b.dataset.a; if (step === qs.length - 2) end(); else go(step + 1); }
      if (e.target.closest('[data-prev]')) go(step - 1);
      if (e.target.closest('[data-again]')) { seen = []; go(0); }
    });
    go(0, true);
  }
})();
