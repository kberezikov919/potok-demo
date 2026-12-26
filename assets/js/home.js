/* ==========================================================================
   home.js – интерактив главной: график в hero, периоды, фильтр интеграций
   ========================================================================== */

(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------------------------------------------------------------------
     Вспомогательные функции
     --------------------------------------------------------------------- */
  function fmt(n) {
    return Math.round(n).toLocaleString('ru-RU');
  }

  /* Плавная кривая через точки (Catmull-Rom → кубические Безье) */
  function smoothPath(pts) {
    if (!pts.length) return '';
    if (pts.length === 1) return 'M' + pts[0][0] + ',' + pts[0][1];
    var d = 'M' + pts[0][0].toFixed(1) + ',' + pts[0][1].toFixed(1);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = pts[i + 2] || p2;
      var c1x = p1[0] + (p2[0] - p0[0]) / 6;
      var c1y = p1[1] + (p2[1] - p0[1]) / 6;
      var c2x = p2[0] - (p3[0] - p1[0]) / 6;
      var c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ' C' + c1x.toFixed(1) + ',' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ',' + c2y.toFixed(1) +
        ' ' + p2[0].toFixed(1) + ',' + p2[1].toFixed(1);
    }
    return d;
  }

  /* Детерминированный ряд с трендом и лёгкими волнами */
  function series(n, start, end, wobble, phase) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1);
      var trend = start + (end - start) * (t * 0.55 + t * t * 0.45);
      var wave = Math.sin(i * 0.82 + phase) * wobble + Math.sin(i * 0.31 + phase * 2.1) * wobble * 0.55;
      out.push(Math.round(trend + wave));
    }
    out[n - 1] = end;
    return out;
  }

  var dayFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
  var weekFmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' });

  function clean(str) {
    return str.replace(/\.$/, '').replace(/\s?(г\.)$/, '');
  }

  function dayLabel(date, short) {
    if (short) return clean(weekFmt.format(date));
    return clean(dayFmt.format(date));
  }

  /* ---------------------------------------------------------------------
     1. Hero: график, KPI и переключатель периода
     --------------------------------------------------------------------- */
  var heroApp = $('.hero-app');
  var heroSvg = heroApp ? $('[data-hero-svg]', heroApp) : null;

  if (heroApp && heroSvg) {
    var chartBox = heroSvg.closest('.chart-box');
    var chartTip = $('[data-hero-tip]', chartBox);
    var VB_W = 560, VB_H = 178;
    var X0 = 42, X1 = 550, Y_TOP = 12, Y_BOT = 148, Y_MAX = 6000;

    var HERO = {
      '7': {
        days: 7,
        caption: '7 дней · по дням',
        labels: [0, 1, 2, 3, 4, 5, 6],
        cur: [4210, 4330, 4270, 4440, 4560, 4730, 4860],
        prev: [3820, 3900, 3860, 4010, 4110, 4250, 4410],
        kpis: { revenue: ['1,84 млн ₽', '+6,2%'], conv: ['3,84%', '+0,3 п.п.'], aov: ['3 210 ₽', '+1,8%'] }
      },
      '30': {
        days: 30,
        caption: '30 дней · по дням',
        labels: [0, 7, 14, 22, 29],
        cur: series(30, 3420, 4860, 95, 0.4),
        prev: series(30, 3080, 4460, 85, 1.6),
        kpis: { revenue: ['7,42 млн ₽', '+12,4%'], conv: ['3,61%', '+0,4 п.п.'], aov: ['3 140 ₽', '+2,1%'] }
      },
      '90': {
        days: 90,
        caption: '90 дней · по дням',
        labels: [0, 22, 45, 67, 89],
        cur: series(90, 2380, 4860, 75, 0.9),
        prev: series(90, 2060, 3940, 65, 2.3),
        kpis: { revenue: ['21,3 млн ₽', '+28,7%'], conv: ['3,28%', '+0,7 п.п.'], aov: ['2 980 ₽', '+3,4%'] }
      }
    };

    var state = { period: '30', data: null, points: [], step: 0, dates: [] };

    function heroY(v) {
      return Y_BOT - (v / Y_MAX) * (Y_BOT - Y_TOP);
    }

    function renderHeroChart() {
      var d = state.data;
      var n = d.cur.length;
      state.step = n > 1 ? (X1 - X0) / (n - 1) : 0;
      var step = state.step;

      var curPts = d.cur.map(function (v, i) { return [X0 + step * i, heroY(v)]; });
      var prevPts = d.prev.map(function (v, i) { return [X0 + step * i, heroY(v)]; });
      state.points = curPts;

      /* Даты: последняя точка – сегодня */
      var today = new Date();
      today.setHours(0, 0, 0, 0);
      state.dates = [];
      for (var k = 0; k < n; k++) {
        var dt = new Date(today);
        dt.setDate(today.getDate() - (n - 1 - k));
        state.dates.push(dt);
      }

      var lineCur = smoothPath(curPts);
      var linePrev = smoothPath(prevPts);
      var area = lineCur + ' L' + X1.toFixed(1) + ',' + Y_BOT + ' L' + X0.toFixed(1) + ',' + Y_BOT + ' Z';

      var s = '';
      s += '<defs><linearGradient id="areaAccent" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#2E4BFF" stop-opacity="0.22"/>' +
        '<stop offset="1" stop-color="#2E4BFF" stop-opacity="0"/></linearGradient></defs>';

      /* Сетка и подписи Y */
      [0, 2000, 4000, 6000].forEach(function (v) {
        var y = heroY(v).toFixed(1);
        s += '<line class="grid-line" x1="' + X0 + '" y1="' + y + '" x2="' + X1 + '" y2="' + y + '"/>';
        var label = v === 0 ? '0' : (v / 1000) + ' тыс.';
        s += '<text x="' + (X0 - 8) + '" y="' + (heroY(v) + 3.2).toFixed(1) + '" text-anchor="end">' + label + '</text>';
      });

      /* Подписи X */
      d.labels.forEach(function (idx, j) {
        var x = X0 + step * idx;
        var anchor = j === 0 ? 'start' : (j === d.labels.length - 1 ? 'end' : 'middle');
        s += '<text x="' + x.toFixed(1) + '" y="168" text-anchor="' + anchor + '">' +
          dayLabel(state.dates[idx], d.days === 7) + '</text>';
      });

      s += '<path class="line-prev" d="' + linePrev + '"/>';
      s += '<path class="area" d="' + area + '"/>';
      s += '<path class="line" d="' + lineCur + '"/>';
      var last = curPts[n - 1];
      s += '<circle class="dot" cx="' + last[0].toFixed(1) + '" cy="' + last[1].toFixed(1) + '" r="4.2"/>';
      s += '<line class="hover-line" x1="0" y1="' + Y_TOP + '" x2="0" y2="' + Y_BOT + '" style="opacity:0"/>';
      s += '<circle class="hover-dot" cx="0" cy="0" r="5" style="opacity:0"/>';

      heroSvg.innerHTML = s;
      heroSvg.setAttribute('aria-label', 'График активных пользователей за ' + d.days + ' дней: рост с ' +
        fmt(d.cur[0]) + ' до ' + fmt(d.cur[n - 1]));
      if (chartTip) chartTip.classList.remove('is-visible');
    }

    function renderHeroKpis() {
      var d = state.data;
      var n = d.cur.length;
      var setKpi = function (key, value, delta) {
        var v = $('[data-kpi="' + key + '"]', heroApp);
        var dl = $('[data-kpi-delta="' + key + '"] span', heroApp);
        if (v) v.textContent = value;
        if (dl) dl.textContent = delta;
      };
      var activeDelta = (d.cur[n - 1] - d.prev[n - 1]) / d.prev[n - 1] * 100;
      setKpi('revenue', d.kpis.revenue[0], d.kpis.revenue[1]);
      setKpi('active', fmt(d.cur[n - 1]), '+' + activeDelta.toFixed(1).replace('.', ',') + '%');
      setKpi('conv', d.kpis.conv[0], d.kpis.conv[1]);
      setKpi('aov', d.kpis.aov[0], d.kpis.aov[1]);
      var cap = $('[data-chart-caption]', heroApp);
      if (cap) cap.textContent = d.caption;
    }

    function setPeriod(period) {
      if (!HERO[period]) return;
      state.period = period;
      state.data = HERO[period];
      $$('[data-period]', heroApp).forEach(function (b) {
        var on = b.getAttribute('data-period') === period;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      renderHeroChart();
      renderHeroKpis();
    }

    $$('[data-period]', heroApp).forEach(function (btn) {
      btn.addEventListener('click', function () {
        setPeriod(btn.getAttribute('data-period'));
      });
    });

    /* Подсказка при наведении / касании */
    function showTip(clientX) {
      if (!state.data || !state.points.length) return;
      var rect = heroSvg.getBoundingClientRect();
      if (!rect.width) return;
      var xInSvg = (clientX - rect.left) / rect.width * VB_W;
      var n = state.points.length;
      var idx = Math.round((xInSvg - X0) / (state.step || 1));
      idx = Math.max(0, Math.min(n - 1, idx));
      var pt = state.points[idx];
      var hoverLine = heroSvg.querySelector('.hover-line');
      var hoverDot = heroSvg.querySelector('.hover-dot');
      if (hoverLine) {
        hoverLine.setAttribute('x1', pt[0].toFixed(1));
        hoverLine.setAttribute('x2', pt[0].toFixed(1));
        hoverLine.style.opacity = '1';
      }
      if (hoverDot) {
        hoverDot.setAttribute('cx', pt[0].toFixed(1));
        hoverDot.setAttribute('cy', pt[1].toFixed(1));
        hoverDot.style.opacity = '1';
      }
      var boxRect = chartBox.getBoundingClientRect();
      var sx = rect.width / VB_W;
      var sy = rect.height / VB_H;
      if (chartTip) {
        var date = state.dates[idx];
        var label = state.data.days === 7
          ? clean(weekFmt.format(date)) + ', ' + clean(dayFmt.format(date))
          : clean(dayFmt.format(date));
        chartTip.innerHTML = '<strong>' + fmt(state.data.cur[idx]) + '</strong><span>' + label + ' · активных</span>';
        chartTip.style.left = (rect.left - boxRect.left + pt[0] * sx) + 'px';
        chartTip.style.top = Math.max(18, rect.top - boxRect.top + pt[1] * sy - 10) + 'px';
        chartTip.classList.add('is-visible');
      }
    }

    function hideTip() {
      if (chartTip) chartTip.classList.remove('is-visible');
      var hoverLine = heroSvg.querySelector('.hover-line');
      var hoverDot = heroSvg.querySelector('.hover-dot');
      if (hoverLine) hoverLine.style.opacity = '0';
      if (hoverDot) hoverDot.style.opacity = '0';
    }

    heroSvg.addEventListener('pointermove', function (e) { showTip(e.clientX); });
    heroSvg.addEventListener('pointerdown', function (e) { showTip(e.clientX); });
    heroSvg.addEventListener('pointerleave', hideTip);
    heroSvg.addEventListener('pointercancel', hideTip);

    setPeriod('30');
  }

  /* ---------------------------------------------------------------------
     2. Интеграции: фильтр по категориям
     --------------------------------------------------------------------- */
  var intSection = $('[data-integrations]');
  if (intSection) {
    var chips = $$('[data-int-filter]', intSection);
    var items = $$('.int-item', intSection);

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var val = chip.getAttribute('data-int-filter');
        chips.forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', String(on));
        });
        var shown = 0;
        items.forEach(function (item) {
          var match = val === 'all' || item.getAttribute('data-cat') === val;
          item.hidden = !match;
          item.classList.remove('is-entering');
          if (match) {
            void item.offsetWidth;
            item.style.animationDelay = (shown * 24) + 'ms';
            item.classList.add('is-entering');
            shown++;
          }
        });
      });
    });
  }
})();
