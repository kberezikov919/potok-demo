/* ==========================================================================
   product.js – интерактив продуктовых страниц «Потока»:
   1) конструктор воронки (сегменты устройств)
   2) атрибуция (3 модели)
   3) конструктор алерта (сегмент, метрика, условие, порог → превью)
   4) шаблоны дашбордов (переключатель + SVG-превью)
   Все цифры вымышлены – это демо-концепт.
   ========================================================================== */

(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function fmtInt(n) {
    return Math.round(n).toLocaleString('ru-RU');
  }

  function fmtOne(n) {
    return Number(n).toFixed(1).replace('.', ',');
  }

  function replay(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth; /* перезапуск CSS-анимации */
    el.classList.add(cls);
  }

  function press(group, activeBtn) {
    $$('button', group).forEach(function (b) {
      var on = b === activeBtn;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  /* ---------------------------------------------------------------------
     1. Конструктор воронки: переключение сегмента устройств
     --------------------------------------------------------------------- */
  var BUILDER = {
    all: {
      visit: 41280, signup: 9860, trial: 4210, plan: 1380, paid: 1012,
      note: 'Все устройства: <strong>2,45%</strong> из визита в оплату'
    },
    mobile: {
      visit: 24900, signup: 5120, trial: 1890, plan: 470, paid: 310,
      note: 'Мобайл: <strong>1,25%</strong> из визита в оплату – почти в 3,5 раза ниже десктопа'
    },
    desktop: {
      visit: 16380, signup: 4740, trial: 2320, plan: 910, paid: 702,
      note: 'Десктоп: <strong>4,29%</strong> из визита в оплату'
    }
  };

  var builder = $('[data-builder]');
  if (builder) {
    var bSeg = $('[data-builder-seg]', builder);
    var bNote = $('[data-builder-note]', builder);
    var bCounts = $$('[data-builder-count]', builder);

    if (bSeg) {
      bSeg.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-builder-value]');
        if (!btn || !bSeg.contains(btn)) return;
        var key = btn.getAttribute('data-builder-value');
        var data = BUILDER[key];
        if (!data) return;

        press(bSeg, btn);
        bCounts.forEach(function (el) {
          var k = el.getAttribute('data-builder-count');
          el.textContent = fmtInt(data[k]);
          if (!reduced) replay(el, 'is-flash');
        });
        if (bNote) bNote.innerHTML = data.note;
      });
    }
  }

  /* ---------------------------------------------------------------------
     2. Атрибуция: три модели – три распределения выручки
     --------------------------------------------------------------------- */
  var ATTR = {
    total: 1200000,
    colors: { direct: '#2E4BFF', seo: '#0E9A8A', vk: '#7B61FF', email: '#DF9B22' },
    names: { direct: 'Яндекс Директ', seo: 'SEO и контент', vk: 'VK Реклама', email: 'Email и рассылки' },
    models: {
      first: {
        note: 'Первый клик: вся выручка – каналу, который привёл пользователя',
        shares: { direct: 48, seo: 28, vk: 14, email: 10 }
      },
      last: {
        note: 'Последний клик: выручка – последнему касанию перед оплатой',
        shares: { direct: 31, vk: 27, seo: 22, email: 20 }
      },
      linear: {
        note: 'Линейная: касания делят выручку поровну',
        shares: { direct: 39, seo: 24, vk: 21, email: 16 }
      }
    }
  };

  var attr = $('[data-attr]');
  if (attr) {
    var attrSeg = $('[data-attr-seg]', attr);
    var attrRows = $('[data-attr-rows]', attr);
    var attrNote = $('[data-attr-note]', attr);

    var renderAttr = function (key, animate) {
      var model = ATTR.models[key];
      if (!model || !attrRows) return;

      var order = Object.keys(model.shares).sort(function (a, b) {
        return model.shares[b] - model.shares[a];
      });
      var top = model.shares[order[0]];

      attrRows.innerHTML = order.map(function (k) {
        var share = model.shares[k];
        var thousands = Math.round(ATTR.total * share / 100 / 1000);
        var width = (share / top * 100).toFixed(1);
        return '<div class="attr-row">' +
          '<span class="attr-row__name">' + ATTR.names[k] + '</span>' +
          '<div class="attr-bar"><span style="width:' + width + '%;background:' + ATTR.colors[k] + '">' + share + '%</span></div>' +
          '<span class="attr-row__res">' + fmtInt(thousands) + ' тыс. ₽</span>' +
        '</div>';
      }).join('');

      if (attrNote) attrNote.textContent = model.note;
      if (animate && !reduced) replay(attrRows, 'is-entering');
    };

    if (attrSeg) {
      attrSeg.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-attr-model]');
        if (!btn || !attrSeg.contains(btn)) return;
        press(attrSeg, btn);
        renderAttr(btn.getAttribute('data-attr-model'), true);
      });
    }

    var activeModel = $('[data-attr-model].is-active', attr);
    if (activeModel) renderAttr(activeModel.getAttribute('data-attr-model'), false);
  }

  /* ---------------------------------------------------------------------
     3. Конструктор алерта: сегмент + метрика + условие + порог
     --------------------------------------------------------------------- */
  var ALERT = {
    metrics: {
      conv: {
        name: 'Конверсия в оплату',
        short: 'Конверсия',
        range: { min: 1, max: 8, step: 0.1, value: 3 },
        series: {
          all: [3.9, 3.8, 4.0, 3.7, 3.6, 3.8, 3.5, 3.3, 3.4, 3.2, 2.9, 2.7, 2.6, 2.4],
          'new': [5.1, 4.9, 5.2, 4.8, 4.6, 4.7, 4.5, 4.2, 4.1, 3.9, 3.6, 3.4, 3.2, 3.1],
          paying: [8.2, 8.4, 8.1, 8.3, 8.5, 8.2, 8.0, 7.9, 7.8, 7.6, 7.5, 7.4, 7.2, 7.1]
        }
      },
      revenue: {
        name: 'Выручка за день',
        short: 'Выручка',
        range: { min: 50, max: 600, step: 10, value: 230 },
        series: {
          all: [412, 398, 431, 387, 369, 402, 355, 338, 341, 322, 296, 271, 258, 241],
          'new': [96, 92, 101, 90, 88, 94, 85, 82, 79, 76, 68, 63, 60, 57],
          paying: [316, 306, 330, 297, 281, 308, 270, 256, 262, 246, 228, 208, 198, 184]
        }
      },
      visits: {
        name: 'Визиты за день',
        short: 'Визиты',
        range: { min: 200, max: 1500, step: 10, value: 700 },
        series: {
          all: [1380, 1310, 1420, 1290, 1250, 1340, 1190, 1140, 1160, 1100, 1010, 940, 890, 840],
          'new': [920, 880, 950, 860, 840, 900, 800, 770, 780, 740, 680, 630, 600, 560],
          paying: [460, 430, 470, 430, 410, 440, 390, 370, 380, 360, 330, 310, 290, 280]
        }
      }
    },
    segNames: { all: 'Все', 'new': 'Новые', paying: 'Платящие' }
  };

  /* Короткая запись значения для графика и ползунка */
  function alertVal(metric, v) {
    if (metric === 'conv') return fmtOne(v) + '%';
    if (metric === 'revenue') return fmtInt(v) + ' тыс. ₽';
    return fmtInt(v) + ' виз.';
  }

  /* Полная запись значения для сообщения */
  function alertFull(metric, v) {
    if (metric === 'conv') return fmtOne(v) + '%';
    if (metric === 'revenue') return fmtInt(v) + ' тыс. ₽';
    return fmtInt(v) + ' визитов';
  }

  function alertDiff(metric, last, thr) {
    var d = last - thr;
    var sign = d > 0 ? '+' : '−';
    var a = Math.abs(d);
    if (metric === 'conv') return sign + fmtOne(a) + ' п.п.';
    if (metric === 'revenue') return sign + fmtInt(a) + ' тыс. ₽';
    return sign + fmtInt(a) + ' визитов';
  }

  /* Сглаженная линия по точкам (кардинальный сплайн) */
  function smoothPath(pts) {
    if (!pts.length) return '';
    var d = 'M' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = pts[i + 2] || p2;
      var c1x = p1.x + (p2.x - p0.x) / 6;
      var c1y = p1.y + (p2.y - p0.y) / 6;
      var c2x = p2.x - (p3.x - p1.x) / 6;
      var c2y = p2.y - (p3.y - p1.y) / 6;
      d += ' C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ', ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ', ' + p2.x.toFixed(1) + ' ' + p2.y.toFixed(1);
    }
    return d;
  }

  var alertRoot = $('[data-alert-builder]');
  if (alertRoot) {
    var aRange = $('[data-alert-threshold]', alertRoot);
    var aThrOut = $('[data-alert-threshold-out]', alertRoot);
    var aSeg = $('[data-alert-seg]', alertRoot);
    var aMetric = $('[data-alert-metric]', alertRoot);
    var aDir = $('[data-alert-dir]', alertRoot);
    var aSvg = $('[data-alert-svg]', alertRoot);
    var aLive = $('[data-alert-live]', alertRoot);
    var aMsg = $('[data-alert-msg]', alertRoot);
    var aIcon = $('[data-alert-icon]', alertRoot);
    var aTitle = $('[data-alert-title]', alertRoot);
    var aText = $('[data-alert-text]', alertRoot);

    var aState = {
      metric: (aMetric && $('button.is-active', aMetric) ? $('button.is-active', aMetric).getAttribute('data-alert-metric-value') : 'conv'),
      seg: (aSeg && $('button.is-active', aSeg) ? $('button.is-active', aSeg).getAttribute('data-alert-seg-value') : 'all'),
      dir: (aDir && $('button.is-active', aDir) ? $('button.is-active', aDir).getAttribute('data-alert-dir-value') : 'below'),
      thr: aRange ? Number(aRange.value) : 3
    };

    /* Диапазон и шаг ползунка зависят от метрики: при смене – порог по умолчанию */
    var syncAlertRange = function (resetValue) {
      var r = ALERT.metrics[aState.metric].range;
      if (!aRange) return;
      aRange.min = String(r.min);
      aRange.max = String(r.max);
      aRange.step = String(r.step);
      if (resetValue) {
        aRange.value = String(r.value);
        aState.thr = r.value;
      }
      var pct = (aState.thr - r.min) / (r.max - r.min) * 100;
      aRange.style.setProperty('--fill', Math.max(0, Math.min(100, pct)).toFixed(1) + '%');
    };

    var drawAlertChart = function (data, isAlert) {
      if (!aSvg) return;
      var metric = aState.metric;
      var xs = 10, xe = 350, yt = 12, yb = 104;
      var all = data.concat([aState.thr]);
      var lo = Math.min.apply(null, all);
      var hi = Math.max.apply(null, all);
      var pad = (hi - lo) * 0.14 || 1;
      lo -= pad;
      hi += pad;

      var yOf = function (v) { return yt + (hi - v) / (hi - lo) * (yb - yt); };
      var pts = data.map(function (v, i) {
        return { x: xs + i * (xe - xs) / (data.length - 1), y: yOf(v) };
      });
      var last = data[data.length - 1];
      var ty = yOf(aState.thr);
      var ly = pts[pts.length - 1].y;
      var midY = (yt + yb) / 2;
      var thrLabelY = ty < yt + 16 ? ty + 12 : ty - 5;
      var valLabelY = ly < yt + 18 ? ly + 15 : ly - 8;

      var svg = '';
      svg += '<line class="ac-grid" x1="' + xs + '" y1="' + yt + '" x2="' + xe + '" y2="' + yt + '"/>';
      svg += '<line class="ac-grid" x1="' + xs + '" y1="' + midY + '" x2="' + xe + '" y2="' + midY + '"/>';
      svg += '<line class="ac-grid" x1="' + xs + '" y1="' + yb + '" x2="' + xe + '" y2="' + yb + '"/>';
      svg += '<line class="ac-threshold" x1="' + xs + '" y1="' + ty.toFixed(1) + '" x2="' + xe + '" y2="' + ty.toFixed(1) + '"/>';
      svg += '<text class="ac-label" x="' + xs + '" y="' + thrLabelY.toFixed(1) + '">порог ' + alertVal(metric, aState.thr) + '</text>';
      svg += '<path class="ac-line' + (isAlert ? ' ac-line--danger' : '') + '" d="' + smoothPath(pts) + '"/>';
      svg += '<circle class="ac-dot' + (isAlert ? '' : ' ac-dot--ok') + '" cx="' + xe + '" cy="' + ly.toFixed(1) + '" r="3.6"/>';
      svg += '<text class="ac-value' + (isAlert ? ' ac-value--danger' : '') + '" x="' + xe + '" y="' + valLabelY.toFixed(1) + '" text-anchor="end">' + alertVal(metric, last) + '</text>';
      svg += '<text class="ac-label" x="' + xs + '" y="122">–13 дней</text>';
      svg += '<text class="ac-label" x="' + xe + '" y="122" text-anchor="end">сегодня</text>';

      aSvg.innerHTML = svg;
    };

    var renderAlert = function () {
      var metric = ALERT.metrics[aState.metric];
      var data = metric.series[aState.seg];
      var last = data[data.length - 1];
      var isAlert = aState.dir === 'below' ? last < aState.thr : last > aState.thr;
      var segName = ALERT.segNames[aState.seg];

      if (aThrOut) aThrOut.textContent = alertVal(aState.metric, aState.thr);
      if (aLive) aLive.textContent = metric.short + ' · ' + segName;

      drawAlertChart(data, isAlert);
      if (aSvg) {
        aSvg.setAttribute('aria-label', 'График: ' + metric.name + ', сегмент «' + segName + '», последние 14 дней. Сейчас ' +
          alertFull(aState.metric, last) + ', порог ' + alertFull(aState.metric, aState.thr) + '.');
      }

      if (aMsg) aMsg.classList.toggle('alert-msg--good', !isAlert);
      if (aIcon) aIcon.textContent = isAlert ? '!' : '✓';
      if (aTitle) {
        aTitle.textContent = isAlert
          ? metric.name + ' – ' + (aState.dir === 'below' ? 'ниже порога' : 'выше порога')
          : 'Пока всё спокойно';
      }
      if (aText) {
        aText.textContent = isAlert
          ? 'Сейчас ' + alertFull(aState.metric, last) + ' при пороге ' + alertFull(aState.metric, aState.thr) +
            ' – это ' + alertDiff(aState.metric, last, aState.thr) + '. Сегмент «' + segName +
            '», последние 14 дней. Алерт ушёл бы в Telegram и почту.'
          : metric.name + ' сейчас ' + alertFull(aState.metric, last) + ', порог – ' + alertFull(aState.metric, aState.thr) +
            ': условие «' + (aState.dir === 'below' ? 'ниже порога' : 'выше порога') + '» пока не выполнено. Сегмент «' + segName + '».';
      }
    };

    if (aSeg) {
      aSeg.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-alert-seg-value]');
        if (!btn || !aSeg.contains(btn)) return;
        aState.seg = btn.getAttribute('data-alert-seg-value');
        press(aSeg, btn);
        renderAlert();
      });
    }

    if (aMetric) {
      aMetric.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-alert-metric-value]');
        if (!btn || !aMetric.contains(btn)) return;
        aState.metric = btn.getAttribute('data-alert-metric-value');
        press(aMetric, btn);
        syncAlertRange(true);
        renderAlert();
      });
    }

    if (aDir) {
      aDir.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-alert-dir-value]');
        if (!btn || !aDir.contains(btn)) return;
        aState.dir = btn.getAttribute('data-alert-dir-value');
        press(aDir, btn);
        renderAlert();
      });
    }

    if (aRange) {
      aRange.addEventListener('input', function () {
        var r = ALERT.metrics[aState.metric].range;
        aState.thr = Number(aRange.value);
        aRange.style.setProperty('--fill', Math.max(0, Math.min(100, (aState.thr - r.min) / (r.max - r.min) * 100)).toFixed(1) + '%');
        renderAlert();
      });
    }

    syncAlertRange(false);
    renderAlert();
  }

  /* ---------------------------------------------------------------------
     4. Шаблоны дашбордов: переключатель и SVG-превью
     --------------------------------------------------------------------- */
  var TPL = {
    ceo: {
      note: 'Шаблон «Руководителю»: <strong>6 виджетов</strong> – выручка и план, динамика по дням, топ-каналы, средний чек. Обновление каждые 15 минут, рассылка по понедельникам в 9:00.',
      svg: '<svg viewBox="0 0 180 70" aria-hidden="true">' +
        '<rect x="0" y="0" width="46" height="6" rx="3" fill="#EDF0FF"/>' +
        '<rect x="130" y="0" width="50" height="6" rx="3" fill="#EEF1F5"/>' +
        '<path d="M0 62 C20 56 34 58 52 48 S88 44 106 36 S140 26 176 14 L176 66 L0 66 Z" fill="#E1E7FF"/>' +
        '<path d="M0 62 C20 56 34 58 52 48 S88 44 106 36 S140 26 176 14" fill="none" stroke="#2E4BFF" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="176" cy="14" r="3" fill="#2E4BFF" stroke="#fff" stroke-width="1.5"/>' +
      '</svg>'
    },
    marketing: {
      note: 'Шаблон «Маркетологу»: <strong>7 виджетов</strong> – расходы и ROMI по каналам, CAC и LTV, атрибуция, лучшие креативы. Подходит для еженедельной сверки с агентством.',
      svg: '<svg viewBox="0 0 180 70" aria-hidden="true">' +
        '<rect x="0" y="0" width="54" height="6" rx="3" fill="#EDF0FF"/>' +
        '<line x1="0" y1="65" x2="180" y2="65" stroke="#E3E7ED" stroke-width="1"/>' +
        '<rect x="4" y="42" width="20" height="22" rx="3" fill="#DDE3FF"/>' +
        '<rect x="34" y="34" width="20" height="30" rx="3" fill="#DDE3FF"/>' +
        '<rect x="64" y="38" width="20" height="26" rx="3" fill="#DDE3FF"/>' +
        '<rect x="94" y="24" width="20" height="40" rx="3" fill="#B9C4FF"/>' +
        '<rect x="124" y="28" width="20" height="36" rx="3" fill="#2E4BFF"/>' +
        '<rect x="154" y="12" width="20" height="52" rx="3" fill="#0B0F17"/>' +
      '</svg>'
    },
    product: {
      note: 'Шаблон «Продукту»: <strong>7 виджетов</strong> – воронка, когорты, активность по функциям и ошибки оплаты. Удобно открывать на планёрке два раза в неделю.',
      svg: '<svg viewBox="0 0 180 70" aria-hidden="true">' +
        '<rect x="0" y="0" width="48" height="6" rx="3" fill="#EDF0FF"/>' +
        '<rect x="10" y="13" width="160" height="8" rx="3" fill="#2E4BFF"/>' +
        '<rect x="28" y="25" width="124" height="8" rx="3" fill="#2E4BFF" fill-opacity=".78"/>' +
        '<rect x="43" y="37" width="94" height="8" rx="3" fill="#2E4BFF" fill-opacity=".6"/>' +
        '<rect x="57" y="49" width="66" height="8" rx="3" fill="#F0715A"/>' +
        '<rect x="71" y="61" width="38" height="8" rx="3" fill="#0E9F6E"/>' +
      '</svg>'
    }
  };

  var tplRoot = $('[data-templates]');
  if (tplRoot) {
    var tplNote = $('[data-template-note]');
    var tplBtns = $$('[data-template]', tplRoot);

    tplBtns.forEach(function (btn) {
      var prev = $('[data-template-prev]', btn);
      var key = btn.getAttribute('data-template');
      if (prev && TPL[key]) prev.innerHTML = TPL[key].svg;

      btn.addEventListener('click', function () {
        if (btn.getAttribute('aria-pressed') === 'true') return;
        tplBtns.forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('template-card--active', on);
          b.setAttribute('aria-pressed', String(on));
        });
        var activeKey = btn.getAttribute('data-template');
        if (tplNote && TPL[activeKey]) {
          tplNote.innerHTML = '<span>' + TPL[activeKey].note + '</span>';
          if (!reduced) replay(tplNote, 'is-entering');
        }
        if (prev && !reduced) replay(prev, 'is-flash');
      });
    });
  }
})();
