/* DIYLab — app: routing, pages, workshop UI, lessons, components, projects, settings. */
(function () {
  'use strict';
  var DL = window.DL;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { var v = attrs[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
    (kids || []).forEach(function (c) { if (c == null) return; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  DL.h = h; DL.esc = esc;

  /* ---------- storage ---------- */
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('diylab.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('diylab.' + k, JSON.stringify(v)); return true; } catch (e) { toast(t('storageFull'), true); return false; } },
    del: function (k) { try { localStorage.removeItem('diylab.' + k); } catch (e) {} }
  };
  DL.store = store;
  var S = Object.assign({ lang: '', theme: 'system', look: 'real', current: true, labels: true, sound: true }, store.get('settings', {}));
  function saveSettings() { store.set('settings', S); }

  /* ---------- i18n ---------- */
  var I = window.DL_I18N;
  function pickLang() {
    if (S.lang && I[S.lang]) return S.lang;
    var nav = (navigator.languages || [navigator.language || 'en']);
    for (var i = 0; i < nav.length; i++) { var c = String(nav[i]).toLowerCase().split('-')[0]; if (I[c]) return c; }
    return 'en';
  }
  var lang = pickLang(); DL.lang = lang;
  function t(k, vars) { var s = (I[lang] && I[lang][k]) || I.en[k] || k; if (vars) for (var v in vars) s = s.split('{' + v + '}').join(vars[v]); return s; }
  function tc(o) { if (!o) return ''; if (typeof o === 'string') return o; return o[lang] || o.en || ''; } // content: en + de (other languages fall back to English)
  DL.t = t; DL.tc = tc;
  function pname(type) { var d = DL.parts[type]; return d ? tc(d.name) : type; }

  /* ---------- theme ---------- */
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    var dark = S.theme === 'dark' || (S.theme === 'system' && mq && mq.matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var m = $('meta[name=theme-color]'); if (m) m.setAttribute('content', dark ? '#0b1017' : '#f3f5f9');
    views.forEach(function (v) { v.theme(); });
    document.querySelectorAll('.stage').forEach(function (st) { if (st._v3d) st._v3d.theme(); });
    thumbCache = {};
    if (route) render(true);
    $('#themeBtn').innerHTML = icon(dark ? 'sun' : 'moon'); $('#themeBtn').title = t(dark ? 'light' : 'dark'); $('#themeBtn').setAttribute('aria-label', t(dark ? 'light' : 'dark'));
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', function () { if (S.theme === 'system') applyTheme(); });

  /* ---------- icons ---------- */
  var IC = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    book: '<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 19V5"/><path d="M9 7h6"/>',
    bench: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 20h10M12 16v4"/><circle cx="8" cy="10" r="1.6"/><path d="M11 10h6"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1A1.7 1.7 0 009 19.4a1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1A1.7 1.7 0 004.6 9a1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
    moon: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 000 10h3"/>',
    play: '<path d="M7 4l13 8-13 8z"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>', power: '<path d="M12 3v9"/><path d="M6.3 7.3a8 8 0 1011.4 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    save: '<path d="M5 3h11l4 4v12a2 2 0 01-2 2H6a2 2 0 01-2-2V5a2 2 0 011-2z"/><path d="M8 3v5h7M8 21v-7h8v7"/>',
    rotate: '<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h8"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    code: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/>', wrench: '<path d="M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3"/>', download: '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
    file: '<path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6"/>', edit: '<path d="M4 20h4L20 8l-4-4L4 16z"/>',
    left: '<path d="M15 18l-6-6 6-6"/>', right: '<path d="M9 18l6-6-6-6"/>', check: '<path d="M5 12l5 5L20 7"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', schem: '<path d="M2 12h5l2-4 3 8 3-8 2 4h5"/>', orbit: '<ellipse cx="12" cy="12" rx="10" ry="4"/><path d="M12 6l5 3v6l-5 3-5-3V9z"/>', cube: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M21 7l-9 5-9-5"/>',
    reset: '<path d="M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8"/><path d="M3 3v5h5"/>', math: '<path d="M4 6h7M7.5 2.5v7M14 5l5 5M19 5l-5 5M4 17h7M15 15h5M15 19h5"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 015 .5c0 2-2.5 2-2.5 4M12 17v.5"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    box: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 17h6M17 14v6"/>', grid: '<path d="M4 4h16v16H4zM4 12h16M12 4v16"/>'
  };
  function icon(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>'; }
  DL.icon = icon;

  /* ---------- thumbnails of parts ---------- */
  var thumbCache = {};
  function partThumb(type, w, h, schem) {
    var key = type + w + 'x' + h + (schem ? 's' : 'r');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px';
    var src = thumbCache[key];
    if (!src) {
      src = document.createElement('canvas'); src.width = w * dpr; src.height = h * dpr;
      var g = src.getContext('2d'), d = DL.parts[type], p = { id: 't', type: type, x: 0, y: 0, rot: 0, name: '', props: JSON.parse(JSON.stringify(d.props)) };
      if (type === 'note') p.props.text = 'Aa';
      var bw = d.w * DL.U, bh = d.h * DL.U;
      d.pins.forEach(function (pp) { bw = Math.max(bw, Math.abs(pp.x) * 2 * DL.U + 8); bh = Math.max(bh, Math.abs(pp.y) * 2 * DL.U + 8); });
      var s = Math.min(w / (bw + 10), h / (bh + 12), 1.4) * dpr;
      g.translate(w * dpr / 2, h * dpr / 2); g.scale(s, s);
      var cs = getComputedStyle(document.documentElement);
      var st = null;
      if (type === 'led') st = { bright: 0.8 }; if (type === 'bulb') st = { glow: 0.7 }; if (type === 'sevenseg') st = { lit: { a: 1, b: 1, c: 1, d: 1, g: 1, e: 0, f: 1 } }; if (type === 'rgbled') st = { rgb: [1, 0.2, 0.8] };
      try { DL.drawPart(g, p, st, { schem: !!schem, ink: cs.getPropertyValue('--cv-ink').trim() || '#222', paper: cs.getPropertyValue('--cv-paper').trim() || '#fff', faint: 'rgba(120,130,150,.3)', dark: document.documentElement.getAttribute('data-theme') === 'dark', t: 0, rot: 0 }); } catch (e) {}
      thumbCache[key] = src;
    }
    c.getContext('2d').drawImage(src, 0, 0);
    return c;
  }
  DL.partThumb = partThumb;

  /* ---------- toasts & modal ---------- */
  function toast(msg, bad) {
    var box = $('#toasts'), e = h('div', { class: 'toast' + (bad ? ' bad' : ''), role: 'status', text: msg });
    box.appendChild(e); setTimeout(function () { e.remove(); }, 3200);
  }
  DL.toast = toast;
  var modalStack = [];
  function modal(title, body, buttons, wide) {
    var m = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    var box = h('div', { class: 'mbox' + (wide ? ' wide' : '') });
    var close = function () { m.remove(); modalStack.pop(); if (m._onclose) m._onclose(); };
    box.appendChild(h('div', { class: 'mh' }, [h('h2', { text: title }), h('button', { class: 'ibtn', 'aria-label': t('close'), title: t('close'), html: icon('x'), onclick: close })]));
    box.appendChild(body);
    if (buttons && buttons.length) {
      var f = h('div', { class: 'mf' });
      buttons.forEach(function (b) { f.appendChild(h('button', { class: 'btn ' + (b.cls || ''), text: b.text, onclick: function () { if (b.fn && b.fn() === false) return; close(); } })); });
      box.appendChild(f);
    }
    m.appendChild(box);
    m.addEventListener('pointerdown', function (e) { if (e.target === m) close(); });
    document.body.appendChild(m); modalStack.push({ el: m, close: close });
    setTimeout(function () { var f = box.querySelector('input,textarea,select,.btn.pri'); if (f) f.focus(); }, 30);
    return { el: m, close: close, box: box };
  }
  function ask(title, label, value, cb) {
    var inp = h('input', { type: 'text', value: value || '', maxlength: 60, 'aria-label': label });
    var body = h('div', {}, [h('label', { class: 'hint', text: label }), inp]);
    var md = modal(title, body, [{ text: t('cancel') }, { text: t('ok'), cls: 'pri', fn: function () { cb(inp.value.trim()); } }]);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { cb(inp.value.trim()); md.close(); } });
  }
  function confirmBox(title, text, cb, okText) { modal(title, h('p', { text: text }), [{ text: t('cancel') }, { text: okText || t('ok'), cls: 'pri', fn: cb }]); }

  /* ---------- views ---------- */
  var views = [];
  function makeView(canvas, opt) { var v = new DL.View(canvas, opt); views.push(v); v.schem = S.look === 'schem'; v.showCurrent = S.current; v.showLabels = S.labels; return v; }
  function setLookAll() { views.forEach(function (v) { v.schem = S.look === 'schem'; v.geo.clear(); v.dirty = true; }); }

  /* ---------- router ---------- */
  var route = null, curView = null;
  var PAGES = ['home', 'lessons', 'lesson', 'work', 'comps', 'comp', 'projects', 'settings'];
  function parseHash() {
    var hs = location.hash.replace(/^#\/?/, ''), q = '', qi = hs.indexOf('?');
    if (qi >= 0) { q = hs.slice(qi + 1); hs = hs.slice(0, qi); }
    var parts = hs.split('/');
    return { page: parts[0] || 'home', arg: decodeURIComponent(parts[1] || ''), q: q };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  DL.go = go;
  function render(soft) {
    var r = parseHash(), page = r.page;
    var map = { home: 'home', lessons: 'lessons', lesson: 'lesson', workshop: 'work', components: 'comps', component: 'comp', projects: 'projects', settings: 'settings' };
    var pg = map[page] || 'home';
    route = r;
    views.forEach(function (v) { v.stop(); });
    PAGES.forEach(function (p) { $('#pg-' + p).classList.toggle('on', p === pg); });
    var navKey = { home: 'home', lessons: 'lessons', lesson: 'lessons', work: 'workshop', comps: 'components', comp: 'components', projects: 'projects', settings: 'settings' }[pg];
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-nav') === navKey); if (a.getAttribute('data-nav') === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    curView = null;
    ({ home: pageHome, lessons: pageLessons, lesson: pageLesson, work: pageWork, comps: pageComps, comp: pageComp, projects: pageProjects, settings: pageSettings })[pg](r, soft);
    if (!soft) window.scrollTo(0, 0);
    document.title = (pg === 'home' ? 'DIYLab — ' + t('tagline') : t({ lessons: 'lessons', lesson: 'lessons', work: 'workshop', comps: 'components', comp: 'components', projects: 'projects', settings: 'settings' }[pg]) + ' · DIYLab');
  }
  window.addEventListener('hashchange', function () { render(); });

  /* ================= HOME ================= */
  var heroView = null;
  function pageHome() {
    var el = $('#pg-home');
    var total = DL.LESSONS.length, done = DL.LESSONS.filter(function (l) { return prog[l.id]; }).length;
    var next = DL.LESSONS.filter(function (l) { return !prog[l.id]; })[0] || DL.LESSONS[0];
    el.innerHTML = '';
    var w = h('div', { class: 'wrap' });
    var stage = h('div', { class: 'hero-stage' }, [h('canvas', { 'aria-label': t('heroDemo') }), h('span', { class: 'tag', text: t('heroDemo') })]);
    w.appendChild(h('div', { class: 'hero' }, [
      h('div', {}, [
        h('h1', { html: esc(t('hero1')) + '<br><em>' + esc(t('hero2')) + '</em>' }),
        h('p', { class: 'lead', text: t('heroLead') }),
        h('div', { class: 'ctas' }, [
          h('a', { class: 'btn pri big', href: '#/lesson/' + next.id, html: icon('book') + '<span>' + esc(done ? t('continue') : t('startLearning')) + '</span>' }),
          h('a', { class: 'btn big', href: '#/workshop', html: icon('bench') + '<span>' + esc(t('openWorkshop')) + '</span>' })
        ]),
        h('div', { class: 'stats' }, [
          h('div', { html: '<b>' + total + '</b>' + esc(t('statLessons')) }),
          h('div', { html: '<b>' + Object.keys(DL.parts).length + '</b>' + esc(t('statParts')) }),
          h('div', { html: '<b>∞</b>' + esc(t('statSpace')) }),
          h('div', { html: '<b>' + done + '/' + total + '</b>' + esc(t('statDone')) })
        ])
      ]),
      stage
    ]));
    w.appendChild(h('div', { class: 'feat' }, [
      featCard('#/lessons', 'book', 'featL', 'featLd', '#0e9f8f'), featCard('#/workshop', 'bench', 'featW', 'featWd', '#3c7bff'), featCard('#/components', 'chip', 'featC', 'featCd', '#ff8a3d')
    ]));
    w.appendChild(h('div', { class: 'sec-h' }, [h('h2', { text: t('tracks') }), h('a', { class: 'btn sm', href: '#/lessons', text: t('allLessons') })]));
    w.appendChild(trackGrid());
    w.appendChild(h('p', { class: 'foot', text: t('footer') }));
    el.appendChild(w);
    if (!heroView) heroView = makeView(stage.querySelector('canvas'), { edit: false, grid: true, maxFit: 1.3 });
    else { heroView.cv = stage.querySelector('canvas'); heroView.g = heroView.cv.getContext('2d'); heroView.bind(); if (heroView.ro) { heroView.ro.disconnect(); heroView.ro.observe(heroView.cv); } }
    heroView.setCircuit(DL.mk(DL.HERO));
    requestAnimationFrame(function () { heroView.resize(); heroView.fit(true); heroView.start(); });
  }
  function featCard(href, ic, tk, dk, color) {
    return h('a', { class: 'card', href: href }, [h('div', { class: 'ic', style: 'background:' + color + '22;color:' + color, html: icon(ic) }), h('h3', { text: t(tk) }), h('p', { text: t(dk) })]);
  }
  var TRACK_PART = { basics: 'bulb', resistors: 'resistor', leds: 'led', caps: 'ecap', switches: 'switch', transistors: 'npn', sensors: 'ldr', opamps: 'opamp', timer: 'timer555', logic: 'and', mcu: 'mcu', projects: 'motor' };
  function trackGrid() {
    var g = h('div', { class: 'tracks' });
    DL.TRACKS.forEach(function (tr) {
      var ls = DL.LESSONS.filter(function (l) { return l.track === tr.id; }), d = ls.filter(function (l) { return prog[l.id]; }).length;
      var first = ls.filter(function (l) { return !prog[l.id]; })[0] || ls[0];
      var card = h('a', { class: 'card track', href: '#/lesson/' + first.id }, [
        h('div', { class: 'th' }, [h('div', { class: 'ti', style: 'background:' + tr.color + '1f' }, [partThumb(TRACK_PART[tr.id] || 'resistor', 40, 40)]), h('div', {}, [h('h3', { text: tc(tr.t) }), h('div', { class: 'sub', text: t('nLessons', { n: ls.length }) + ' · ' + t('nDone', { n: d }) })])]),
        h('p', { text: tc(tr.d) }),
        h('div', { class: 'bar' }, [h('i', { style: 'width:' + Math.round(100 * d / ls.length) + '%' })])
      ]);
      g.appendChild(card);
    });
    return g;
  }

  /* ================= LESSON LIST ================= */
  function pageLessons() {
    var el = $('#pg-lessons'); el.innerHTML = '';
    var w = h('div', { class: 'wrap' });
    w.appendChild(h('h1', { text: t('lessonsTitle') })); w.appendChild(h('p', { class: 'hint', text: t('lessonsLead') }));
    var list = h('div', { class: 'lessonlist' });
    DL.TRACKS.forEach(function (tr, ti) {
      var ls = DL.LESSONS.filter(function (l) { return l.track === tr.id; }), d = ls.filter(function (l) { return prog[l.id]; }).length;
      var det = h('details', { class: 'card ltrack' });
      if (ti < 2 || (d > 0 && d < ls.length)) det.open = true;
      det.appendChild(h('summary', {}, [h('div', { class: 'ti', style: 'width:40px;height:40px;border-radius:11px;display:grid;place-items:center;background:' + tr.color + '1f' }, [partThumb(TRACK_PART[tr.id] || 'resistor', 34, 34)]), h('h3', { text: tc(tr.t) }), h('span', { class: 'cnt', text: d + '/' + ls.length }), h('span', { class: 'chev', html: icon('right') })]));
      var ol = h('ol');
      ls.forEach(function (l, i) { ol.appendChild(h('li', {}, [h('a', { href: '#/lesson/' + l.id, class: prog[l.id] ? 'done' : '' }, [h('span', { class: 'n', text: prog[l.id] ? '' : String(i + 1), html: prog[l.id] ? icon('check') : null }), h('span', { text: tc(l.t) })])])); });
      det.appendChild(ol); list.appendChild(det);
    });
    w.appendChild(list); el.appendChild(w);
  }

  /* ================= LESSON ================= */
  var prog = store.get('progress', {});
  function barPad(sel) { return function () { var b = $(sel); return b ? b.offsetHeight + 8 : 0; }; }
  var lView = null, lState = null;
  function pageLesson(r) {
    var L = DL.LESSONS.filter(function (l) { return l.id === r.arg; })[0];
    if (!L) { go('#/lessons'); return; }
    var el = $('#pg-lesson');
    if (!lView) {
      el.innerHTML = '';
      var stage = h('div', { class: 'stage' }, [h('canvas', { class: 'cv', id: 'lcv' })]);
      stage.appendChild(h('div', { class: 'stagebar', id: 'lbar' }));
      stage.appendChild(h('div', { class: 'drawer right closed', id: 'linsp', style: 'top:60px' }));
      el.appendChild(stage); el.appendChild(h('aside', { class: 'lp-panel', id: 'lpanel' }));
      lView = makeView($('#lcv'), { emptyText: function () { return ''; }, maxFit: 1.5, padTop: barPad('#lbar') });
      lView.on('select', function () { inspector($('#linsp'), lView); });
      lView.on('event', viewEvent);
      lView.on('rename', function (p) { inspector($('#linsp'), lView, true); });
      lView.on('tick', function () { lessonCheck(); });
      lView.on('change', function () { lessonCheck(); });
    }
    curView = lView;
    var same = lState && lState.L === L && r.q !== 'reset';
    if (!same) {
      lState = { L: L, done: {}, quiz: null, complete: !!prog[L.id], memo: {} };
      lView.setPower(true);
      lView.setCircuit(DL.mk(L.c));
    }
    buildStageBar($('#lbar'), lView, { lesson: L });
    renderLessonPanel();
    inspector($('#linsp'), lView);
    requestAnimationFrame(function () { lView.resize(); if (!same) lView.fit(true); lView.start(); });
  }
  function lessonApi(v) {
    var sim = v.sim, live = v.running && sim.parts && sim.parts.length;
    function st(id) { return live ? sim.st[id] || {} : {}; }
    var api = {
      on: v.running, t: sim.t || 0,
      p: function (id) { return v.byId(id); },
      prop: function (id, k) { var p = v.byId(id); return p ? p.props[k] : undefined; },
      st: st,
      lit: function (id) { var s = st(id), p = v.byId(id); if (!p) return false; if (p.type === 'bulb') return (s.glow || 0) > 0.3; if (p.type === 'led') return !s.burnt && (s.bright || 0) > 0.2; return false; },
      I: function (id) { var s = st(id); if (s.i !== undefined) return Math.abs(s.i); if (s.val !== undefined) return Math.abs(s.val); return live ? Math.abs(sim.pinCur(id, 0)) : 0; },
      V: function (id, a, b) { if (!live) return 0; return sim.pinVolt(id, a || 0) - sim.pinVolt(id, b === undefined ? 1 : b); },
      val: function (id) { var s = st(id); return s.val || 0; },
      count: function (type) { return v.c.parts.filter(function (p) { return p.type === type; }).length; },
      rot: function (id) { var p = v.byId(id); return p ? p.rot || 0 : 0; },
      memo: lState.memo
    };
    return api;
  }
  function lessonCheck() {
    if (!lState || !lView || route.page !== 'lesson') return;
    var L = lState.L, api = lessonApi(lView), changed = false;
    (L.tasks || []).forEach(function (tk, i) {
      if (lState.done[i]) return;
      var ok = false; try { ok = !!tk.ok(api); } catch (e) { ok = false; }
      if (ok) { lState.done[i] = true; changed = true; }
    });
    if (changed) {
      var lis = $$('#lpanel .tasks li'); lis.forEach(function (li, i) { li.classList.toggle('ok', !!lState.done[i]); });
      var all = (L.tasks || []).every(function (tk, i) { return lState.done[i]; });
      if (all) markDone();
    }
  }
  function markDone() {
    var L = lState.L, quizOk = !L.q || lState.quiz === true;
    var tasksOk = (L.tasks || []).every(function (tk, i) { return lState.done[i]; });
    if (tasksOk && quizOk && !prog[L.id]) { prog[L.id] = Date.now(); store.set('progress', prog); lState.complete = true; toast(t('lessonDone')); renderLessonPanel(); }
  }
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>'); }
  function renderLessonPanel() {
    var L = lState.L, el = $('#lpanel'), tr = DL.TRACKS.filter(function (x) { return x.id === L.track; })[0];
    var ls = DL.LESSONS.filter(function (l) { return l.track === L.track; }), idx = ls.indexOf(L), gi = DL.LESSONS.indexOf(L);
    el.innerHTML = '';
    el.appendChild(h('a', { class: 'crumb', href: '#/lessons', text: tc(tr.t) + ' · ' + (idx + 1) + '/' + ls.length }));
    el.appendChild(h('h1', { text: tc(L.t) }));
    if (lState.complete || prog[L.id]) el.appendChild(h('div', { class: 'done-banner', html: icon('check') + '<span>' + esc(t('lessonDone')) + '</span>' }));
    var txt = h('div', { class: 'txt' }); (tc(L.b) || []).forEach(function (p) { txt.appendChild(h('p', { html: md(p) })); }); el.appendChild(txt);
    if (lang !== 'en' && lang !== 'de') el.appendChild(h('p', { class: 'hint', text: t('contentLang') }));
    if (L.tasks && L.tasks.length) {
      var ul = h('ul', { class: 'tasks' });
      L.tasks.forEach(function (tk, i) { ul.appendChild(h('li', { class: lState.done[i] ? 'ok' : '' }, [h('span', { class: 'ck' }), h('span', { html: md(tc(tk.t)) })])); });
      el.appendChild(h('div', { class: 'box' }, [h('h3', { html: icon('target') + esc(t('yourTurn')) }), ul, h('p', { class: 'hint', style: 'margin:10px 0 0', text: t('lessonHint') })]));
    }
    if (L.m) {
      var mb = h('div', { class: 'box math' }, [h('h3', { html: icon('math') + esc(t('maths')) })]);
      (tc(L.m) || []).forEach(function (line) { if (line.indexOf('=') >= 0 && line.length < 90 && !/[.!?]$/.test(line)) mb.appendChild(h('div', { class: 'f', text: line })); else mb.appendChild(h('p', { style: 'margin:6px 0', html: md(line) })); });
      el.appendChild(mb);
    }
    if (L.q) {
      var qz = h('div', { class: 'box quiz' }, [h('h3', { html: icon('quiz') + esc(t('quiz')) }), h('p', { style: 'margin:0', html: md(tc(L.q.q)) })]);
      var opts = h('div', { class: 'opts' });
      L.q.a.forEach(function (a, i) {
        var b = h('button', { type: 'button', text: tc(a) });
        if (lState.quiz !== null && i === L.q.ok && lState.quiz === true) b.classList.add('right');
        b.addEventListener('click', function () {
          $$('button', opts).forEach(function (x) { x.classList.remove('right', 'wrong'); });
          if (i === L.q.ok) { b.classList.add('right'); lState.quiz = true; fb.textContent = t('correct'); markDone(); }
          else { b.classList.add('wrong'); fb.textContent = t('tryAgain'); }
        });
        opts.appendChild(b);
      });
      var fb = h('p', { class: 'hint', style: 'margin:8px 0 0', 'aria-live': 'polite' });
      qz.appendChild(opts); qz.appendChild(fb); el.appendChild(qz);
    }
    var prev = DL.LESSONS[gi - 1], next = DL.LESSONS[gi + 1];
    el.appendChild(h('div', { class: 'lnav' }, [
      prev ? h('a', { class: 'btn', href: '#/lesson/' + prev.id, html: icon('left') + '<span>' + esc(t('prev')) + '</span>' }) : h('span'),
      next ? h('a', { class: 'btn pri', href: '#/lesson/' + next.id, html: '<span>' + esc(t('next')) + '</span>' + icon('right') }) : h('a', { class: 'btn pri', href: '#/workshop', html: '<span>' + esc(t('openWorkshop')) + '</span>' + icon('right') })
    ]));
  }

  /* ---------- shared stage toolbar ---------- */
  /* ---------- 3D view (three.js, loaded only when asked for) ---------- */
  function btn3d(stage, v, small) {
    var b = h('button', { class: 'btn' + (small ? ' sm' : '') + ' b3d' + (stage._v3d ? ' on' : ''), title: t('view3d'), 'aria-label': t('view3d'), 'aria-pressed': stage._v3d ? 'true' : 'false', html: icon('orbit') + '<span>3D</span>' });
    b.onclick = function () { toggle3d(stage, v, b); };
    return b;
  }
  function toggle3d(stage, v, b) {
    var pg = stage.closest('.page');
    function mark(on) { stage.classList.toggle('is3d', on); if (pg) pg.classList.toggle('is3d', on); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    if (stage._v3d) { stage._v3d.destroy(); stage._v3d = null; mark(false); v.dirty = true; return; }
    b.disabled = true;
    import('./view3d.js?v=2').then(function (m) {
      b.disabled = false;
      var host = stage.querySelector('.v3d'); if (!host) { host = h('div', { class: 'v3d' }); stage.insertBefore(host, stage.firstChild.nextSibling); }
      mark(true);
      try { stage._v3d = m.create(host, v); } catch (e) { mark(false); throw e; }
    }).catch(function (e) { b.disabled = false; if (window.console) console.warn(e); toast(t('no3d'), true); });
  }
  function fitAny(stage, v) { if (stage && stage._v3d) stage._v3d.refit(); else v.fit(); }
  function buildStageBar(bar, v, o) {
    bar.innerHTML = '';
    var pw = h('button', { class: 'btn sm power' + (v.running ? ' on' : ''), html: icon('power') + '<span>' + esc(v.running ? t('on') : t('off')) + '</span>', title: t('powerHint') });
    pw.addEventListener('click', function () { v.setPower(!v.running); pw.classList.toggle('on', v.running); pw.querySelector('span').textContent = v.running ? t('on') : t('off'); if (o.onPower) o.onPower(); });
    v.on('power', function (on) { pw.classList.toggle('on', on); pw.querySelector('span').textContent = on ? t('on') : t('off'); });
    bar.appendChild(pw);
    var look = h('div', { class: 'seg', role: 'group', 'aria-label': t('look') });
    var bReal = h('button', { class: S.look !== 'schem' ? 'on' : '', html: icon('cube') + '<span>' + esc(t('real')) + '</span>', 'aria-pressed': S.look !== 'schem' ? 'true' : 'false' });
    var bSch = h('button', { class: S.look === 'schem' ? 'on' : '', html: icon('schem') + '<span>' + esc(t('schematic')) + '</span>', 'aria-pressed': S.look === 'schem' ? 'true' : 'false' });
    function setLook(x) { S.look = x; saveSettings(); setLookAll(); bReal.classList.toggle('on', x !== 'schem'); bSch.classList.toggle('on', x === 'schem'); bReal.setAttribute('aria-pressed', x !== 'schem'); bSch.setAttribute('aria-pressed', x === 'schem'); }
    bReal.onclick = function () { setLook('real'); }; bSch.onclick = function () { setLook('schem'); };
    look.appendChild(bReal); look.appendChild(bSch); bar.appendChild(look);
    bar.appendChild(btn3d(bar.parentNode, v, true));
    if (o.lesson) {
      bar.appendChild(h('span', { style: 'flex:1' }));
      bar.appendChild(h('button', { class: 'ibtn', title: t('fit'), 'aria-label': t('fit'), html: icon('fit'), onclick: function () { fitAny(bar.parentNode, v); } }));
      bar.appendChild(h('button', { class: 'ibtn', title: t('resetCircuit'), 'aria-label': t('resetCircuit'), html: icon('reset'), onclick: function () { v.setCircuit(DL.mk(o.lesson.c)); v.setPower(true); requestAnimationFrame(function () { v.fit(true); }); } }));
      bar.appendChild(h('button', { class: 'btn sm', title: t('toWorkshop'), html: icon('bench') + '<span>' + esc(t('toWorkshop')) + '</span>', onclick: function () { openInWorkshop(v.getCircuit(), tc(o.lesson.t)); } }));
    }
  }
  function openInWorkshop(circ, name) {
    var load = function () { ws = { id: null, name: name || t('untitled'), dirty: true }; pendingLoad = circ; saveWs(circ); go('#/workshop'); };
    if (wView && wView.c.parts.length && ws.dirty) confirmBox(t('replaceTitle'), t('replaceText'), load); else load();
  }
  function viewEvent(ev, p) {
    if (ev === 'blown') toast(t('evBlown'), true);
    if (ev === 'burnt') toast(t('evBurnt'), true);
  }

  /* ---------- inspector ---------- */
  var readTimer = null;
  function inspector(box, v, focusName) {
    clearInterval(readTimer);
    var sel = v.selected(), wires = v.c.wires.filter(function (w) { return v.selW.has(w.id); });
    box.innerHTML = '';
    if (!sel.length && !wires.length) { box.classList.add('closed'); return; }
    box.classList.remove('closed');
    var head = h('div', { class: 'dh' }), body = h('div', { class: 'db' });
    box.appendChild(h('div', { class: 'grab' })); box.appendChild(head); box.appendChild(body);
    var closeB = h('button', { class: 'ibtn', 'aria-label': t('close'), title: t('close'), html: icon('x'), onclick: function () { v.sel.clear(); v.selW.clear(); v.dirty = true; inspector(box, v); } });
    var edit = v.opt.edit !== false;
    if (sel.length === 1) {
      var p = sel[0], d = DL.parts[p.type];
      head.appendChild(h('div', { class: 'insp-h', style: 'flex:1' }, [partThumb(p.type, 64, 44), h('div', {}, [h('b', { text: pname(p.type) }), h('small', { text: p.name || p.id })])]));
      head.appendChild(closeB);
      var nm = h('input', { type: 'text', value: p.name || '', placeholder: t('namePh'), maxlength: 60, 'aria-label': t('name') });
      nm.addEventListener('change', function () { v.setName(p, nm.value.trim()); head.querySelector('small').textContent = p.name || p.id; });
      nm.addEventListener('keydown', function (e) { if (e.key === 'Enter') nm.blur(); e.stopPropagation(); });
      body.appendChild(h('div', { class: 'field' }, [h('label', { text: t('name') }), nm]));
      if (focusName) setTimeout(function () { nm.focus(); nm.select(); }, 50);
      (d.spec || []).forEach(function (sp) { body.appendChild(propField(v, p, sp)); });
      if (p.type === 'mcu') body.appendChild(h('button', { class: 'btn pri', style: 'width:100%;margin-top:6px', html: icon('code') + '<span>' + esc(t('editCode')) + '</span>', onclick: function () { codeEditor(v, p); } }));
      var reads = h('dl', { class: 'reads' });
      body.appendChild(reads);
      var upd = function () {
        if (!document.body.contains(reads)) { clearInterval(readTimer); return; }
        var st = v.running && v.sim.st[p.id], rows = st && d.read ? d.read(v.sim, p, st) : null;
        reads.innerHTML = '';
        if (!v.running) { reads.appendChild(h('dt', { text: t('off') })); reads.appendChild(h('dd', { text: '—' })); return; }
        (rows || []).forEach(function (r) { reads.appendChild(h('dt', { text: r[0] })); reads.appendChild(h('dd', { text: String(r[1]) })); });
        if (!rows || !rows.length) { var vv = d.pins.length >= 2 ? DL.fmt(v.sim.pinVolt(p.id, 0) - v.sim.pinVolt(p.id, 1), 'V') : '—'; reads.appendChild(h('dt', { text: 'V' })); reads.appendChild(h('dd', { text: vv })); }
        if (st && (st.burnt || st.blown) && !box.querySelector('.repair')) acts.insertBefore(h('button', { class: 'btn sm repair warm', html: icon('wrench') + '<span>' + esc(t('repair')) + '</span>', onclick: function () { v.repair(p); this.remove(); } }), acts.firstChild);
      };
      var acts = h('div', { class: 'acts' });
      if (edit) {
        acts.appendChild(h('button', { class: 'btn sm', html: icon('rotate') + '<span>' + esc(t('rotate')) + '</span>', onclick: function () { v.rotateSel(1); } }));
        acts.appendChild(h('button', { class: 'btn sm', html: icon('copy') + '<span>' + esc(t('duplicate')) + '</span>', onclick: function () { v.duplicate(); } }));
        acts.appendChild(h('button', { class: 'btn sm danger', html: icon('trash') + '<span>' + esc(t('delete')) + '</span>', onclick: function () { v.removeSel(); } }));
      }
      acts.appendChild(h('a', { class: 'btn sm ghost', href: '#/component/' + p.type, html: icon('info') + '<span>' + esc(t('howItWorks')) + '</span>' }));
      body.appendChild(acts);
      upd(); readTimer = setInterval(upd, 300);
    } else if (sel.length > 1 || (sel.length && wires.length)) {
      head.appendChild(h('h2', { text: t('nSelected', { n: sel.length + wires.length }) })); head.appendChild(closeB);
      if (edit) body.appendChild(h('div', { class: 'acts' }, [
        h('button', { class: 'btn sm', html: icon('rotate') + '<span>' + esc(t('rotate')) + '</span>', onclick: function () { v.rotateSel(1); } }),
        h('button', { class: 'btn sm', html: icon('copy') + '<span>' + esc(t('duplicate')) + '</span>', onclick: function () { v.duplicate(); } }),
        h('button', { class: 'btn sm danger', html: icon('trash') + '<span>' + esc(t('delete')) + '</span>', onclick: function () { v.removeSel(); } })
      ]));
    } else {
      head.appendChild(h('h2', { text: t('wire') })); head.appendChild(closeB);
      if (v.schem) body.appendChild(h('p', { class: 'hint', text: t('wireColorHint') }));
      var sw = h('div', { class: 'swatches', role: 'group', 'aria-label': t('wireColor') });
      Object.keys(DL.WIRE_COLORS).forEach(function (c) {
        var b = h('button', { style: 'background:' + DL.WIRE_COLORS[c], title: c, 'aria-label': c, class: wires.every(function (w) { return w.color === c; }) ? 'on' : '' });
        b.onclick = function () { v.snapshot(); wires.forEach(function (w) { w.color = c; }); v.wireColor = c; v.dirty = true; v.emit('change'); inspector(box, v); };
        sw.appendChild(b);
      });
      body.appendChild(h('div', { class: 'field' }, [h('label', { text: t('wireColor') }), sw]));
      if (v.running && wires.length === 1 && v.sim.wireCurrent) {
        var wr = h('dl', { class: 'reads' }); body.appendChild(wr);
        var updW = function () { if (!document.body.contains(wr)) { clearInterval(readTimer); return; } var I = v.sim.wireCurrent.get(wires[0]) || 0; wr.innerHTML = ''; wr.appendChild(h('dt', { text: 'I' })); wr.appendChild(h('dd', { text: DL.fmt(Math.abs(I), 'A') })); wr.appendChild(h('dt', { text: 'V' })); wr.appendChild(h('dd', { text: DL.fmt(v.sim.pinVolt(wires[0].a.p, wires[0].a.i), 'V') })); };
        updW(); readTimer = setInterval(updW, 300);
      }
      if (edit) body.appendChild(h('div', { class: 'acts' }, [h('button', { class: 'btn sm danger', html: icon('trash') + '<span>' + esc(t('delete')) + '</span>', onclick: function () { v.removeSel(); } })]));
    }
  }
  function propLabel(sp) { return sp.lbl ? (t('p_' + sp.lbl) !== 'p_' + sp.lbl ? t('p_' + sp.lbl) : sp.lbl) : t('p_' + sp.k); }
  function propField(v, p, sp) {
    var f = h('div', { class: 'field' }), val = p.props[sp.k];
    var lab = h('label', {}, [document.createTextNode(propLabel(sp)), h('span', { text: sp.t === 'range' ? val + ' ' + (sp.u || '') : '' })]);
    f.appendChild(lab);
    if (sp.t === 'num') {
      var inp = h('input', { type: 'text', inputmode: 'decimal', value: DL.fmt(+val, sp.u || '').replace(/ $/, ''), 'aria-label': propLabel(sp) });
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
      inp.addEventListener('change', function () {
        var n = DL.parseNum(inp.value);
        if (!isFinite(n)) { toast(t('badNumber'), true); inp.value = DL.fmt(+p.props[sp.k], sp.u || ''); return; }
        n = Math.max(sp.min, Math.min(sp.max, n)); v.setProp(p, sp.k, n); inp.value = DL.fmt(n, sp.u || '');
      });
      f.appendChild(inp);
      if (sp.k === 'R' || sp.k === 'C') {
        var presets = sp.k === 'R' ? [10, 100, 220, 330, 470, 1000, 4700, 10000, 100000] : [1e-9, 1e-7, 1e-6, 1e-5, 1e-4, 1e-3];
        var row = h('div', { class: 'chips', style: 'margin-top:6px;flex-wrap:wrap' });
        presets.forEach(function (x) { row.appendChild(h('button', { class: 'chip', type: 'button', text: DL.fmt(x, sp.u), onclick: function () { v.setProp(p, sp.k, x); inp.value = DL.fmt(x, sp.u); } })); });
        f.appendChild(row);
      }
    } else if (sp.t === 'range') {
      var rg = h('input', { type: 'range', min: sp.min, max: sp.max, step: sp.step || 1, value: val, 'aria-label': propLabel(sp) });
      var started = false;
      rg.addEventListener('input', function () { if (!started) { v.snapshot(); started = true; } p.props[sp.k] = +rg.value; v.changed(); lab.querySelector('span').textContent = rg.value + ' ' + (sp.u || ''); });
      rg.addEventListener('change', function () { started = false; });
      f.appendChild(rg);
    } else if (sp.t === 'sel') {
      var se = h('select', { 'aria-label': propLabel(sp) });
      sp.opts.forEach(function (o) { var lbl = typeof o === 'number' ? DL.fmt(o, sp.u || '') : (t('c_' + o) !== 'c_' + o ? t('c_' + o) : o); se.appendChild(h('option', { value: String(o), text: lbl, selected: String(o) === String(val) })); });
      se.addEventListener('change', function () { var o = sp.opts.filter(function (x) { return String(x) === se.value; })[0]; v.setProp(p, sp.k, o); });
      f.appendChild(se);
    } else if (sp.t === 'bool') {
      var cb = h('input', { type: 'checkbox', checked: !!val });
      cb.addEventListener('change', function () { v.setProp(p, sp.k, cb.checked); });
      f.innerHTML = ''; f.appendChild(h('label', { class: 'toggle' }, [h('span', { text: propLabel(sp) }), cb, h('i')]));
    } else if (sp.t === 'text') {
      var ta = h('textarea', { rows: 4, maxlength: 2000, 'aria-label': propLabel(sp) }); ta.value = val;
      ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
      ta.addEventListener('input', function () { p.props[sp.k] = ta.value; v.dirty = true; });
      ta.addEventListener('change', function () { v.snapshot(); v.emit('change'); });
      f.appendChild(ta);
    }
    return f;
  }

  /* ---------- code editor ---------- */
  function codeEditor(v, p) {
    var ta = h('textarea', { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': t('code') }); ta.value = p.props.code;
    var gut = h('div', { class: 'gut', 'aria-hidden': 'true' });
    var msg = h('div', { class: 'cerr', 'aria-live': 'polite' }), serial = h('div', { class: 'serial', 'aria-live': 'off' });
    var ex = h('select', { 'aria-label': t('examples'), style: 'width:auto;min-width:200px' }, [h('option', { value: '', text: t('examples') + '…' })]);
    DL.EXAMPLES_CODE.forEach(function (e, i) { ex.appendChild(h('option', { value: String(i), text: tc(e.t) })); });
    ex.onchange = function () { if (ex.value === '') return; ta.value = DL.EXAMPLES_CODE[+ex.value].code; lines(); ex.value = ''; };
    var errLine = 0;
    function lines() { var n = ta.value.split('\n').length, s = ''; for (var i = 1; i <= n; i++) s += (i === errLine ? '<span class="err">' + i + '</span>' : i) + '\n'; gut.innerHTML = s; gut.scrollTop = ta.scrollTop; }
    ta.addEventListener('input', lines); ta.addEventListener('scroll', function () { gut.scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Tab') { e.preventDefault(); var s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); lines(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); upload(); }
    });
    function upload() {
      var r = DL.compileMCU(ta.value);
      if (r.err) { errLine = r.err.line; msg.className = 'cerr'; msg.textContent = t('codeErr', { n: r.err.line }) + ' ' + r.err.msg; lines(); return false; }
      errLine = 0; lines();
      v.snapshot(); p.props.code = ta.value; var st = v.sim.st[p.id]; if (st) { st.prog = undefined; }
      v.changed();
      if (!v.running) v.setPower(true);
      msg.className = 'cok'; msg.textContent = t('uploaded');
      return false;
    }
    var body = h('div', { class: 'code-wrap' }, [
      h('div', { class: 'acts', style: 'margin:0' }, [ex, h('button', { class: 'btn pri', html: icon('upload') + '<span>' + esc(t('upload')) + '</span>', onclick: upload }), h('button', { class: 'btn', html: icon('info') + '<span>' + esc(t('codeHelp')) + '</span>', onclick: function () { modal(t('codeHelp'), h('div', { html: DL.CODE_HELP_HTML() }), [{ text: t('close') }], true); } })]),
      h('div', { class: 'code-area' }, [gut, ta]),
      msg,
      h('div', {}, [h('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px' }, [h('b', { text: t('serial') }), h('button', { class: 'btn sm ghost', text: t('clear'), onclick: function () { var st = v.sim.st[p.id]; if (st) st.serial = ''; serial.textContent = ''; } })]), serial])
    ]);
    lines();
    var md2 = modal(t('code') + ' — ' + (p.name || pname('mcu')), body, null, true);
    var st0 = v.sim.st[p.id]; if (st0 && st0.err) { errLine = st0.err.line; msg.textContent = t('codeErr', { n: st0.err.line }) + ' ' + st0.err.msg; lines(); }
    var tm = setInterval(function () {
      if (!document.body.contains(serial)) { clearInterval(tm); return; }
      var st = v.sim.st[p.id];
      if (st && st.serialDirty) { serial.textContent = st.serial; serial.scrollTop = serial.scrollHeight; st.serialDirty = false; }
      if (st && st.err && st.err.line === 0 && msg.className !== 'cerr') { msg.className = 'cerr'; msg.textContent = st.err.msg; }
    }, 150);
    md2.el._onclose = function () { clearInterval(tm); };
    // keep a running program in sync
    if (st0) st0.serialDirty = true;
  }
  DL.codeEditor = codeEditor;

  /* ================= WORKSHOP ================= */
  var wView = null, ws = store.get('ws', { id: null, name: '', dirty: false }), pendingLoad = null, saveTimer = null, mm = null;
  function saveWs(circ) { store.set('wsc', circ || (wView ? wView.getCircuit() : { v: 1, parts: [], wires: [] })); store.set('ws', ws); }
  function pageWork(r) {
    var el = $('#pg-work');
    if (!wView) buildWorkshop(el);
    curView = wView;
    if (r.q && /^c=/.test(r.q)) { loadShared(r.q.slice(2)); }
    else if (pendingLoad) { wView.setCircuit(pendingLoad); pendingLoad = null; updName(); }
    $('#wpower').classList.toggle('on', wView.running);
    requestAnimationFrame(function () { wView.resize(); wView.start(); drawMini(); });
  }
  function buildWorkshop(el) {
    el.innerHTML = '';
    var stage = h('div', { class: 'stage' }, [h('canvas', { class: 'cv', id: 'wcv' })]);
    el.appendChild(stage);
    wView = makeView($('#wcv', el), { emptyText: function () { return t('emptyWork'); } });
    var initial = store.get('wsc', null);
    wView.setPower(true);
    wView.setCircuit(initial && initial.parts ? initial : DL.mk(DL.STARTER));
    // toolbar
    var bar = h('div', { class: 'wbar' });
    var partsBtn = h('button', { class: 'btn pri', html: icon('plus') + '<span>' + esc(t('parts')) + '</span>', 'aria-expanded': 'false', onclick: function () { togglePal(); } });
    bar.appendChild(partsBtn);
    bar.appendChild(h('button', { class: 'ibtn', id: 'wundo', title: t('undo') + ' (Ctrl+Z)', 'aria-label': t('undo'), html: icon('undo'), onclick: function () { wView.undo(); } }));
    bar.appendChild(h('button', { class: 'ibtn', id: 'wredo', title: t('redo') + ' (Ctrl+Y)', 'aria-label': t('redo'), html: icon('redo'), onclick: function () { wView.redo(); } }));
    var pw = h('button', { class: 'btn power', id: 'wpower', html: icon('power') + '<span>' + esc(t('on')) + '</span>', title: t('powerHint') });
    pw.onclick = function () { wView.setPower(!wView.running); };
    wView.on('power', function (on) { pw.classList.toggle('on', on); pw.querySelector('span').textContent = on ? t('on') : t('off'); });
    pw.classList.toggle('on', wView.running);
    bar.appendChild(pw);
    var sp = h('select', { class: 'speed', title: t('speed'), 'aria-label': t('speed') });
    [0.1, 0.25, 0.5, 1, 2, 5].forEach(function (x) { sp.appendChild(h('option', { value: x, text: x + '×', selected: x === 1 })); });
    sp.onchange = function () { wView.speed = +sp.value; };
    bar.appendChild(sp);
    var look = h('div', { class: 'seg', role: 'group', 'aria-label': t('look') });
    var bR = h('button', { class: S.look !== 'schem' ? 'on' : '', title: t('real'), 'aria-label': t('real'), html: icon('cube') }), bS = h('button', { class: S.look === 'schem' ? 'on' : '', title: t('schematic'), 'aria-label': t('schematic'), html: icon('schem') });
    bR.onclick = function () { S.look = 'real'; saveSettings(); setLookAll(); bR.classList.add('on'); bS.classList.remove('on'); };
    bS.onclick = function () { S.look = 'schem'; saveSettings(); setLookAll(); bS.classList.add('on'); bR.classList.remove('on'); };
    look.appendChild(bR); look.appendChild(bS); bar.appendChild(look);
    bar.appendChild(btn3d(stage, wView));
    bar.appendChild(h('span', { class: 'sp' }));
    // find
    var fb = h('div', { class: 'findbox', html: icon('search') }), fi = h('input', { type: 'search', placeholder: t('findPh'), 'aria-label': t('findPh') }), fr = h('div', { class: 'findres hidden', role: 'listbox' });
    fb.appendChild(fi); fb.appendChild(fr);
    var fsel = 0;
    function findRun() {
      var q = fi.value, res = wView.find(q); fr.innerHTML = ''; fsel = 0;
      if (!q.trim()) { fr.classList.add('hidden'); return; }
      fr.classList.remove('hidden');
      if (!res.length) { fr.appendChild(h('div', { class: 'hint', style: 'padding:8px', text: t('noResults') })); return; }
      res.slice(0, 40).forEach(function (p, i) {
        fr.appendChild(h('button', { type: 'button', role: 'option', class: i === 0 ? 'on' : '', onclick: function () { wView.selectPart(p.id, true); fr.classList.add('hidden'); fi.blur(); } }, [partThumb(p.type, 44, 30), h('span', {}, [document.createTextNode(p.name || pname(p.type)), h('small', { text: p.name ? pname(p.type) : p.id })])]));
      });
    }
    fi.addEventListener('input', findRun); fi.addEventListener('focus', findRun);
    fi.addEventListener('keydown', function (e) {
      e.stopPropagation(); var bs = $$('button', fr);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!bs.length) return; bs[fsel].classList.remove('on'); fsel = (fsel + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length; bs[fsel].classList.add('on'); bs[fsel].scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'Enter' && bs[fsel]) bs[fsel].click();
      if (e.key === 'Escape') { fr.classList.add('hidden'); fi.blur(); }
    });
    document.addEventListener('pointerdown', function (e) { if (!fb.contains(e.target)) fr.classList.add('hidden'); });
    bar.appendChild(fb);
    var nameBtn = h('button', { class: 'ws-name', id: 'wsname', title: t('rename'), onclick: function () { ask(t('rename'), t('projectName'), ws.name || '', function (n) { if (n) { ws.name = n; ws.dirty = true; updName(); saveWs(); } }); } });
    bar.appendChild(nameBtn);
    bar.appendChild(h('button', { class: 'btn', html: icon('save') + '<span>' + esc(t('save')) + '</span>', title: t('save') + ' (Ctrl+S)', onclick: function () { saveProject(); } }));
    var moreBtn = h('button', { class: 'ibtn', title: t('more'), 'aria-label': t('more'), html: icon('dots'), 'aria-haspopup': 'menu' });
    moreBtn.onclick = function (e) { e.stopPropagation(); projMenu(moreBtn); };
    bar.appendChild(moreBtn);
    el.appendChild(bar);
    // palette
    var pal = h('div', { class: 'drawer left closed', id: 'wpal', role: 'dialog', 'aria-label': t('parts') });
    pal.appendChild(h('div', { class: 'grab' }));
    pal.appendChild(h('div', { class: 'dh' }, [h('h2', { text: t('parts') }), h('button', { class: 'ibtn', 'aria-label': t('close'), title: t('close'), html: icon('x'), onclick: function () { togglePal(false); } })]));
    var ps = h('div', { class: 'pal-search', html: icon('search') }), pi = h('input', { type: 'search', placeholder: t('searchParts'), 'aria-label': t('searchParts') });
    ps.appendChild(pi); pal.appendChild(ps);
    var pb = h('div', { class: 'db' }); pal.appendChild(pb);
    function fillPal() {
      var q = pi.value.trim().toLowerCase(); pb.innerHTML = '';
      var any = false;
      DL.CATS.forEach(function (cat) {
        var types = Object.keys(DL.parts).filter(function (ty) {
          var d = DL.parts[ty]; if (d.cat !== cat) return false; if (!q) return true;
          return (tc(d.name) + ' ' + d.name.en + ' ' + d.kw + ' ' + t('c_' + cat)).toLowerCase().indexOf(q) >= 0;
        });
        if (!types.length) return; any = true;
        pb.appendChild(h('div', { class: 'pcat', text: t('c_' + cat) }));
        var g = h('div', { class: 'pgrid' });
        types.forEach(function (ty) {
          var tile = h('button', { class: 'ptile', type: 'button', draggable: 'true', title: tc(DL.parts[ty].name) }, [partThumb(ty, 72, 46), h('span', { text: tc(DL.parts[ty].name) })]);
          tile.addEventListener('click', function () { wView.add(ty); if (window.innerWidth < 761) togglePal(false); });
          tile.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/x-diylab', ty); e.dataTransfer.effectAllowed = 'copy'; });
          g.appendChild(tile);
        });
        pb.appendChild(g);
      });
      if (!any) pb.appendChild(h('p', { class: 'hint', text: t('noResults') }));
    }
    pi.addEventListener('input', fillPal); pi.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { var f = pb.querySelector('.ptile'); if (f) f.click(); } });
    fillPal(); DL.refillPal = fillPal;
    el.appendChild(pal);
    function togglePal(on) { if (on === undefined) on = pal.classList.contains('closed'); pal.classList.toggle('closed', !on); partsBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on && window.innerWidth > 760) setTimeout(function () { pi.focus(); }, 60); }
    var cvs = $('#wcv');
    cvs.addEventListener('dragover', function (e) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    cvs.addEventListener('drop', function (e) { e.preventDefault(); var ty = e.dataTransfer.getData('text/x-diylab'); if (!DL.parts[ty]) return; var w = wView.evWorld(e); wView.add(ty, w[0], w[1]); });
    // inspector
    var ins = h('div', { class: 'drawer right closed', id: 'winsp', role: 'dialog', 'aria-label': t('inspector') });
    el.appendChild(ins);
    wView.on('select', function () { inspector(ins, wView); if (window.innerWidth < 761 && (wView.sel.size || wView.selW.size)) togglePal(false); });
    wView.on('rename', function () { inspector(ins, wView, true); });
    wView.on('event', viewEvent);
    wView.on('change', function () { ws.dirty = true; updName(); clearTimeout(saveTimer); saveTimer = setTimeout(function () { saveWs(); }, 700); drawMini(); });
    wView.on('cam', drawMiniSoon); wView.on('moving', drawMiniSoon);
    wView.on('tapempty', function () { if (window.innerWidth < 761) togglePal(false); });
    // zoom controls
    el.appendChild(h('div', { class: 'zoomc' }, [
      h('button', { class: 'ibtn', title: t('zoomIn'), 'aria-label': t('zoomIn'), html: icon('plus'), onclick: function () { wView.zoomBy(1.25); drawMiniSoon(); } }),
      h('button', { class: 'ibtn', title: t('zoomOut'), 'aria-label': t('zoomOut'), html: icon('minus'), onclick: function () { wView.zoomBy(0.8); drawMiniSoon(); } }),
      h('button', { class: 'ibtn', title: t('fit') + ' (F)', 'aria-label': t('fit'), html: icon('fit'), onclick: function () { wView.fit(); setTimeout(drawMini, 420); } })
    ]));
    // minimap
    mm = h('div', { class: 'minimap', title: t('minimap') }, [h('canvas')]);
    el.appendChild(mm);
    var mmDrag = false;
    function mmGo(e) { var r = mm.getBoundingClientRect(), b = mm._b; if (!b) return; wView.cam.x = b.x0 + (e.clientX - r.left) / b.s; wView.cam.y = b.y0 + (e.clientY - r.top) / b.s; wView.dirty = true; drawMini(); }
    mm.addEventListener('pointerdown', function (e) { mmDrag = true; mm.setPointerCapture(e.pointerId); mmGo(e); });
    mm.addEventListener('pointermove', function (e) { if (mmDrag) mmGo(e); });
    mm.addEventListener('pointerup', function () { mmDrag = false; });
    // status
    var stt = h('div', { class: 'status', 'aria-live': 'off' }); el.appendChild(stt);
    var lastS = '';
    wView.on('tick', function () {
      if (!wView.alive) return;
      var n = wView.c.parts.length, s;
      if (!wView.running) s = '<span>' + esc(t('off')) + '</span> · <b>' + n + '</b> ' + esc(t('partsN'));
      else {
        var short = false; for (var id in wView.sim.st) if (wView.sim.st[id].short) short = true;
        s = '<b>' + (wView.sim.t || 0).toFixed(1) + ' s</b> · <b>' + n + '</b> ' + esc(t('partsN'));
        if (!wView.sim.ok) s += ' · <span class="warn">' + esc(t('cantSolve')) + '</span>';
        else if (short) s += ' · <span class="warn">' + esc(t('shortCircuit')) + '</span>';
        else if (wView.sim.dyn && wView.lag < 0.7) s += ' · <span>' + esc(t('slowed')) + '</span>';
      }
      if (s !== lastS) { stt.innerHTML = s; lastS = s; }
      $('#wundo').disabled = !wView.undoS.length; $('#wredo').disabled = !wView.redoS.length;
    });
    updName();
  }
  function updName() {
    var b = $('#wsname'); if (!b) return;
    b.innerHTML = ''; b.appendChild(document.createTextNode(ws.name || t('untitled')));
    if (ws.dirty) b.appendChild(h('i', { title: t('unsaved') }));
  }
  var mmT = null;
  function drawMiniSoon() { if (mmT) return; mmT = setTimeout(function () { mmT = null; drawMini(); }, 60); }
  function drawMini() {
    if (!mm || !wView) return;
    var c = mm.querySelector('canvas'), r = mm.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!r.width) return;
    c.width = r.width * dpr; c.height = r.height * dpr;
    var g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    var tl = wView.toWorld(0, 0), br = wView.toWorld(wView.W, wView.H), b = [tl[0], tl[1], br[0], br[1]];
    wView.c.parts.forEach(function (p) { var q = DL.partBox(p); b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); });
    var pad = 60; b[0] -= pad; b[1] -= pad; b[2] += pad; b[3] += pad;
    var s = Math.min(r.width / (b[2] - b[0]), r.height / (b[3] - b[1]));
    var ox = (r.width - (b[2] - b[0]) * s) / 2, oy = (r.height - (b[3] - b[1]) * s) / 2;
    mm._b = { x0: b[0] - ox / s, y0: b[1] - oy / s, s: s };
    var cs = getComputedStyle(document.documentElement);
    g.fillStyle = cs.getPropertyValue('--cv-bg'); g.fillRect(0, 0, r.width, r.height);
    g.fillStyle = cs.getPropertyValue('--muted');
    wView.c.parts.forEach(function (p) { var q = DL.partBox(p); g.fillStyle = wView.sel.has(p.id) ? cs.getPropertyValue('--accent') : cs.getPropertyValue('--faint'); g.fillRect(ox + (q[0] - b[0]) * s, oy + (q[1] - b[1]) * s, Math.max(2, (q[2] - q[0]) * s), Math.max(2, (q[3] - q[1]) * s)); });
    g.strokeStyle = cs.getPropertyValue('--accent'); g.lineWidth = 1.5;
    g.strokeRect(ox + (tl[0] - b[0]) * s, oy + (tl[1] - b[1]) * s, (br[0] - tl[0]) * s, (br[1] - tl[1]) * s);
  }
  function projMenu(anchor) {
    var old = $('.menu'); if (old) { old.remove(); return; }
    var m = h('div', { class: 'menu', role: 'menu' });
    function item(ic, label, fn) { m.appendChild(h('button', { role: 'menuitem', html: icon(ic) + '<span>' + esc(label) + '</span>', onclick: function () { m.remove(); fn(); } })); }
    item('file', t('newProject'), newProject);
    item('folder', t('openProject'), function () { go('#/projects'); });
    item('save', t('saveAs'), function () { saveProject(true); });
    m.appendChild(h('hr'));
    item('download', t('exportFile'), exportFile);
    item('upload', t('importFile'), importFile);
    item('link', t('shareLink'), shareLink);
    m.appendChild(h('hr'));
    item('fit', t('fit'), function () { wView.fit(); });
    item('box', t('selectAll'), function () { wView.selectAll(); });
    item('trash', t('clearAll'), function () { confirmBox(t('clearAll'), t('clearAllText'), function () { wView.snapshot(); wView.c.parts = []; wView.c.wires = []; wView.sel.clear(); wView.selW.clear(); wView.changed(); wView.emit('select'); }); });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect();
    m.style.top = (r.bottom + 6) + 'px'; m.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    if (window.innerWidth < 761) { m.style.position = 'fixed'; }
    else m.style.position = 'fixed';
    setTimeout(function () { document.addEventListener('pointerdown', function cl(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('pointerdown', cl); } }); }, 0);
  }
  function newProject() {
    var go2 = function () { ws = { id: null, name: '', dirty: false }; wView.setCircuit({ v: 1, parts: [], wires: [] }); saveWs(); updName(); drawMini(); };
    if (ws.dirty && wView.c.parts.length) confirmBox(t('newProject'), t('replaceText'), go2); else go2();
  }
  function projIndex() { return store.get('projects', []); }
  function saveProject(asNew) {
    var doSave = function (name) {
      var list = projIndex(), id = asNew || !ws.id ? 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36) : ws.id;
      var circ = wView.getCircuit(), thumb = wView.thumb(320, 200);
      if (!store.set('proj.' + id, circ)) return;
      list = list.filter(function (x) { return x.id !== id; });
      list.unshift({ id: id, name: name, updated: Date.now(), thumb: thumb, n: circ.parts.length });
      if (!store.set('projects', list)) return;
      ws.id = id; ws.name = name; ws.dirty = false; saveWs(circ); updName(); toast(t('saved'));
    };
    if (!ws.id || asNew || !ws.name) ask(asNew ? t('saveAs') : t('save'), t('projectName'), ws.name || '', function (n) { doSave(n || t('untitled')); });
    else doSave(ws.name);
  }
  function exportFile() {
    var data = JSON.stringify({ app: 'DIYLab', v: 1, name: ws.name || t('untitled'), circuit: wView.getCircuit() }, null, 1);
    var a = h('a', { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: (ws.name || 'circuit').replace(/[^\w\- ]+/g, '').slice(0, 40) + '.diylab.json' });
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function importFile() {
    var inp = h('input', { type: 'file', accept: '.json,application/json' });
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      if (f.size > 5e6) { toast(t('importFail'), true); return; }
      f.text().then(function (txt) {
        var o = JSON.parse(txt), circ = DL.sanitize(o.circuit || o);
        if (!circ.parts.length) throw new Error('empty');
        var load = function () { ws = { id: null, name: String(o.name || f.name.replace(/\.diylab\.json$|\.json$/, '')).slice(0, 60), dirty: true }; wView.setCircuit(circ); saveWs(); updName(); drawMini(); go('#/workshop'); };
        if (ws.dirty && wView.c.parts.length) confirmBox(t('replaceTitle'), t('replaceText'), load); else load();
      }).catch(function () { toast(t('importFail'), true); });
    };
    inp.click();
  }
  function b64u(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64u(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function shareLink() {
    var json = JSON.stringify({ n: ws.name || '', c: wView.getCircuit() });
    var done = function (code) {
      var url = location.href.split('#')[0] + '#/workshop?c=' + code;
      if (url.length > 60000) { toast(t('tooBig'), true); return; }
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast(t('linkCopied')); }, function () { modal(t('shareLink'), h('textarea', { rows: 5, text: url, readonly: true }), [{ text: t('close') }]); });
    };
    if (window.CompressionStream) {
      new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer().then(function (buf) { done('z' + b64u(new Uint8Array(buf))); });
    } else done('j' + b64u(new TextEncoder().encode(json)));
  }
  function loadShared(code) {
    var fail = function () { toast(t('importFail'), true); history.replaceState(null, '', '#/workshop'); };
    var apply = function (txt) {
      var o; try { o = JSON.parse(txt); } catch (e) { return fail(); }
      var circ = DL.sanitize(o.c); if (!circ.parts.length) return fail();
      var load = function () { ws = { id: null, name: String(o.n || t('shared')).slice(0, 60), dirty: true }; wView.setCircuit(circ); saveWs(); updName(); drawMini(); };
      history.replaceState(null, '', '#/workshop');
      if (ws.dirty && wView.c.parts.length) confirmBox(t('replaceTitle'), t('replaceText'), load); else load();
    };
    try {
      var bytes = unb64u(code.slice(1));
      if (code[0] === 'z' && window.DecompressionStream) new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text().then(apply, fail);
      else if (code[0] === 'j') apply(new TextDecoder().decode(bytes));
      else fail();
    } catch (e) { fail(); }
  }

  /* ================= PROJECTS ================= */
  function pageProjects() {
    var el = $('#pg-projects'); el.innerHTML = '';
    var w = h('div', { class: 'wrap' });
    w.appendChild(h('div', { class: 'sec-h', style: 'margin-top:0' }, [h('div', {}, [h('h1', { style: 'margin:0', text: t('projectsTitle') }), h('p', { class: 'hint', style: 'margin:4px 0 0', text: t('projectsLead') })]),
      h('div', { class: 'acts', style: 'margin:0' }, [h('button', { class: 'btn pri', html: icon('plus') + '<span>' + esc(t('newProject')) + '</span>', onclick: function () { if (!wView) { go('#/workshop'); setTimeout(newProject, 50); } else { go('#/workshop'); newProject(); } } }), h('button', { class: 'btn', html: icon('upload') + '<span>' + esc(t('importFile')) + '</span>', onclick: function () { if (!wView) { go('#/workshop'); } setTimeout(importFile, 50); } })])]));
    var list = projIndex();
    w.appendChild(h('h2', { style: 'font-size:19px;margin:22px 0 12px', text: t('myProjects') }));
    if (!list.length) w.appendChild(h('div', { class: 'empty', text: t('noProjects') }));
    else {
      var g = h('div', { class: 'pjgrid' });
      list.forEach(function (it) {
        var open = function () { var c = store.get('proj.' + it.id, null); if (!c) { toast(t('importFail'), true); return; } var load = function () { ws = { id: it.id, name: it.name, dirty: false }; pendingLoad = DL.sanitize(c); saveWs(pendingLoad); go('#/workshop'); }; if (wView && ws.dirty && wView.c.parts.length && ws.id !== it.id) confirmBox(t('replaceTitle'), t('replaceText'), load); else load(); };
        var th = h('button', { class: 'th', 'aria-label': t('open') + ' ' + it.name, onclick: open });
        if (it.thumb && /^data:image\/(jpeg|png);base64,/.test(it.thumb)) th.appendChild(h('img', { src: it.thumb, alt: '' }));
        g.appendChild(h('div', { class: 'card pj' }, [th, h('div', { class: 'bd' }, [h('b', { text: it.name }), h('small', { text: new Date(it.updated).toLocaleString(lang) + ' · ' + (it.n || 0) + ' ' + t('partsN') }),
          h('div', { class: 'row' }, [
            h('button', { class: 'btn sm pri', text: t('open'), onclick: open }),
            h('button', { class: 'btn sm', text: t('rename'), onclick: function () { ask(t('rename'), t('projectName'), it.name, function (n) { if (!n) return; var l = projIndex(); l.forEach(function (x) { if (x.id === it.id) x.name = n; }); store.set('projects', l); if (ws.id === it.id) { ws.name = n; saveWs(); updName(); } pageProjects(); }); } }),
            h('button', { class: 'btn sm danger', text: t('delete'), onclick: function () { confirmBox(t('delete'), t('confirmDelete', { n: it.name }), function () { store.set('projects', projIndex().filter(function (x) { return x.id !== it.id; })); store.del('proj.' + it.id); if (ws.id === it.id) { ws.id = null; ws.dirty = true; saveWs(); updName(); } pageProjects(); }, t('delete')); } })
          ])])]));
      });
      w.appendChild(g);
    }
    w.appendChild(h('h2', { style: 'font-size:19px;margin:30px 0 12px', text: t('examples') }));
    var eg = h('div', { class: 'pjgrid' });
    DL.EXAMPLES.forEach(function (ex) {
      var cv = h('canvas', { style: 'width:100%;height:100%' });
      var th = h('button', { class: 'th', 'aria-label': tc(ex.t), onclick: function () { openInWorkshop(DL.mk(ex.c), tc(ex.t)); } }, [cv]);
      eg.appendChild(h('div', { class: 'card pj' }, [th, h('div', { class: 'bd' }, [h('b', { text: tc(ex.t) }), h('small', { text: tc(ex.d) }), h('div', { class: 'row' }, [h('button', { class: 'btn sm', text: t('open'), onclick: function () { openInWorkshop(DL.mk(ex.c), tc(ex.t)); } })])])]));
      requestAnimationFrame(function () { exampleThumb(cv, ex); });
    });
    w.appendChild(eg);
    el.appendChild(w);
  }
  var thumbView = null;
  function exampleThumb(cv, ex) {
    var r = cv.getBoundingClientRect(); if (!r.width) return;
    if (!thumbView) { thumbView = new DL.View(document.createElement('canvas'), { edit: false }); thumbView.schem = false; thumbView.running = false; }
    thumbView.theme(); thumbView.schem = S.look === 'schem';
    thumbView.setCircuit(DL.mk(ex.c), true);
    var url = thumbView.thumb(Math.round(r.width * 1.5), Math.round(r.height * 1.5));
    var img = new Image(); img.onload = function () { var g = cv.getContext('2d'); cv.width = img.width; cv.height = img.height; g.drawImage(img, 0, 0); }; img.src = url;
  }

  /* ================= COMPONENTS ================= */
  var compCat = 'all', compQ = '';
  function pageComps() {
    var el = $('#pg-comps'); el.innerHTML = '';
    var w = h('div', { class: 'wrap' });
    w.appendChild(h('h1', { text: t('compsTitle') })); w.appendChild(h('p', { class: 'hint', style: 'margin-top:-4px', text: t('compsLead', { n: Object.keys(DL.parts).length }) }));
    var sr = h('div', { class: 'search', html: icon('search') }), si = h('input', { type: 'search', placeholder: t('searchParts'), value: compQ, 'aria-label': t('searchParts') }); sr.appendChild(si);
    var chips = h('div', { class: 'chips', role: 'group' });
    ['all'].concat(DL.CATS).forEach(function (c) { var b = h('button', { class: 'chip' + (c === compCat ? ' on' : ''), type: 'button', text: c === 'all' ? t('all') : t('c_' + c), 'aria-pressed': c === compCat ? 'true' : 'false' }); b.onclick = function () { compCat = c; $$('.chip', chips).forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); fill(); }; chips.appendChild(b); });
    w.appendChild(h('div', { class: 'ctools' }, [sr, chips]));
    var grid = h('div', { class: 'cgrid' }); w.appendChild(grid);
    function fill() {
      var q = compQ.trim().toLowerCase(); grid.innerHTML = '';
      Object.keys(DL.parts).forEach(function (ty) {
        var d = DL.parts[ty]; if (compCat !== 'all' && d.cat !== compCat) return;
        if (q && (tc(d.name) + ' ' + d.name.en + ' ' + d.kw).toLowerCase().indexOf(q) < 0) return;
        var info = DL.INFO[ty] || {};
        grid.appendChild(h('a', { class: 'card ccard', href: '#/component/' + ty }, [partThumb(ty, 180, 96, S.look === 'schem'), h('b', { text: tc(d.name) }), h('span', { text: tc(info.s) })]));
      });
      if (!grid.children.length) grid.appendChild(h('p', { class: 'hint', text: t('noResults') }));
    }
    si.addEventListener('input', function () { compQ = si.value; fill(); });
    fill(); w.appendChild(h('p', { class: 'foot', text: t('footer') })); el.appendChild(w);
  }
  var cView = null;
  function pageComp(r) {
    var ty = r.arg, d = DL.parts[ty]; if (!d) { go('#/components'); return; }
    var info = DL.INFO[ty] || {}, el = $('#pg-comp'); el.innerHTML = '';
    var w = h('div', { class: 'wrap' });
    w.appendChild(h('a', { class: 'btn sm ghost', href: '#/components', html: icon('left') + '<span>' + esc(t('allComps')) + '</span>', style: 'margin-bottom:10px' }));
    var stage = h('div', { class: 'stage' }, [h('canvas', { class: 'cv' }), h('div', { class: 'stagebar' })]);
    var inf = h('div', { class: 'info' });
    inf.appendChild(h('div', { class: 'hint', style: 'font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:var(--accent)', text: t('c_' + d.cat) }));
    inf.appendChild(h('h1', { text: tc(d.name) }));
    if (info.s) inf.appendChild(h('p', { style: 'font-size:17px;color:var(--muted)', text: tc(info.s) }));
    if (lang !== 'en' && lang !== 'de') inf.appendChild(h('p', { class: 'hint', text: t('contentLang') }));
    [['what', 'whatItIs'], ['how', 'howWorks'], ['use', 'whereUsed']].forEach(function (k) { if (info[k[0]]) { inf.appendChild(h('h2', { text: t(k[1]) })); inf.appendChild(h('p', { html: md(tc(info[k[0]])) })); } });
    if (info.f) { inf.appendChild(h('h2', { text: t('formula') })); var fbx = h('div', { class: 'box math', style: 'margin:6px 0' }); tc(info.f).split('\n').forEach(function (l) { fbx.appendChild(h('div', { class: 'f', text: l })); }); inf.appendChild(fbx); }
    if (d.pins.length) {
      inf.appendChild(h('h2', { text: t('pins') }));
      var tb = h('table', { class: 'pintab' }), seen = {};
      d.pins.forEach(function (pp, i) { var n = pp.n || String(i + 1); if (seen[n]) return; seen[n] = 1; var pd = info.pins && tc(info.pins)[n] ? tc(info.pins)[n] : ''; tb.appendChild(h('tr', {}, [h('td', { text: n }), h('td', { text: pd })])); });
      inf.appendChild(tb);
    }
    if (d.spec && d.spec.length) { inf.appendChild(h('h2', { text: t('settingsOf') })); var sp = h('p'); d.spec.forEach(function (s) { sp.appendChild(h('span', { class: 'kv', text: propLabel(s) })); }); inf.appendChild(sp); }
    inf.appendChild(h('div', { class: 'acts', style: 'margin-top:18px' }, [h('button', { class: 'btn pri', html: icon('plus') + '<span>' + esc(t('addToWork')) + '</span>', onclick: function () { if (!wView) { go('#/workshop'); setTimeout(function () { wView.add(ty); }, 80); } else { go('#/workshop'); setTimeout(function () { wView.add(ty); }, 30); } } }),
      info.demo ? h('button', { class: 'btn', html: icon('bench') + '<span>' + esc(t('demoToWork')) + '</span>', onclick: function () { openInWorkshop(cView.getCircuit(), tc(d.name)); } }) : null]));
    w.appendChild(h('div', { class: 'cdetail' }, [h('div', {}, [stage, h('p', { class: 'hint', style: 'margin-top:8px', text: info.demo ? t('demoHint') : t('previewHint') })]), inf]));
    // related lessons
    var rel = DL.LESSONS.filter(function (l) { return (l.c.parts || []).some(function (p) { return p[1] === ty; }); }).slice(0, 6);
    if (rel.length) { w.appendChild(h('h2', { style: 'font-size:19px;margin:30px 0 10px', text: t('relLessons') })); var rl = h('div', { class: 'acts' }); rel.forEach(function (l) { rl.appendChild(h('a', { class: 'btn sm', href: '#/lesson/' + l.id, text: tc(l.t) })); }); w.appendChild(rl); }
    el.appendChild(w);
    if (cView) { cView.stop(); views.splice(views.indexOf(cView), 1); if (cView.ro) cView.ro.disconnect(); }
    cView = makeView(stage.querySelector('canvas'), { maxFit: 2.2, padTop: function () { var b = stage.querySelector('.stagebar'); return b ? b.offsetHeight + 8 : 0; } });
    curView = cView;
    cView.setPower(true);
    cView.setCircuit(info.demo ? DL.mk(info.demo) : DL.mk({ parts: [['x', ty, 0, 0, 0]] }));
    var sins = h('div', { class: 'drawer right closed', style: 'top:56px;width:250px' }); stage.appendChild(sins);
    cView.on('select', function () { inspector(sins, cView); });
    cView.on('event', viewEvent);
    buildStageBar(stage.querySelector('.stagebar'), cView, {});
    stage.querySelector('.stagebar').appendChild(h('span', { style: 'flex:1' }));
    stage.querySelector('.stagebar').appendChild(h('button', { class: 'ibtn', title: t('fit'), 'aria-label': t('fit'), html: icon('fit'), onclick: function () { fitAny(stage, cView); } }));
    requestAnimationFrame(function () { cView.resize(); cView.fit(true); cView.start(); });
  }

  /* ================= SETTINGS ================= */
  function pageSettings() {
    var el = $('#pg-settings'); el.innerHTML = '';
    var w = h('div', { class: 'wrap set' });
    w.appendChild(h('h1', { text: t('settings') }));
    var g1 = h('div', { class: 'card grp' });
    var ls = langSelect(); ls.style.minWidth = '200px';
    g1.appendChild(row(t('language'), t('langNote'), ls));
    var th = h('select', { 'aria-label': t('theme') }); [['system', t('system')], ['light', t('light')], ['dark', t('dark')]].forEach(function (o) { th.appendChild(h('option', { value: o[0], text: o[1], selected: S.theme === o[0] })); });
    th.onchange = function () { S.theme = th.value; saveSettings(); applyTheme(); };
    g1.appendChild(row(t('theme'), '', th));
    var lk = h('select', { 'aria-label': t('look') }); [['real', t('real')], ['schem', t('schematic')]].forEach(function (o) { lk.appendChild(h('option', { value: o[0], text: o[1], selected: S.look === o[0] })); });
    lk.onchange = function () { S.look = lk.value; saveSettings(); setLookAll(); };
    g1.appendChild(row(t('look'), t('lookNote'), lk));
    w.appendChild(g1);
    var g2 = h('div', { class: 'card grp' });
    g2.appendChild(row(t('currentFlow'), t('currentNote'), tog(S.current, function (v) { S.current = v; views.forEach(function (x) { x.showCurrent = v; x.dirty = true; }); })));
    g2.appendChild(row(t('labels'), '', tog(S.labels, function (v) { S.labels = v; views.forEach(function (x) { x.showLabels = v; x.dirty = true; }); })));
    g2.appendChild(row(t('sound'), t('soundNote'), tog(S.sound, function (v) { S.sound = v; DL.sound.on = v; if (!v && DL.sound.ctx) DL.sound.set(null, 0); })));
    w.appendChild(g2);
    var g3 = h('div', { class: 'card grp' });
    g3.appendChild(row(t('resetProgress'), t('resetNote'), h('button', { class: 'btn danger', text: t('reset'), onclick: function () { confirmBox(t('resetProgress'), t('resetNote'), function () { prog = {}; store.set('progress', prog); toast(t('done')); }, t('reset')); } })));
    g3.appendChild(row(t('keys'), t('keysNote'), h('span')));
    w.appendChild(g3);
    var g4 = h('div', { class: 'card grp' });
    g4.appendChild(h('div', { class: 'row' }, [h('div', {}, [h('b', { text: t('privacy') }), h('small', { text: t('privacyText') })])]));
    w.appendChild(g4);
    w.appendChild(h('p', { class: 'foot', text: t('footer') }));
    el.appendChild(w);
    function row(title, note, ctl) { return h('div', { class: 'row' }, [h('div', {}, [h('b', { text: title }), note ? h('small', { text: note }) : null]), ctl]); }
    function tog(val, fn) { var cb = h('input', { type: 'checkbox', checked: !!val, 'aria-label': '' }); cb.onchange = function () { fn(cb.checked); saveSettings(); }; return h('label', { class: 'toggle' }, [cb, h('i')]); }
  }
  function langSelect() {
    var sel = h('select', { class: 'langsel', 'aria-label': t('language'), title: t('language') });
    Object.keys(I).forEach(function (c) { sel.appendChild(h('option', { value: c, text: I[c]._n, selected: c === lang })); });
    var og = h('optgroup', { label: t('more') });
    (window.DL_MORE_LANGS || []).forEach(function (l) { og.appendChild(h('option', { value: 'gt:' + l[0], text: l[1] })); });
    sel.appendChild(og);
    sel.addEventListener('change', function () {
      var v = sel.value;
      if (v.indexOf('gt:') === 0) { sel.value = lang; confirmBox(t('more'), t('moreNote'), function () { googleTranslate(v.slice(3)); }); return; }
      S.lang = v; saveSettings(); lang = v; DL.lang = v; applyLang();
    });
    return sel;
  }
  function googleTranslate(code) {
    var host = location.hostname.replace(/-/g, '--').replace(/\./g, '-') + '.translate.goog';
    if (!/\.github\.io$/.test(location.hostname)) { toast(t('gtOnline'), true); return; }
    location.href = 'https://' + host + location.pathname + '?_x_tr_sl=en&_x_tr_tl=' + encodeURIComponent(code) + '&_x_tr_hl=' + encodeURIComponent(code) + location.hash;
  }
  function applyLang() {
    var d = I[lang] || I.en;
    document.documentElement.lang = lang; document.documentElement.dir = d._rtl ? 'rtl' : 'ltr';
    $$('[data-t]').forEach(function (e) { e.textContent = t(e.getAttribute('data-t')); });
    $$('[data-tt]').forEach(function (e) { e.title = t(e.getAttribute('data-tt')); e.setAttribute('aria-label', t(e.getAttribute('data-tt'))); });
    var tl = $('#topLang'); tl.replaceWith(Object.assign(langSelect(), { id: 'topLang' }));
    thumbCache = {};
    // rebuild pages that hold translated text
    if (wView) { var c = wView.getCircuit(), cam = wView.cam, run = wView.running; views.splice(views.indexOf(wView), 1); wView.stop(); wView = null; buildWorkshop($('#pg-work')); wView.setPower(run); wView.setCircuit(c, true); wView.cam = cam; }
    if (lView) { views.splice(views.indexOf(lView), 1); lView.stop(); lView = null; lState = null; }
    render(true);
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (modalStack.length) { if (e.key === 'Escape') modalStack[modalStack.length - 1].close(); return; }
    var tag = (e.target && e.target.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable)) return;
    var v = curView; if (!v) return;
    if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S') && v === wView) { e.preventDefault(); saveProject(); return; }
    if (e.key === ' ' && v === wView) { e.preventDefault(); v.setPower(!v.running); return; }
    if (v.key(e)) e.preventDefault();
  });
  window.addEventListener('beforeunload', function () { if (wView) saveWs(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && wView) saveWs(); });

  /* ---------- start ---------- */
  function init() {
    DL.sound.on = S.sound;
    var top = $('.top');
    $('#themeBtn').addEventListener('click', function () { var dark = document.documentElement.getAttribute('data-theme') === 'dark'; S.theme = dark ? 'light' : 'dark'; saveSettings(); applyTheme(); });
    $$('[data-ic]').forEach(function (e) { e.insertAdjacentHTML('afterbegin', icon(e.getAttribute('data-ic'))); });
    var ls = langSelect(); ls.id = 'topLang'; $('#topLang').replaceWith(ls);
    var d = I[lang] || I.en; document.documentElement.lang = lang; document.documentElement.dir = d._rtl ? 'rtl' : 'ltr';
    $$('[data-t]').forEach(function (e) { e.textContent = t(e.getAttribute('data-t')); });
    $$('[data-tt]').forEach(function (e) { e.title = t(e.getAttribute('data-tt')); e.setAttribute('aria-label', t(e.getAttribute('data-tt'))); });
    applyTheme();
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
