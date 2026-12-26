/* ==========================================================================
   site.js – общее поведение всех страниц «Потока»:
   шапка, меню, табы, калькулятор, формы (демо), появление при скролле
   ========================================================================== */

(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------------------------------------------------------------------
     1. Шапка: тень/граница при скролле
     --------------------------------------------------------------------- */
  var header = $('.site-header');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------------------------------------------------------------------
     2. Выпадающее меню «Продукт» и мобильное меню
     --------------------------------------------------------------------- */
  var drop = $('.has-dropdown');
  var dropBtn = drop ? $('.nav__drop-btn', drop) : null;
  var menu = $('#site-menu');
  var burger = $('.burger');
  var mobileMq = window.matchMedia('(max-width: 960px)');

  function setDrop(open) {
    if (!drop || !dropBtn) return;
    drop.classList.toggle('is-open', open);
    dropBtn.setAttribute('aria-expanded', String(open));
  }

  function setMenu(open) {
    if (!menu || !burger) return;
    menu.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    document.body.classList.toggle('menu-open', open);
    if (open) setDrop(false);
  }

  if (dropBtn) {
    dropBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setDrop(!drop.classList.contains('is-open'));
    });
  }

  document.addEventListener('click', function (e) {
    if (drop && drop.classList.contains('is-open') && !drop.contains(e.target)) setDrop(false);
    if (menu && menu.classList.contains('is-open') && !menu.contains(e.target) && burger && !burger.contains(e.target)) {
      setMenu(false);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (menu && menu.classList.contains('is-open')) {
      setMenu(false);
      if (burger) burger.focus();
    } else if (drop && drop.classList.contains('is-open')) {
      setDrop(false);
      if (dropBtn) dropBtn.focus();
    }
  });

  if (burger) {
    burger.addEventListener('click', function () {
      setMenu(!menu.classList.contains('is-open'));
    });
  }

  if (menu) {
    menu.addEventListener('click', function (e) {
      var link = e.target.closest('a');
      if (link && mobileMq.matches) setMenu(false);
    });
  }

  var onMqChange = function () {
    if (!mobileMq.matches) {
      setMenu(false);
      setDrop(false);
    }
  };
  if (mobileMq.addEventListener) mobileMq.addEventListener('change', onMqChange);
  else if (mobileMq.addListener) mobileMq.addListener(onMqChange);

  /* ---------------------------------------------------------------------
     3. Универсальные табы: [data-tabs] + [role="tab"] + панели по id
     --------------------------------------------------------------------- */
  function initTabs(root) {
    var tabs = $$('[role="tab"]', root);
    if (!tabs.length) return;

    function activate(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) {
          panel.hidden = !on;
          if (on) {
            panel.classList.remove('is-entering');
            void panel.offsetWidth; /* перезапуск анимации */
            panel.classList.add('is-entering');
          }
        }
      });
      if (focus) tab.focus();
      root.dispatchEvent(new CustomEvent('tabchange', {
        detail: { tab: tab, panel: document.getElementById(tab.getAttribute('aria-controls')) },
        bubbles: true
      }));
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { activate(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          activate(next, true);
        }
      });
    });
  }
  $$('[data-tabs]').forEach(initTabs);

  /* ---------------------------------------------------------------------
     4. Калькулятор тарифов (главная и страница тарифов)
     --------------------------------------------------------------------- */
  var VOLUMES = [50000, 100000, 200000, 300000, 500000, 750000, 1000000, 1500000, 2000000, 3000000, 5000000, 7500000, 10000000];
  var PLANS = {
    start: { name: 'Старт', price: 4900, included: 100000, overage: 690, step: 100000 },
    team: { name: 'Команда', price: 14900, included: 1000000, overage: 450, step: 100000 },
    business: { name: 'Бизнес', price: 39900, included: 5000000, overage: 1900, step: 1000000 }
  };
  var ANNUAL_FACTOR = 0.8;

  function fmt(n) {
    return Math.round(n).toLocaleString('ru-RU');
  }

  function recommendedFor(volume) {
    if (volume <= 100000) return 'start';
    if (volume <= 1000000) return 'team';
    return 'business';
  }

  function initCalc(root) {
    var range = $('[data-calc-range]', root);
    if (!range) return;
    var billingBtns = $$('[data-billing]', root);
    var cards = $$('[data-plan]', root);
    var volumeOut = $('[data-calc-volume]', root);
    var hint = $('[data-calc-hint]', root);
    var state = { index: Number(range.value) || 3, billing: 'monthly' };

    function planCalc(key) {
      var p = PLANS[key];
      var volume = VOLUMES[state.index];
      var factor = state.billing === 'annual' ? ANNUAL_FACTOR : 1;
      var base = Math.round(p.price * factor);
      var overCount = Math.max(0, volume - p.included);
      var overCost = overCount ? Math.ceil(overCount / p.step) * p.overage : 0;
      return {
        plan: p, key: key, base: base, overCount: overCount, overCost: overCost, total: base + overCost,
        isRecommended: recommendedFor(volume) === key, volume: volume
      };
    }

    function render() {
      var volume = VOLUMES[state.index];
      var annual = state.billing === 'annual';
      range.style.setProperty('--fill', (state.index / (VOLUMES.length - 1) * 100).toFixed(1) + '%');
      range.setAttribute('aria-valuetext', fmt(volume) + ' событий в месяц');
      if (volumeOut) volumeOut.textContent = fmt(volume);

      cards.forEach(function (card) {
        var key = card.getAttribute('data-plan');
        var c = planCalc(key);
        var amount = $('[data-plan-price]', card);
        var note = $('[data-plan-note]', card);
        if (amount) amount.textContent = fmt(c.base);
        if (note) {
          if (c.overCost > 0) {
            note.textContent = '+ ' + fmt(c.overCost) + ' ₽ за превышение объёма';
          } else if (annual) {
            note.textContent = 'Выгода ' + fmt(c.plan.price - c.base) + ' ₽/мес к помесячной оплате';
          } else {
            note.textContent = 'При оплате за год – ' + fmt(c.plan.price * ANNUAL_FACTOR) + ' ₽/мес';
          }
        }
        card.classList.toggle('is-recommended', c.isRecommended);
        var badge = $('.plan__badge', card);
        if (badge) badge.setAttribute('aria-hidden', c.isRecommended ? 'false' : 'true');
        card.setAttribute('data-current-total', String(c.total));
        card.setAttribute('data-current-base', String(c.base));
      });

      if (hint) {
        var rec = planCalc(recommendedFor(volume));
        var overText = rec.overCost > 0
          ? '. Включено ' + fmt(rec.plan.included) + ' событий, сверх – ' + fmt(rec.overCount) + ' (+' + fmt(rec.overCost) + ' ₽)'
          : '. Включено ' + fmt(rec.plan.included) + ' событий – хватает с запасом';
        hint.innerHTML = fmt(volume) + ' событий в месяц – <strong>тариф «' + rec.plan.name + '»</strong>: ' +
          fmt(rec.total) + ' ₽/мес' + (annual ? ' при оплате за год' : '') + overText + '.';
      }
    }

    range.addEventListener('input', function () {
      state.index = Math.min(VOLUMES.length - 1, Math.max(0, Number(range.value)));
      render();
    });

    billingBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.billing = btn.getAttribute('data-billing');
        billingBtns.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        render();
      });
    });

    cards.forEach(function (card) {
      var cta = $('.plan__cta', card);
      if (!cta) return;
      cta.addEventListener('click', function () {
        var key = card.getAttribute('data-plan');
        var c = planCalc(key);
        if (!c || !PLANS[key]) return;
        var text = 'Тариф «' + c.plan.name + '» · ' + fmt(c.total) + ' ₽/мес' +
          (state.billing === 'annual' ? ' при оплате за год' : '');
        $$('[data-lead-plan]').forEach(function (el) { el.textContent = text; });
        $$('[data-lead-plan-input]').forEach(function (el) { el.value = text; });
      });
    });

    render();
  }
  $$('[data-calc]').forEach(initCalc);

  /* ---------------------------------------------------------------------
     5. Демо-форма заявки: проверка и экран «отправлено» (никуда не уходит)
     --------------------------------------------------------------------- */
  function initLeadForm(form) {
    var success = document.getElementById(form.getAttribute('data-success') || '');
    if (!success) {
      var scope = form.closest('.lead-card') || form.parentNode;
      success = $('[data-lead-success]', scope);
    }
    var submitBtn = $('[type="submit"]', form);
    var consentError = $('.lead-form__consent-error', form);
    var consent = $('input[name="consent"]', form);

    function setError(field, on, message) {
      var wrap = field.closest('.field');
      if (wrap) {
        wrap.classList.toggle('is-error', on);
        var msg = $('.field__error', wrap);
        if (msg && message) msg.textContent = message;
      }
      field.setAttribute('aria-invalid', String(on));
    }

    function validateField(field) {
      var name = field.getAttribute('data-validate');
      var value = (field.value || '').trim();
      if (name === 'name') {
        var ok = value.length >= 2;
        setError(field, !ok, 'Напишите, как к вам обращаться');
        return ok;
      }
      if (name === 'email') {
        var okMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
        setError(field, !okMail, 'Проверьте адрес почты – похоже, в нём опечатка');
        return okMail;
      }
      return true;
    }

    $$('[data-validate]', form).forEach(function (field) {
      field.addEventListener('input', function () {
        if (field.closest('.field') && field.closest('.field').classList.contains('is-error')) validateField(field);
      });
      field.addEventListener('blur', function () {
        if ((field.value || '').trim() !== '') validateField(field);
      });
    });

    if (consent) {
      consent.addEventListener('change', function () {
        if (consent.checked && consentError) consentError.classList.remove('is-visible');
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fields = $$('[data-validate]', form);
      var valid = true;
      var firstBad = null;
      fields.forEach(function (field) {
        var ok = validateField(field);
        if (!ok && !firstBad) firstBad = field;
      });
      if (consent && !consent.checked) {
        valid = false;
        if (consentError) consentError.classList.add('is-visible');
        if (!firstBad) firstBad = consent;
      }
      if (!valid) {
        if (firstBad) firstBad.focus();
        return;
      }

      if (submitBtn) {
        submitBtn.classList.add('is-loading');
        submitBtn.setAttribute('aria-busy', 'true');
      }

      window.setTimeout(function () {
        if (submitBtn) {
          submitBtn.classList.remove('is-loading');
          submitBtn.removeAttribute('aria-busy');
        }
        form.hidden = true;
        success.hidden = false;
        var heading = $('h3, h4', success) || success;
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
        if (success.scrollIntoView) success.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 650);
    });

    var resetBtn = $('[data-lead-reset]', success);
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        form.reset();
        $$('.field', form).forEach(function (f) { f.classList.remove('is-error'); });
        $$('[data-validate]', form).forEach(function (f) { f.removeAttribute('aria-invalid'); });
        if (consentError) consentError.classList.remove('is-visible');
        success.hidden = true;
        form.hidden = false;
        var first = $('[data-validate]', form);
        if (first) first.focus();
      });
    }
  }
  $$('[data-lead-form]').forEach(initLeadForm);

  /* ---------------------------------------------------------------------
     6. Появление блоков при скролле
     --------------------------------------------------------------------- */
  var revealEls = $$('.reveal');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window) || !revealEls.length) {
    revealEls.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var io = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------------------
     7. Текущий год в подвале (если есть [data-year])
     --------------------------------------------------------------------- */
  $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
})();
