/* Simple DIYLab: a plain interface over the DIYLab circuit engine.
 * Black-and-white schematics, lessons, a free workbench with saving, and a parts guide.
 * All user text goes through textContent or esc() before it reaches the page. */
(function () {
  'use strict';
  var DL = window.DL;
  var $ = function (s) { return document.querySelector(s); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function h(tag, a, kids) {
    var e = document.createElement(tag);
    for (var k in a || {}) { var v = a[k]; if (v == null || v === false) continue; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
    (kids || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('sdiylab.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('sdiylab.' + k, JSON.stringify(v)); return true; } catch (e) { alert(t('full')); return false; } }
  };

  /* ---------- text (English and German) ---------- */
  var TX = {
    en: { lessons: 'Lessons', bench: 'Workbench', parts: 'Parts', dark: 'Dark', light: 'Light', intro: 'Learn electronics with circuits that really work. Every lesson has a live circuit: tap switches and buttons, drag from a pin to add a wire, drag parts to move them.',
      done: 'done', power: 'Power', on: 'on', off: 'off', reset: 'Reset', fit: 'Fit', code: 'Code', task: 'Your turn', maths: 'Maths', quiz: 'Quick check', right: 'Right.', wrong: 'Not quite, try again.', next: 'Next', prev: 'Back', lessonDone: 'Lesson complete.',
      add: 'Add', addPart: 'Add a part', find: 'Find on the board', undo: 'Undo', redo: 'Redo', rotate: 'Rotate', del: 'Delete', dup: 'Copy', name: 'Name', zoomIn: 'Zoom in', zoomOut: 'Zoom out', clear: 'Clear all',
      project: 'Project', projName: 'Project name', save: 'Save', open: 'Open', saved: 'Saved.', myProj: 'Saved projects', none: 'Nothing saved yet.', exportF: 'Download file', importF: 'Open file', newP: 'New', sure: 'Remove everything from the board?', delP: 'Delete this project?', badFile: 'This file is not a DIYLab circuit.',
      selected: 'Selected part', nothingSel: 'Tap a part to change it.', readings: 'Readings', upload: 'Upload and run', uploaded: 'Uploaded, the program is running.', codeErr: 'Error in line', serial: 'Serial monitor', examples: 'Examples',
      what: 'What it is', how: 'How it works', use: 'Where it is used', formula: 'Formula', pins: 'Pins', demo: 'Live demo', toBench: 'Put on the workbench', all: 'All parts', search: 'Search parts', blown: 'A fuse blew.', burnt: 'A part burnt out: too much current.', full: 'Storage is full.', nparts: 'parts', starter: 'Tap the switch! Then add parts with the box above.', help: 'Tap a part to select it, drag it to move it, drag from a pin to draw a wire, drag the empty board to move around, pinch or scroll to zoom. Keys: R rotate, Delete remove, Ctrl+Z undo.', wire: 'Wire' },
    de: { lessons: 'Lektionen', bench: 'Werkbank', parts: 'Bauteile', dark: 'Dunkel', light: 'Hell', intro: 'Elektronik lernen mit Schaltungen, die wirklich funktionieren. Jede Lektion hat eine Live-Schaltung: Schalter und Taster antippen, von einem Pin ziehen für einen Draht, Bauteile ziehen zum Verschieben.',
      done: 'fertig', power: 'Strom', on: 'an', off: 'aus', reset: 'Zurücksetzen', fit: 'Einpassen', code: 'Code', task: 'Deine Aufgabe', maths: 'Rechnung', quiz: 'Kurze Frage', right: 'Richtig.', wrong: 'Nicht ganz, versuch es nochmal.', next: 'Weiter', prev: 'Zurück', lessonDone: 'Lektion geschafft.',
      add: 'Hinzufügen', addPart: 'Bauteil hinzufügen', find: 'Auf der Werkbank finden', undo: 'Rückgängig', redo: 'Wiederholen', rotate: 'Drehen', del: 'Löschen', dup: 'Kopieren', name: 'Name', zoomIn: 'Vergrößern', zoomOut: 'Verkleinern', clear: 'Alles löschen',
      project: 'Projekt', projName: 'Projektname', save: 'Speichern', open: 'Öffnen', saved: 'Gespeichert.', myProj: 'Gespeicherte Projekte', none: 'Noch nichts gespeichert.', exportF: 'Datei herunterladen', importF: 'Datei öffnen', newP: 'Neu', sure: 'Alles von der Werkbank entfernen?', delP: 'Dieses Projekt löschen?', badFile: 'Diese Datei ist keine DIYLab-Schaltung.',
      selected: 'Ausgewähltes Bauteil', nothingSel: 'Tippe ein Bauteil an, um es zu ändern.', readings: 'Messwerte', upload: 'Hochladen und starten', uploaded: 'Hochgeladen, das Programm läuft.', codeErr: 'Fehler in Zeile', serial: 'Serieller Monitor', examples: 'Beispiele',
      what: 'Was es ist', how: 'Wie es funktioniert', use: 'Wo es benutzt wird', formula: 'Formel', pins: 'Anschlüsse', demo: 'Live-Demo', toBench: 'Auf die Werkbank legen', all: 'Alle Bauteile', search: 'Bauteile suchen', blown: 'Eine Sicherung ist durchgebrannt.', burnt: 'Ein Bauteil ist durchgebrannt: zu viel Strom.', full: 'Der Speicher ist voll.', nparts: 'Bauteile', starter: 'Tippe den Schalter an! Dann füge oben Bauteile hinzu.', help: 'Bauteil antippen zum Auswählen, ziehen zum Verschieben, von einem Pin ziehen für einen Draht, leere Fläche ziehen zum Bewegen, mit zwei Fingern oder dem Mausrad zoomen. Tasten: R drehen, Entf löschen, Strg+Z rückgängig.', wire: 'Draht' }
  };
  var lang = store.get('lang', (navigator.language || 'en').slice(0, 2) === 'de' ? 'de' : 'en');
  function t(k) { return TX[lang][k] || TX.en[k] || k; }
  function tc(o) { return !o ? '' : typeof o === 'string' ? o : o[lang] || o.en || ''; }
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>'); }
  function pname(ty) { return tc(DL.parts[ty].name); }
  DL.lang = lang;

  var theme = store.get('theme', window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  function applyTheme() { document.documentElement.setAttribute('data-theme', theme); $('#dark').textContent = theme === 'dark' ? t('light') : t('dark'); if (view) view.theme(); }

  /* ---------- one canvas view at a time ---------- */
  var view = null, timer = null;
  function board(circ, opts) {
    if (view) { view.stop(); view = null; }
    clearInterval(timer);
    var cv = h('canvas', { 'aria-label': 'circuit' }), box = h('div', { class: 'board' }, [cv]);
    setTimeout(function () {
      view = new DL.View(cv, Object.assign({ schem: true, mono: true, maxFit: 1.6 }, opts || {}));
      view.schem = true; view.mono = true; view.showCurrent = true; view.showLabels = true;
      view.setCircuit(circ); view.setPower(true);
      view.on('event', function (ev) { if (ev === 'blown') flash(t('blown')); if (ev === 'burnt') flash(t('burnt')); });
      view.resize(); view.fit(true); view.start();
      if (opts && opts.ready) opts.ready(view);
    }, 0);
    return box;
  }
  function flash(msg) { var m = $('#msg'); if (m) { m.textContent = msg; clearTimeout(flash.t); flash.t = setTimeout(function () { m.textContent = ''; }, 4000); } }
  function powerBtn() {
    var b = h('button', { type: 'button' });
    function upd() { b.textContent = t('power') + ': ' + (view && view.running ? t('on') : t('off')); }
    b.onclick = function () { view.setPower(!view.running); upd(); };
    setTimeout(upd, 10); upd(); return b;
  }

  /* ---------- lessons ---------- */
  var prog = store.get('progress', {});
  function pageLessons(m) {
    m.appendChild(h('h1', { text: t('lessons') }));
    m.appendChild(h('p', { text: t('intro') }));
    var n = Object.keys(prog).length;
    m.appendChild(h('p', { class: 'mute', text: n + ' / ' + DL.LESSONS.length + ' ' + t('done') }));
    DL.TRACKS.forEach(function (tr) {
      var ls = DL.LESSONS.filter(function (l) { return l.track === tr.id; });
      m.appendChild(h('h2', { text: tc(tr.t) }));
      m.appendChild(h('p', { class: 'mute', text: tc(tr.d) }));
      var ol = h('ol', { class: 'les' });
      ls.forEach(function (l) { ol.appendChild(h('li', {}, [h('a', { href: '#/l/' + l.id, text: tc(l.t) }), prog[l.id] ? ' (' + t('done') + ')' : ''])); });
      m.appendChild(ol);
    });
  }
  function lessonApi(st0) {
    var v = view, sim = v.sim, live = v.running && sim.parts && sim.parts.length;
    function st(id) { return live ? sim.st[id] || {} : {}; }
    return {
      on: v.running, t: sim.t || 0, p: function (id) { return v.byId(id); },
      prop: function (id, k) { var p = v.byId(id); return p ? p.props[k] : undefined; }, st: st,
      lit: function (id) { var s = st(id), p = v.byId(id); if (!p) return false; if (p.type === 'bulb') return (s.glow || 0) > 0.3; if (p.type === 'led') return !s.burnt && (s.bright || 0) > 0.2; return false; },
      I: function (id) { var s = st(id); if (s.i !== undefined) return Math.abs(s.i); if (s.val !== undefined) return Math.abs(s.val); return live ? Math.abs(sim.pinCur(id, 0)) : 0; },
      V: function (id, a, b) { if (!live) return 0; return sim.pinVolt(id, a || 0) - sim.pinVolt(id, b === undefined ? 1 : b); },
      val: function (id) { return st(id).val || 0; },
      count: function (ty) { return v.c.parts.filter(function (p) { return p.type === ty; }).length; },
      rot: function (id) { var p = v.byId(id); return p ? p.rot || 0 : 0; }, memo: st0.memo
    };
  }
  function pageLesson(m, id) {
    var L = DL.LESSONS.filter(function (l) { return l.id === id; })[0];
    if (!L) { location.hash = '#/'; return; }
    var tr = DL.TRACKS.filter(function (x) { return x.id === L.track; })[0], gi = DL.LESSONS.indexOf(L);
    var S = { done: {}, quiz: !L.q, memo: {} };
    m.appendChild(h('p', { class: 'mute' }, [h('a', { href: '#/', text: t('lessons') }), ' / ' + tc(tr.t)]));
    m.appendChild(h('h1', { text: tc(L.t) }));
    (tc(L.b) || []).forEach(function (p) { m.appendChild(h('p', { html: md(p) })); });
    var codeBox = h('div');
    m.appendChild(board(DL.mk(L.c), { maxFit: 1.5, ready: function (v) {
      v.on('tick', check); v.on('change', check);
      if (v.c.parts.some(function (p) { return p.type === 'mcu'; })) bar.appendChild(h('button', { type: 'button', text: t('code'), onclick: function () { codeEditor(codeBox, v.c.parts.filter(function (p) { return p.type === 'mcu'; })[0]); } }));
    } }));
    var bar = h('div', { class: 'row' }, [powerBtn(),
      h('button', { type: 'button', text: t('reset'), onclick: function () { view.setCircuit(DL.mk(L.c)); view.setPower(true); view.fit(true); codeBox.innerHTML = ''; } }),
      h('button', { type: 'button', text: t('fit'), onclick: function () { view.fit(); } }),
      h('span', { id: 'msg', class: 'mute', 'aria-live': 'polite' })]);
    m.appendChild(bar); m.appendChild(codeBox);
    m.appendChild(h('p', { class: 'mute', text: t('help') }));
    var lis = [];
    if (L.tasks && L.tasks.length) {
      m.appendChild(h('h2', { text: t('task') }));
      var ul = h('ul', { class: 'tasks' });
      L.tasks.forEach(function (tk) { var box = h('span', { text: '[ ] ' }), li = h('li', {}, [box, h('span', { html: md(tc(tk.t)) })]); li._b = box; lis.push(li); ul.appendChild(li); });
      m.appendChild(ul);
    }
    if (L.m) { m.appendChild(h('h2', { text: t('maths') })); m.appendChild(h('pre', { text: (tc(L.m) || []).join('\n') })); }
    if (L.q) {
      m.appendChild(h('h2', { text: t('quiz') }));
      var qz = h('div', { class: 'quiz' }, [h('p', { html: md(tc(L.q.q)) })]), res = h('p', { 'aria-live': 'polite' });
      L.q.a.forEach(function (a, i) {
        var r = h('input', { type: 'radio', name: 'q' });
        r.addEventListener('change', function () { var ok = i === L.q.ok; res.textContent = ok ? t('right') : t('wrong'); if (ok) { S.quiz = true; finish(); } });
        qz.appendChild(h('label', {}, [r, ' ' + tc(a)]));
      });
      qz.appendChild(res); m.appendChild(qz);
    }
    var doneP = h('p', { 'aria-live': 'polite', html: prog[L.id] ? '<b>' + esc(t('lessonDone')) + '</b>' : '' }); m.appendChild(doneP);
    var nav = h('div', { class: 'nav' }, [
      gi > 0 ? h('a', { href: '#/l/' + DL.LESSONS[gi - 1].id, text: '< ' + t('prev') }) : h('span'),
      gi < DL.LESSONS.length - 1 ? h('a', { href: '#/l/' + DL.LESSONS[gi + 1].id, text: t('next') + ' >' }) : h('span')]);
    m.appendChild(nav);
    function check() {
      if (!view) return;
      var api = lessonApi(S), ch = false;
      (L.tasks || []).forEach(function (tk, i) { if (S.done[i]) return; var ok = false; try { ok = !!tk.ok(api); } catch (e) {} if (ok) { S.done[i] = true; ch = true; lis[i]._b.textContent = '[x] '; } });
      if (ch) finish();
    }
    function finish() {
      var all = (L.tasks || []).every(function (tk, i) { return S.done[i]; });
      if (all && S.quiz && !prog[L.id]) { prog[L.id] = Date.now(); store.set('progress', prog); doneP.innerHTML = '<b>' + esc(t('lessonDone')) + '</b>'; }
    }
  }

  /* ---------- code editor (plain, below the board) ---------- */
  function codeEditor(box, p) {
    box.innerHTML = '';
    if (!p) return;
    var v = view, ta = h('textarea', { class: 'code', spellcheck: 'false', autocapitalize: 'off', 'aria-label': t('code') }); ta.value = p.props.code;
    var msg = h('p', { 'aria-live': 'polite' }), ser = h('pre', { class: 'serial', 'aria-label': t('serial') });
    var ex = h('select', { 'aria-label': t('examples') }, [h('option', { value: '', text: t('examples') + '…' })]);
    (DL.EXAMPLES_CODE || []).forEach(function (e, i) { ex.appendChild(h('option', { value: String(i), text: tc(e.t || e.name || e[0]) })); });
    ex.addEventListener('change', function () { var e = DL.EXAMPLES_CODE[+ex.value]; if (e) { var c = e.code || DL.CODE[e.k || e[1]]; if (c) ta.value = c; } ex.value = ''; });
    ta.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end'); } });
    function upload() {
      var r = DL.compileMCU(ta.value);
      if (r.err) { msg.className = 'err'; msg.textContent = t('codeErr') + ' ' + r.err.line + ': ' + r.err.msg; return; }
      v.snapshot(); p.props.code = ta.value; var st = v.sim.st[p.id]; if (st) st.prog = undefined;
      v.changed(); if (!v.running) v.setPower(true);
      msg.className = ''; msg.textContent = t('uploaded');
    }
    box.appendChild(h('h2', { text: t('code') + ': ' + (p.name || pname('mcu')) }));
    box.appendChild(h('div', { class: 'row' }, [h('button', { type: 'button', text: t('upload'), onclick: upload }), ex]));
    box.appendChild(ta); box.appendChild(msg);
    box.appendChild(h('h3', { text: t('serial') })); box.appendChild(ser);
    var tm = setInterval(function () {
      if (!document.body.contains(ser) || view !== v) { clearInterval(tm); return; }
      var st = v.sim.st[p.id];
      if (st && st.serialDirty !== false) { ser.textContent = st.serial || ''; ser.scrollTop = ser.scrollHeight; st.serialDirty = false; }
      if (st && st.err && msg.className !== 'err') { msg.className = 'err'; msg.textContent = (st.err.line ? t('codeErr') + ' ' + st.err.line + ': ' : '') + st.err.msg; }
    }, 200);
  }

  /* ---------- workbench ---------- */
  var ws = store.get('ws', null);
  function pageBench(m) {
    m.className = 'bench';
    var cur = store.get('cur', { id: null, name: '' });
    m.appendChild(h('h1', { text: t('bench') }));
    // add a part: search box with suggestions
    var types = Object.keys(DL.parts).filter(function (k) { return DL.hasDraw(k) && k !== 'node'; });
    var dl = h('datalist', { id: 'plist' }); types.forEach(function (k) { dl.appendChild(h('option', { value: pname(k) })); });
    var ai = h('input', { type: 'text', list: 'plist', placeholder: t('addPart'), 'aria-label': t('addPart') });
    function addTyped() {
      var q = ai.value.trim().toLowerCase(); if (!q) return;
      var ty = types.filter(function (k) { return pname(k).toLowerCase() === q; })[0] ||
        types.filter(function (k) { var d = DL.parts[k]; return (pname(k) + ' ' + d.name.en + ' ' + (d.kw || '') + ' ' + k).toLowerCase().indexOf(q) >= 0; })[0];
      if (!ty) { flash(q + ': ?'); return; }
      view.add(ty); ai.value = '';
    }
    ai.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') addTyped(); });
    m.appendChild(h('div', { class: 'row' }, [ai, dl, h('button', { type: 'button', text: t('add'), onclick: addTyped })]));
    var selBox = h('div', { class: 'sel' }), found = h('span', { class: 'found' });
    var start = DL.mk(DL.STARTER); start.parts.forEach(function (p) { if (p.type === 'note') p.props.text = t('starter'); });
    m.appendChild(board(ws ? DL.sanitize(ws) : start, { ready: function (v) {
      v.on('select', function () { inspector(selBox); });
      v.on('rename', function () { inspector(selBox, true); });
      v.on('change', function () { ws = v.getCircuit(); store.set('ws', ws); });
      inspector(selBox);
    } }));
    var undoB = h('button', { type: 'button', text: t('undo'), onclick: function () { view.undo(); } }), redoB = h('button', { type: 'button', text: t('redo'), onclick: function () { view.redo(); } });
    m.appendChild(h('div', { class: 'row' }, [powerBtn(), undoB, redoB,
      h('button', { type: 'button', text: '+', title: t('zoomIn'), 'aria-label': t('zoomIn'), onclick: function () { view.zoomBy(1.25); } }),
      h('button', { type: 'button', text: '−', title: t('zoomOut'), 'aria-label': t('zoomOut'), onclick: function () { view.zoomBy(0.8); } }),
      h('button', { type: 'button', text: t('fit'), onclick: function () { view.fit(); } }),
      h('button', { type: 'button', text: t('clear'), onclick: function () { if (confirm(t('sure'))) { view.snapshot(); view.c.parts = []; view.c.wires = []; view.sel.clear(); view.selW.clear(); view.changed(); view.emit('select'); } } }),
      h('span', { id: 'msg', class: 'mute', 'aria-live': 'polite' })]));
    var fi = h('input', { type: 'search', placeholder: t('find'), 'aria-label': t('find') });
    fi.addEventListener('keydown', function (e) { e.stopPropagation(); });
    fi.addEventListener('input', function () {
      found.innerHTML = '';
      view.find(fi.value).slice(0, 12).forEach(function (p) { found.appendChild(h('button', { type: 'button', text: (p.name ? p.name + ' (' + pname(p.type) + ')' : pname(p.type) + ' ' + p.id), onclick: function () { view.sel.clear(); view.selW.clear(); view.selectPart(p.id, true); inspector(selBox); } })); });
    });
    m.appendChild(h('div', { class: 'row' }, [fi, found]));
    m.appendChild(h('p', { class: 'mute', text: t('help') }));
    m.appendChild(selBox);
    var codeBox = h('div'); m.appendChild(codeBox);
    var ut = setInterval(function () { if (!document.body.contains(undoB)) { clearInterval(ut); return; } if (view) { undoB.disabled = !view.undoS.length; redoB.disabled = !view.redoS.length; } }, 400);

    // projects
    m.appendChild(h('h2', { text: t('project') }));
    var nm = h('input', { type: 'text', value: cur.name || '', placeholder: t('projName'), 'aria-label': t('projName'), maxlength: 80 });
    nm.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') saveP(); });
    m.appendChild(h('div', { class: 'row' }, [nm,
      h('button', { type: 'button', text: t('save'), onclick: saveP }),
      h('button', { type: 'button', text: t('newP'), onclick: function () { if (view.c.parts.length && !confirm(t('sure'))) return; cur = { id: null, name: '' }; store.set('cur', cur); nm.value = ''; view.setCircuit({ v: 1, parts: [], wires: [] }); ws = view.getCircuit(); store.set('ws', ws); codeBox.innerHTML = ''; } }),
      h('button', { type: 'button', text: t('exportF'), onclick: exportF }),
      h('button', { type: 'button', text: t('importF'), onclick: importF })]));
    var list = h('div'); m.appendChild(h('h3', { text: t('myProj') })); m.appendChild(list);
    function saveP() {
      var name = nm.value.trim() || t('project') + ' ' + new Date().toLocaleDateString();
      if (!cur.id || cur.name !== name) cur = { id: 'p' + Date.now().toString(36), name: name };
      var idx = store.get('projects', []).filter(function (x) { return x.id !== cur.id; });
      if (!store.set('proj.' + cur.id, view.getCircuit())) return;
      idx.unshift({ id: cur.id, name: name, at: Date.now(), n: view.c.parts.length });
      store.set('projects', idx); store.set('cur', cur); nm.value = name; flash(t('saved')); drawList();
    }
    function drawList() {
      list.innerHTML = '';
      var idx = store.get('projects', []);
      if (!idx.length) { list.appendChild(h('p', { class: 'mute', text: t('none') })); return; }
      var tb = h('table');
      idx.forEach(function (x) {
        tb.appendChild(h('tr', {}, [h('td', { text: x.name }), h('td', { class: 'mute', text: new Date(x.at).toLocaleString() + ', ' + x.n + ' ' + t('nparts') }),
          h('td', {}, [h('button', { type: 'button', text: t('open'), onclick: function () { var c = store.get('proj.' + x.id, null); if (!c) return; view.setCircuit(DL.sanitize(c)); view.setPower(true); view.fit(true); cur = { id: x.id, name: x.name }; store.set('cur', cur); nm.value = x.name; ws = view.getCircuit(); store.set('ws', ws); codeBox.innerHTML = ''; window.scrollTo(0, 0); } }), ' ',
            h('button', { type: 'button', text: t('del'), onclick: function () { if (!confirm(t('delP'))) return; try { localStorage.removeItem('sdiylab.proj.' + x.id); } catch (e) {} store.set('projects', store.get('projects', []).filter(function (y) { return y.id !== x.id; })); drawList(); } })])]));
      });
      list.appendChild(tb);
    }
    drawList();
    function exportF() {
      var blob = new Blob([JSON.stringify({ app: 'diylab', name: nm.value.trim(), circuit: view.getCircuit() }, null, 1)], { type: 'application/json' });
      var a = h('a', { href: URL.createObjectURL(blob), download: (nm.value.trim() || 'circuit').replace(/[^\w\- ]+/g, '_') + '.diylab.json' });
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    function importF() {
      var inp = h('input', { type: 'file', accept: '.json,application/json' });
      inp.onchange = function () {
        var f = inp.files[0]; if (!f) return;
        f.text().then(function (s) {
          try { var o = JSON.parse(s), c = DL.sanitize(o.circuit || o); if (!c.parts.length) throw 0; view.snapshot(); view.setCircuit(c); view.setPower(true); view.fit(true); cur = { id: null, name: String(o.name || f.name.replace(/\.diylab\.json$|\.json$/, '')).slice(0, 80) }; nm.value = cur.name; ws = view.getCircuit(); store.set('ws', ws); }
          catch (e) { alert(t('badFile')); }
        });
      };
      inp.click();
    }
    function inspector(box, focus) {
      box.innerHTML = '';
      var v = view, sel = v.selected(), wires = v.c.wires.filter(function (w) { return v.selW.has(w.id); });
      box.appendChild(h('b', { text: t('selected') }));
      if (!sel.length && !wires.length) { box.appendChild(h('p', { class: 'mute', text: t('nothingSel') })); return; }
      if (sel.length !== 1) {
        box.appendChild(h('p', { text: sel.length ? sel.length + ' ' + t('nparts') : wires.length + ' × ' + t('wire') }));
        box.appendChild(h('div', { class: 'row' }, [sel.length ? h('button', { type: 'button', text: t('rotate'), onclick: function () { v.rotateSel(1); } }) : null, sel.length ? h('button', { type: 'button', text: t('dup'), onclick: function () { v.duplicate(); } }) : null, h('button', { type: 'button', text: t('del'), onclick: function () { v.removeSel(); inspector(box); } })]));
        return;
      }
      var p = sel[0], d = DL.parts[p.type];
      box.appendChild(h('p', { text: pname(p.type) + ' (' + p.id + ')' }));
      var ni = h('input', { type: 'text', value: p.name || '', maxlength: 60, 'aria-label': t('name') });
      ni.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') ni.blur(); });
      ni.addEventListener('change', function () { v.setName(p, ni.value.trim()); });
      box.appendChild(h('label', { text: t('name') })); box.appendChild(ni);
      if (focus) setTimeout(function () { ni.focus(); ni.select(); }, 30);
      (d.spec || []).forEach(function (sp) { box.appendChild(field(v, p, sp)); });
      var rd = h('pre', { 'aria-label': t('readings') }); box.appendChild(rd);
      box.appendChild(h('div', { class: 'row' }, [
        h('button', { type: 'button', text: t('rotate'), onclick: function () { v.rotateSel(1); } }),
        h('button', { type: 'button', text: t('dup'), onclick: function () { v.duplicate(); } }),
        h('button', { type: 'button', text: t('del'), onclick: function () { v.removeSel(); inspector(box); } }),
        p.type === 'mcu' ? h('button', { type: 'button', text: t('code'), onclick: function () { codeEditor(codeBox, p); codeBox.scrollIntoView(); } }) : null,
        DL.INFO[p.type] ? h('a', { href: '#/part/' + p.type, text: t('how') }) : null]));
      var tm = setInterval(function () {
        if (!document.body.contains(rd) || view !== v) { clearInterval(tm); return; }
        var st = v.running && v.sim.st[p.id], rows = st && d.read ? d.read(v.sim, p, st) : null;
        if (!v.running) { rd.textContent = t('power') + ': ' + t('off'); return; }
        if (!rows || !rows.length) rows = d.pins.length >= 2 ? [['V', DL.fmt(v.sim.pinVolt(p.id, 0) - v.sim.pinVolt(p.id, 1), 'V')]] : [];
        rd.textContent = rows.map(function (r) { return (r[0] ? r[0] + ': ' : '') + r[1]; }).join('\n') || '-';
      }, 300);
    }
  }
  function field(v, p, sp) {
    var f = h('div'), val = p.props[sp.k], lbl = sp.lbl || sp.k;
    var lab = h('label', { text: lbl + (sp.u ? ' (' + sp.u + ')' : '') }); f.appendChild(lab);
    if (sp.t === 'num') {
      var inp = h('input', { type: 'text', inputmode: 'decimal', value: DL.fmt(+val, sp.u || '').replace(/ $/, ''), 'aria-label': lbl });
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
      inp.addEventListener('change', function () { var n = DL.parseNum(inp.value); if (!isFinite(n)) { inp.value = DL.fmt(+p.props[sp.k], sp.u || ''); return; } n = Math.max(sp.min, Math.min(sp.max, n)); v.setProp(p, sp.k, n); inp.value = DL.fmt(n, sp.u || ''); });
      f.appendChild(inp);
    } else if (sp.t === 'range') {
      var rg = h('input', { type: 'range', min: sp.min, max: sp.max, step: sp.step || 1, value: val, 'aria-label': lbl }), go = false;
      lab.textContent = lbl + ': ' + val + (sp.u ? ' ' + sp.u : '');
      rg.addEventListener('input', function () { if (!go) { v.snapshot(); go = true; } p.props[sp.k] = +rg.value; v.changed(); lab.textContent = lbl + ': ' + rg.value + (sp.u ? ' ' + sp.u : ''); });
      rg.addEventListener('change', function () { go = false; });
      f.appendChild(rg);
    } else if (sp.t === 'sel') {
      var se = h('select', { 'aria-label': lbl });
      sp.opts.forEach(function (o) { se.appendChild(h('option', { value: String(o), text: typeof o === 'number' ? DL.fmt(o, sp.u || '') : String(o), selected: String(o) === String(val) })); });
      se.addEventListener('change', function () { var o = sp.opts.filter(function (x) { return String(x) === se.value; })[0]; v.setProp(p, sp.k, o); });
      f.appendChild(se);
    } else if (sp.t === 'bool') {
      var cb = h('input', { type: 'checkbox', checked: !!val });
      cb.addEventListener('change', function () { v.setProp(p, sp.k, cb.checked); });
      f.innerHTML = ''; f.appendChild(h('label', {}, [cb, ' ' + lbl]));
    } else if (sp.t === 'text') {
      var ta = h('textarea', { rows: 3, maxlength: 2000, 'aria-label': lbl }); ta.value = val;
      ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
      ta.addEventListener('input', function () { p.props[sp.k] = ta.value; v.dirty = true; });
      ta.addEventListener('change', function () { v.snapshot(); v.emit('change'); });
      f.appendChild(ta);
    }
    return f;
  }

  /* ---------- parts guide ---------- */
  function pageParts(m) {
    m.appendChild(h('h1', { text: t('parts') }));
    var si = h('input', { type: 'search', placeholder: t('search'), 'aria-label': t('search') }), out = h('div');
    m.appendChild(si); m.appendChild(out);
    function fill() {
      var q = si.value.trim().toLowerCase(); out.innerHTML = '';
      DL.CATS.forEach(function (c) {
        var ks = Object.keys(DL.parts).filter(function (k) { var d = DL.parts[k]; return d.cat === c && DL.INFO[k] && (!q || (pname(k) + ' ' + d.name.en + ' ' + (d.kw || '')).toLowerCase().indexOf(q) >= 0); });
        if (!ks.length) return;
        out.appendChild(h('h2', { text: c.charAt(0).toUpperCase() + c.slice(1) }));
        var ul = h('ul'); ks.forEach(function (k) { ul.appendChild(h('li', {}, [h('a', { href: '#/part/' + k, text: pname(k) }), ': ' + tc(DL.INFO[k].s)])); }); out.appendChild(ul);
      });
    }
    si.addEventListener('input', fill); fill();
  }
  function pagePart(m, ty) {
    var d = DL.parts[ty], info = DL.INFO[ty]; if (!d || !info) { location.hash = '#/parts'; return; }
    m.appendChild(h('p', { class: 'mute' }, [h('a', { href: '#/parts', text: t('all') })]));
    m.appendChild(h('h1', { text: pname(ty) }));
    m.appendChild(h('p', { text: tc(info.s) }));
    [['what', 'what'], ['how', 'how'], ['use', 'use']].forEach(function (k) { if (info[k[0]]) { m.appendChild(h('h2', { text: t(k[1]) })); m.appendChild(h('p', { html: md(tc(info[k[0]])) })); } });
    if (info.f) { m.appendChild(h('h2', { text: t('formula') })); m.appendChild(h('pre', { text: tc(info.f) })); }
    if (d.pins.length) {
      m.appendChild(h('h2', { text: t('pins') }));
      var tb = h('table'), seen = {};
      d.pins.forEach(function (pp, i) { var n = pp.n || String(i + 1); if (seen[n]) return; seen[n] = 1; tb.appendChild(h('tr', {}, [h('td', { text: n }), h('td', { text: info.pins && tc(info.pins)[n] || '' })])); });
      m.appendChild(tb);
    }
    m.appendChild(h('h2', { text: t('demo') }));
    var demo = info.demo ? DL.mk(info.demo) : DL.mk({ parts: [['x', ty, 0, 0, 0]] });
    m.appendChild(board(demo, { maxFit: 2 }));
    m.appendChild(h('div', { class: 'row' }, [powerBtn(), h('button', { type: 'button', text: t('toBench'), onclick: function () {
      if (ws && ws.parts && ws.parts.length && !confirm(t('sure'))) return;
      ws = view.getCircuit(); store.set('ws', ws); store.set('cur', { id: null, name: pname(ty) }); location.hash = '#/bench';
    } }), h('span', { id: 'msg', class: 'mute' })]));
  }

  /* ---------- router ---------- */
  function route() {
    var hs = location.hash.replace(/^#\/?/, '').split('/'), m = $('#app');
    if (view) { view.stop(); view = null; }
    m.innerHTML = ''; m.className = '';
    var pg = hs[0] || 'lessons';
    document.querySelectorAll('header nav a').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-r') === (pg === 'l' ? 'lessons' : pg === 'part' ? 'parts' : pg)); a.textContent = t(a.getAttribute('data-k')); });
    if (pg === 'l') pageLesson(m, hs[1]);
    else if (pg === 'bench') pageBench(m);
    else if (pg === 'parts') pageParts(m);
    else if (pg === 'part') pagePart(m, hs[1]);
    else pageLessons(m);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  var ls = $('#lang'); ls.value = lang; document.documentElement.lang = lang;
  ls.addEventListener('change', function () { lang = ls.value; DL.lang = lang; document.documentElement.lang = lang; store.set('lang', lang); applyTheme(); route(); });
  $('#dark').addEventListener('click', function () { theme = theme === 'dark' ? 'light' : 'dark'; store.set('theme', theme); applyTheme(); });
  applyTheme(); route();
})();
