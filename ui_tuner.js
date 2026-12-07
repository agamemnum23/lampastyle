/*
 * Lampa UI Tuner v5 — кастомізація інтерфейсу (головна + сторінка фільму)
 * Підключення: Налаштування → Розширення → додати URL цього файлу
 * Відкрити редактор: іконка пензля у верхній панелі АБО Налаштування → Кастомізація інтерфейсу
 */
(function () {
  'use strict';
  if (window.lampa_ui_tuner) return;
  window.lampa_ui_tuner = true;

  var STYLE_ID = 'uit-style';
  var timer = null, idx = -1, layer = 0, pool = [], fetched = false, curData = null;

  // ---------- сховище ----------
  function bool(name, def) {
    var v = Lampa.Storage.get('uit_' + name, def ? 'true' : 'false');
    return v === true || v === 'true';
  }
  function val(name, def) { return Lampa.Storage.get('uit_' + name, def); }
  function num(name, def) {
    var v = parseFloat(val(name, def));
    return isNaN(v) ? def : v;
  }
  function store(name, v) { Lampa.Storage.set('uit_' + name, v); }
  function jget(name) {
    var r = Lampa.Storage.get('uit_' + name, '{}');
    if (typeof r === 'string') { try { r = JSON.parse(r); } catch (e) { r = {}; } }
    return (r && typeof r === 'object') ? r : {};
  }
  function jset(name, o) { Lampa.Storage.set('uit_' + name, JSON.stringify(o)); }

  var CORNERS = {
    'default': 'Як є',
    'tl': 'Лівий верх',
    'tr': 'Правий верх',
    'bl': 'Лівий низ',
    'br': 'Правий низ'
  };
  function cornerCss(sel, pos) {
    if (pos === 'default') return '';
    var h = pos.charAt(0) === 't' ? 'top:0.6em!important;bottom:auto!important;' : 'bottom:0.6em!important;top:auto!important;';
    var w = pos.charAt(1) === 'l' ? 'left:0.6em!important;right:auto!important;' : 'right:0.6em!important;left:auto!important;';
    return sel + '{' + h + w + '}';
  }

  // ---------- елементи сторінки фільму ----------
  function both(n) { return ['.full-start-new__' + n, '.full-start__' + n]; }
  function btnNth(k) {
    return ['.full-start-new__buttons .full-start__button:nth-child(' + k + ')',
            '.full-start__buttons .full-start__button:nth-child(' + k + ')'];
  }
  var EL = [
    { k: 'poster',    l: 'Постер',                     s: both('poster') },
    { k: 'title',     l: 'Назва',                      s: both('title') },
    { k: 'tagline',   l: 'Слоган',                     s: both('tagline') },
    { k: 'rate',      l: 'Рейтинг (TMDB / IMDb)',      s: ['.full-start__rate'] },
    { k: 'pg',        l: 'Віковий ценз (13+)',         s: ['.full-start__pg'] },
    { k: 'status',    l: 'Статус («Випущено»)',        s: ['.full-start__status'] },
    { k: 'details',   l: 'Тривалість і жанри',         s: both('details') },
    { k: 'reactions', l: 'Відгуки / реакції (421, 142…)', s: both('reactions') },
    { k: 'buttons',   l: 'Весь ряд кнопок',            s: both('buttons') },
    { k: 'b1', l: 'Кнопка №1 (перша зліва)', s: btnNth(1) },
    { k: 'b2', l: 'Кнопка №2', s: btnNth(2) },
    { k: 'b3', l: 'Кнопка №3', s: btnNth(3) },
    { k: 'b4', l: 'Кнопка №4', s: btnNth(4) },
    { k: 'b5', l: 'Кнопка №5', s: btnNth(5) },
    { k: 'b6', l: 'Кнопка №6', s: btnNth(6) },
    { k: 'b7', l: 'Кнопка №7', s: btnNth(7) },
    { k: 'bonline',  l: 'Кнопка «Онлайн / Дивитись»', s: ['.full-start__button.view--online'] },
    { k: 'btorrent', l: 'Кнопка «Торенти»',           s: ['.full-start__button.view--torrent'] },
    { k: 'btrailer', l: 'Кнопка «Трейлер»',           s: ['.full-start__button.view--trailer'] },
    { k: 'bbook',    l: 'Кнопка «Закладки / улюблене»', s: ['.full-start__button.button--book'] },
    { k: 'bsub',     l: 'Кнопка «Підписка»',          s: ['.full-start__button.button--subscribe'] },
    { k: 'bopt',     l: 'Кнопка «…» (ще)',            s: ['.full-start__button.button--options'] },
    { k: 'descr',    l: 'Опис фільму («Детально»)',   s: ['.full-descr', '.full-start__descr', '.full-start-new__descr'] }
  ];
  function elLabel(k) {
    for (var i = 0; i < EL.length; i++) if (EL[i].k === k) return EL[i].l;
    return k;
  }

  function fullCss() {
    var hid = jget('hidden'), mv = jget('moves'), css = '';
    EL.forEach(function (e) {
      var sel = e.s.join(',');
      if (hid[e.k]) css += sel + '{display:none!important;}';
      var m = mv[e.k];
      if (m && (m[0] || m[1])) {
        css += sel + '{position:relative!important;left:' + (m[0] || 0) + 'em!important;top:' + (m[1] || 0) + 'em!important;}';
      }
    });
    return css;
  }

  // ---------- CSS hero ----------
  // hero фіксований зверху, рядки постерів (.activity__body) зсуваються вниз.
  // Текст hero — окремий шар над рядками (щоб працювала кнопка «Дивитись»).
  function heroCss() {
    var mode = val('hero_mode', 'off');
    if (mode === 'off') return '';
    var h   = num('hero_height', 38);
    var gap = num('hero_gap', 0);
    var tg  = num('hero_text_gap', 0);       // відступ тексту від рядків
    var ts  = num('hero_title_size', 2.4);   // розмір назви

    var css =
      '.uit-hero{position:fixed;z-index:0;pointer-events:none;overflow:hidden;}' +
      '.uit-hero__bg{position:absolute;top:0;left:0;right:0;bottom:0;background-size:cover;' +
      'background-position:center 20%;opacity:0;transition:opacity .8s;}' +
      '.uit-hero__bg.on{opacity:1;}' +
      '.uit-hero__shade{position:absolute;top:0;left:0;right:0;bottom:0;}' +
      '.uit-herotext{position:fixed;z-index:3;pointer-events:none;}' +
      '.uit-hero__title{font-size:' + ts + 'em;font-weight:700;line-height:1.1;margin-bottom:.3em;}' +
      '.uit-hero__meta{font-size:1.1em;opacity:.75;margin-bottom:.5em;}' +
      '.uit-hero__year,.uit-hero__vote{margin-right:1em;}' +
      '.uit-hero__desc{font-size:1.1em;line-height:1.4;opacity:.9;display:-webkit-box;' +
      '-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;}' +
      '.uit-hero__watch{pointer-events:auto;display:inline-block;margin-top:.8em;padding:.55em 1.8em;' +
      'border-radius:2em;background:#fff;color:#000;font-weight:600;font-size:1.1em;cursor:pointer;transition:transform .15s;}' +
      '.uit-hero__watch.focus,.uit-hero__watch:hover{background:#ffd54a;transform:scale(1.06);}' +
      (bool('hero_desc', true)  ? '' : '.uit-hero__desc{display:none!important;}') +
      (bool('hero_year', true)  ? '' : '.uit-hero__year{display:none!important;}') +
      (bool('hero_vote', true)  ? '' : '.uit-hero__vote{display:none!important;}') +
      ((bool('hero_year', true) || bool('hero_vote', true)) ? '' : '.uit-hero__meta{display:none!important;}') +
      (bool('hero_watch', true) ? '' : '.uit-hero__watch{display:none!important;}');

    var bodyBase = 'position:absolute!important;left:0!important;right:0!important;bottom:0!important;height:auto!important;';

    if (mode === 'frame') {
      var w  = num('hero_width', 100);
      var hx = num('hero_x', 0);
      var hy = num('hero_y', 0);
      var hr = num('hero_radius', 1.2);
      var W = '(' + w + 'vw - 4em)';
      css += '.uit-hero{left:calc(50vw + ' + hx + 'em);width:calc' + W + ';' +
             'margin-left:calc(' + W + ' / -2);top:calc(5.5em + ' + hy + 'em);' +
             'height:' + h + 'vh;border-radius:' + hr + 'em;}' +
             '.uit-hero__shade{background:linear-gradient(to right,rgba(0,0,0,.8),rgba(0,0,0,.05) 65%),' +
             'linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,0) 50%);}' +
             '.uit-herotext{left:calc(50vw + ' + hx + 'em - ' + W + ' / 2 + 2.5em);' +
             'top:calc(5.5em + ' + hy + 'em + ' + h + 'vh - 1.6em - ' + tg + 'em);' +
             'transform:translateY(-100%);max-width:calc(0.46 * ' + W + ');}' +
             'body.uit-frame .activity--active .activity__body{' + bodyBase +
             'top:calc(' + h + 'vh + ' + (hy + gap) + 'em)!important;}';
    } else {
      css += '.uit-hero{top:0;left:0;right:0;bottom:0;}' +
             '.uit-hero__shade{background:linear-gradient(to right,rgba(0,0,0,.75),rgba(0,0,0,.05) 60%),' +
             'linear-gradient(to top,#000 8%,rgba(0,0,0,.35) 50%,rgba(0,0,0,.45));}' +
             '.uit-herotext{left:2.5em;max-width:46%;bottom:calc(52vh + 1em + ' + tg + 'em);}' +
             'body.uit-full .activity--active .activity__body{' + bodyBase +
             'top:calc(48vh - 5em + ' + gap + 'em)!important;}';
    }
    return css;
  }

  function applyCss() {
    var css = '';

    var size = num('card_size', 100);
    if (size !== 100) css += '.items-line .card{font-size:' + size + '%!important;}';

    var cols = Math.round(num('cards_per_row', 0));
    if (cols > 0) css += '.items-line .card{width:calc((100vw - 7vw) / ' + cols + ')!important;}';

    if (bool('title_one_line')) {
      css += '.items-line .card__title,.items-line .card__age{white-space:nowrap!important;' +
             'overflow:hidden!important;text-overflow:ellipsis!important;}';
    }

    var off = num('offset_x', 0);
    if (off) css += '.items-line__body{margin-left:' + off + 'em!important;}';

    var rad = num('radius', -1);
    if (rad >= 0) css += '.card__view,.card__img{border-radius:' + rad + 'em!important;}';

    if (bool('hide_quality')) css += '.card__quality{display:none!important;}';
    if (bool('hide_vote'))    css += '.card__vote{display:none!important;}';
    if (bool('hide_type'))    css += '.card__type{display:none!important;}';
    if (bool('hide_age'))     css += '.card__age{display:none!important;}';
    if (bool('hide_title'))   css += '.card__title,.card__age{display:none!important;}';

    css += cornerCss('.card__quality', val('pos_quality', 'default'));
    css += cornerCss('.card__vote', val('pos_vote', 'default'));
    css += cornerCss('.card__type', val('pos_type', 'default'));

    css += heroCss();
    css += fullCss();

    var el = document.getElementById(STYLE_ID);
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      document.head.appendChild(el);
    }
    el.textContent = css;
    syncMode();
  }

  // rebuild=true — перебудувати hero (зміна режиму)
  function apply(rebuild) {
    applyCss();
    if (rebuild) {
      $('.uit-hero,.uit-herotext').remove();
      restart();
      if (val('hero_mode', 'off') !== 'off') setTimeout(tick, 600);
    }
  }

  // ---------- Hero ----------
  function isMain() {
    try {
      var a = Lampa.Activity.active();
      return !!(a && a.component === 'main');
    } catch (e) { return false; }
  }

  function syncMode() {
    var mode = val('hero_mode', 'off');
    var on = mode !== 'off' && isMain();
    $('body').toggleClass('uit-frame', on && mode === 'frame')
             .toggleClass('uit-full', on && mode === 'full');
    if (!on) $('.uit-hero,.uit-herotext').hide(); else $('.uit-hero,.uit-herotext').show();
    return on;
  }

  function getCardData(node) {
    return node.card_data || $(node).data('card_data') || $(node).data('item') || null;
  }

  function collect() {
    var out = [], seen = {};
    $('.activity--active .card').each(function () {
      var d = getCardData(this);
      if (d && d.backdrop_path && !seen[d.id]) {
        seen[d.id] = 1;
        out.push(d);
      }
    });
    return out.slice(0, 12);
  }

  function loadTrending() {
    if (fetched || !Lampa.TMDB) return;
    fetched = true;
    try {
      var u = Lampa.TMDB.api('trending/all/week?language=' + Lampa.Storage.get('language', 'uk'));
      $.getJSON(u, function (r) {
        pool = (r.results || []).filter(function (d) { return d.backdrop_path; }).slice(0, 12);
        if (pool.length) show(pool[0]);
      });
    } catch (e) {}
  }

  function ensureHero() {
    if (val('hero_mode', 'off') === 'off' || !isMain()) { $('.uit-hero,.uit-herotext').hide(); return null; }
    var host = $('.activity--active');
    if (!host.length) return null;
    var hero = $('.uit-hero'), txt = $('.uit-herotext');
    if (!hero.length || !txt.length || !$.contains(host[0], hero[0])) {
      hero.remove(); txt.remove();
      hero = $('<div class="uit-hero"><div class="uit-hero__bg"></div><div class="uit-hero__bg"></div>' +
               '<div class="uit-hero__shade"></div></div>');
      txt = $('<div class="uit-herotext"><div class="uit-hero__title"></div>' +
              '<div class="uit-hero__meta"><span class="uit-hero__year"></span><span class="uit-hero__vote"></span></div>' +
              '<div class="uit-hero__desc"></div><div class="uit-hero__watch">▶ Дивитись</div></div>');
      host.prepend(txt);
      host.prepend(hero);
    }
    return hero;
  }

  function show(d) {
    if (!d) return;
    syncMode();
    var hero = ensureHero();
    if (!hero) return;
    var path = d.backdrop_path || d.poster_path;
    if (!path) return;

    var url = (Lampa.TMDB && Lampa.TMDB.image) ? Lampa.TMDB.image('t/p/w1280' + path)
                                              : 'https://image.tmdb.org/t/p/w1280' + path;
    var img = new Image();
    img.onload = function () {
      layer = 1 - layer;
      var bgs = hero.find('.uit-hero__bg');
      bgs.eq(layer).css('background-image', 'url(' + url + ')');
      bgs.removeClass('on').eq(layer).addClass('on');

      var txt = $('.uit-herotext');
      var year = (d.release_date || d.first_air_date || '').slice(0, 4);
      var vote = d.vote_average ? parseFloat(d.vote_average).toFixed(1) : '';
      curData = d;
      txt.find('.uit-hero__title').text(d.title || d.name || '');
      txt.find('.uit-hero__year').text(year);
      txt.find('.uit-hero__vote').text(vote ? '★ ' + vote : '');
      txt.find('.uit-hero__desc').text(d.overview || '');
    };
    img.src = url;
  }

  function tick() {
    if (val('hero_mode', 'off') === 'off') { syncMode(); return; }
    if (!syncMode()) return;

    var c = collect();
    if (c.length) pool = c;
    if (!pool.length) { loadTrending(); return; }

    idx = (idx + 1) % pool.length;
    show(pool[idx]);
  }

  function restart() {
    clearInterval(timer);
    timer = null;
    var s = Math.round(num('hero_interval', 5));
    if (val('hero_mode', 'off') === 'off' || !s) return;
    timer = setInterval(tick, s * 1000);
  }

  // кнопка «Дивитись» у hero — відкриває сторінку поточного фільму
  function watchNow() {
    var d = curData;
    if (!d) return;
    try {
      Lampa.Activity.push({
        url: '',
        component: 'full',
        id: d.id,
        method: d.media_type || ((d.name && !d.title) ? 'tv' : 'movie'),
        card: d,
        source: d.source || 'tmdb'
      });
    } catch (e) {}
  }

  // навігація пультом: «вгору» з першого рядка → кнопка hero
  function focusHero() {
    Lampa.Controller.add('uit_hero', {
      toggle: function () {
        var box = $('.uit-herotext');
        Lampa.Controller.collectionSet(box);
        Lampa.Controller.collectionFocus($('.uit-hero__watch')[0], box);
      },
      enter: watchNow,
      left: function () {},
      right: function () {},
      up: function () { Lampa.Controller.toggle('head'); },
      down: function () { Lampa.Controller.toggle('content'); },
      back: function () { Lampa.Controller.toggle('content'); }
    });
    Lampa.Controller.toggle('uit_hero');
  }

  function bindHeroKeys() {
    document.addEventListener('keydown', function (e) {
      if (e.keyCode !== 38) return;
      if (!bool('hero_watch', true) || val('hero_mode', 'off') === 'off' || !isMain()) return;
      var en;
      try { en = Lampa.Controller.enabled().name; } catch (x) { return; }
      if (en !== 'content') return;
      var first = $('.activity--active .items-line').first();
      if (!first.length || !first.find('.focus').length) return;
      if (!$('.uit-hero__watch').is(':visible')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      focusHero();
    }, true);
    $(document).on('click', '.uit-hero__watch', watchNow);
  }

  // =====================================================================
  //  РЕДАКТОР (панель з повзунками)
  // =====================================================================
  var panel = null, rows = [], fi = 0, prevCtrl = 'content', curEl = 'poster';
  var lastT = 0, streak = 0, dragRow = null;

  function r2(v, step) {
    var s = step || 1;
    return parseFloat((Math.round(v / s) * s).toFixed(3));
  }

  function sec(t) { return { t: 'sec', l: t }; }
  function R(k, l, min, max, step, def, fmt) {
    return { t: 'range', k: k, l: l, min: min, max: max, step: step, fmt: fmt,
      get: function () { return num(k, def); },
      set: function (v) { store(k, v); } };
  }
  function T(k, l, def) {
    return { t: 'toggle', k: k, l: l,
      get: function () { return bool(k, def); },
      set: function (v) { store(k, v); } };
  }
  function C(k, l, opts, def) {
    return { t: 'choice', k: k, l: l, opts: opts,
      get: function () { return String(val(k, def)); },
      set: function (v) { store(k, v); } };
  }
  function em(v) { return v + ' em'; }
  function pct(v) { return v + ' %'; }

  function moveSet(i, v) {
    var m = jget('moves'), a = m[curEl] || [0, 0];
    a[i] = v; m[curEl] = a; jset('moves', m);
  }

  function cfgRows() {
    return [
      T('panel_left', 'Панель ліворуч (щоб бачити правий бік)', false),

      sec('Головна · Hero-банер'),
      C('hero_mode', 'Режим hero', { off: 'Вимкнено', frame: 'Горизонтальна рамка', full: 'На весь екран' }, 'off'),
      R('hero_interval', 'Зміна фільму', 0, 20, 1, 5, function (v) { return v ? v + ' с' : 'не міняти'; }),
      R('hero_height', 'Висота рамки', 20, 70, 1, 38, pct),
      R('hero_width', 'Ширина рамки', 40, 100, 1, 100, pct),
      R('hero_x', 'Зсув рамки ← →', -12, 12, 0.5, 0, em),
      R('hero_y', 'Зсув рамки ↑ ↓', -5, 10, 0.5, 0, em),
      R('hero_radius', 'Закруглення рамки', 0, 4, 0.2, 1.2, em),
      R('hero_gap', 'Відступ рядків від hero', -6, 10, 0.5, 0, em),
      R('hero_title_size', 'Розмір назви фільму', 1.2, 5, 0.1, 2.4, em),
      R('hero_text_gap', 'Відступ тексту від рядків ↑ ↓', -6, 20, 0.5, 0, em),
      T('hero_year', 'Показувати рік', true),
      T('hero_vote', 'Показувати рейтинг', true),
      T('hero_desc', 'Показувати опис', true),
      T('hero_watch', 'Кнопка «Дивитись»', true),

      sec('Головна · Картки'),
      R('card_size', 'Розмір постерів', 40, 150, 5, 100, pct),
      R('cards_per_row', 'Карток у ряд', 0, 10, 1, 0, function (v) { return v ? String(v) : 'Як є'; }),
      T('title_one_line', 'Назва й рік в один рядок', false),
      R('offset_x', 'Зсув рядків ← →', -5, 8, 0.5, 0, em),
      R('radius', 'Закруглення постерів', -1, 3, 0.25, -1, function (v) { return v < 0 ? 'Як є' : em(v); }),
      T('hide_quality', 'Сховати мітки якості', false),
      T('hide_vote', 'Сховати рейтинг на постері', false),
      T('hide_type', 'Сховати тип (фільм/серіал)', false),
      T('hide_title', 'Сховати підписи під постером', false),
      C('pos_quality', 'Позиція мітки якості', CORNERS, 'default'),
      C('pos_vote', 'Позиція рейтингу', CORNERS, 'default'),
      C('pos_type', 'Позиція типу', CORNERS, 'default'),

      sec('Сторінка фільму (відкрийте фільм, потім цю панель)'),
      { t: 'pick', l: 'Елемент', get: function () { return elLabel(curEl); }, act: pickEl, cycle: cycleEl },
      { t: 'toggle', l: 'Показувати цей елемент',
        get: function () { return !jget('hidden')[curEl]; },
        set: function (v) {
          var h = jget('hidden');
          if (v) delete h[curEl]; else h[curEl] = 1;
          jset('hidden', h);
        } },
      { t: 'range', l: 'Зсув ← вліво / вправо →', min: -40, max: 40, step: 0.5, fmt: em,
        get: function () { return (jget('moves')[curEl] || [0, 0])[0] || 0; },
        set: function (v) { moveSet(0, v); } },
      { t: 'range', l: 'Зсув ↑ вгору / вниз ↓', min: -40, max: 40, step: 0.5, fmt: em,
        get: function () { return (jget('moves')[curEl] || [0, 0])[1] || 0; },
        set: function (v) { moveSet(1, v); } },
      { t: 'btn', l: 'Скинути цей елемент', act: function () {
          var h = jget('hidden'), m = jget('moves');
          delete h[curEl]; delete m[curEl];
          jset('hidden', h); jset('moves', m);
          applyCss(); paintAll();
        } },
      { t: 'btn', l: 'Скинути всі елементи сторінки фільму', act: function () {
          jset('hidden', {}); jset('moves', {});
          applyCss(); paintAll();
        } }
    ];
  }

  function paint(r) {
    if (!r.el || r.t === 'sec') return;
    var v = r.get ? r.get() : null, txt = '';
    if (r.t === 'range') {
      txt = r.fmt ? r.fmt(v) : String(v);
      var p = (v - r.min) / (r.max - r.min) * 100;
      p = Math.max(0, Math.min(100, p));
      r.el.find('.uit-bar i').css('width', p + '%');
      r.el.find('.uit-bar b').css('left', p + '%');
    } else if (r.t === 'toggle') {
      txt = v ? 'Увімк.' : 'Вимк.';
    } else if (r.t === 'choice') {
      txt = '‹ ' + (r.opts[v] || v) + ' ›';
    } else if (r.t === 'pick') {
      txt = '‹ ' + v + ' ›';
    } else if (r.t === 'btn') {
      txt = '';
    }
    r.el.find('.uit-row__v').text(txt);
  }
  function paintAll() { rows.forEach(paint); }

  function changed(r) {
    if (r.k === 'hero_mode') apply(true);
    else if (r.k === 'hero_interval') { restart(); applyCss(); }
    else applyCss();
    if (r.k === 'panel_left' && panel) panel.toggleClass('uit-panel--left', bool('panel_left', false));
    paintAll();
  }

  function accel() {
    var n = Date.now();
    streak = (n - lastT < 180) ? Math.min(streak + 1, 40) : 0;
    lastT = n;
    return streak > 24 ? 8 : streak > 12 ? 4 : streak > 4 ? 2 : 1;
  }

  function adjust(dir) {
    var r = rows[fi];
    if (!r) return;
    if (r.t === 'range') {
      var v = r.get() + dir * r.step * accel();
      v = Math.max(r.min, Math.min(r.max, r2(v, r.step)));
      r.set(v);
      changed(r);
    } else if (r.t === 'toggle') {
      r.set(dir > 0);
      changed(r);
    } else if (r.t === 'choice') {
      cycleChoice(r, dir);
    } else if (r.t === 'pick' && r.cycle) {
      r.cycle(dir);
    }
  }

  function cycleChoice(r, dir) {
    var keys = Object.keys(r.opts), i = keys.indexOf(r.get());
    i = (i + dir + keys.length) % keys.length;
    r.set(keys[i]);
    changed(r);
  }

  function cycleEl(dir) {
    var i = 0;
    for (var j = 0; j < EL.length; j++) if (EL[j].k === curEl) i = j;
    i = (i + dir + EL.length) % EL.length;
    curEl = EL[i].k;
    paintAll();
  }

  function pickEl() {
    Lampa.Select.show({
      title: 'Елемент сторінки фільму',
      items: EL.map(function (e) { return { title: e.l, value: e.k, selected: e.k === curEl }; }),
      onSelect: function (a) { curEl = a.value; paintAll(); Lampa.Controller.toggle('uit_panel'); },
      onBack: function () { Lampa.Controller.toggle('uit_panel'); }
    });
  }

  function press() {
    var r = rows[fi];
    if (!r) return;
    if (r.t === 'toggle') { r.set(!r.get()); changed(r); }
    else if (r.t === 'choice') cycleChoice(r, 1);
    else if (r.t === 'pick' || r.t === 'btn') r.act();
  }

  function setFocus(i) {
    if (rows[fi] && rows[fi].el) rows[fi].el.removeClass('uit-focus');
    fi = i;
    var r = rows[fi];
    if (r && r.el) {
      r.el.addClass('uit-focus');
      try { r.el[0].scrollIntoView({ block: 'nearest' }); } catch (e) {}
    }
  }

  function move(d) {
    var i = fi, n = rows.length, guard = 0;
    do {
      i += d;
      if (i < 0) i = n - 1;
      if (i >= n) i = 0;
      guard++;
    } while (rows[i].t === 'sec' && guard < n + 2);
    setFocus(i);
  }

  function setFromX(r, e) {
    var oe = e.originalEvent || e;
    var x = (oe.touches && oe.touches[0]) ? oe.touches[0].clientX : oe.clientX;
    var bar = r.el.find('.uit-bar');
    var rc = bar[0].getBoundingClientRect();
    var p = Math.max(0, Math.min(1, (x - rc.left) / rc.width));
    var v = r2(r.min + p * (r.max - r.min), r.step);
    r.set(Math.max(r.min, Math.min(r.max, v)));
    changed(r);
  }

  function makeRow(r, i) {
    if (r.t === 'sec') return $('<div class="uit-sec"></div>').text(r.l);
    var el = $('<div class="uit-row"><div class="uit-row__top"><span class="uit-row__l"></span>' +
               '<span class="uit-row__v"></span></div></div>');
    el.find('.uit-row__l').text(r.l);
    if (r.t === 'range') {
      el.append('<div class="uit-bar"><i></i><b></b></div>');
      el.find('.uit-bar').on('mousedown touchstart', function (e) {
        setFocus(i); dragRow = r; setFromX(r, e);
      });
      el.on('click', function () { setFocus(i); });
    } else {
      el.on('click', function () { setFocus(i); press(); });
    }
    return el;
  }

  function closePanel() {
    if (!panel) return;
    panel.remove();
    panel = null;
    $(document).off('.uit');
    try { Lampa.Controller.toggle(prevCtrl || 'content'); } catch (e) {}
  }

  function buildPanel() {
    try { prevCtrl = Lampa.Controller.enabled().name; } catch (e) { prevCtrl = 'content'; }
    if (prevCtrl === 'settings' || prevCtrl === 'settings_component' || prevCtrl === 'uit_panel') prevCtrl = 'content';

    rows = cfgRows();
    panel = $('<div class="uit-panel"><div class="uit-panel__head">Кастомізація інтерфейсу' +
              '<small>↑↓ вибір · ←→ змінити (утримуйте — швидше) · OK — перемкнути · Назад — закрити</small></div>' +
              '<div class="uit-panel__list"></div></div>');
    panel.toggleClass('uit-panel--left', bool('panel_left', false));
    var list = panel.find('.uit-panel__list');
    rows.forEach(function (r, i) {
      r.el = makeRow(r, i);
      list.append(r.el);
    });
    $('body').append(panel);

    $(document).on('mousemove.uit touchmove.uit', function (e) { if (dragRow) setFromX(dragRow, e); })
               .on('mouseup.uit touchend.uit', function () { dragRow = null; });

    paintAll();
    fi = 0;
    for (var i = 0; i < rows.length; i++) if (rows[i].t !== 'sec') { fi = i; break; }
    setFocus(fi);

    Lampa.Controller.add('uit_panel', {
      toggle: function () { Lampa.Controller.clear(); },
      up: function () { move(-1); },
      down: function () { move(1); },
      left: function () { adjust(-1); },
      right: function () { adjust(1); },
      enter: press,
      back: closePanel
    });
    Lampa.Controller.toggle('uit_panel');
  }

  function openPanel() {
    if (panel) return;
    var cur = '';
    try { cur = Lampa.Controller.enabled().name; } catch (e) {}
    if (cur === 'settings' || cur === 'settings_component') {
      // закриваємо налаштування, щоб було видно сторінку під панеллю
      try { Lampa.Controller.back(); } catch (e) {}
      try { Lampa.Controller.back(); } catch (e) {}
      setTimeout(buildPanel, 300);
    } else buildPanel();
  }

  var PANEL_CSS =
    '.uit-panel{position:fixed;top:0;right:0;bottom:0;width:36vw;min-width:22em;z-index:900;' +
    'background:rgba(12,12,16,.88);display:flex;flex-direction:column;box-shadow:-1em 0 3em rgba(0,0,0,.5);}' +
    '.uit-panel--left{right:auto;left:0;box-shadow:1em 0 3em rgba(0,0,0,.5);}' +
    '.uit-panel__head{padding:1em 1.2em .6em;font-size:1.3em;font-weight:600;flex:none;}' +
    '.uit-panel__head small{display:block;font-size:.55em;opacity:.55;font-weight:400;margin-top:.4em;line-height:1.4;}' +
    '.uit-panel__list{flex:1;overflow-y:auto;padding:0 1em 3em;}' +
    '.uit-sec{margin:1.5em 0 .5em;font-size:.9em;text-transform:uppercase;letter-spacing:.08em;opacity:.55;}' +
    '.uit-row{padding:.7em .9em;margin:.25em 0;border-radius:.7em;background:rgba(255,255,255,.06);cursor:pointer;}' +
    '.uit-row.uit-focus{background:#fff;color:#000;}' +
    '.uit-row__top{display:flex;justify-content:space-between;gap:1em;font-size:1.05em;}' +
    '.uit-row__v{opacity:.7;white-space:nowrap;}' +
    '.uit-bar{position:relative;height:.45em;margin:.8em .55em .3em;border-radius:1em;background:rgba(128,128,128,.4);}' +
    '.uit-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:1em;background:#4aa3ff;}' +
    '.uit-bar b{position:absolute;top:50%;width:1.1em;height:1.1em;margin:-.55em 0 0 -.55em;border-radius:50%;' +
    'background:#fff;border:.15em solid #4aa3ff;box-sizing:border-box;}' +
    '.uit-focus .uit-bar{background:rgba(0,0,0,.25);}';

  function addHeadBtn() {
    if ($('.uit-head').length) return;
    var box = $('.head__actions');
    if (!box.length) return;
    var b = $('<div class="head__action selector uit-head"><svg viewBox="0 0 24 24" width="100%" height="100%" fill="currentColor">' +
              '<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg></div>');
    b.on('hover:enter click', function (e) { e.stopPropagation(); openPanel(); });
    box.prepend(b);
  }

  // ---------- Меню налаштувань ----------
  function addSettings() {
    Lampa.SettingsApi.addComponent({
      component: 'uit',
      name: 'Кастомізація інтерфейсу',
      icon: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>'
    });
    Lampa.SettingsApi.addParam({
      component: 'uit',
      param: { name: 'uit_open', type: 'button' },
      field: {
        name: 'Відкрити редактор інтерфейсу',
        description: 'Повзунки, перемикачі та переміщення елементів — з живим переглядом. Також: іконка пензля у верхній панелі'
      },
      onChange: openPanel
    });
  }

  // ---------- Старт ----------
  function init() {
    var st = document.createElement('style');
    st.textContent = PANEL_CSS;
    document.head.appendChild(st);

    addSettings();
    apply(true);
    bindHeroKeys();
    addHeadBtn();
    setTimeout(addHeadBtn, 1500);

    $(document).on('hover:focus', '.card', function () {
      if (val('hero_mode', 'off') === 'off' || !isMain()) return;
      var d = getCardData(this);
      if (d && d.backdrop_path) {
        show(d);
        restart();
      }
    });

    Lampa.Listener.follow('activity', function (e) {
      syncMode();
      addHeadBtn();
      setTimeout(syncMode, 300);
      if (e.type === 'start' || e.type === 'archive') setTimeout(tick, 1500);
    });
  }

  if (window.appready) init();
  else Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') init(); });
})();
