/* ==========================================================================
   ui-kit.js – интерактив страницы UI-кита: копирование цветов, сегменты,
   ползунок и тост «скопировано»
   ========================================================================== */

(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------------------------------------------------------------------
     1. Тост
     --------------------------------------------------------------------- */
  var toast = $('.uk-toast');
  var toastText = toast ? $('[data-uk-toast-text]', toast) : null;
  var toastTimer = 0;

  function showToast(text) {
    if (!toast) return;
    if (toastText) toastText.textContent = text;
    toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 1800);
  }

  /* ---------------------------------------------------------------------
     2. Копирование HEX-кодов из палитры
     --------------------------------------------------------------------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); } catch (e) { /* демо: копирование не критично */ }
    document.body.removeChild(area);
  }

  $$('[data-copy]').forEach(function (el) {
    el.addEventListener('click', function () {
      var value = el.getAttribute('data-copy');
      var name = el.getAttribute('data-copy-name') || value;
      copyText(value).then(function () {
        showToast('Скопировано: ' + name + ' ' + value);
      });
    });
  });

  /* ---------------------------------------------------------------------
     3. Демо-сегменты (переключатель)
     --------------------------------------------------------------------- */
  $$('[data-uk-seg]').forEach(function (group) {
    var btns = $$('button', group);
    var out = group.parentNode ? $('[data-uk-seg-out]', group.parentNode) : null;
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        btns.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        if (out) out.innerHTML = btn.getAttribute('data-out') || '';
      });
    });
  });

  /* ---------------------------------------------------------------------
     4. Демо-ползунок объёма
     --------------------------------------------------------------------- */
  $$('[data-uk-range]').forEach(function (range) {
    var wrap = range.closest('.uk-range-demo') || range.parentNode;
    var out = $('[data-uk-range-out]', wrap);
    var note = $('[data-uk-range-note]', wrap);

    function render() {
      var v = Number(range.value);
      var max = Number(range.max) || 100;
      range.style.setProperty('--fill', (v / max * 100).toFixed(1) + '%');
      if (out) out.textContent = v.toLocaleString('ru-RU');
      if (note) {
        var text, tone;
        if (v <= 100) { text = 'до 100 тысяч – подойдёт «Старт»'; tone = 'Старт'; }
        else if (v <= 1000) { text = 'до 1 млн – подойдёт «Команда»'; tone = 'Команда'; }
        else { text = 'больше 1 млн – подойдёт «Бизнес»'; tone = 'Бизнес'; }
        note.innerHTML = 'Объём: <strong>' + v.toLocaleString('ru-RU') + ' тыс.</strong> событий в месяц – ' + text + '.';
        range.setAttribute('aria-valuetext', v.toLocaleString('ru-RU') + ' тысяч событий в месяц, тариф ' + tone);
      }
    }

    range.addEventListener('input', render);
    render();
  });
})();
