
/* Restaurant demo behaviour: nav, reveal, split text, lightbox, menu filter,
   reservation form, opening-status, counters, smooth anchors. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  /* ---------- mobile nav ---------- */
  var burger = $('.burger'), panel = $('.mnav');
  if (burger && panel) {
    var close = $('.mnav__close', panel);
    function openNav() { panel.classList.add('is-open'); panel.setAttribute('aria-hidden', 'false');
      burger.setAttribute('aria-expanded', 'true'); document.body.classList.add('is-locked'); }
    function shutNav() { panel.classList.remove('is-open'); panel.setAttribute('aria-hidden', 'true');
      burger.setAttribute('aria-expanded', 'false'); document.body.classList.remove('is-locked'); }
    burger.addEventListener('click', openNav);
    if (close) close.addEventListener('click', shutNav);
    $$('.mnav nav a', panel).forEach(function (a) { a.addEventListener('click', shutNav); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shutNav(); });
  }

  /* ---------- header state ----------
     The bar only gains a shadow. It used to slide away on scroll-down, but on a
     trackpad the direction flips many times a second, so the logo and wordmark
     appeared to flicker. A fixed bar cannot flicker. */
  var header = $('.site-header'), stuck = false;
  if (header) {
    var tick = false;
    window.addEventListener('scroll', function () {
      if (tick) return; tick = true;
      requestAnimationFrame(function () {
        var next = window.scrollY > 10;
        if (next !== stuck) { header.classList.toggle('is-stuck', next); stuck = next; }
        tick = false;
      });
    }, { passive: true });
  }

  /* ---------- progress ---------- */
  var prog = $('[data-progress]');
  if (prog) {
    window.addEventListener('scroll', function () {
      var h = document.documentElement.scrollHeight - innerHeight;
      prog.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')';
    }, { passive: true });
  }

  /* ---------- split text ---------- */
  function split(el) {
    if (el.hasAttribute('data-split-done')) return;
    el.setAttribute('data-split-done', '');
    var tokens = [];
    (function walk(node, accent) {
      Array.prototype.forEach.call(node.childNodes, function (c) {
        if (c.nodeType === 3) {
          c.nodeValue.split(/\s+/).forEach(function (w) {
            if (!w) return;
            if (/^[.,;:!?)\]’”—%]+$/.test(w) && tokens.length) { tokens[tokens.length - 1].w += w; return; }
            tokens.push({ w: w, a: accent });
          });
        } else if (c.nodeType === 1 && c.tagName !== 'BR') {
          walk(c, accent || /^(EM|I|B|STRONG)$/.test(c.tagName) || c.classList.contains('accent'));
        } else if (c.nodeType === 1 && c.tagName === 'BR') {
          tokens.push({ br: true });
        }
      });
    })(el, false);
    el.textContent = '';
    el.setAttribute('aria-label', tokens.map(function (t) { return t.br ? ' ' : t.w; }).join(' '));
    var n = 0;
    tokens.forEach(function (t) {
      if (t.br) { el.appendChild(document.createElement('br')); return; }
      var mask = document.createElement('span');
      mask.className = 'st-mask';
      var inner = document.createElement('span');
      inner.className = 'st-in' + (t.a ? ' st-accent' : '');
      inner.style.setProperty('--st-i', n++);
      inner.textContent = t.w;
      mask.appendChild(inner);
      el.appendChild(mask);
    });
  }
  $$('[data-split]').forEach(function (el) { if (!reduce.matches) split(el); });

  /* ---------- reveal ---------- */
  var reveals = $$('[data-reveal],.reveal,[data-split]');
  if (!('IntersectionObserver' in window) || reduce.matches) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    reveals.forEach(function (el) { io.observe(el); });
  }
  $$('[data-stagger]').forEach(function (root) {
    var step = +(root.getAttribute('data-stagger') || 70);
    Array.prototype.forEach.call(root.children, function (k, i) { k.style.setProperty('--d', (i * step) + 'ms'); });
  });

  /* ---------- counters ---------- */
  $$('[data-count]').forEach(function (el) {
    if (!('IntersectionObserver' in window) || reduce.matches) return;
    var o = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var to = parseFloat(el.getAttribute('data-count')), dec = (el.getAttribute('data-count').split('.')[1] || '').length;
        var pre = el.getAttribute('data-pre') || '', post = el.getAttribute('data-post') || '';
        var t0 = null;
        function step(ts) {
          if (!t0) t0 = ts;
          var p = Math.min(1, (ts - t0) / 1200), e2 = 1 - Math.pow(1 - p, 3);
          el.textContent = pre + (to * e2).toFixed(dec) + post;
          if (p < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step); o.unobserve(el);
      });
    }, { threshold: .5 });
    o.observe(el);
  });

  /* ---------- lightbox ---------- */
  var triggers = $$('[data-lightbox]');
  if (triggers.length) {
    var box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Image viewer');
    box.innerHTML = '<button class="lightbox__close" aria-label="Close">&times;</button><img alt=""><p class="lightbox__cap"></p>';
    document.body.appendChild(box);
    var img = $('img', box), cap = $('.lightbox__cap', box);
    function shut() { box.classList.remove('is-open'); document.body.classList.remove('is-locked'); }
    triggers.forEach(function (t) {
      t.addEventListener('click', function (e) {
        e.preventDefault();
        img.src = t.getAttribute('data-lightbox');
        img.alt = t.getAttribute('data-cap') || '';
        cap.textContent = t.getAttribute('data-cap') || '';
        box.classList.add('is-open'); document.body.classList.add('is-locked');
        $('.lightbox__close', box).focus();
      });
    });
    $('.lightbox__close', box).addEventListener('click', shut);
    box.addEventListener('click', function (e) { if (e.target === box) shut(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  }

  /* ---------- menu filter ---------- */
  $$('[data-menu-filter]').forEach(function (root) {
    var btns = $$('[data-cat]', root), items = $$('[data-dish]', document);
    function apply(k) {
      btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-cat') === k)); });
      items.forEach(function (it) {
        var show = k === 'all' || it.getAttribute('data-dish') === k;
        it.hidden = !show;
      });
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { apply(b.getAttribute('data-cat')); }); });
    if (btns.length) apply('all');
  });

  /* ---------- reservation / contact form ---------- */
  $$('form[data-demo-form]').forEach(function (form) {
    var note = form.querySelector('[data-form-note]');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      $$('[required]', form).forEach(function (f) {
        var field = f.closest('.field'), err = field && field.querySelector('.field__err');
        var bad = !String(f.value || '').trim() || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.value));
        if (field) field.classList.toggle('field--error', bad);
        if (err) err.textContent = bad ? 'Please fill this in correctly.' : '';
        if (bad) ok = false;
      });
      if (!ok) { if (note) { note.textContent = 'Please check the highlighted fields.'; note.className = 'form-note is-error'; } return; }
      if (note) {
        note.innerHTML = '<strong>Thanks — this is a demo.</strong> The form is live and validated, but no reservation has been sent. On a real site this would reach the restaurant inbox immediately.';
        note.className = 'form-note is-ok';
      }
      form.reset();
    });
  });

  /* ---------- opening status ---------- */
  $$('[data-open-status]').forEach(function (el) {
    var open = +el.getAttribute('data-open') || 17, close = +el.getAttribute('data-close') || 23;
    var h = new Date().getHours();
    var isOpen = h >= open && h < close;
    el.textContent = isOpen ? 'Open now' : 'Closed now';
    el.classList.add(isOpen ? 'is-open' : 'is-closed');
  });

  /* ---------- year ---------- */
  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
  /* ---------- horizontal strip hint ---------- */
  $$('.strip__row').forEach(function (row) {
    var hint = row.parentElement.querySelector('.strip__hint');
    if (!hint) return;
    function sync() {
      hint.classList.toggle('is-hidden', row.scrollLeft > 24);
    }
    row.addEventListener('scroll', sync, { passive: true });
    if (row.scrollWidth <= row.clientWidth + 8) hint.hidden = true;
    sync();
  });

})();
