/* Spark Lab — the app: pages, lessons, workshop, parts guide, saved projects, settings.
 * Everything runs in the browser. Saved data lives in localStorage under "spark:" keys.
 * Text from users (project and part names, imported files, share links) is always escaped before it goes into HTML.
 */
(function () {
  'use strict';
  const SL = window.SL;
  SL.FONT = (getComputedStyle(document.documentElement).getPropertyValue('--font') || '').trim() || 'system-ui, sans-serif';

  /* ====================== small helpers ====================== */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ESC[c]);
  const ic = (n, cls) => `<svg class="${cls || 'i'}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const view = $('#view');
  const raw = {
    get(k, d) { try { const v = localStorage.getItem('spark:' + k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('spark:' + k, v); return true; } catch (e) { return false; } }
  };
  const store = {
    get(k, d) { const v = raw.get(k, null); if (v == null) return d; try { return JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { if (!raw.set(k, JSON.stringify(v))) { toast(t('err_storage', 'Could not save: the browser storage is full or blocked.')); return false; } return true; }
  };
  const debounce = (f, ms) => { let h; return function () { clearTimeout(h); h = setTimeout(() => f.apply(null, arguments), ms); }; };
  const isNarrow = () => matchMedia('(max-width: 680px)').matches;
  const isMid = () => matchMedia('(max-width: 900px)').matches;

  /* ====================== language ====================== */
  const LANG_OK = c => (SL.LANGS || []).some(l => l[0] === c);
  let lang = raw.get('lang', '') || (navigator.language || 'en').slice(0, 2).toLowerCase();
  if (!LANG_OK(lang)) lang = 'en';
  function t(k, d, vars) {
    const dict = (SL.I18N && SL.I18N[lang]) || {};
    let s = dict[k] || d || k;
    if (vars) for (const v in vars) s = s.split('{' + v + '}').join(vars[v]);
    return s;
  }
  SL.t = t;
  function applyLang() {
    const dict = (SL.I18N && SL.I18N[lang]) || {};
    document.documentElement.lang = lang;
    document.documentElement.dir = dict._rtl ? 'rtl' : 'ltr';
    $$('[data-t]').forEach(el => { const k = el.getAttribute('data-t'); el.textContent = t(k, el.dataset.en || (el.dataset.en = el.textContent)); });
    $('#langCode').textContent = lang.toUpperCase();
    $('#langBtn').setAttribute('aria-label', t('language', 'Language'));
    $('#setBtn').setAttribute('aria-label', t('settings', 'Settings'));
    themeIcon();
  }

  /* ====================== settings & theme ====================== */
  const settings = Object.assign({ labels: true, flow: true, grid: true, look: 'real', sound: false }, store.get('settings', {}));
  const saveSettings = () => store.set('settings', settings);
  function themeMode() { return raw.get('theme', 'auto'); }
  function applyTheme() {
    const m = themeMode(), dark = m === 'dark' || (m === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const meta = $('meta[name=theme-color]'); if (meta) meta.content = dark ? '#0f1216' : '#f5f3ee';
    thumbCache.clear();
    SL.retheme();
    themeIcon();
    $$('img[data-thumb]').forEach(img => { const d = JSON.parse(img.dataset.thumb); img.src = partThumb(d.t, d.p, d.look); });
    if (typeof SL.on3dTheme === 'function') SL.on3dTheme();
  }
  function themeIcon() {
    const dark = document.documentElement.dataset.theme === 'dark';
    $('#themeBtn').innerHTML = ic(dark ? 'sun' : 'moon');
    $('#themeBtn').setAttribute('aria-label', dark ? t('light_mode', 'Light mode') : t('dark_mode', 'Dark mode'));
    $('#themeBtn').title = $('#themeBtn').getAttribute('aria-label');
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (themeMode() === 'auto') applyTheme(); });
  $('#themeBtn').addEventListener('click', () => { raw.set('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); applyTheme(); });

  /* ====================== sound ====================== */
  function setSound(on) {
    SL.soundOn = !!on; settings.sound = SL.soundOn; saveSettings();
    if (on && !SL.audio) {
      try { const AC = window.AudioContext || window.webkitAudioContext; SL.audio = new AC(); SL.audioOut = SL.audio.createGain(); SL.audioOut.gain.value = 0.8; SL.audioOut.connect(SL.audio.destination); } catch (e) { SL.soundOn = false; }
    }
    if (on && SL.audio && SL.audio.state === 'suspended') SL.audio.resume();
  }
  SL.soundOn = false; // sound always starts off; browsers need a tap first
  function chime() {
    if (!SL.soundOn || !SL.audio) return;
    const ac = SL.audio, now = ac.currentTime;
    [660, 880].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, now + i * 0.09); g.gain.linearRampToValueAtTime(0.12, now + i * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35); o.connect(g); g.connect(SL.audioOut); o.start(now + i * 0.09); o.stop(now + i * 0.09 + 0.4); });
  }

  /* ====================== toast & dialogs ====================== */
  let toastT;
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600); }
  SL.toast = toast;
  const dlg = $('#dlg'), dlgForm = $('#dlgForm');
  function dialog(html, onOpen) {
    return new Promise(res => {
      dlgForm.innerHTML = html;
      const done = () => { dlg.removeEventListener('close', done); res(dlg.returnValue); };
      dlg.addEventListener('close', done);
      dlg.returnValue = '';
      dlg.showModal();
      if (onOpen) onOpen(dlgForm);
    });
  }
  function confirmBox(title, text, ok, danger) {
    return dialog(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="dlg-acts"><button class="btn" value="">${esc(t('cancel', 'Cancel'))}</button><button class="btn ${danger ? 'danger' : 'pri'}" value="ok">${esc(ok)}</button></div>`).then(v => v === 'ok');
  }
  function promptBox(title, value, ok) {
    return dialog(`<h2>${esc(title)}</h2><label class="field"><input class="in" name="v" maxlength="60" value="${esc(value)}" autocomplete="off"></label><div class="dlg-acts"><button class="btn" value="" formnovalidate>${esc(t('cancel', 'Cancel'))}</button><button class="btn pri" value="ok">${esc(ok || t('ok', 'OK'))}</button></div>`,
      f => { const i = f.querySelector('input'); i.focus(); i.select(); }).then(v => v === 'ok' ? dlgForm.querySelector('input').value.trim() : null);
  }

  /* ====================== part pictures ====================== */
  const thumbCache = new Map();
  function partThumb(type, props, look, W, H) {
    W = W || 156; H = H || 96; look = look || 'real';
    const key = [type, JSON.stringify(props || {}), look, W, H, document.documentElement.dataset.theme].join('|');
    if (thumbCache.has(key)) return thumbCache.get(key);
    const T = SL.PARTS[type]; if (!T) return '';
    const cv = document.createElement('canvas'), k = 2;
    cv.width = W * k; cv.height = H * k;
    const c = cv.getContext('2d'); c.direction = 'ltr'; const p = SL.newPart(type, 0, 0, props);
    const b = T.box || [-2, -1, 4, 2], pad = 0.5;
    const s = Math.min(W / (b[2] + pad * 2), H / (b[3] + pad * 2), 30) * k;
    c.translate(cv.width / 2, cv.height / 2); c.scale(s, s); c.translate(-(b[0] + b[2] / 2), -(b[1] + b[3] / 2));
    const L = { real: look === 'real', th: SL.theme(), t: 0, rot: 0, flip: false, z: s };
    try { T.draw.call(T, c, p, undefined, L); } catch (e) { try { c.setTransform(1, 0, 0, 1, 0, 0); } catch (x) {} }
    // pin dots in symbol view so the connection points are clear
    if (look !== 'real' && !T.hidePins) { c.fillStyle = L.th.ink; for (const pin of T.pins || []) { c.beginPath(); c.arc(pin.x, pin.y, 0.16, 0, 7); c.fill(); } }
    const url = cv.toDataURL('image/png');
    thumbCache.set(key, url);
    return url;
  }
  SL.partThumb = partThumb;
  const thumbImg = (type, props, look, alt) => `<img alt="${esc(alt || '')}" loading="lazy" data-thumb='${esc(JSON.stringify({ t: type, p: props || null, look: look || 'real' }))}' src="${partThumb(type, props, look)}">`;

  // a picture of a whole circuit, drawn by a hidden editor
  function circuitShot(circuit, w, h) {
    const host = document.createElement('div');
    host.style.cssText = `position:fixed;left:-10000px;top:0;width:${w}px;height:${h}px;`;
    document.body.appendChild(host);
    const ed = new SL.Editor(host, { edit: false, labels: false, flow: false, look: settings.look });
    SL.Editor.all.delete(ed);
    ed.resize(); ed.setCircuit(sanitize(circuit) || { parts: [], wires: [] });
    ed.fit(1.5);
    try { for (let i = 0; i < 6; i++) ed.frame(0.05); } catch (e) {}
    ed.draw();
    const url = ed.canvas.toDataURL('image/png');
    ed.destroy(); host.remove();
    return url;
  }

  /* ====================== circuit data checks ====================== */
  // Anything loaded from a file, a link or storage passes through here first.
  function sanitize(c) {
    if (!c || typeof c !== 'object' || !Array.isArray(c.parts)) return null;
    const num = v => typeof v === 'number' && isFinite(v) ? Math.round(v) : 0;
    const parts = [], ids = new Set();
    for (const p of c.parts.slice(0, 5000)) {
      if (!p || typeof p !== 'object' || !SL.PARTS[p.type]) continue;
      const T = SL.PARTS[p.type], q = SL.newPart(p.type, num(p.x), num(p.y));
      if (typeof p.id === 'string' && p.id.length < 40 && !ids.has(p.id)) q.id = p.id; ids.add(q.id);
      q.rot = [0, 1, 2, 3].includes(p.rot) ? p.rot : 0; q.flip = !!p.flip;
      q.name = typeof p.name === 'string' ? p.name.slice(0, 40) : '';
      const src = p.props && typeof p.props === 'object' ? p.props : {};
      for (const d of T.props || []) {
        const v = src[d.k];
        if (v === undefined) continue;
        if (d.t === 'num' || d.t === 'range') { if (typeof v === 'number' && isFinite(v)) q.props[d.k] = d.min !== undefined ? Math.max(d.min, Math.min(d.max, v)) : v; }
        else if (d.t === 'bool') q.props[d.k] = !!v;
        else if (d.t === 'sel') { if (d.opts.some(o => o[0] === v)) q.props[d.k] = v; }
        else if (d.t === 'text') q.props[d.k] = String(v).slice(0, 200);
      }
      for (const k of ['pressed']) if (k in src) q.props[k] = false;
      parts.push(q);
    }
    for (const p of parts) if (!p.name) p.name = SL.autoName(parts, p.type);
    const wires = [];
    for (const w of Array.isArray(c.wires) ? c.wires.slice(0, 20000) : []) {
      if (!w || !Array.isArray(w.pts) || w.pts.length < 2) continue;
      const pts = w.pts.slice(0, 200).filter(q => Array.isArray(q) && q.length >= 2).map(q => [num(q[0]), num(q[1])]);
      if (pts.length < 2) continue;
      wires.push({ id: SL.uid(), pts, color: SL.WIRE_COLORS[w.color] ? w.color : null });
    }
    return { parts, wires };
  }

  /* ====================== saved projects ====================== */
  const Projects = {
    all() { const a = store.get('projects', []); return Array.isArray(a) ? a.filter(p => p && p.id && p.c) : []; },
    get(id) { return this.all().find(p => p.id === id) || null; },
    put(pr) { const a = this.all(), i = a.findIndex(p => p.id === pr.id); pr.t = Date.now(); if (i >= 0) a[i] = pr; else a.unshift(pr); return store.set('projects', a); },
    del(id) { store.set('projects', this.all().filter(p => p.id !== id)); if (raw.get('current', '') === id) raw.set('current', ''); },
    create(name, circuit) { const pr = { id: 'p' + SL.uid(), name: name || t('untitled', 'Untitled project'), c: SL.clone(circuit || { parts: [], wires: [] }), t: Date.now() }; this.put(pr); raw.set('current', pr.id); return pr; }
  };
  SL.Projects = Projects;
  function uniqueName(base) {
    const names = new Set(Projects.all().map(p => p.name));
    if (!names.has(base)) return base;
    for (let i = 2; ; i++) if (!names.has(base + ' ' + i)) return base + ' ' + i;
  }
  // share links: the circuit packed into the URL
  async function packCircuit(name, c) {
    const json = JSON.stringify({ n: name, c: SL.clone(c) });
    const bytes = new TextEncoder().encode(json);
    let out = bytes, tag = 'j';
    if (window.CompressionStream) {
      try { const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw')); out = new Uint8Array(await new Response(s).arrayBuffer()); tag = 'z'; } catch (e) { out = bytes; tag = 'j'; }
    }
    let bin = ''; for (let i = 0; i < out.length; i += 0x8000) bin += String.fromCharCode.apply(null, out.subarray(i, i + 0x8000));
    return tag + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function unpackCircuit(s) {
    const tag = s[0], b64 = s.slice(1).replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    let text;
    if (tag === 'z') { const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); text = await new Response(st).text(); }
    else text = new TextDecoder().decode(bytes);
    const d = JSON.parse(text);
    return { name: typeof d.n === 'string' ? d.n.slice(0, 60) : '', c: sanitize(d.c) };
  }
  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = (name || 'circuit').replace(/[^\w\- ]+/g, '').trim().slice(0, 50) + '.spark.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function pickFile() {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = () => { const f = i.files[0]; if (!f) return res(null); if (f.size > 8e6) { toast(t('err_big', 'That file is too big.')); return res(null); } f.text().then(res, () => res(null)); };
      i.click();
    });
  }
  function importText(text) {
    try { const d = JSON.parse(text); const c = sanitize(d.circuit || d.c || d); if (!c) throw 0; return { name: typeof d.name === 'string' ? d.name.slice(0, 60) : '', c }; } catch (e) { toast(t('err_file', 'This is not a Spark Lab circuit file.')); return null; }
  }

  /* ====================== progress ====================== */
  const progress = () => store.get('progress', {}) || {};
  const doneCount = ids => { const p = progress(); return ids.filter(id => p[id]).length; };

  /* ====================== router ====================== */
  let cleanup = [];
  const onLeave = f => cleanup.push(f);
  let lastPage = '';
  function route() {
    for (const f of cleanup) { try { f(); } catch (e) { console.warn(e); } }
    cleanup = []; closeMenu();
    const h = location.hash.replace(/^#\/?/, '');
    const [path, query] = h.split('?');
    const [page, arg] = path.split('/').map(s => decodeURIComponent(s || ''));
    const nav = page || 'home';
    $$('[data-nav]').forEach(a => { a.classList.toggle('on', a.dataset.nav === nav); if (a.dataset.nav === nav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.dataset.page = nav;
    view.innerHTML = '';
    const same = lastPage === nav + '/' + (arg || '');
    lastPage = nav + '/' + (arg || '');
    try {
      if (!page) pageHome();
      else if (page === 'learn' && arg && SL.LESSONS.some(l => l.id === arg)) pageLesson(arg);
      else if (page === 'learn') pageLearn(arg);
      else if (page === 'workshop') pageWorkshop(new URLSearchParams(query || ''));
      else if (page === 'parts' && arg && SL.PARTS[arg]) pagePart(arg);
      else if (page === 'parts') pageParts(arg);
      else if (page === 'projects') pageProjects();
      else pageHome();
    } catch (e) { console.error(e); view.innerHTML = `<div class="wrap"><h1>${esc(t('err_page', 'Something went wrong.'))}</h1><p><a href="#/">${esc(t('nav_home', 'Home'))}</a></p></div>`; }
    if (!same) window.scrollTo(0, 0);
    const title = $('h1', view);
    document.title = (title && page ? title.textContent + ' — ' : '') + 'Spark Lab';
  }
  window.addEventListener('hashchange', route);

  /* ====================== a board on a page ====================== */
  // Creates an editor in .stage > .host, keeps it tidy when the page changes.
  function makeEditor(host, opts) {
    const ed = new SL.Editor(host, Object.assign({ look: settings.look, labels: settings.labels, flow: settings.flow, grid: settings.grid }, opts));
    onLeave(() => { ed.destroy(); });
    return ed;
  }
  // fit the circuit into the part of the board not covered by toolbars and panels
  function fitAvoid(ed, pad, box, top) {
    let right = 0;
    if (box && !box.hidden && !box.classList.contains('folded') && !isMid()) right = box.offsetWidth + 24;
    const w = ed.w, h = ed.h; top = top || 0;
    ed.w = Math.max(120, w - right); ed.h = Math.max(120, h - top);
    ed.fit(pad);
    ed.w = w; ed.h = h;
    const s = ed.cam.z * SL.G; ed.cam.x += right / 2 / s; ed.cam.y -= top / 2 / s; ed.needDraw = true;
  }
  function hoverTips(ed, stage) {
    const tip = document.createElement('div'); tip.className = 'tip-pop'; tip.hidden = true; stage.appendChild(tip);
    let h = null;
    const show = () => {
      if (!h || ed.pointers.size) { tip.hidden = true; return; }
      let a = '', b = '';
      if (h.pin) {
        const p = h.pin.part, pin = SL.pinsOf(p)[h.pin.i], v = p.rt && p.rt.v ? p.rt.v[h.pin.i] : null;
        a = (p.name ? p.name + ' · ' : '') + (pin ? pin.n : '');
        b = v != null ? SL.fmt(v, 'V') : '';
      } else if (h.part) {
        const p = h.part, T = SL.PARTS[p.type], r = p.rt || {};
        if (T.under || p.type === 'note') { tip.hidden = true; return; }
        a = (p.name ? p.name + ' · ' : '') + T.name;
        const bits = [];
        if (r.text) bits.push(r.text);
        if (r.broken) bits.push(t('broken', 'broken'));
        else if (r.I !== undefined && isFinite(r.I) && !r.text) bits.push(SL.fmt(Math.abs(r.I), 'A'));
        if (r.v && r.v.length === 2 && !r.text) bits.push(SL.fmt(Math.abs(r.v[1] - r.v[0]), 'V'));
        b = bits.join(' · ');
      } else if (h.wire && ed.sim && ed.sim.uf) {
        const q = h.wire.pts[0], n = ed.sim.netNode(q[0], q[1]);
        if (n < 0) { tip.hidden = true; return; }
        a = t('wire', 'Wire'); b = SL.fmt(ed.sim.nodeV(n), 'V');
      } else { tip.hidden = true; return; }
      tip.innerHTML = esc(a) + (b ? `<small>${esc(b)}</small>` : '');
      tip.style.left = h.sx + 'px'; tip.style.top = h.sy + 'px'; tip.hidden = false;
    };
    ed.on('hover', x => { h = x && !matchMedia('(pointer: coarse)').matches ? x : null; show(); });
    let n = 0; ed.on('frame', () => { if (h && ++n % 12 === 0) show(); });
    ed.canvas.addEventListener('pointerdown', () => { tip.hidden = true; });
  }
  function warnPills(ed, status, extra) {
    const MSG = { short: t('w_short', 'Short circuit! The battery is shorted.'), led: t('w_led', 'An LED burnt out: too much current.'), lamp: t('w_lamp', 'A bulb burnt out.'), fuse: t('w_fuse', 'A fuse blew.'), burst: t('w_burst', 'A capacitor burst: wrong way round or too many volts.') };
    let last = '';
    const render = () => {
      const w = [...(ed.sim.warn || [])].filter(k => MSG[k]);
      const broken = ed.circuit.parts.some(p => p.rt && p.rt.broken);
      const key = w.join(',') + (broken ? '!' : '') + (extra ? extra() : '');
      if (key === last) return; last = key;
      status.innerHTML = w.map(k => `<span class="pill warn">${ic('warn')}${esc(MSG[k])}${k !== 'short' ? `<button type="button" data-repair>${esc(t('repair', 'Repair'))}</button>` : ''}</span>`).join('') +
        (!w.length && broken ? `<span class="pill warn">${ic('warn')}${esc(t('w_broken', 'Something is broken.'))}<button type="button" data-repair>${esc(t('repair', 'Repair'))}</button></span>` : '') + (extra ? extra() : '');
    };
    status.addEventListener('click', e => { if (e.target.closest('[data-repair]')) { repair(ed); last = ''; } });
    let n = 0; ed.on('frame', () => { if (++n % 10 === 0) render(); });
    return () => { last = ''; render(); };
  }
  function repair(ed) { for (const p of ed.circuit.parts) if (p.rt) p.rt.broken = false; ed.rebuild(); toast(t('repaired', 'Repaired. Change the circuit so it does not happen again!')); }

  // live controls (switches, knobs, values) for the parts on a board
  const CTL_SKIP = new Set(['ground', 'netlabel', 'note', 'breadboard', 'rail']);
  const CTL_HIDE = new Set(['lamp.v', 'lamp.w', 'elcap.vmax', 'capacitor.vmax', 'led.vf', 'motor.v', 'buzzer.v', 'relay.vcoil', 'fuse.rating', 'speaker.r', 'scope.tb', 'scope.vd', 'clock.duty']);
  const CTL_SEL = new Set(['mode', 'pos', 'mat', 'wave', 'color']);
  function controlsPanel(ed, box, opts) {
    opts = opts || {};
    let sig = '';
    const ctlFor = (p, d) => {
      const id = 'c_' + p.id + '_' + d.k, v = p.props[d.k], lab = `${esc(p.name)} · ${esc(t('p_' + d.k, d.l))}`;
      if (d.t === 'bool') return `<div class="ctl"><button type="button" class="btn sm${v ? ' pri' : ''}" data-p="${esc(p.id)}" data-k="${esc(d.k)}" data-bool>${d.k === 'on' ? esc(p.name) : lab}: ${v ? esc(t('on', 'On')) : esc(t('off', 'Off'))}</button></div>`;
      if (d.t === 'range') return `<div class="ctl"><label for="${id}">${lab}<span data-val="${id}">${esc(v)}${esc(d.u || '')}</span></label><input type="range" id="${id}" min="${d.min}" max="${d.max}" step="${d.step || 1}" value="${esc(v)}" data-p="${esc(p.id)}" data-k="${esc(d.k)}"></div>`;
      if (d.t === 'sel') return `<div class="ctl"><label for="${id}">${lab}</label><select class="in" id="${id}" data-p="${esc(p.id)}" data-k="${esc(d.k)}">${d.opts.map(o => `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></div>`;
      if (d.t === 'num' && d.presets) { const ps = d.presets.includes(v) ? d.presets : d.presets.concat([v]).sort((a, b) => a - b); return `<div class="ctl"><label for="${id}">${lab}</label><select class="in" id="${id}" data-p="${esc(p.id)}" data-k="${esc(d.k)}" data-num>${ps.map(x => `<option value="${x}"${x === v ? ' selected' : ''}>${esc(SL.fmt(x, d.u))}</option>`).join('')}</select></div>`; }
      return '';
    };
    const build = () => {
      const parts = ed.circuit.parts.filter(p => !CTL_SKIP.has(p.type));
      const s = parts.map(p => p.id + p.name + p.type).join();
      if (s === sig) return; sig = s;
      let html = '';
      const holds = parts.filter(p => SL.PARTS[p.type].hold);
      for (const p of holds) html += `<div class="ctl"><button type="button" class="btn sm" data-hold="${esc(p.id)}">${esc(p.name)} · ${esc(t('hold', 'Hold to press'))}</button></div>`;
      for (const p of parts) for (const d of SL.PARTS[p.type].props || []) {
        if (opts.only && !opts.only(p, d)) continue;
        if (d.t === 'text' || CTL_HIDE.has(p.type + '.' + d.k) || (d.t === 'sel' && !CTL_SEL.has(d.k))) continue;
        html += ctlFor(p, d);
      }
      const meters = parts.filter(p => /meter|scope|logicprobe/.test(p.type) || p.type === 'multimeter');
      let rd = '';
      if (meters.length) rd = `<h4>${esc(t('readings', 'Readings'))}</h4>` + meters.map(p => `<div class="readout"><span>${esc(p.name)}</span><b data-read="${esc(p.id)}">—</b></div>`).join('');
      box.innerHTML = (html ? `<h4>${esc(t('controls', 'Controls'))}</h4>` + html : '') + rd;
      box.hidden = !html && !rd;
    };
    const find = id => ed.circuit.parts.find(p => p.id === id);
    box.addEventListener('input', e => {
      const el = e.target; const p = find(el.dataset.p); if (!p) return;
      if (el.type === 'range') { const v = +el.value; ed.setProp(p, el.dataset.k, v); const d = SL.PARTS[p.type].props.find(x => x.k === el.dataset.k); const lab = $(`[data-val="${el.id}"]`, box); if (lab) lab.textContent = v + (d.u || ''); }
    });
    box.addEventListener('change', e => {
      const el = e.target; const p = find(el.dataset.p); if (!p || el.type === 'range') return;
      ed.setProp(p, el.dataset.k, el.hasAttribute('data-num') ? +el.value : el.value);
    });
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-bool]'); if (!b) return;
      const p = find(b.dataset.p); if (!p) return;
      ed.setProp(p, b.dataset.k, !p.props[b.dataset.k]); sig = ''; build();
    });
    const holdEnd = () => { for (const p of ed.circuit.parts) if (p._held) { p._held = false; ed.release(p); } };
    box.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-hold]'); if (!b) return;
      const p = find(b.dataset.hold); if (!p) return;
      e.preventDefault(); b.setPointerCapture(e.pointerId);
      SL.PARTS[p.type].hold.down(p); p._held = true; ed.needDraw = true; ed.emit('interact', p); b.classList.add('pri');
    });
    box.addEventListener('pointerup', e => { const b = e.target.closest('[data-hold]'); if (b) b.classList.remove('pri'); holdEnd(); });
    box.addEventListener('pointercancel', holdEnd);
    ed.on('change', l => { if (l !== 'prop') { sig = ''; build(); } else syncValues(); });
    ed.on('interact', () => { setTimeout(syncValues, 0); });
    function syncValues() {
      for (const el of $$('[data-p]', box)) {
        const p = find(el.dataset.p); if (!p) continue; const v = p.props[el.dataset.k];
        if (el.hasAttribute('data-bool')) { el.classList.toggle('pri', !!v); el.innerHTML = el.innerHTML.replace(/: .*$/, ': ' + esc(v ? t('on', 'On') : t('off', 'Off'))); }
        else if (document.activeElement !== el && String(el.value) !== String(v)) { el.value = v; const lab = $(`[data-val="${el.id}"]`, box); if (lab) lab.textContent = v + (SL.PARTS[p.type].props.find(x => x.k === el.dataset.k).u || ''); }
      }
    }
    let n = 0;
    ed.on('frame', () => {
      if (++n % 12) return;
      for (const el of $$('[data-read]', box)) { const p = find(el.dataset.read); const r = p && p.rt; el.textContent = r ? (r.text !== undefined ? r.text : r.read !== undefined ? SL.fmt(r.read, '') : '—') : '—'; }
    });
    build();
    return build;
  }

  // the floating toolbar shared by lesson, demo and workshop boards
  function lookSeg(ed) {
    return `<div class="seg" role="group" aria-label="${esc(t('look', 'Look'))}"><button type="button" data-look="real" class="${ed.opts.look === 'real' ? 'on' : ''}" title="${esc(t('look_real', 'Real parts'))}">${ic('board')}<span>${esc(t('real', 'Real'))}</span></button><button type="button" data-look="schem" class="${ed.opts.look !== 'real' ? 'on' : ''}" title="${esc(t('look_schem', 'Circuit symbols'))}">${ic('schem')}<span>${esc(t('symbols', 'Symbols'))}</span></button></div>`;
  }
  function setLook(ed, root, look) {
    ed.opts.look = look; settings.look = look; saveSettings(); ed.needDraw = true;
    $$('[data-look]', root).forEach(b => b.classList.toggle('on', b.dataset.look === look));
  }
  function soundBtn() { return `<button type="button" class="ib" data-act="sound" aria-pressed="${SL.soundOn}" title="${esc(t('sound', 'Sound'))}" aria-label="${esc(t('sound', 'Sound'))}">${ic(SL.soundOn ? 'sound' : 'mute')}</button>`; }
  function toggleSound(btn) { setSound(!SL.soundOn); btn.setAttribute('aria-pressed', SL.soundOn); btn.innerHTML = ic(SL.soundOn ? 'sound' : 'mute'); toast(SL.soundOn ? t('sound_on', 'Sound on') : t('sound_off', 'Sound off')); }

  // 3D view (three.js, loaded only when asked for)
  function toggle3d(ed, stage, btn) {
    if (stage.classList.contains('is3d')) { stage.classList.remove('is3d'); btn.setAttribute('aria-pressed', 'false'); if (stage._v3d) { stage._v3d.destroy(); stage._v3d = null; } return; }
    btn.disabled = true;
    import('./view3d.js?v=1').then(m => {
      btn.disabled = false;
      if (!stage.isConnected) return;
      stage.classList.add('is3d'); btn.setAttribute('aria-pressed', 'true');
      stage._v3d = m.create($('.v3d', stage), ed);
      onLeave(() => { if (stage._v3d) stage._v3d.destroy(); });
    }).catch(e => { btn.disabled = false; console.warn(e); toast(t('err_3d', '3D view is not available in this browser.')); });
  }

  /* ====================== home ====================== */
  const FEATS = [
    ['book', 'f_learn_h', 'Step-by-step lessons', 'f_learn', 'Every lesson has a live circuit, small tasks that check themselves, and the maths when you want it.'],
    ['bench', 'f_ws_h', 'An endless workbench', 'f_ws', 'Build anything on an infinite board. Find parts by name, label them, and save your projects.'],
    ['chip', 'f_parts_h', 'How every part works', 'f_parts', 'A guide to all the parts: what they do inside, where they are used, and a demo to play with.'],
    ['bolt', 'f_sim_h', 'Real simulation', 'f_sim', 'Volts and amps are calculated live. Too much current burns an LED, a short drains the battery.'],
    ['cube', 'f_3d_h', 'Real parts, symbols or 3D', 'f_3d', 'Switch between realistic parts, circuit symbols, and a 3D view you can spin round.'],
    ['globe', 'f_any_h', 'Phone, tablet, computer', 'f_any', 'Works with touch or mouse, in light or dark mode, in many languages. Nothing to install.']
  ];
  function chapterCards(limit) {
    const p = progress();
    return SL.CHAPTERS.slice(0, limit || 99).map((c, i) => {
      const d = c.lessons.filter(id => p[id]).length, pct = Math.round(d / c.lessons.length * 100);
      return `<a class="card chap" href="#/learn/${esc(c.id)}"><span class="n">${esc(t('chapter_n', 'Chapter {n}', { n: i + 1 }))}</span><h3>${esc(t('ch_' + c.id, c.t))}</h3><p>${esc(t('chs_' + c.id, c.s))}</p><div class="bar" title="${pct}%"><i style="width:${pct}%"></i></div><span class="muted small">${esc(t('n_of_m', '{d} of {n} done', { d, n: c.lessons.length }))}</span></a>`;
    }).join('');
  }
  function pageHome() {
    const p = progress(), done = SL.LESSONS.filter(l => p[l.id]).length;
    const next = SL.LESSONS.find(l => !p[l.id]) || SL.LESSONS[0];
    view.innerHTML = `<div class="wrap">
      <section class="hero">
        <div>
          <h1>${t('hero_h', 'Learn electronics by <em>building it</em>.')}</h1>
          <p class="lead">${esc(t('hero_p', 'Hands-on lessons with circuits that really work, a parts guide, and an endless workshop to build whatever you like. Free, in your browser.'))}</p>
          <div class="acts">
            <a class="btn pri" href="#/learn/${esc(next.id)}">${ic('play')}${esc(done ? t('continue', 'Continue learning') : t('start', 'Start the first lesson'))}</a>
            <a class="btn" href="#/workshop">${ic('bench')}${esc(t('open_ws', 'Open the workshop'))}</a>
          </div>
          <div class="stats">
            <div><b>${SL.LESSONS.length}</b><span>${esc(t('st_lessons', 'lessons'))}</span></div>
            <div><b>${Object.keys(SL.PARTS).length}</b><span>${esc(t('st_parts', 'parts'))}</span></div>
            <div><b>∞</b><span>${esc(t('st_board', 'workbench'))}</span></div>
            <div><b>${done}</b><span>${esc(t('st_done', 'lessons done'))}</span></div>
          </div>
        </div>
        <div class="hero-board stage" id="heroBoard"><div class="host"></div><span class="hint">${esc(t('hero_hint', 'Tap the switch · drag the knob'))}</span></div>
      </section>
      <div class="sec-h"><h2>${esc(t('what_h', 'What you can do'))}</h2></div>
      <div class="feat">${FEATS.map(f => `<div class="card"><div class="ico">${ic(f[0])}</div><h3>${esc(t(f[1], f[2]))}</h3><p>${esc(t(f[3], f[4]))}</p></div>`).join('')}</div>
      <div class="sec-h"><h2>${esc(t('course_h', 'The course'))}</h2><a class="btn sm" href="#/learn">${esc(t('all_lessons', 'All lessons'))}${ic('right')}</a></div>
      <div class="chapters">${chapterCards()}</div>
    </div>${footer()}`;
    const hb = $('#heroBoard');
    const ed = makeEditor($('.host', hb), { edit: false, labels: false });
    ed.setCircuit(SL.build({
      parts: [['battery9', 'B1', -10, 0, 3], ['switch', 'S1', -5, -6, 0, { on: true }], ['pot', 'VR1', 1, -6, 0, { r: 1000, pos: 30 }], ['resistor', 'R1', 7, -6, 0, { r: 220 }], ['led', 'LED1', 10, 0, 1, { color: 'red' }], ['led', 'LED2', 4, 4, 2, { color: 'green' }]],
      wires: [['B1.+', 'S1.1'], ['S1.2', 'VR1.1'], ['VR1.3', 'R1.1'], ['R1.2', 'LED1.A', [[10, -6]]], ['LED1.K', 'LED2.A', [[10, 4]]], ['LED2.K', 'B1.−', [[-10, 4]]], ['VR1.W', 'VR1.3', [[1, -9], [4, -9]]]]
    }));
    const refit = () => ed.fit(isNarrow() ? 1.5 : 2.5);
    refit(); const ro = new ResizeObserver(refit); ro.observe(hb); onLeave(() => ro.disconnect());
  }
  function footer() {
    return `<footer class="footer">${esc(t('footer', 'Spark Lab — a free electronics course and circuit simulator. Your projects are saved only in this browser.'))}<br><span class="small">${esc(t('footer2', 'No ads, no tracking, no accounts.'))}</span></footer>`;
  }

  /* ====================== learn ====================== */
  function lessonHay(l) { return (l.t + ' ' + l.s + ' ' + l.body.join(' ') + ' ' + t('l_' + l.id, '')).toLowerCase().replace(/<[^>]+>/g, ''); }
  function pageLearn(chapter) {
    const p = progress(), total = SL.LESSONS.length, done = SL.LESSONS.filter(l => p[l.id]).length, pct = Math.round(done / total * 100);
    view.innerHTML = `<div class="wrap">
      <div class="sec-h" style="margin-top:6px"><div><h1>${esc(t('learn_h', 'Learn electronics'))}</h1><p class="muted" style="margin:0">${esc(t('learn_p', '{n} lessons in {c} chapters. Each one has a circuit you can play with.', { n: total, c: SL.CHAPTERS.length }))}</p></div>
        <div class="searchbar">${ic('search')}<input class="in" type="search" id="lq" placeholder="${esc(t('search_lessons', 'Search lessons'))}" aria-label="${esc(t('search_lessons', 'Search lessons'))}"></div></div>
      <div class="card" style="padding:14px 16px;margin-bottom:26px;display:flex;gap:14px;align-items:center;flex-wrap:wrap"><b>${esc(t('progress', 'Your progress'))}</b><div class="bar" style="flex:1;min-width:120px"><i style="width:${pct}%"></i></div><span class="muted small">${esc(t('n_of_m', '{d} of {n} done', { d: done, n: total }))}</span></div>
      <div id="chs">${SL.CHAPTERS.map((c, i) => `<section class="chap-sec" id="ch-${esc(c.id)}" data-ch="${esc(c.id)}"><h2><span class="num">${i + 1}</span>${esc(t('ch_' + c.id, c.t))}</h2><p>${esc(t('chs_' + c.id, c.s))}</p><div class="lessons">${c.lessons.map((id, j) => { const l = SL.LESSONS.find(x => x.id === id); return `<a class="card les${p[id] ? ' done' : ''}" href="#/learn/${esc(id)}" data-hay="${esc(lessonHay(l))}"><span class="k">${p[id] ? ic('check') : j + 1}</span><div><b>${esc(l.t)}</b><span>${esc(l.s)}</span></div></a>`; }).join('')}</div></section>`).join('')}</div>
      <p class="muted" id="noLes" hidden>${esc(t('no_results', 'Nothing found.'))}</p>
    </div>${footer()}`;
    const q = $('#lq');
    q.addEventListener('input', () => {
      const s = q.value.trim().toLowerCase(); let any = false;
      for (const sec of $$('.chap-sec')) { let n = 0; for (const a of $$('.les', sec)) { const on = !s || a.dataset.hay.includes(s); a.hidden = !on; if (on) n++; } sec.hidden = !n; if (n) any = true; }
      $('#noLes').hidden = any;
    });
    if (chapter) { const el = $('#ch-' + CSS.escape(chapter)); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30); }
  }

  /* ====================== lesson ====================== */
  function pageLesson(id) {
    const L = SL.LESSONS.find(l => l.id === id), idx = SL.LESSONS.indexOf(L);
    const ch = SL.CHAPTERS.find(c => c.id === L.ch), chi = SL.CHAPTERS.indexOf(ch), n = ch.lessons.indexOf(id);
    const prev = SL.LESSONS[idx - 1], next = SL.LESSONS[idx + 1];
    const types = [...new Set(L.circuit.parts.map(p => p[0]))].filter(t => !['ground', 'netlabel', 'note'].includes(t));
    view.innerHTML = `<div class="lesson">
      <aside class="ltext">
        <div class="lhead"><div class="crumb"><a href="#/learn">${esc(t('nav_learn', 'Learn'))}</a>›<a href="#/learn/${esc(ch.id)}">${esc(chi + 1)}. ${esc(t('ch_' + ch.id, ch.t))}</a>›<span>${esc(t('lesson_n', 'Lesson {n} of {m}', { n: n + 1, m: ch.lessons.length }))}</span></div>
          <h1>${esc(L.t)}</h1><p class="muted" style="margin:0 0 6px">${esc(L.s)}</p></div>
        <div class="tabs" role="tablist"><button type="button" role="tab" class="on" data-tab="learn" aria-selected="true">${esc(t('tab_lesson', 'Lesson'))}</button><button type="button" role="tab" data-tab="maths" aria-selected="false">${esc(t('tab_maths', 'Maths'))}</button><button type="button" role="tab" data-tab="parts" aria-selected="false">${esc(t('tab_parts', 'Parts'))}</button></div>
        <div class="lbody" id="lbody"></div>
        <div class="lnav">${prev ? `<a class="btn sm" href="#/learn/${esc(prev.id)}">${ic('left')}${esc(t('prev', 'Back'))}</a>` : '<span></span>'}${next ? `<a class="btn sm" id="nextBtn" href="#/learn/${esc(next.id)}">${esc(t('next', 'Next lesson'))}${ic('right')}</a>` : `<a class="btn sm" href="#/workshop">${esc(t('open_ws', 'Open the workshop'))}${ic('right')}</a>`}</div>
      </aside>
      <section class="stage" id="stage"><div class="host"></div><div class="v3d"></div>
        <div class="floatbar fb-top">${lookSeg({ opts: { look: settings.look } })}<button type="button" class="ib" data-act="3d" aria-pressed="false" title="3D" aria-label="3D">${ic('cube')}</button><span class="sep"></span>
          <button type="button" class="ib" data-act="rot" title="${esc(t('rotate', 'Rotate (R)'))}" aria-label="${esc(t('rotate', 'Rotate (R)'))}" disabled>${ic('rotate')}</button><button type="button" class="ib" data-act="flip" title="${esc(t('flip', 'Flip (F)'))}" aria-label="${esc(t('flip', 'Flip (F)'))}" disabled>${ic('flip')}</button><button type="button" class="ib" data-act="del" title="${esc(t('delete', 'Delete'))}" aria-label="${esc(t('delete', 'Delete'))}" disabled>${ic('trash')}</button><span class="sep"></span>
          <button type="button" class="ib" data-act="undo" title="${esc(t('undo', 'Undo'))}" aria-label="${esc(t('undo', 'Undo'))}">${ic('undo')}</button><button type="button" class="ib" data-act="reset" title="${esc(t('reset', 'Start again'))}" aria-label="${esc(t('reset', 'Start again'))}">${ic('reset')}</button>${soundBtn()}<button type="button" class="ib" data-act="ws" title="${esc(t('to_ws', 'Open in the workshop'))}" aria-label="${esc(t('to_ws', 'Open in the workshop'))}">${ic('bench')}</button></div>
        <div class="floatbar fb-br"><button type="button" class="ib" data-act="zout" aria-label="${esc(t('zoom_out', 'Zoom out'))}">${ic('minus')}</button><button type="button" class="ib" data-act="fit" aria-label="${esc(t('fit', 'Fit to screen'))}">${ic('fit')}</button><button type="button" class="ib" data-act="zin" aria-label="${esc(t('zoom_in', 'Zoom in'))}">${ic('plus')}</button></div>
        <div class="controls" id="ctl"></div>
        <div class="status" id="status"></div>
      </section></div>`;
    const stage = $('#stage');
    const ed = makeEditor($('.host', stage), { edit: true });
    const startCircuit = () => SL.build(L.circuit);
    ed.setCircuit(startCircuit());
    const ctlBox = $('#ctl');
    controlsPanel(ed, ctlBox);
    if (isNarrow()) ctlCollapse(ctlBox);
    const refit = () => fitAvoid(ed, isNarrow() ? 1.2 : 2, ctlBox, 56);
    refit();
    let fitted = true; const ro = new ResizeObserver(() => { if (fitted) refit(); }); ro.observe(stage); onLeave(() => ro.disconnect());
    ed.on('view', () => { if (ed.pointers.size) fitted = false; });
    hoverTips(ed, stage);
    const updWarn = warnPills(ed, $('#status'));
    // tracker
    const host = {
      get circuit() { return ed.circuit; }, get sim() { return ed.sim; },
      setProp: (p, k, v) => ed.setProp(p, k, v), rebuild: () => ed.rebuild(),
      flip: p => { ed.snapshot(); p.flip = !p.flip; ed.commit('flip'); }, move: (p, dx, dy) => { ed.snapshot(); p.x += dx; p.y += dy; ed.commit('move'); },
      repair: () => repair(ed), wait: () => {}
    };
    let tr = new SL.Tracker(host, L), lastT = ed.t, wasDone = !!progress()[id];
    const body = $('#lbody');
    let tab = 'learn';
    const tasksHtml = () => `<div class="done-banner${tr.complete ? ' show' : ''}" id="doneB">${ic('check')}<span>${esc(t('les_done', 'Lesson complete! Well done.'))}</span></div>
      <div class="tasks"><h3><span>${esc(t('try_it', 'Try it'))}</span><span id="tcount">${tr.done.filter(Boolean).length}/${L.tasks.length}</span></h3>${L.tasks.map((T, i) => `<div class="task${tr.done[i] ? ' ok' : ''}" data-i="${i}"><span class="box">${tr.done[i] ? ic('check') : ''}</span><span>${esc(T.t)}</span></div>`).join('')}</div>`;
    const trNote = () => lang !== 'en' ? `<p class="note-tr">${ic('globe')}<span>${esc(t('tr_note', 'The lessons are written in English.'))}</span><button type="button" data-translate>${esc(t('translate', 'Translate'))}</button></p>` : '';
    function renderTab() {
      $$('.tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); });
      if (tab === 'learn') body.innerHTML = trNote() + tasksHtml() + L.body.map(p => /^<span class="tip">/.test(p) ? `<div class="tip">${p.replace(/^<span class="tip">|<\/span>$/g, '')}</div>` : `<p>${p}</p>`).join('');
      else if (tab === 'maths') body.innerHTML = trNote() + (L.maths || []).map(m => /^<div/.test(m) ? m.replace(/(<\/div>)(.+)$/s, '$1<p>$2</p>') : `<p>${m}</p>`).join('') + `<p class="muted small">${esc(t('maths_note', 'Values on the board update live: hover or tap a part to see its volts and amps.'))}</p>`;
      else body.innerHTML = `<div class="partlist">${types.map(ty => `<a class="partrow" href="#/parts/${esc(ty)}">${thumbImg(ty, null, 'real', '')}<div><b>${esc(SL.PARTS[ty].name)}</b><span>${esc(SL.partShort(ty))}</span></div></a>`).join('')}</div>`;
      if (lang !== 'en' && autoTr) translateIn(body);
    }
    $('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; renderTab(); } });
    body.addEventListener('click', e => { if (e.target.closest('[data-translate]')) translateContent(body); });
    renderTab();
    if (lang !== 'en' && autoTr) translateIn($('.lhead'));
    ed.on('frame', () => {
      const dt = ed.t - lastT; lastT = ed.t;
      if (!ed.running || tr.complete) return;
      const i = tr.tick(dt);
      if (i >= 0) {
        const el = $(`.task[data-i="${i}"]`, body);
        if (el) { el.classList.add('ok'); $('.box', el).innerHTML = ic('check'); }
        const c = $('#tcount'); if (c) c.textContent = tr.done.filter(Boolean).length + '/' + L.tasks.length;
        chime();
        if (tr.complete) {
          const pr = progress(); pr[id] = Date.now(); store.set('progress', pr);
          const b = $('#doneB'); if (b) b.classList.add('show');
          const nb = $('#nextBtn'); if (nb) nb.classList.add('pri');
          toast(t('les_done', 'Lesson complete! Well done.'));
        } else if (!isNarrow()) toast(t('task_done', 'Task done!'));
      }
    });
    if (wasDone) { const nb = $('#nextBtn'); if (nb) nb.classList.add('pri'); }
    // toolbar
    const fb = $('.fb-top', stage);
    const selUpd = () => { const any = ed.sel.size > 0 || ed.selWires.size > 0; $$('[data-act=rot],[data-act=flip]', fb).forEach(b => b.disabled = !ed.sel.size); $('[data-act=del]', fb).disabled = !any; };
    ed.on('select', selUpd);
    stage.addEventListener('click', e => {
      const lk = e.target.closest('[data-look]'); if (lk) { setLook(ed, stage, lk.dataset.look); return; }
      const b = e.target.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act;
      if (a === 'rot') ed.rotateSel(1); else if (a === 'flip') ed.flipSel(); else if (a === 'del') ed.deleteSel();
      else if (a === 'undo') ed.undo();
      else if (a === 'reset') { ed.setCircuit(startCircuit()); refit(); fitted = true; tr = new SL.Tracker(host, L); lastT = ed.t; renderTab(); updWarn(); }
      else if (a === 'sound') toggleSound(b);
      else if (a === '3d') toggle3d(ed, stage, b);
      else if (a === 'ws') openInWorkshop(L.t, ed.circuit);
      else if (a === 'fit') { refit(); fitted = true; } else if (a === 'zin') { ed.zoomBy(1.25); fitted = false; } else if (a === 'zout') { ed.zoomBy(0.8); fitted = false; }
      ed.canvas.focus({ preventScroll: true });
    });
    // keyboard: left/right arrows on the page (not the board) move between lessons
    const onKey = e => { if (e.target === document.body && !e.ctrlKey && !e.metaKey && !e.altKey) { if (e.key === 'ArrowRight' && next) location.hash = '#/learn/' + next.id; if (e.key === 'ArrowLeft' && prev) location.hash = '#/learn/' + prev.id; } };
    document.addEventListener('keydown', onKey); onLeave(() => document.removeEventListener('keydown', onKey));
  }
  // on phones the controls can be folded away
  function ctlCollapse(box) {
    const fold = document.createElement('button'); fold.type = 'button'; fold.className = 'ctl-fold';
    const set = c => { box.classList.toggle('folded', c); fold.innerHTML = ic(c ? 'gear' : 'x'); fold.setAttribute('aria-label', c ? t('show_ctl', 'Show controls') : t('hide_ctl', 'Hide controls')); };
    fold.addEventListener('click', () => set(!box.classList.contains('folded')));
    box.prepend(fold); set(true);
    new MutationObserver(() => { if (!box.contains(fold)) { box.prepend(fold); } }).observe(box, { childList: true });
  }

  function openInWorkshop(name, circuit) {
    Projects.create(uniqueName(name), circuit);
    location.hash = '#/workshop';
  }

  /* ====================== translation of lesson text ====================== */
  let autoTr = false;
  const trCache = new Map();
  let translator = null;
  async function getTranslator() {
    if (translator && translator.lang === lang) return translator.t;
    if (!('Translator' in self)) return null;
    try {
      const a = await self.Translator.availability({ sourceLanguage: 'en', targetLanguage: lang });
      if (a === 'unavailable') return null;
      const tr = await self.Translator.create({ sourceLanguage: 'en', targetLanguage: lang });
      translator = { lang, t: tr }; return tr;
    } catch (e) { return null; }
  }
  async function translateIn(root) {
    const tr = await getTranslator(); if (!tr) return false;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue.trim().length > 1 && !n.parentElement.closest('.note-tr,button,svg') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const src = n.nodeValue, key = lang + '|' + src;
      try { if (!trCache.has(key)) trCache.set(key, await tr.translate(src)); if (n.isConnected) n.nodeValue = trCache.get(key); } catch (e) { return false; }
    }
    return true;
  }
  async function translateContent(root) {
    if ('Translator' in self) {
      toast(t('translating', 'Translating…'));
      autoTr = true;
      if (await translateIn(root)) { const h = $('.lhead') || $('.prose'); if (h && !root.contains(h)) translateIn(h); $$('.note-tr').forEach(e => e.remove()); return; }
      autoTr = false;
    }
    googleTranslate(lang);
  }
  async function googleTranslate(code) {
    const ok = await confirmBox(t('gt_h', 'Translate with Google?'), t('gt_p', 'This opens Spark Lab through Google Translate, so Google sees the page. Projects you saved here are not visible there, because it counts as a different website.'), t('gt_ok', 'Open translation'));
    if (!ok) return;
    const host = location.hostname.replace(/-/g, '--').replace(/\./g, '-') + '.translate.goog';
    location.href = 'https://' + host + location.pathname + '?_x_tr_sl=en&_x_tr_tl=' + encodeURIComponent(code) + '&_x_tr_hl=' + encodeURIComponent(code) + location.hash;
  }

  /* ====================== workshop ====================== */
  const WS_TIPS = () => [t('tip1', 'Drag from a pin to draw a wire. Tap a pin, then tap another, to wire on a phone.'), t('tip2', 'Two fingers or the mouse wheel to zoom; drag empty space to move around.'), t('tip3', 'Select a part to rename it or change its values.')];
  function pageWorkshop(params) {
    let pr = Projects.get(raw.get('current', ''));
    const shared = params.get('c');
    view.innerHTML = `<div class="ws" id="ws">
      <aside class="palette" id="pal" aria-label="${esc(t('parts', 'Parts'))}">
        <div class="ph"><div class="searchbar" style="max-width:none">${ic('search')}<input class="in" type="search" id="pq" placeholder="${esc(t('search_parts', 'Search {n} parts', { n: SL.PALETTE.length }))}" aria-label="${esc(t('search_parts', 'Search {n} parts', { n: SL.PALETTE.length }))}" autocomplete="off"></div>
          <div class="chips" id="pchips"><button type="button" class="chip on" data-cat="">${esc(t('all', 'All'))}</button>${SL.CATS.map(c => `<button type="button" class="chip" data-cat="${esc(c[0])}">${esc(t('cat_' + c[0], c[1]))}</button>`).join('')}</div></div>
        <div class="list" id="plist"></div>
      </aside>
      <section class="stage" id="stage"><div class="host"></div><div class="v3d"></div>
        <div class="projbar"><button type="button" class="ib" id="menuBtn" aria-label="${esc(t('menu', 'Project menu'))}" aria-haspopup="menu">${ic('menu')}</button><button type="button" class="ib" id="palBtn" aria-label="${esc(t('parts', 'Parts'))}" aria-pressed="false">${ic('parts')}<span class="pal-l">${esc(t('parts', 'Parts'))}</span></button><input class="projname" id="pname" maxlength="60" aria-label="${esc(t('proj_name', 'Project name'))}"><button type="button" class="ib" id="saveBtn" title="${esc(t('save', 'Save'))}" aria-label="${esc(t('save', 'Save'))}">${ic('save')}</button></div>
        <div class="floatbar fb-top" id="wsbar">
          <button type="button" class="ib" data-act="undo" title="${esc(t('undo', 'Undo'))} (Ctrl+Z)" aria-label="${esc(t('undo', 'Undo'))}">${ic('undo')}</button><button type="button" class="ib" data-act="redo" title="${esc(t('redo', 'Redo'))} (Ctrl+Y)" aria-label="${esc(t('redo', 'Redo'))}">${ic('redo')}</button><span class="sep"></span>
          <button type="button" class="ib" data-act="rot" title="${esc(t('rotate', 'Rotate (R)'))}" aria-label="${esc(t('rotate', 'Rotate (R)'))}">${ic('rotate')}</button><button type="button" class="ib" data-act="flip" title="${esc(t('flip', 'Flip (F)'))}" aria-label="${esc(t('flip', 'Flip (F)'))}">${ic('flip')}</button><button type="button" class="ib" data-act="dup" title="${esc(t('duplicate', 'Duplicate (Ctrl+D)'))}" aria-label="${esc(t('duplicate', 'Duplicate (Ctrl+D)'))}">${ic('copy')}</button><button type="button" class="ib" data-act="del" title="${esc(t('delete', 'Delete'))}" aria-label="${esc(t('delete', 'Delete'))}">${ic('trash')}</button><button type="button" class="ib" data-act="box" title="${esc(t('select_box', 'Select an area'))}" aria-label="${esc(t('select_box', 'Select an area'))}" aria-pressed="false">${ic('box')}</button><span class="sep"></span>
          ${lookSeg({ opts: { look: settings.look } })}<button type="button" class="ib" data-act="3d" aria-pressed="false" title="3D" aria-label="3D">${ic('cube')}</button><span class="sep"></span>
          <button type="button" class="ib" data-act="find" title="${esc(t('find', 'Find a part by name'))} (Ctrl+F)" aria-label="${esc(t('find', 'Find a part by name'))}">${ic('search')}</button>${soundBtn()}<button type="button" class="ib" data-act="run" title="${esc(t('pause', 'Pause'))}" aria-label="${esc(t('pause', 'Pause'))}">${ic('pause')}</button></div>
        <div class="floatbar fb-br"><button type="button" class="ib" data-act="zout" aria-label="${esc(t('zoom_out', 'Zoom out'))}">${ic('minus')}</button><button type="button" class="ib" data-act="fit" aria-label="${esc(t('fit', 'Fit to screen'))}" title="${esc(t('fit', 'Fit to screen'))}">${ic('fit')}</button><button type="button" class="ib" data-act="zin" aria-label="${esc(t('zoom_in', 'Zoom in'))}">${ic('plus')}</button></div>
        <canvas class="minimap" id="mini" aria-label="${esc(t('minimap', 'Map of the board'))}"></canvas>
        <div class="status" id="status"></div>
        <div class="empty-hint" id="empty"><div><b>${esc(t('empty_h', 'Your workbench is empty'))}</b>${esc(t('empty_p', 'Add parts from the list — tap one or drag it here. Then drag from pin to pin to wire them up.'))}</div></div>
      </section>
      <aside class="inspector" id="insp" hidden></aside>
    </div>`;
    const ws = $('#ws'), stage = $('#stage');
    const ed = makeEditor($('.host', stage), { edit: true, budget: 6 });
    hoverTips(ed, stage);
    warnPills(ed, $('#status'), () => ed.running ? '' : `<span class="pill">${ic('pause')}${esc(t('paused', 'Paused'))}</span>`);
    const nameIn = $('#pname');
    let saved = true;
    function load(p) {
      pr = p; raw.set('current', p.id);
      ed.setCircuit(sanitize(p.c) || { parts: [], wires: [] });
      ed.undoStack = []; ed.redoStack = [];
      if (p.cam && isFinite(p.cam.x)) { ed.cam = { x: p.cam.x, y: p.cam.y, z: Math.max(0.04, Math.min(8, p.cam.z || 1)) }; ed.needDraw = true; } else ed.fit(4);
      nameIn.value = p.name; saved = true; saveState(); emptyUpd(); drawMini();
    }
    const doSave = (quiet) => {
      if (!pr) pr = Projects.create(nameIn.value.trim() || t('untitled', 'Untitled project'), ed.circuit);
      pr.c = SL.clone(ed.circuit); pr.name = nameIn.value.trim() || pr.name; pr.cam = { x: ed.cam.x, y: ed.cam.y, z: ed.cam.z };
      if (Projects.put(pr)) { saved = true; saveState(); if (!quiet) toast(t('saved', 'Saved')); }
    };
    const autosave = debounce(() => doSave(true), 700);
    function saveState() { const b = $('#saveBtn'); b.classList.toggle('on', !saved); b.title = saved ? t('saved_all', 'All changes saved') : t('save', 'Save'); }
    ed.on('change', () => { saved = false; saveState(); autosave(); emptyUpd(); });
    const saveView = debounce(() => { if (pr) { pr.cam = { x: ed.cam.x, y: ed.cam.y, z: ed.cam.z }; const a = Projects.all(), q = a.find(x => x.id === pr.id); if (q) { q.cam = pr.cam; store.set('projects', a); } } }, 1500);
    ed.on('view', () => { saveView(); drawMiniSoon(); });
    nameIn.addEventListener('change', () => { nameIn.value = nameIn.value.trim().slice(0, 60) || t('untitled', 'Untitled project'); doSave(true); });
    nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') nameIn.blur(); });
    $('#saveBtn').addEventListener('click', () => doSave(false));
    onLeave(() => { if (!saved) doSave(true); });
    const flushOnHide = () => { if (!saved) doSave(true); };
    window.addEventListener('pagehide', flushOnHide); onLeave(() => window.removeEventListener('pagehide', flushOnHide));
    function emptyUpd() { const e = !ed.circuit.parts.length && !ed.circuit.wires.length; $('#empty').hidden = !e; $('#mini').hidden = e; }

    /* ---- palette ---- */
    const plist = $('#plist'); let cat = '';
    const hay = it => (it.n + ' ' + SL.PARTS[it.t].name + ' ' + SL.PARTS[it.t].keys + ' ' + SL.partShort(it.t) + ' ' + t('pn_' + it.t, '')).toLowerCase();
    function renderPal() {
      const s = $('#pq').value.trim().toLowerCase();
      const words = s.split(/\s+/).filter(Boolean);
      let html = '';
      for (const [c, cn] of SL.CATS) {
        if (cat && cat !== c) continue;
        const items = SL.PALETTE.map((it, i) => [it, i]).filter(([it]) => SL.PARTS[it.t].cat === c && words.every(w => hay(it).includes(w)));
        if (!items.length) continue;
        html += `<div class="cat">${esc(t('cat_' + c, cn))}</div><div class="pgrid">${items.map(([it, i]) => `<button type="button" class="pitem" data-i="${i}" title="${esc(SL.partShort(it.t))}">${thumbImg(it.t, it.p, settings.look, '')}<span>${esc(it.n)}</span></button>`).join('')}</div>`;
      }
      plist.innerHTML = html || `<p class="muted small" style="padding:10px">${esc(t('no_parts', 'No part with that name. Try “led”, “switch” or “resistor”.'))}</p>`;
    }
    renderPal();
    $('#pq').addEventListener('input', renderPal);
    $('#pq').addEventListener('keydown', e => { if (e.key === 'Enter') { const b = $('.pitem', plist); if (b) { addFromPal(+b.dataset.i); } } });
    $('#pchips').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; $$('.chip', $('#pchips')).forEach(x => x.classList.toggle('on', x === b)); renderPal(); plist.scrollTop = 0; });
    function addFromPal(i, x, y) { $("#toast").classList.remove("show");
      const it = SL.PALETTE[i]; if (!it) return;
      const p = x === undefined ? ed.addPartAtCenter(it.t, it.p) : ed.addPart(it.t, Math.round(x), Math.round(y), it.p);
      if (isMid()) setPal(false);
      ed.canvas.focus({ preventScroll: true });
      return p;
    }
    // tap to add, or drag onto the board (mouse, pen and touch)
    let pd = null;
    plist.addEventListener('pointerdown', e => {
      const b = e.target.closest('.pitem'); if (!b || e.button > 0) return;
      pd = { i: +b.dataset.i, x: e.clientX, y: e.clientY, id: e.pointerId, b, drag: false, ghost: null };
    });
    plist.addEventListener('pointermove', e => {
      if (!pd || e.pointerId !== pd.id) return;
      const dx = e.clientX - pd.x, dy = e.clientY - pd.y;
      if (!pd.drag) {
        if (Math.hypot(dx, dy) < 10) return;
        if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) { pd = null; return; } // a scroll
        pd.drag = true; try { pd.b.setPointerCapture(e.pointerId); } catch (x) {}
        const g = pd.ghost = document.createElement('img'); g.src = $('img', pd.b).src; g.className = 'drag-ghost'; document.body.appendChild(g);
        if (isMid()) setPal(false);
      }
      pd.ghost.style.left = e.clientX + 'px'; pd.ghost.style.top = e.clientY + 'px';
    });
    const pdEnd = e => {
      if (!pd || e.pointerId !== pd.id) return;
      const d = pd; pd = null;
      if (d.ghost) d.ghost.remove();
      if (!d.drag) { if (e.type === 'pointerup') addFromPal(d.i); return; }
      if (e.type !== 'pointerup') return;
      const r = ed.canvas.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { const [x, y] = ed.toWorld(e.clientX - r.left, e.clientY - r.top); addFromPal(d.i, x, y); }
    };
    plist.addEventListener('pointerup', pdEnd); plist.addEventListener('pointercancel', pdEnd);
    plist.addEventListener('click', e => { if (e.detail === 0) { const b = e.target.closest('.pitem'); if (b) addFromPal(+b.dataset.i); } }); // keyboard
    const setPal = open => {
      if (isMid()) ws.classList.toggle('palopen', open); else ws.classList.toggle('nopal', !open);
      $('#palBtn').setAttribute('aria-pressed', String(open));
      store.set('palopen', open);
    };
    $('#palBtn').addEventListener('click', () => setPal(isMid() ? !ws.classList.contains('palopen') : ws.classList.contains('nopal')));
    if (!isMid() && store.get('palopen', true) === false) setPal(false); else if (!isMid()) $('#palBtn').setAttribute('aria-pressed', 'true');
    ed.on('tap-empty', () => { if (isMid()) setPal(false); });

    /* ---- toolbar ---- */
    const bar = $('#wsbar');
    const runBtn = $('[data-act=run]', bar);
    function barUpd() {
      const any = ed.sel.size || ed.selWires.size;
      $('[data-act=undo]', bar).disabled = !ed.undoStack.length; $('[data-act=redo]', bar).disabled = !ed.redoStack.length;
      $('[data-act=rot]', bar).disabled = !ed.sel.size; $('[data-act=flip]', bar).disabled = !ed.sel.size;
      $('[data-act=dup]', bar).disabled = !any; $('[data-act=del]', bar).disabled = !any;
    }
    ed.on('select', barUpd); ed.on('change', barUpd); barUpd();
    stage.addEventListener('click', e => {
      const lk = e.target.closest('[data-look]'); if (lk) { setLook(ed, stage, lk.dataset.look); renderPal(); return; }
      const b = e.target.closest('[data-act]'); if (!b || !stage.contains(b)) return;
      const a = b.dataset.act;
      if (a === 'undo') ed.undo(); else if (a === 'redo') ed.redo();
      else if (a === 'rot') ed.rotateSel(1); else if (a === 'flip') ed.flipSel(); else if (a === 'dup') ed.duplicateSel(); else if (a === 'del') ed.deleteSel();
      else if (a === 'box') { ed.opts.boxSelect = !ed.opts.boxSelect; b.setAttribute('aria-pressed', String(!!ed.opts.boxSelect)); toast(ed.opts.boxSelect ? t('box_on', 'Drag on the board to select an area.') : t('box_off', 'Drag on the board moves it again.')); }
      else if (a === '3d') toggle3d(ed, stage, b);
      else if (a === 'find') openFind();
      else if (a === 'sound') toggleSound(b);
      else if (a === 'run') { ed.running = !ed.running; b.innerHTML = ic(ed.running ? 'pause' : 'play'); b.title = ed.running ? t('pause', 'Pause') : t('run', 'Run'); b.setAttribute('aria-label', b.title); ed.needDraw = true; }
      else if (a === 'fit') ed.fit(3); else if (a === 'zin') ed.zoomBy(1.25); else if (a === 'zout') ed.zoomBy(0.8);
      if (a !== 'find') ed.canvas.focus({ preventScroll: true });
    });
    const onKey = e => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'f') { e.preventDefault(); openFind(); }
      else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); doSave(false); }
    };
    document.addEventListener('keydown', onKey); onLeave(() => document.removeEventListener('keydown', onKey));

    /* ---- find by name ---- */
    let findEl = null;
    function openFind() {
      if (findEl) { $('input', findEl).focus(); return; }
      findEl = document.createElement('div'); findEl.className = 'find';
      findEl.innerHTML = `<div class="searchbar" style="max-width:none">${ic('search')}<input class="in" type="search" placeholder="${esc(t('find_ph', 'Name, type or value — e.g. LED2, 10k'))}" aria-label="${esc(t('find', 'Find a part by name'))}"></div><div class="res" role="listbox"></div>`;
      stage.appendChild(findEl);
      const inp = $('input', findEl), res = $('.res', findEl);
      let hits = [], on = 0;
      const render = () => {
        const s = inp.value.trim().toLowerCase();
        hits = ed.circuit.parts.filter(p => { const T = SL.PARTS[p.type]; const lab = T.label ? T.label(p) : ''; return !s || (p.name + ' ' + T.name + ' ' + lab + ' ' + (p.props.text || '') + ' ' + T.keys).toLowerCase().includes(s); }).slice(0, 80);
        on = 0;
        res.innerHTML = hits.length ? hits.map((p, i) => { const T = SL.PARTS[p.type]; return `<button type="button" data-i="${i}" class="${i === 0 ? 'on' : ''}" role="option">${esc(p.name || T.name)}<span>${esc(T.name)}${T.label && T.label(p) ? ' · ' + esc(T.label(p)) : ''}</span></button>`; }).join('')
          : `<p class="muted small" style="margin:6px">${esc(ed.circuit.parts.length ? t('no_results', 'Nothing found.') : t('find_empty', 'There are no parts on the board yet.'))}</p>`;
      };
      const go = i => { const p = hits[i]; if (!p) return; ed.focusPart(p); close(); };
      const close = () => { if (findEl) { findEl.remove(); findEl = null; ed.canvas.focus({ preventScroll: true }); } };
      inp.addEventListener('input', render);
      inp.addEventListener('keydown', e => {
        if (e.key === 'Escape') close();
        else if (e.key === 'Enter') go(on);
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); on = Math.max(0, Math.min(hits.length - 1, on + (e.key === 'ArrowDown' ? 1 : -1))); $$('button', res).forEach((b, i) => b.classList.toggle('on', i === on)); const b = $$('button', res)[on]; if (b) b.scrollIntoView({ block: 'nearest' }); }
      });
      res.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); });
      const outside = e => { if (findEl && !findEl.contains(e.target) && !e.target.closest('[data-act=find]')) close(); };
      document.addEventListener('pointerdown', outside, true); onLeave(() => document.removeEventListener('pointerdown', outside, true));
      render(); inp.focus();
    }

    /* ---- inspector ---- */
    const insp = $('#insp');
    let inspSig = '';
    function renderInsp(force) {
      const parts = [...ed.sel], wires = [...ed.selWires];
      const sig = parts.map(p => p.id).join() + '|' + wires.map(w => w.id).join() + '|' + (parts.length === 1 ? parts[0].name + JSON.stringify(parts[0].props) + parts[0].rot + parts[0].flip : '');
      if (sig === inspSig && !force) return; inspSig = sig;
      if (!parts.length && !wires.length) { insp.hidden = true; insp.innerHTML = ''; requestAnimationFrame(() => ed.resize()); return; }
      const wasHidden = insp.hidden; insp.hidden = false;
      const close = `<button type="button" class="ib" data-x aria-label="${esc(t('close', 'Close'))}">${ic('x')}</button>`;
      let h = '';
      if (parts.length === 1 && !wires.length) {
        const p = parts[0], T = SL.PARTS[p.type];
        h = `<div class="insp-h"><h3>${esc(p.name || T.name)}</h3>${close}</div><div class="insp-type">${esc(T.name)} · <a href="#/parts/${esc(p.type)}">${esc(t('how_works', 'How it works'))}</a></div>
          <label class="field"><span>${esc(t('name', 'Name'))}</span><input class="in" data-name maxlength="40" value="${esc(p.name)}" autocomplete="off"></label>`;
        for (const d of T.props || []) h += propField(p, d);
        h += `<div id="reads"></div><div class="chips" style="margin-top:12px"><button type="button" class="btn sm" data-a="rot">${ic('rotate')}${esc(t('rotate_s', 'Rotate'))}</button><button type="button" class="btn sm" data-a="flip">${ic('flip')}${esc(t('flip_s', 'Flip'))}</button><button type="button" class="btn sm" data-a="dup">${ic('copy')}${esc(t('dup_s', 'Copy'))}</button><button type="button" class="btn sm danger" data-a="del">${ic('trash')}${esc(t('delete', 'Delete'))}</button></div>`;
      } else if (!parts.length) {
        const cur = wires.every(w => w.color === wires[0].color) ? wires[0].color : '';
        h = `<div class="insp-h"><h3>${esc(wires.length === 1 ? t('wire', 'Wire') : t('n_wires', '{n} wires', { n: wires.length }))}</h3>${close}</div>
          <div class="field"><span>${esc(t('wire_color', 'Colour'))}</span><div class="swatches"><button type="button" class="swatch${!cur ? ' on' : ''}" data-col="" title="${esc(t('auto', 'Automatic'))}" aria-label="${esc(t('auto', 'Automatic'))}" style="background:conic-gradient(#e5484d 0 25%,#2b2f36 0 50%,#3b82f6 0 75%,#22a06b 0)"></button>${Object.entries(SL.WIRE_COLORS).map(([k, v]) => `<button type="button" class="swatch${cur === k ? ' on' : ''}" data-col="${k}" title="${esc(t('col_' + k, k))}" aria-label="${esc(t('col_' + k, k))}" style="background:${v}"></button>`).join('')}</div></div>
          <p class="muted small">${esc(t('wire_tip', 'Drag a wire to move it. Drag its end to reconnect it.'))}</p>
          <div class="chips"><button type="button" class="btn sm danger" data-a="del">${ic('trash')}${esc(t('delete', 'Delete'))}</button></div>`;
      } else {
        h = `<div class="insp-h"><h3>${esc(t('n_sel', '{n} selected', { n: parts.length + wires.length }))}</h3>${close}</div><p class="muted small">${esc(parts.map(p => p.name).join(', ').slice(0, 300))}</p>
          <div class="chips"><button type="button" class="btn sm" data-a="rot">${ic('rotate')}${esc(t('rotate_s', 'Rotate'))}</button><button type="button" class="btn sm" data-a="flip">${ic('flip')}${esc(t('flip_s', 'Flip'))}</button><button type="button" class="btn sm" data-a="dup">${ic('copy')}${esc(t('dup_s', 'Copy'))}</button><button type="button" class="btn sm danger" data-a="del">${ic('trash')}${esc(t('delete', 'Delete'))}</button></div>`;
      }
      insp.innerHTML = h;
      reads();
      if (wasHidden) requestAnimationFrame(() => { ed.resize(); if (isMid() && parts.length === 1) keepAboveSheet(parts[0]); });
    }
    // on phones the inspector is a bottom sheet: slide the board so the chosen part stays visible above it
    function keepAboveSheet(p) {
      const cr = ed.canvas.getBoundingClientRect(), top = insp.getBoundingClientRect().top - cr.top;
      const b = SL.partBoxWorld(p), [, sy] = ed.toScreen((b[0] + b[2]) / 2, b[3]);
      if (sy < top - 24) return;
      const [, sy0] = ed.toScreen(0, (b[1] + b[3]) / 2);
      ed.cam.y += (sy0 - Math.max(60, top * 0.55)) / (ed.cam.z * SL.G); ed.needDraw = true; ed.emit('view');
    }
    function propField(p, d) {
      const v = p.props[d.k], lab = esc(t('p_' + d.k, d.l)), id = 'pf_' + d.k;
      if (d.t === 'num') return `<label class="field"><span>${lab}${d.u ? ' (' + esc(d.u) + ')' : ''}</span><input class="in" id="${id}" data-k="${esc(d.k)}" data-kind="num" value="${esc(SL.fmt(v, '').trim())}" list="${id}_l" inputmode="decimal" autocomplete="off"><datalist id="${id}_l">${(d.presets || []).map(x => `<option value="${esc(SL.fmt(x, '').trim())}">`).join('')}</datalist></label>`;
      if (d.t === 'range') return `<label class="field"><span>${lab}: <b data-rv="${esc(d.k)}">${esc(v)}${esc(d.u || '')}</b></span><input type="range" data-k="${esc(d.k)}" data-kind="range" min="${d.min}" max="${d.max}" step="${d.step || 1}" value="${esc(v)}"></label>`;
      if (d.t === 'sel') return `<label class="field"><span>${lab}</span><select class="in" data-k="${esc(d.k)}" data-kind="sel">${d.opts.map(o => `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
      if (d.t === 'bool') return `<label class="field" style="display:flex;align-items:center;gap:10px"><input type="checkbox" data-k="${esc(d.k)}" data-kind="bool"${v ? ' checked' : ''} style="width:22px;height:22px;accent-color:var(--accent)"><span style="font-size:15px;color:var(--ink)">${lab}</span></label>`;
      if (d.t === 'text') return `<label class="field"><span>${lab}</span>${p.type === 'note' ? `<textarea class="in" rows="3" data-k="${esc(d.k)}" data-kind="text" maxlength="200">${esc(v)}</textarea>` : `<input class="in" data-k="${esc(d.k)}" data-kind="text" maxlength="40" value="${esc(v)}" autocomplete="off">`}</label>`;
      return '';
    }
    function reads() {
      const box = $('#reads', insp); if (!box) return;
      const p = [...ed.sel][0]; if (!p || !p.rt) { box.innerHTML = ''; return; }
      const r = p.rt, rows = [];
      if (r.broken) rows.push([t('state', 'State'), t('broken', 'broken')]);
      if (r.text !== undefined) rows.push([t('reading', 'Reading'), r.text]);
      if (r.I !== undefined && isFinite(r.I)) rows.push([t('current', 'Current'), SL.fmt(Math.abs(r.I) < 1e-8 ? 0 : Math.abs(r.I), 'A')]);
      if (r.v && r.v.length === 2) rows.push([t('voltage', 'Voltage'), SL.fmt(Math.abs(r.v[1] - r.v[0]), 'V')]);
      if (r.P !== undefined && isFinite(r.P)) rows.push([t('power', 'Power'), SL.fmt(r.P, 'W')]);
      if (r.v && r.v.length > 2) SL.pinsOf(p).forEach((pin, i) => rows.push([pin.n, SL.fmt(r.v[i], 'V')]));
      box.innerHTML = rows.length ? `<div class="field"><span>${esc(t('live', 'Live values'))}</span>${rows.map(x => `<div class="readout"><span>${esc(x[0])}</span><b>${esc(x[1])}</b></div>`).join('')}</div>` : '';
    }
    let rn = 0; ed.on('frame', () => { if (++rn % 15 === 0 && !insp.hidden) reads(); });
    ed.on('select', () => renderInsp()); ed.on('change', l => { if (l !== 'prop') renderInsp(); });
    ed.on('interact', () => setTimeout(() => renderInsp(), 0));
    ed.on('edit', p => { ed.sel.clear(); ed.selWires.clear(); ed.sel.add(p); renderInsp(true); const f = $('[data-kind=text]', insp) || $('[data-name]', insp); if (f) { f.focus(); f.select && f.select(); } });
    insp.addEventListener('click', e => {
      if (e.target.closest('[data-x]')) { ed.sel.clear(); ed.selWires.clear(); ed.emit('select'); ed.needDraw = true; return; }
      const sw = e.target.closest('[data-col]'); if (sw) { ed.setWireColor(sw.dataset.col || null); ed.opts.wireColor = sw.dataset.col || null; renderInsp(true); return; }
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'rot') ed.rotateSel(1); else if (a === 'flip') ed.flipSel(); else if (a === 'dup') ed.duplicateSel(); else if (a === 'del') ed.deleteSel();
    });
    insp.addEventListener('input', e => {
      const el = e.target, p = [...ed.sel][0]; if (!p) return;
      if (el.dataset.kind === 'range') { ed.setProp(p, el.dataset.k, +el.value); const l = $(`[data-rv="${el.dataset.k}"]`, insp); const d = SL.PARTS[p.type].props.find(x => x.k === el.dataset.k); if (l) l.textContent = el.value + (d.u || ''); }
      else if (el.dataset.kind === 'text' && p.type === 'note') { ed.setProp(p, el.dataset.k, el.value); }
    });
    insp.addEventListener('change', e => {
      const el = e.target, p = [...ed.sel][0]; if (!p) return;
      if (el.hasAttribute('data-name')) {
        const v = el.value.trim().slice(0, 40);
        if (!v) { el.value = p.name; return; }
        if (v !== p.name && ed.circuit.parts.some(q => q !== p && q.name === v)) toast(t('name_used', 'Another part already has that name.'));
        ed.rename(p, v); renderInsp(true); return;
      }
      const d = SL.PARTS[p.type].props.find(x => x.k === el.dataset.k); if (!d) return;
      if (d.t === 'num') {
        let v = SL.parseSI(el.value);
        if (!isFinite(v)) { toast(t('bad_num', 'Please type a number, like 470, 4.7k or 10µ.')); el.value = SL.fmt(p.props[d.k], '').trim(); return; }
        v = Math.max(d.min, Math.min(d.max, v)); ed.setProp(p, d.k, v); el.value = SL.fmt(v, '').trim();
      } else if (d.t === 'sel') ed.setProp(p, d.k, el.value);
      else if (d.t === 'bool') ed.setProp(p, d.k, el.checked);
      else if (d.t === 'text') { ed.snapshot(); p.props[d.k] = el.value.slice(0, 200); ed.commit('text'); }
      else return;
      inspSig = '';
    });
    insp.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') e.target.blur(); });

    /* ---- minimap ---- */
    const mini = $('#mini'), mc = mini.getContext('2d');
    let miniT = 0, mm = null;
    function drawMini() {
      if (!mini.isConnected || getComputedStyle(mini).display === 'none') return;
      const W = mini.clientWidth, H = mini.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (mini.width !== W * dpr) { mini.width = W * dpr; mini.height = H * dpr; }
      mc.setTransform(dpr, 0, 0, dpr, 0, 0); mc.clearRect(0, 0, W, H);
      const b = ed.bounds(), [vx0, vy0] = ed.toWorld(0, 0), [vx1, vy1] = ed.toWorld(ed.w, ed.h);
      let x0 = vx0, y0 = vy0, x1 = vx1, y1 = vy1;
      if (b) { x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
      const pad = 6, s = Math.min((W - pad * 2) / (x1 - x0 || 1), (H - pad * 2) / (y1 - y0 || 1));
      const ox = (W - (x1 - x0) * s) / 2 - x0 * s, oy = (H - (y1 - y0) * s) / 2 - y0 * s;
      mm = { s, ox, oy };
      const th = ed.th;
      mc.strokeStyle = th.wire; mc.lineWidth = 1; mc.globalAlpha = 0.6;
      mc.beginPath(); for (const w of ed.circuit.wires) { w.pts.forEach((q, i) => i ? mc.lineTo(q[0] * s + ox, q[1] * s + oy) : mc.moveTo(q[0] * s + ox, q[1] * s + oy)); } mc.stroke();
      mc.globalAlpha = 1;
      for (const p of ed.circuit.parts) { const r = SL.partBoxWorld(p); mc.fillStyle = SL.PARTS[p.type].under ? th.grid : ed.sel.has(p) ? th.accent : th.muted; mc.fillRect(r[0] * s + ox, r[1] * s + oy, Math.max(2, (r[2] - r[0]) * s), Math.max(2, (r[3] - r[1]) * s)); }
      mc.strokeStyle = th.accent; mc.lineWidth = 1.5; mc.strokeRect(vx0 * s + ox, vy0 * s + oy, (vx1 - vx0) * s, (vy1 - vy0) * s);
    }
    const drawMiniSoon = () => { if (!miniT) miniT = requestAnimationFrame(() => { miniT = 0; drawMini(); }); };
    ed.on('change', drawMiniSoon); ed.on('select', drawMiniSoon);
    const miniGo = e => { if (!mm) return; const r = mini.getBoundingClientRect(); ed.cam.x = (e.clientX - r.left - mm.ox) / mm.s; ed.cam.y = (e.clientY - r.top - mm.oy) / mm.s; ed.needDraw = true; ed.emit('view'); };
    let miniDrag = false;
    mini.addEventListener('pointerdown', e => { miniDrag = true; mini.setPointerCapture(e.pointerId); miniGo(e); });
    mini.addEventListener('pointermove', e => { if (miniDrag) miniGo(e); });
    mini.addEventListener('pointerup', () => { miniDrag = false; drawMini(); });
    const ro = new ResizeObserver(drawMiniSoon); ro.observe(stage); onLeave(() => ro.disconnect());
    drawMini();

    /* ---- project menu ---- */
    $('#menuBtn').addEventListener('click', e => {
      e.stopPropagation();
      openMenu($('#menuBtn'), [
        ['plus', t('m_new', 'New project'), () => { doSave(true); load(Projects.create(uniqueName(t('untitled', 'Untitled project')))); }],
        ['folder', t('m_open', 'Open a project…'), () => { location.hash = '#/projects'; }],
        ['copy', t('m_copy', 'Save a copy'), () => { doSave(true); load(Projects.create(uniqueName(nameIn.value + ' ' + t('copy', 'copy')), ed.circuit)); toast(t('copied', 'Copy saved')); }],
        null,
        ['link', t('m_share', 'Copy share link'), async () => {
          const s = await packCircuit(nameIn.value, ed.circuit);
          const url = location.origin + location.pathname + '#/workshop?c=' + s;
          if (url.length > 60000) { toast(t('err_long', 'This circuit is too big for a link. Export a file instead.')); return; }
          try { await navigator.clipboard.writeText(url); toast(t('link_copied', 'Link copied. Anyone with it can open a copy of this circuit.')); }
          catch (x) { dialog(`<h2>${esc(t('m_share', 'Copy share link'))}</h2><textarea class="in" rows="5" readonly>${esc(url)}</textarea><div class="dlg-acts"><button class="btn pri" value="">${esc(t('ok', 'OK'))}</button></div>`, f => { const a = $('textarea', f); a.focus(); a.select(); }); }
        }],
        ['download', t('m_export', 'Export as file'), () => download(nameIn.value, JSON.stringify({ app: 'spark-lab', v: 1, name: nameIn.value, circuit: SL.clone(ed.circuit) }))],
        ['upload', t('m_import', 'Import a file'), async () => { const txt = await pickFile(); if (!txt) return; const d = importText(txt); if (d) { doSave(true); load(Projects.create(uniqueName(d.name || t('imported', 'Imported circuit')), d.c)); toast(t('imported_ok', 'Imported')); } }],
        ['download', t('m_png', 'Save a picture (PNG)'), () => { const a = document.createElement('a'); a.href = circuitShot(ed.circuit, 1600, 1000); a.download = (nameIn.value || 'circuit').replace(/[^\w\- ]+/g, '') + '.png'; a.click(); }],
        null,
        ['trash', t('m_clear', 'Clear the board'), async () => { if (!ed.circuit.parts.length && !ed.circuit.wires.length) return; if (await confirmBox(t('m_clear', 'Clear the board'), t('clear_p', 'Remove every part and wire? You can undo this.'), t('clear_ok', 'Clear'), true)) { ed.snapshot(); ed.circuit.parts = []; ed.circuit.wires = []; ed.sel.clear(); ed.selWires.clear(); ed.commit('clear'); ed.emit('select'); } }],
        ['trash', t('m_delete', 'Delete this project'), async () => { if (!pr) return; if (await confirmBox(t('m_delete', 'Delete this project'), t('del_p', 'Delete “{n}” for good?', { n: pr.name }), t('delete', 'Delete'), true)) { Projects.del(pr.id); saved = true; const nx = Projects.all()[0]; if (nx) load(nx); else { pr = null; ed.setCircuit({ parts: [], wires: [] }); ed.undoStack = []; nameIn.value = t('untitled', 'Untitled project'); emptyUpd(); } toast(t('deleted', 'Deleted')); } }, 'danger']
      ]);
    });
    if (shared) {
      unpackCircuit(shared).then(d => { if (!d.c) throw 0; load(Projects.create(uniqueName(d.name || t('shared', 'Shared circuit')), d.c)); toast(t('opened_link', 'Opened the shared circuit. It is now saved in My projects.')); })
        .catch(() => { toast(t('err_link', 'This link is broken.')); if (pr) load(pr); else load(Projects.create(t('untitled', 'Untitled project'))); });
      history.replaceState(null, '', '#/workshop');
    } else if (pr) load(pr);
    else { const first = Projects.all()[0]; if (first) load(first); else { pr = null; nameIn.value = t('untitled', 'Untitled project'); ed.fit(); ed.cam.z = 1.4; emptyUpd(); } }
    if (isMid()) toast(WS_TIPS()[0]);
  }

  /* ====================== menus ====================== */
  let menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  function openMenu(anchor, items) {
    closeMenu();
    const m = menuEl = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
    m.innerHTML = items.map((it, i) => it ? `<button type="button" role="menuitem" data-i="${i}" class="${it[3] || ''}">${ic(it[0])}${esc(it[1])}</button>` : '<hr>').join('');
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    m.style.position = 'fixed';
    m.style.left = Math.max(8, Math.min(innerWidth - mw - 8, r.left)) + 'px';
    m.style.top = (r.bottom + 6 + mh > innerHeight ? Math.max(8, r.top - mh - 6) : r.bottom + 6) + 'px';
    m.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; closeMenu(); items[+b.dataset.i][2](); });
    $('button', m).focus();
    m.addEventListener('keydown', e => {
      const bs = $$('button', m), i = bs.indexOf(document.activeElement);
      if (e.key === 'Escape') { closeMenu(); anchor.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length].focus(); }
    });
  }
  document.addEventListener('pointerdown', e => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); }, true);

  /* ====================== parts guide ====================== */
  function pageParts(catArg) {
    let cat = SL.CATS.some(c => c[0] === catArg) ? catArg : '';
    view.innerHTML = `<div class="wrap">
      <div class="sec-h" style="margin-top:6px"><div><h1>${esc(t('parts_h', 'How every part works'))}</h1><p class="muted" style="margin:0">${esc(t('parts_p', '{n} parts: what they are, what happens inside, where they are used — with a live demo for each.', { n: Object.keys(SL.PARTS).length }))}</p></div>
        <div class="searchbar">${ic('search')}<input class="in" type="search" id="gq" placeholder="${esc(t('search_guide', 'Search parts'))}" aria-label="${esc(t('search_guide', 'Search parts'))}"></div></div>
      <div class="chips" id="gchips" style="margin-bottom:18px"><button type="button" class="chip${!cat ? ' on' : ''}" data-cat="">${esc(t('all', 'All'))}</button>${SL.CATS.map(c => `<button type="button" class="chip${cat === c[0] ? ' on' : ''}" data-cat="${esc(c[0])}">${esc(t('cat_' + c[0], c[1]))}</button>`).join('')}</div>
      <div id="glist"></div>
    </div>${footer()}`;
    const render = () => {
      const s = $('#gq').value.trim().toLowerCase();
      let html = '';
      for (const [c, cn] of SL.CATS) {
        if (cat && c !== cat) continue;
        const ts = Object.keys(SL.PARTS).filter(ty => SL.PARTS[ty].cat === c && (!s || (SL.PARTS[ty].name + ' ' + SL.PARTS[ty].keys + ' ' + SL.partShort(ty)).toLowerCase().includes(s)));
        if (!ts.length) continue;
        html += `<h2 style="font-size:19px;margin:22px 0 12px">${esc(t('cat_' + c, cn))}</h2><div class="pcards">${ts.map(ty => `<a class="card pcard" href="#/parts/${esc(ty)}"><div class="thumb">${thumbImg(ty, null, 'real', '')}</div><b>${esc(SL.PARTS[ty].name)}</b><span>${esc(SL.partShort(ty))}</span></a>`).join('')}</div>`;
      }
      $('#glist').innerHTML = html || `<p class="muted">${esc(t('no_results', 'Nothing found.'))}</p>`;
    };
    $('#gq').addEventListener('input', render);
    $('#gchips').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; $$('.chip', $('#gchips')).forEach(x => x.classList.toggle('on', x === b)); render(); });
    render();
  }
  function pagePart(type) {
    const T = SL.PARTS[type], I = SL.INFO[type] || {};
    const all = SL.CATS.flatMap(c => Object.keys(SL.PARTS).filter(ty => SL.PARTS[ty].cat === c[0]));
    const k = all.indexOf(type), prev = all[k - 1], next = all[k + 1];
    const cat = SL.CATS.find(c => c[0] === T.cat);
    const lessons = SL.LESSONS.filter(l => l.circuit.parts.some(p => p[0] === type)).slice(0, 6);
    view.innerHTML = `<div class="wrap">
      <div class="crumb"><a href="#/parts">${esc(t('nav_parts', 'Parts guide'))}</a>›<a href="#/parts/${esc(T.cat)}">${esc(t('cat_' + T.cat, cat ? cat[1] : ''))}</a></div>
      <h1 style="font-size:clamp(28px,4vw,40px);margin:8px 0 4px">${esc(T.name)}</h1>
      <p class="muted" style="font-size:18px;margin:0 0 20px">${esc(I.s || '')}</p>
      <div class="pdetail">
        <div>
          <div class="pviews"><figure>${thumbImg(type, null, 'real', T.name)}<figcaption>${esc(t('real_part', 'Real part'))}</figcaption></figure><figure>${thumbImg(type, null, 'schem', T.name)}<figcaption>${esc(t('symbol', 'Circuit symbol'))}</figcaption></figure></div>
          <div class="prose" id="prose">
            ${lang !== 'en' ? `<p class="note-tr" style="margin-top:14px">${ic('globe')}<span>${esc(t('tr_note2', 'This guide is written in English.'))}</span><button type="button" data-translate>${esc(t('translate', 'Translate'))}</button></p>` : ''}
            <h2>${esc(t('g_what', 'What it is'))}</h2><p>${esc(I.what || '')}</p>
            <h2>${esc(t('g_how', 'How it works'))}</h2><p>${esc(I.how || '')}</p>
            <h2>${esc(t('g_use', 'Where it is used'))}</h2><p>${esc(I.use || '')}</p>
            ${I.spec && I.spec.length ? `<h2>${esc(t('g_spec', 'Typical values'))}</h2><div class="kv">${I.spec.map(s => `<b>${esc(s[0])}</b><span>${esc(s[1])}</span>`).join('')}</div>` : ''}
            ${(T.pins || []).length ? `<h2>${esc(t('g_pins', 'Pins'))}</h2><p>${T.pins.map(p => `<b>${esc(p.n)}</b>`).join(' · ')}</p>` : ''}
            ${I.tips ? `<div class="lbody" style="padding:0"><div class="tip">${esc(I.tips)}</div></div>` : ''}
            ${lessons.length ? `<h2>${esc(t('g_lessons', 'Lessons that use it'))}</h2><ul>${lessons.map(l => `<li><a href="#/learn/${esc(l.id)}">${esc(l.t)}</a></li>`).join('')}</ul>` : ''}
          </div>
        </div>
        <div>
          <h2 style="font-size:18px;margin:0">${esc(t('g_demo', 'Try it'))}</h2>
          <p class="muted small" style="margin:4px 0 0">${esc(t('g_demo_p', 'A small circuit with this part. Tap switches and buttons, change values below.'))}</p>
          <div class="demo stage" id="demo"><div class="host"></div><div class="v3d"></div><div class="floatbar fb-tl">${lookSeg({ opts: { look: settings.look } })}<button type="button" class="ib" data-act="3d" aria-pressed="false" title="3D" aria-label="3D">${ic('cube')}</button>${soundBtn()}<button type="button" class="ib" data-act="fit" aria-label="${esc(t('fit', 'Fit to screen'))}">${ic('fit')}</button></div><div class="status" id="status"></div></div>
          <div class="card" id="dctl" style="padding:12px 14px;margin-top:10px"></div>
          <div class="chips" style="margin-top:12px"><button type="button" class="btn pri" id="addWs">${ic('plus')}${esc(t('add_ws', 'Add to my workshop'))}</button><button type="button" class="btn" id="demoWs">${ic('bench')}${esc(t('demo_ws', 'Open demo in workshop'))}</button></div>
        </div>
      </div>
      <div class="lnav" style="position:static;border:0;padding:30px 0 0;background:none">${prev ? `<a class="btn sm" href="#/parts/${esc(prev)}">${ic('left')}${esc(SL.PARTS[prev].name)}</a>` : '<span></span>'}${next ? `<a class="btn sm" href="#/parts/${esc(next)}">${esc(SL.PARTS[next].name)}${ic('right')}</a>` : ''}</div>
    </div>${footer()}`;
    const stage = $('#demo');
    const ed = makeEditor($('.host', stage), { edit: false });
    const circ = () => I.demo ? SL.build(I.demo()) : { parts: [SL.newPart(type, 0, 0)], wires: [] };
    ed.setCircuit(circ());
    const refit = () => ed.fit(1.5); refit();
    const ro = new ResizeObserver(refit); ro.observe(stage); onLeave(() => ro.disconnect());
    hoverTips(ed, stage); warnPills(ed, $('#status'));
    controlsPanel(ed, $('#dctl'));
    stage.addEventListener('click', e => {
      const lk = e.target.closest('[data-look]'); if (lk) { setLook(ed, stage, lk.dataset.look); return; }
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'fit') refit(); else if (b.dataset.act === '3d') toggle3d(ed, stage, b); else if (b.dataset.act === 'sound') toggleSound(b);
    });
    $('#addWs').addEventListener('click', () => {
      let p = Projects.get(raw.get('current', ''));
      if (!p) p = Projects.create(uniqueName(t('untitled', 'Untitled project')));
      const c = sanitize(p.c) || { parts: [], wires: [] };
      let x = 0, y = 0;
      if (c.parts.length) { const ys = c.parts.map(q => SL.partBoxWorld(q)[3]); y = Math.max(...ys) + 4; x = Math.round(c.parts.reduce((s, q) => s + q.x, 0) / c.parts.length); }
      const np = SL.newPart(type, x, y); np.name = SL.autoName(c.parts, type);
      if (T.under) c.parts.unshift(np); else c.parts.push(np);
      p.c = c; p.cam = { x, y, z: 1.6 }; Projects.put(p); raw.set('current', p.id);
      toast(t('added_ws', 'Added {n} to “{p}”.', { n: np.name, p: p.name }));
      location.hash = '#/workshop';
    });
    $('#demoWs').addEventListener('click', () => openInWorkshop(T.name + ' ' + t('demo', 'demo'), ed.circuit));
    const pr = $('#prose');
    pr.addEventListener('click', e => { if (e.target.closest('[data-translate]')) translateContent(pr); });
    if (lang !== 'en' && autoTr) translateIn(pr);
  }

  /* ====================== my projects ====================== */
  function pageProjects() {
    const list = Projects.all();
    const examples = SL.LESSONS.filter(l => l.ch === 'projects' || /astable|traffic|display|alarm|counter|dice/.test(l.id)).slice(0, 8);
    view.innerHTML = `<div class="wrap">
      <div class="sec-h" style="margin-top:6px"><div><h1>${esc(t('proj_h', 'My projects'))}</h1><p class="muted" style="margin:0">${esc(t('proj_p', 'Saved in this browser only. Export a file to keep a copy or move it to another device.'))}</p></div>
        <div class="chips"><button type="button" class="btn pri" id="newP">${ic('plus')}${esc(t('m_new', 'New project'))}</button><button type="button" class="btn" id="impP">${ic('upload')}${esc(t('m_import', 'Import a file'))}</button></div></div>
      <div class="projs" id="projs">${list.length ? list.map(p => `<div class="card proj" data-id="${esc(p.id)}"><div class="shot" role="button" tabindex="0" data-open aria-label="${esc(t('open', 'Open'))} ${esc(p.name)}"></div><div class="pb"><b title="${esc(p.name)}">${esc(p.name)}</b><span class="muted small">${esc(t('n_parts', '{n} parts', { n: (p.c.parts || []).length }))} · ${esc(new Date(p.t || 0).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' }))}</span></div>
        <div class="pa"><button type="button" class="btn sm pri" data-open>${esc(t('open', 'Open'))}</button><span style="flex:1"></span><button type="button" class="ib" data-a="ren" title="${esc(t('rename', 'Rename'))}" aria-label="${esc(t('rename', 'Rename'))}">${ic('edit')}</button><button type="button" class="ib" data-a="dup" title="${esc(t('duplicate_s', 'Duplicate'))}" aria-label="${esc(t('duplicate_s', 'Duplicate'))}">${ic('copy')}</button><button type="button" class="ib" data-a="exp" title="${esc(t('m_export', 'Export as file'))}" aria-label="${esc(t('m_export', 'Export as file'))}">${ic('download')}</button><button type="button" class="ib" data-a="del" title="${esc(t('delete', 'Delete'))}" aria-label="${esc(t('delete', 'Delete'))}">${ic('trash')}</button></div></div>`).join('')
        : `<div class="card" style="padding:24px;grid-column:1/-1"><b>${esc(t('no_proj', 'No projects yet.'))}</b><p class="muted" style="margin:4px 0 0">${esc(t('no_proj_p', 'Open the workshop and add a part — your work is saved automatically.'))}</p></div>`}</div>
      <div class="sec-h"><h2>${esc(t('examples', 'Start from an example'))}</h2></div>
      <div class="projs">${examples.map(l => `<div class="card proj"><div class="shot" role="button" tabindex="0" data-ex="${esc(l.id)}" aria-label="${esc(l.t)}"></div><div class="pb"><b>${esc(l.t)}</b><span class="muted small">${esc(l.s)}</span></div><div class="pa"><button type="button" class="btn sm" data-ex="${esc(l.id)}">${ic('bench')}${esc(t('open_copy', 'Open a copy'))}</button></div></div>`).join('')}</div>
    </div>${footer()}`;
    // pictures, a few at a time so the page stays responsive
    const shots = $$('.shot');
    let i = 0, alive = true; onLeave(() => { alive = false; });
    const step = () => {
      if (!alive || i >= shots.length) return;
      const el = shots[i++], card = el.closest('.proj');
      let c = null;
      if (el.dataset.ex) { const l = SL.LESSONS.find(x => x.id === el.dataset.ex); c = SL.build(l.circuit); }
      else { const p = Projects.get(card.dataset.id); c = p && p.c; }
      if (c) { const img = new Image(); img.alt = ''; img.src = circuitShot(c, 480, 300); el.appendChild(img); }
      setTimeout(step, 16);
    };
    step();
    $('#newP').addEventListener('click', () => { Projects.create(uniqueName(t('untitled', 'Untitled project'))); location.hash = '#/workshop'; });
    $('#impP').addEventListener('click', async () => { const txt = await pickFile(); if (!txt) return; const d = importText(txt); if (d) { Projects.create(uniqueName(d.name || t('imported', 'Imported circuit')), d.c); location.hash = '#/workshop'; } });
    view.addEventListener('click', async e => {
      const ex = e.target.closest('[data-ex]'); if (ex) { const l = SL.LESSONS.find(x => x.id === ex.dataset.ex); openInWorkshop(l.t, SL.build(l.circuit)); return; }
      const card = e.target.closest('.proj[data-id]'); if (!card) return;
      const id = card.dataset.id, p = Projects.get(id); if (!p) return;
      if (e.target.closest('[data-open]')) { raw.set('current', id); location.hash = '#/workshop'; return; }
      const b = e.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a;
      if (a === 'ren') { const n = await promptBox(t('rename', 'Rename'), p.name, t('ok', 'OK')); if (n) { p.name = n.slice(0, 60); Projects.put(p); route(); } }
      else if (a === 'dup') { const q = { id: 'p' + SL.uid(), name: uniqueName(p.name + ' ' + t('copy', 'copy')), c: p.c, t: Date.now() }; Projects.put(q); route(); }
      else if (a === 'exp') download(p.name, JSON.stringify({ app: 'spark-lab', v: 1, name: p.name, circuit: p.c }));
      else if (a === 'del') { if (await confirmBox(t('m_delete', 'Delete this project'), t('del_p', 'Delete “{n}” for good?', { n: p.name }), t('delete', 'Delete'), true)) { Projects.del(id); route(); toast(t('deleted', 'Deleted')); } }
    });
    view.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('shot')) { e.preventDefault(); e.target.click(); } });
  }

  /* ====================== language & settings dialogs ====================== */
  function langDialog() {
    const L = SL.LANGS || [['en', 'English']];
    const more = SL.MORE_LANGS || [];
    dialog(`<h2>${esc(t('language', 'Language'))}</h2>
      <div class="langlist" id="ll">${L.map(([c, n]) => `<button type="button" data-l="${esc(c)}" class="${c === lang ? 'on' : ''}" lang="${esc(c)}">${esc(n)}</button>`).join('')}</div>
      ${more.length ? `<details><summary class="small" style="cursor:pointer;font-weight:650;margin:6px 0">${esc(t('more_langs', 'More languages (with Google Translate)'))}</summary><p class="muted small">${esc(t('more_langs_p', 'These open the page through Google Translate. Google will see the page, and your saved projects are not available there.'))}</p><div class="langlist" id="ml">${more.map(([c, n]) => `<button type="button" data-g="${esc(c)}" lang="${esc(c)}">${esc(n)}</button>`).join('')}</div></details>` : ''}
      <div class="dlg-acts"><button class="btn" value="">${esc(t('close', 'Close'))}</button></div>`, f => {
      f.addEventListener('click', e => {
        const b = e.target.closest('[data-l]');
        if (b) { const c = b.dataset.l; dlg.close(); SL.loadLang(c).then(() => { lang = c; raw.set('lang', lang); autoTr = false; applyLang(); route(); }, () => toast(t('err_lang', 'Could not load that language.'))); return; }
        const g = e.target.closest('[data-g]');
        if (g) { dlg.close(); googleTranslate(g.dataset.g); }
      });
      const on = $('.on', f); if (on) on.focus();
    });
  }
  $('#langBtn').addEventListener('click', langDialog);
  function settingsDialog() {
    const m = themeMode();
    dialog(`<h2>${esc(t('settings', 'Settings'))}</h2>
      <div class="field"><span>${esc(t('theme', 'Colours'))}</span><div class="seg" id="thSeg">${[['auto', t('th_auto', 'Automatic')], ['light', t('th_light', 'Light')], ['dark', t('th_dark', 'Dark')]].map(([k, n]) => `<button type="button" data-th="${k}" class="${m === k ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>
      <div class="field"><span>${esc(t('language', 'Language'))}</span><button type="button" class="btn sm" id="sLang" style="justify-self:start">${ic('globe')}${esc((SL.LANGS || []).find(l => l[0] === lang)?.[1] || 'English')}</button></div>
      <div class="field"><span>${esc(t('board', 'Board'))}</span>
        <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-s="labels"${settings.labels ? ' checked' : ''} style="width:20px;height:20px;accent-color:var(--accent)">${esc(t('s_labels', 'Show part names and values'))}</label>
        <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-s="flow"${settings.flow ? ' checked' : ''} style="width:20px;height:20px;accent-color:var(--accent)">${esc(t('s_flow', 'Show the current flowing (moving dots)'))}</label>
        <label style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-s="grid"${settings.grid ? ' checked' : ''} style="width:20px;height:20px;accent-color:var(--accent)">${esc(t('s_grid', 'Show the grid'))}</label></div>
      <div class="field"><span>${esc(t('data', 'Your data'))}</span><p class="muted small" style="margin:0">${esc(t('data_p', 'Progress and projects are stored only in this browser. Nothing is sent anywhere.'))}</p>
        <div class="chips"><button type="button" class="btn sm" id="sExport">${ic('download')}${esc(t('s_backup', 'Back up everything'))}</button><button type="button" class="btn sm" id="sImport">${ic('upload')}${esc(t('s_restore', 'Restore a backup'))}</button><button type="button" class="btn sm danger" id="sReset">${esc(t('s_reset', 'Reset lesson progress'))}</button></div></div>
      <div class="dlg-acts"><button class="btn pri" value="">${esc(t('done', 'Done'))}</button></div>`, f => {
      $('#thSeg', f).addEventListener('click', e => { const b = e.target.closest('[data-th]'); if (!b) return; raw.set('theme', b.dataset.th); applyTheme(); $$('[data-th]', f).forEach(x => x.classList.toggle('on', x === b)); });
      $('#sLang', f).addEventListener('click', () => { dlg.close(); langDialog(); });
      f.addEventListener('change', e => { const k = e.target.dataset.s; if (!k) return; settings[k] = e.target.checked; saveSettings(); for (const ed of SL.Editor.all) { ed.opts[k] = settings[k]; ed.needDraw = true; } });
      $('#sExport', f).addEventListener('click', () => download('spark-lab-backup', JSON.stringify({ app: 'spark-lab-backup', v: 1, progress: progress(), projects: Projects.all() })));
      $('#sImport', f).addEventListener('click', async () => {
        const txt = await pickFile(); if (!txt) return;
        try {
          const d = JSON.parse(txt); if (d.app !== 'spark-lab-backup') throw 0;
          const have = new Set(Projects.all().map(p => p.id)); let n = 0;
          for (const p of Array.isArray(d.projects) ? d.projects : []) { const c = sanitize(p && p.c); if (!c || typeof p.id !== 'string' || have.has(p.id)) continue; Projects.put({ id: p.id.slice(0, 40), name: String(p.name || '').slice(0, 60) || t('imported', 'Imported circuit'), c, t: Date.now() }); n++; }
          if (d.progress && typeof d.progress === 'object') { const pr = progress(); for (const k in d.progress) if (SL.LESSONS.some(l => l.id === k)) pr[k] = Number(d.progress[k]) || 1; store.set('progress', pr); }
          toast(t('restored', 'Restored {n} projects.', { n })); dlg.close(); route();
        } catch (e) { toast(t('err_file', 'This is not a Spark Lab circuit file.')); }
      });
      $('#sReset', f).addEventListener('click', async () => { dlg.close(); if (await confirmBox(t('s_reset', 'Reset lesson progress'), t('reset_p', 'Mark every lesson as not done? Your projects are kept.'), t('s_reset_ok', 'Reset'), true)) { store.set('progress', {}); route(); } });
    });
  }
  $('#setBtn').addEventListener('click', settingsDialog);

  /* ====================== start ====================== */
  function start() { applyLang(); applyTheme(); route(); }
  if (lang !== 'en') SL.loadLang(lang).then(start, () => { lang = 'en'; start(); }); else start();
})();
