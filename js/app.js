/* ==========================================================================
   ServeWeb — shared store + UI engine (vanilla JS, no dependencies)
   Works on any static host. Cart data is kept in localStorage per site.
   All checkout / reservation flows are front-end demonstrations only.
   ========================================================================== */
(function () {
  'use strict';

  var SITE = (window.SITE_CONFIG && window.SITE_CONFIG.slug) || 'demo';
  var CURRENCY = (window.SITE_CONFIG && window.SITE_CONFIG.currency) || '$';
  var TAX_RATE = (window.SITE_CONFIG && typeof window.SITE_CONFIG.taxRate === 'number') ? window.SITE_CONFIG.taxRate : 0;
  var STORE_KEY = SITE + ':cart:v1';

  /* ---------------- utils ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function money(n) {
    var v = (Math.round(n * 100) / 100).toFixed(2);
    return CURRENCY + v.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------------- header / mobile nav ---------------- */
  function initHeader() {
    var header = $('.site-header');
    if (header) {
      var onScroll = function () { header.classList.toggle('is-stuck', window.scrollY > 8); };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    var burger = $('.burger');
    var panel = $('.mobile-nav');
    if (!burger || !panel) return;
    var closeBtn = $('.mobile-nav__close', panel);
    function open() {
      panel.classList.add('is-open');
      panel.setAttribute('aria-hidden', 'false');
      burger.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
      /* hide the floating WhatsApp/email buttons while the menu is open */
      document.body.classList.add('is-menu-open');
      var fabs = document.querySelectorAll('.wa-fab, .mail-fab');
      Array.prototype.forEach.call(fabs, function (b) { b.setAttribute('tabindex', '-1'); });
      var first = panel.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    }
    function close(restoreFocus) {
      panel.classList.remove('is-open');
      panel.setAttribute('aria-hidden', 'true');
      burger.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
      document.body.classList.remove('is-menu-open');
      var fabs = document.querySelectorAll('.wa-fab, .mail-fab');
      Array.prototype.forEach.call(fabs, function (b) { b.removeAttribute('tabindex'); });
      if (restoreFocus !== false) burger.focus({ preventScroll: true });
    }
    burger.addEventListener('click', function () {
      if (panel.classList.contains('is-open')) close(); else open();
    });
    if (closeBtn) closeBtn.addEventListener('click', close);
    $$('a', panel).forEach(function (a) {
      a.addEventListener('click', function () { close(); });
    });
    document.addEventListener('keydown', function (e) {
      if (!panel.classList.contains('is-open')) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      var focusable = $$('a[href],button:not([disabled])', panel);
      if (!focusable.length) return;
      var first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900 && panel.classList.contains('is-open')) close(false);
    });
  }

  /* ---------------- reveal on scroll ---------------- */
  function initReveal() {
    var els = $$('.reveal');
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ---------------- lightbox ---------------- */
  function initLightbox() {
    var links = $$('[data-lightbox]');
    if (!links.length) return;
    var box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Image viewer');
    box.innerHTML = '<button class="lightbox__close" aria-label="Close image viewer">&times;</button>' +
      '<img alt=""><p class="lightbox__cap"></p>';
    document.body.appendChild(box);
    var img = $('img', box), cap = $('.lightbox__cap', box);
    function close() { box.classList.remove('is-open'); document.body.style.overflow = ''; }
    links.forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        img.src = a.getAttribute('data-lightbox');
        img.alt = a.getAttribute('data-alt') || '';
        cap.textContent = a.getAttribute('data-alt') || '';
        box.classList.add('is-open');
        document.body.style.overflow = 'hidden';
        $('.lightbox__close', box).focus();
      });
    });
    box.addEventListener('click', function (e) { if (e.target === box || e.target.classList.contains('lightbox__close')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('is-open')) close(); });
  }

  /* ---------------- cart ---------------- */
  var Cart = {
    items: [],
    kind: 'cart',
    load: function () {
      try {
        var raw = localStorage.getItem(STORE_KEY);
        this.items = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(this.items)) this.items = [];
      } catch (e) { this.items = []; }
      return this.items;
    },
    save: function () {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(this.items)); } catch (e) {}
    },
    add: function (item) {
      var key = item.id + '|' + (item.options || '');
      var found = null;
      for (var i = 0; i < this.items.length; i++) {
        if (this.items[i].key === key) { found = this.items[i]; break; }
      }
      if (found) { found.qty += item.qty || 1; }
      else {
        this.items.push({
          key: key, id: item.id, name: item.name, price: item.price,
          options: item.options || '', image: item.image || '', qty: item.qty || 1
        });
      }
      this.save(); this.render();
    },
    setQty: function (key, qty) {
      for (var i = 0; i < this.items.length; i++) {
        if (this.items[i].key === key) {
          this.items[i].qty = Math.max(1, Math.min(99, qty));
          break;
        }
      }
      this.save(); this.render();
    },
    remove: function (key) {
      this.items = this.items.filter(function (it) { return it.key !== key; });
      this.save(); this.render();
    },
    clear: function () { this.items = []; this.save(); this.render(); },
    count: function () { return this.items.reduce(function (s, i) { return s + i.qty; }, 0); },
    subtotal: function () { return this.items.reduce(function (s, i) { return s + i.price * i.qty; }, 0); },
    tax: function () { return this.subtotal() * TAX_RATE; },
    total: function () { return this.subtotal() + this.tax(); },
    render: function () {
      var countEl = $('#cartCount');
      if (countEl) countEl.textContent = this.count();
      var fab = $('#cartFab');
      if (fab) fab.hidden = this.count() === 0 && !$('#cart') ? true : false;
      var list = $('#cartItems');
      if (!list) return;
      if (!this.items.length) {
        list.innerHTML = '<div class="cart__empty">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M6 6h15l-1.6 8.4a2 2 0 0 1-2 1.6H9.2a2 2 0 0 1-2-1.6L5.4 4H3"/><circle cx="9.5" cy="20" r="1.4"/><circle cx="17.5" cy="20" r="1.4"/></svg>' +
          'Your cart is empty.<br>Add something from the menu to get started.</div>';
      } else {
        list.innerHTML = this.items.map(function (it) {
          return '<div class="cart-item" data-key="' + esc(it.key) + '">' +
            (it.image ? '<img class="cart-item__img" src="' + esc(it.image) + '" alt="" loading="lazy" width="64" height="64">' : '') +
            '<div><p class="cart-item__name">' + esc(it.name) + '</p>' +
            (it.options ? '<p class="cart-item__meta">' + esc(it.options) + '</p>' : '') +
            '<div class="qty"><button type="button" data-act="dec" aria-label="Decrease quantity of ' + esc(it.name) + '">&minus;</button>' +
            '<span aria-live="polite">' + it.qty + '</span>' +
            '<button type="button" data-act="inc" aria-label="Increase quantity of ' + esc(it.name) + '">+</button></div></div>' +
            '<div class="cart-item__end"><span class="cart-item__price">' + money(it.price * it.qty) + '</span>' +
            '<button type="button" class="cart-item__rm" data-act="rm">Remove</button></div></div>';
        }).join('');
      }
      var sub = money(this.subtotal()), tax = money(this.tax()), tot = money(this.total());
      if ($('#cartSubtotal')) $('#cartSubtotal').textContent = sub;
      if ($('#cartTax')) $('#cartTax').textContent = tax;
      if ($('#cartTotal')) $('#cartTotal').textContent = tot;
      var taxRow = $('#cartTaxRow'); if (taxRow) taxRow.hidden = TAX_RATE === 0;
      this.syncCheckout();
    },
    syncCheckout: function () {
      if (!$('#coItems')) return;
      if (!this.items.length) {
        $('#coItems').innerHTML = '<p class="note">No items in your cart yet. <a href="#menu" style="color:var(--accent);text-decoration:underline">Browse the menu</a> to add dishes.</p>';
      } else {
        $('#coItems').innerHTML = this.items.map(function (it) {
          return '<div><span>' + it.qty + ' &times; ' + esc(it.name) + (it.options ? ' <em style="color:var(--ink-mute);font-style:normal">(' + esc(it.options) + ')</em>' : '') + '</span><span>' + money(it.price * it.qty) + '</span></div>';
        }).join('');
      }
      if ($('#coSubtotal')) $('#coSubtotal').textContent = money(this.subtotal());
      if ($('#coTax')) $('#coTax').textContent = money(this.tax());
      if ($('#coTotal')) $('#coTotal').textContent = money(this.total());
      var tr = $('#coTaxRow'); if (tr) tr.hidden = TAX_RATE === 0;
      var place = $('#placeOrder');
      if (place) place.disabled = this.count() === 0;
    }
  };

  function initCart() {
    Cart.load();
    var overlay = $('#cartOverlay'), drawer = $('#cart');
    function openCart() {
      if (!drawer) return;
      drawer.classList.add('is-open');
      if (overlay) overlay.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      var c = $('.cart__close', drawer); if (c) c.focus({ preventScroll: true });
    }
    function closeCart() {
      if (!drawer) return;
      drawer.classList.remove('is-open');
      if (overlay) overlay.classList.remove('is-open');
      document.body.style.overflow = '';
    }
    ['#cartFab', '#openCart'].forEach(function (s) { var el = $(s); if (el) el.addEventListener('click', openCart); });
    ['#cartClose', '#cartOverlay', '#cartBack'].forEach(function (s) { var el = $(s); if (el) el.addEventListener('click', closeCart); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer && drawer.classList.contains('is-open')) closeCart();
    });

    // add-to-cart buttons from data-add JSON
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-add]');
      if (btn) {
        var d;
        try { d = JSON.parse(btn.getAttribute('data-add')); } catch (err) { d = null; }
        if (!d) return;
        btn.disabled = true;
        var label = btn.innerHTML;
        Cart.add(d);
        btn.innerHTML = 'Added &check;';
        setTimeout(function () { btn.innerHTML = label; btn.disabled = false; }, 1200);
        var fab = $('#cartFab');
        if (fab) { fab.hidden = false; fab.animate ? fab.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 320 }) : null; }
        return;
      }
      var item = e.target.closest('.cart-item');
      if (!item) return;
      var act = e.target.closest('[data-act]');
      if (!act) return;
      var key = item.getAttribute('data-key'), cur = null;
      Cart.items.forEach(function (i) { if (i.key === key) cur = i; });
      if (!cur) return;
      if (act.getAttribute('data-act') === 'inc') Cart.setQty(key, cur.qty + 1);
      if (act.getAttribute('data-act') === 'dec') Cart.setQty(key, cur.qty - 1);
      if (act.getAttribute('data-act') === 'rm') Cart.remove(key);
    });

    // clear cart
    var clearBtn = $('#clearCart');
    if (clearBtn) clearBtn.addEventListener('click', function () { Cart.clear(); });

    Cart.render();
  }

  /* ---------------- menu category filtering ---------------- */
  function initMenuFilters() {
    var btns = $$('button[data-cat]');
    var dishes = $$('[data-category], .demo-card[data-cat]');
    if (!btns.length || !dishes.length) return;
    var catOf = function (el) {
      return el.getAttribute('data-category') || el.getAttribute('data-cat');
    };
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        var cat = b.getAttribute('data-cat');
        dishes.forEach(function (d) {
          var show = cat === 'all' || catOf(d) === cat;
          d.style.display = show ? '' : 'none';
        });
        var empty = $('#menuEmpty');
        if (empty) {
          var visible = dishes.filter(function (d) { return d.style.display !== 'none'; }).length;
          empty.hidden = visible > 0;
        }
      });
    });
  }

  /* ---------------- product options (size / crust / toppings) ---------------- */
  function initOptions() {
    var cards = $$('[data-options]');
    if (!cards.length) return;
    cards.forEach(function (card) {
      var data;
      try { data = JSON.parse(card.getAttribute('data-options')); } catch (e) { return; }
      var groups = $$('.opt-group', card);
      var priceEl = $('[data-price]', card);
      var addBtn = $('[data-add]', card);
      var name = card.getAttribute('data-name');
      var imgEl = $('img', card);
      function recalc() {
        var price = data.base, opts = [];
        groups.forEach(function (g) {
          var checked = g.querySelector('input:checked');
          if (checked) {
            price += parseFloat(checked.getAttribute('data-price') || 0);
            if (checked.value && checked.value !== 'Standard') opts.push(checked.value);
          }
        });
        if (priceEl) priceEl.textContent = money(price);
        if (addBtn) {
          addBtn.setAttribute('data-add', JSON.stringify({
            id: data.id, name: name, price: Math.round(price * 100) / 100,
            options: opts.join(', '), image: imgEl ? imgEl.getAttribute('src') : '', qty: 1
          }));
        }
      }
      groups.forEach(function (g) {
        $$('input', g).forEach(function (i) { i.addEventListener('change', recalc); });
      });
      recalc();
    });
  }

  /* ---------------- generic form validation + demo submit ---------------- */
  function validateField(field) {
    var input = field.querySelector('input,select,textarea');
    if (!input) return true;
    var v = (input.value || '').trim();
    var ok = true;
    if (input.hasAttribute('required') && !v) ok = false;
    if (ok && input.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) ok = false;
    if (ok && input.type === 'tel' && v && !/^(?:03[0-9]{9}|\+923[0-9]{9})$/.test(v.replace(/[\s-]/g, ''))) ok = false;
    if (ok && input.pattern && v && !(new RegExp('^(?:' + input.pattern + ')$')).test(v)) ok = false;
    if (ok && input.type === 'number' && v) {
      var n = parseFloat(v);
      if (input.min !== '' && n < parseFloat(input.min)) ok = false;
      if (input.max !== '' && n > parseFloat(input.max)) ok = false;
    }
    field.classList.toggle('field--error', !ok);
    input.setAttribute('aria-invalid', ok ? 'false' : 'true');
    return ok;
  }
  function initForms() {
    $$('form[data-demo-form]').forEach(function (form) {
      // use our own inline validation instead of the browser's native bubbles
      form.noValidate = true;
      var fields = $$('.field', form);
      fields.forEach(function (f) {
        var input = f.querySelector('input,select,textarea');
        if (input) input.addEventListener('blur', function () { validateField(f); });
        if (input) input.addEventListener('input', function () { if (f.classList.contains('field--error')) validateField(f); });
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var valid = true, firstBad = null;
        fields.forEach(function (f) { if (!validateField(f)) { valid = false; if (!firstBad) firstBad = f; } });
        var okBox = form.querySelector('[data-success]');
        var errBox = form.querySelector('[data-error]');
        if (!valid) {
          if (errBox) { errBox.classList.add('is-visible'); errBox.querySelector('span').textContent = form.getAttribute('data-error-msg') || 'Please check the highlighted fields and try again.'; }
          if (firstBad) { var i = firstBad.querySelector('input,select,textarea'); if (i) i.focus(); }
          if (okBox) okBox.classList.remove('is-visible');
          return;
        }
        if (errBox) errBox.classList.remove('is-visible');
        var btn = form.querySelector('[type="submit"]');
        var original = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = 'Sending…'; }
        var endpoint = form.getAttribute('action');
        var finish = function () {
          if (btn) { btn.disabled = false; btn.innerHTML = original; }
          if (okBox) {
            var msg = okBox.querySelector('span');
            if (msg) msg.textContent = form.getAttribute('data-success-msg') || msg.textContent;
            okBox.classList.add('is-visible');
            okBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          form.reset();
          fields.forEach(function (f) { f.classList.remove('field--error'); });
        };
        // Optional real endpoint (e.g. Formspree). If none is configured we never
        // claim a message was sent — we show a clear local demonstration notice.
        var isDemo = !endpoint || endpoint.charAt(0) === '#' || /DEMO|YOUR_FORM/i.test(endpoint);
        // For a real form service we let the browser submit natively: FormSubmit needs a
        // normal POST (and shows its one-time confirmation page), which fetch() cannot do.
        if (!isDemo && /formsubmit\.co/i.test(endpoint)) {
          if (btn) { btn.disabled = true; btn.innerHTML = 'Sending\u2026'; }
          if (okBox) {
            var msg = okBox.querySelector('span');
            if (msg) msg.textContent = form.getAttribute('data-success-msg') || 'Sending\u2026';
            okBox.classList.add('is-visible');
            okBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          form.submit();
          return;
        }
        if (!isDemo) {
          var fd = new FormData(form);
          fetch(endpoint, { method: 'POST', body: fd, headers: { Accept: 'application/json' } })
            .then(function (r) { if (!r.ok) throw new Error('bad'); return r; })
            .then(finish)
            .catch(function () {
              if (btn) { btn.disabled = false; btn.innerHTML = original; }
              if (errBox) { errBox.classList.add('is-visible'); errBox.querySelector('span').textContent = 'We could not reach the form service. Please call us instead.'; }
            });
        } else {
          setTimeout(finish, 750);
        }
      });
    });
  }

  /* ---------------- Gmail compose (works without a mail app) ---------------- */
  function openGmail(okBox, form, subject, body) {
    var TO_EMAIL = (window.SITE_CONFIG || {}).contactEmail || 'ServeWeb.site.je@gmail.com';
    var gmail = 'https://mail.google.com/mail/?view=cm&fs=1&tf=1'
      + '&to=' + encodeURIComponent(TO_EMAIL)
      + '&su=' + encodeURIComponent(subject)
      + '&body=' + encodeURIComponent(body);
    // Gmail links need a normal browser tab; a popup window works in every browser
    // noopener makes window.open return null even on success, so we cannot
    // use the return value to detect a blocked popup. Always offer the link.
    window.open(gmail, '_blank', 'noopener');

    if (okBox) {
      var msg = okBox.querySelector('span');
      if (msg) {
        msg.innerHTML = 'Gmail should now be open in a new tab with your enquiry already written — '
          + 'sign in if asked, check the message, then press send. '
          + '<a href="' + gmail + '" target="_blank" rel="noopener">No new tab? Open Gmail here</a>.';
      }
      okBox.classList.add('is-visible');
      okBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  /* ---------------- checkout flow ---------------- */
  function initCheckout() {
    var form = $('#checkoutForm');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!Cart.count()) { alert('Your cart is empty. Add a dish from the menu first.'); return; }
      var fields = $$('.field', form), valid = true, bad = null;
      fields.forEach(function (f) { if (!validateField(f)) { valid = false; if (!bad) bad = f; } });
      var err = $('#coError');
      if (!valid) {
        if (err) { err.classList.add('is-visible'); err.querySelector('span').textContent = 'Please complete the highlighted fields.'; }
        if (bad) { var i = bad.querySelector('input,select,textarea'); if (i) i.focus(); }
        return;
      }
      if (err) err.classList.remove('is-visible');
      var ref = 'DEMO-' + uid().toUpperCase().slice(0, 8);
      var total = money(Cart.total());
      var items = Cart.items.map(function (i) { return i.qty + ' × ' + i.name; }).join(', ');
      $('#checkoutFormWrap').hidden = true;
      var done = $('#checkoutDone');
      done.hidden = false;
      if ($('#orderRef')) $('#orderRef').textContent = ref;
      if ($('#orderTotal')) $('#orderTotal').textContent = total;
      if ($('#orderItems')) $('#orderItems').textContent = items;
      $('#checkoutSummaryWrap') && ($('#checkoutSummaryWrap').hidden = true);
      done.scrollIntoView({ behavior: 'smooth', block: 'center' });
      Cart.clear();
    });
    var again = $('#newOrder');
    if (again) again.addEventListener('click', function () {
      $('#checkoutFormWrap').hidden = false;
      $('#checkoutDone').hidden = true;
      $('#checkoutSummaryWrap') && ($('#checkoutSummaryWrap').hidden = false);
      form.reset();
    });
  }

  /* ---------------- demo design chooser (demos page) ---------------- */
  var CHOOSER_SELECTS = ['sf-demo', 'selectedDemo'];   // homepage form + contact form

  function applyDemoChoice(name) {
    var matched = false;
    CHOOSER_SELECTS.forEach(function (id) {
      var sel = document.getElementById(id);
      if (!sel) return;
      Array.prototype.forEach.call(sel.options, function (o) {
        if (o.value === name) { o.selected = true; matched = true; }
      });
      if (!matched && name) {
        var o = document.createElement('option');
        o.value = name; o.textContent = name; o.selected = true;
        sel.appendChild(o);
        matched = true;
      }
    });
    var note = document.getElementById('demoChosen');
    if (note) {
      var span = note.querySelector('span');
      if (span) span.textContent = '\u201C' + name + '\u201D is selected in the form below \u2014 change it if you like.';
      note.hidden = false;
    }
    return matched;
  }

  /* pre-select from a ?demo= / ?industry= link (e.g. "build mine like this" on the portfolio) */
  function applyQueryChoice() {
    try {
      var params = new URLSearchParams(window.location.search);
      var q = params.get('demo') || params.get('industry');
      if (!q) return;
      var sel = document.getElementById('cf-demo');
      var ind = document.getElementById('cf-industry');
      var MAP = {
        cleaning: 'cleaning', 'services-cleaning': 'cleaning',
        detailing: 'detailing', 'services-detailing': 'detailing',
        roofing: 'roofing', 'services-roofing': 'roofing',
        plumbing: 'plumbing', 'services-plumbing': 'plumbing',
        'auto-repair': 'auto-repair', 'services-auto-repair': 'auto-repair'
      };
      var key = MAP[q] || q;
      if (sel) {
        Array.prototype.forEach.call(sel.options, function (o) { if (o.value === key) o.selected = true; });
      }
      var IND = {
        cleaning: 'Cleaning company', detailing: 'Car detailing / valeting',
        roofing: 'Roofing contractor', plumbing: 'Plumber / heating engineer',
        'auto-repair': 'Auto repair workshop', restaurant: 'Restaurant / café / takeaway'
      };
      if (ind && IND[key]) {
        Array.prototype.forEach.call(ind.options, function (o) { if (o.textContent === IND[key]) o.selected = true; });
      }
    } catch (err) {}
  }

  function initDemoChoose() {
    applyQueryChoice();
    $$('[data-choose-demo]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var name = btn.getAttribute('data-choose-demo');
        try { sessionStorage.setItem('serveweb:demo', name); } catch (err) {}

        // already on a page that has the inquiry form? scroll to it smoothly
        var here = document.getElementById('start-project') || document.getElementById('contact');
        if (here) {
          applyDemoChoice(name);
          here.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
        // otherwise go to the homepage inquiry form
        var root = (window.SITE_CONFIG && window.SITE_CONFIG.root) || './';
        window.location.href = root + '#start-project';
      });
    });

    // restore a choice made on the demos page (any page with either select)
    var saved = null;
    try { saved = sessionStorage.getItem('serveweb:demo'); } catch (err) {}
    if (saved) applyDemoChoice(saved);
  }

  /* ---------------- boot ---------------- */
  function boot() {
    initHeader();
    initReveal();
    initLightbox();
    initCart();
    initMenuFilters();
    initOptions();
    initForms();
    initCheckout();
    initDemoChoose();
    var y = $('#year'); if (y) y.textContent = new Date().getFullYear();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.SWCart = Cart;
  window.SWMoney = money;
})();
