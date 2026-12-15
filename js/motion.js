/* ============================================================================
   ServeWeb — shared premium motion layer
   Used by the agency site and all 18 demos.
   Reveal-on-scroll + split-text masks, magnetic cursor pull, scroll progress,
   sticky header states, marquee support, and stagger utilities.
   Everything degrades to "visible" without JS or with reduced motion.
   ========================================================================== */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hasIO = 'IntersectionObserver' in window;

  /* ---------- 1. split-text: wrap lines of a heading in mask spans ---------- */
  function splitText(el) {
    if (el.hasAttribute('data-split-done')) return;
    el.setAttribute('data-split-done', '');

    /* Collect words, remembering which ones sit inside an accent element
       (<em>, <b class="accent">, etc.) so styling survives the rebuild. */
    var tokens = [];
    (function walk(node, accent) {
      Array.prototype.forEach.call(node.childNodes, function (child) {
        if (child.nodeType === 3) {
          child.nodeValue.split(/\s+/).forEach(function (w) {
            if (!w) return;
            // punctuation-only chunk belongs to the previous word (keeps periods tight)
            if (/^[.,;:!?)\]\u2019\u201d%]+$/.test(w) && tokens.length) {
              tokens[tokens.length - 1].w += w;
              return;
            }
            tokens.push({ w: w, a: accent });
          });
        } else if (child.nodeType === 1) {
          var isAccent = accent || /^(EM|B|I|STRONG)$/.test(child.tagName) ||
            child.classList.contains('accent') || child.classList.contains('hl');
          walk(child, isAccent);
        }
      });
    })(el, false);

    el.textContent = '';
    el.setAttribute('aria-label', tokens.map(function (t) { return t.w; }).join(' '));

    tokens.forEach(function (t, i) {
      var mask = document.createElement('span');
      mask.className = 'st-mask';
      var inner = document.createElement('span');
      inner.className = 'st-in' + (t.a ? ' st-accent' : '');
      inner.style.setProperty('--st-i', i);
      inner.textContent = t.w;
      mask.appendChild(inner);
      el.appendChild(mask);
    });
  }

  /* ---------- 2. reveal ---------- */
  function initReveal() {
    var items = document.querySelectorAll('[data-reveal], .reveal');
    if (!items.length) return;
    if (!hasIO || reduce.matches) {
      Array.prototype.forEach.call(items, function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -9% 0px', threshold: 0 });
    Array.prototype.forEach.call(items, function (el) { io.observe(el); });
  }

  function initSplit() {
    var heads = document.querySelectorAll('[data-split]');
    if (!heads.length) return;
    if (reduce.matches) return;
    Array.prototype.forEach.call(heads, splitText);
    if (!hasIO) {
      Array.prototype.forEach.call(heads, function (h) { h.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -9% 0px', threshold: 0 });
    Array.prototype.forEach.call(heads, function (h) { io.observe(h); });
  }

  /* ---------- 3. stagger children ---------- */
  function initStagger() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-stagger]'), function (root) {
      var kids = root.children;
      var step = +(root.getAttribute('data-stagger') || 70);
      for (var i = 0; i < kids.length; i++) {
        kids[i].style.setProperty('--d', (i * step) + 'ms');
      }
    });
  }

  /* ---------- 4. scroll progress + header state ---------- */
  /* The bar only slides away on a deliberate scroll down and comes back on any
     upward movement. The thresholds and the dead zone exist because the first
     version re-decided on every 1px scroll event: a trackpad resting under a
     finger, a rubber-band bounce or a scroll-linked animation flipped
     is-hidden on and off several times a second, which read as the whole
     header flickering. */
  function initScrollUI() {
    var bar = document.querySelector('[data-progress]');
    var header = document.querySelector('.site-header');
    var stuck = false, ticking = false;

    /* The bar stays put. An earlier version slid it away on scroll-down, but
       on a trackpad the direction flips many times a second and the whole bar
       — logo, wordmark, nav — appeared to flicker. A header that never moves
       cannot flicker, and one fixed row of navigation is easier to trust. */
    function update() {
      var y = window.scrollY || window.pageYOffset;
      if (bar) {
        var h = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
      }
      if (header) {
        var next = y > 8;
        if (next !== stuck) { header.classList.toggle('is-stuck', next); stuck = next; }
        if (header.classList.contains('is-hidden')) header.classList.remove('is-hidden');
      }
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener('pageshow', update);
    update();
  }

  /* ---------- 5. magnetic buttons + soft parallax on [data-magnet] ---------- */
  function initMagnet() {
    if (reduce.matches || window.matchMedia('(hover: none)').matches) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-magnet]'), function (el) {
      var strength = +(el.getAttribute('data-magnet') || 14);
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - r.left - r.width / 2) / (r.width / 2);
        var dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
        el.style.transform = 'translate3d(' + (dx * strength) + 'px,' + (dy * strength) + 'px,0)';
      });
      el.addEventListener('mouseleave', function () { el.style.transform = ''; });
    });
  }

  /* ---------- 6. pointer-tracked glow on cards ([data-glow]) ---------- */
  function initGlow() {
    if (reduce.matches || window.matchMedia('(hover: none)').matches) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-glow]'), function (card) {
      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
        card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
      });
    });
  }

  /* ---------- 7. parallax images ([data-parallax]) ---------- */
  function initParallax() {
    if (reduce.matches) return;
    var els = document.querySelectorAll('[data-parallax]');
    if (!els.length) return;
    var ticking = false;
    function frame() {
      var vh = window.innerHeight;
      Array.prototype.forEach.call(els, function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var speed = +(el.getAttribute('data-parallax') || 0.12);
        var mid = r.top + r.height / 2 - vh / 2;
        el.style.transform = 'translate3d(0,' + (-mid * speed).toFixed(2) + 'px,0)';
      });
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(frame); }
    }, { passive: true });
    frame();
  }

  /* ---------- 8. counters ([data-count]) ---------- */
  function initCount() {
    var els = document.querySelectorAll('[data-count]');
    if (!els.length) return;
    if (!hasIO || reduce.matches) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        var to = parseFloat(el.getAttribute('data-count'));
        var dec = (el.getAttribute('data-count').split('.')[1] || '').length;
        var pre = el.getAttribute('data-pre') || '';
        var post = el.getAttribute('data-post') || '';
        var t0 = null, dur = 1100;
        function step(ts) {
          if (!t0) t0 = ts;
          var p = Math.min(1, (ts - t0) / dur);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = pre + (to * eased).toFixed(dec) + post;
          if (p < 1) requestAnimationFrame(step);
          else el.textContent = pre + to.toFixed(dec) + post;
        }
        requestAnimationFrame(step);
        io.unobserve(el);
      });
    }, { threshold: 0.5 });
    Array.prototype.forEach.call(els, function (el) { io.observe(el); });
  }

  /* ---------- 9. marquee: duplicate content for a seamless loop ---------- */
  function initMarquee() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-marquee]'), function (track) {
      if (track.dataset.cloned) return;
      track.dataset.cloned = '1';
      var inner = track.firstElementChild;
      if (inner) track.appendChild(inner.cloneNode(true));
    });
  }

  /* ---------- 10. inline video-ish hero: play on visible ---------- */
  function initHeroMedia() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-hero-media]'), function (el) {
      el.classList.add('is-ready');
    });
  }

  function boot() {
    initStagger();
    initSplit();
    initReveal();
    initScrollUI();
    initMagnet();
    initGlow();
    initParallax();
    initCount();
    initMarquee();
    initHeroMedia();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // expose for dynamically-added content
  window.SW_MOTION = { reveal: initReveal, split: initSplit, magnet: initMagnet, glow: initGlow };
})();
