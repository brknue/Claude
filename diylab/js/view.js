/* DIYLab — interactive circuit canvas: infinite workspace, wiring, selection, touch,
 * undo/redo, clipboard and the live simulation loop. Used by the workshop, lessons and
 * the component pages.
 */
(function () {
  'use strict';
  var DL = window.DL = window.DL || {};
  var U = 20, TAU = Math.PI * 2;

  /* ---------- geometry helpers ---------- */
  function rotPt(x, y, r) { switch (r & 3) { case 1: return [-y, x]; case 2: return [-x, -y]; case 3: return [y, -x]; } return [x, y]; }
  function pinPos(p, i) { var d = DL.parts[p.type], q = rotPt(d.pins[i].x * U, d.pins[i].y * U, p.rot || 0); return [p.x + q[0], p.y + q[1]]; }
  function partBox(p) {
    var d = DL.parts[p.type], w = d.w * U, h = d.h * U;
    if (p.type === 'note') { var s = DL.noteSize(p); w = s[0]; h = s[1]; }
    if ((p.rot || 0) & 1) { var t = w; w = h; h = t; }
    var x0 = p.x - w / 2, y0 = p.y - h / 2, x1 = p.x + w / 2, y1 = p.y + h / 2;
    d.pins.forEach(function (pp, i) { var q = pinPos(p, i); x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
    return [x0, y0, x1, y1];
  }
  function bodyHit(p, x, y) {
    var d = DL.parts[p.type], q = rotPt(x - p.x, y - p.y, (4 - (p.rot || 0)) & 3), w = d.w * U / 2, h = d.h * U / 2;
    if (p.type === 'note') { var s = DL.noteSize(p); w = s[0] / 2; h = s[1] / 2; }
    if (p.type === 'node') return Math.abs(q[0]) < 8 && Math.abs(q[1]) < 8;
    return Math.abs(q[0]) <= w + 2 && Math.abs(q[1]) <= h + 2;
  }
  function distSeg(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0;
    t = Math.max(0, Math.min(1, t)); var cx = x1 + t * dx - px, cy = y1 + t * dy - py; return Math.sqrt(cx * cx + cy * cy);
  }
  DL.pinPos = pinPos; DL.partBox = partBox;

  /* ---------- compact circuit spec -> circuit ---------- */
  // spec: {parts:[[id,type,gx,gy,rot,props,name]], wires:[['id.pin','id.pin',color]]}
  DL.mk = function (spec) {
    var c = { v: 1, parts: [], wires: [] }, byId = {};
    (spec.parts || []).forEach(function (a) {
      var d = DL.parts[a[1]]; if (!d) throw new Error('unknown part ' + a[1]);
      var p = { id: a[0], type: a[1], x: a[2] * U, y: a[3] * U, rot: a[4] || 0, name: a[6] || '', props: JSON.parse(JSON.stringify(d.props)) };
      if (a[5]) for (var k in a[5]) p.props[k] = a[5][k];
      c.parts.push(p); byId[a[0]] = p;
    });
    function ref(s) {
      var ix = s.lastIndexOf('.'), id = s.slice(0, ix), pn = s.slice(ix + 1), p = byId[id]; if (!p) throw new Error('no part ' + id);
      var d = DL.parts[p.type], i = -1;
      d.pins.some(function (pp, k) { if (pp.n === pn) { i = k; return true; } return false; });
      if (i < 0 && /^\d+$/.test(pn)) i = +pn;
      if (i < 0 || i >= d.pins.length) throw new Error('no pin ' + s);
      return { p: id, i: i };
    }
    (spec.wires || []).forEach(function (w, k) { c.wires.push({ id: 'w' + (k + 1), a: ref(w[0]), b: ref(w[1]), color: w[2] || '' }); });
    return c;
  };

  var WIRE_COLORS = { red: '#e0393e', black: '#2b2f36', blue: '#2f6fe0', green: '#26a556', yellow: '#e8c21a', orange: '#f08a1a', white: '#eef1f4', purple: '#9149d8', grey: '#8a939c' };
  DL.WIRE_COLORS = WIRE_COLORS;

  /* ================================================================= */
  function View(canvas, opt) {
    this.cv = canvas; this.g = canvas.getContext('2d'); this.opt = opt || {};
    this.c = { v: 1, parts: [], wires: [] };
    this.cam = { x: 0, y: 0, z: 1 };
    this.sel = new Set(); this.selW = new Set();
    this.undoS = []; this.redoS = [];
    this.sim = new DL.Sim(); this.running = this.opt.running !== false; this.speed = 1;
    this.schem = !!this.opt.schem; this.mono = !!this.opt.mono;
    this.ptrs = new Map(); this.act = null; this.hover = null; this.dirty = true; this.wirePh = new Map(); this.geo = new Map();
    this.showLabels = true; this.showCurrent = true; this.wireColor = 'auto';
    this.listeners = {};
    this.lastT = 0; this.lag = 1; this.alive = false;
    this.theme();
    var self = this;
    this.frame = function (t) { if (!self.alive) return; self.tick(t); self.raf = requestAnimationFrame(self.frame); };
    this.bind();
    this.resize();
    if (window.ResizeObserver) { this.ro = new ResizeObserver(function () { self.resize(); }); this.ro.observe(canvas); }
  }
  var P = View.prototype;
  P.on = function (ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); return this; };
  P.emit = function (ev, a, b) { (this.listeners[ev] || []).forEach(function (f) { f(a, b); }); };

  P.theme = function () {
    var cs = getComputedStyle(document.documentElement), v = function (n, d) { return (cs.getPropertyValue(n) || '').trim() || d; };
    this.col = { bg: v('--cv-bg', '#f3f5f8'), grid: v('--cv-grid', 'rgba(30,50,80,.07)'), grid2: v('--cv-grid2', 'rgba(30,50,80,.14)'), ink: v('--cv-ink', '#1d2430'),
      paper: v('--cv-paper', '#ffffff'), faint: v('--cv-faint', 'rgba(30,40,60,.15)'), sel: v('--accent', '#0e9f8f'), dot: v('--cv-dot', '#ffb020'), label: v('--cv-label', '#3a4555'), dark: v('--dark', '0') === '1' };
    this.dirty = true;
  };
  P.resize = function () {
    var r = this.cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = r.width; this.H = r.height; this.dpr = dpr;
    var w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    this.dirty = true;
  };
  P.start = function () { if (this.alive) return; this.alive = true; this.lastT = 0; this.resize(); this.raf = requestAnimationFrame(this.frame); };
  P.stop = function () { this.alive = false; if (this.raf) cancelAnimationFrame(this.raf); DL.sound && DL.sound.set(this, null); };

  P.toWorld = function (sx, sy) { return [(sx - this.W / 2) / this.cam.z + this.cam.x, (sy - this.H / 2) / this.cam.z + this.cam.y]; };
  P.toScreen = function (x, y) { return [(x - this.cam.x) * this.cam.z + this.W / 2, (y - this.cam.y) * this.cam.z + this.H / 2]; };

  /* ---------- circuit management ---------- */
  P.byId = function (id) { for (var i = 0; i < this.c.parts.length; i++) if (this.c.parts[i].id === id) return this.c.parts[i]; return null; };
  P.setCircuit = function (c, keepCam) {
    this.c = sanitize(c);
    this.sel.clear(); this.selW.clear(); this.undoS = []; this.redoS = [];
    this.sim.st = {};
    this.rebuild(false);
    if (!keepCam) this.fit(true);
    this.emit('select'); this.dirty = true;
  };
  P.getCircuit = function () { return JSON.parse(JSON.stringify(this.c)); };
  P.snapshot = function () { this.undoS.push(JSON.stringify(this.c)); if (this.undoS.length > 200) this.undoS.shift(); this.redoS = []; };
  P.changed = function (structural) { this.rebuild(true); this.dirty = true; this.emit('change'); };
  P.undo = function () { if (!this.undoS.length) return; this.redoS.push(JSON.stringify(this.c)); this.c = JSON.parse(this.undoS.pop()); this.cleanSel(); this.changed(); this.emit('select'); };
  P.redo = function () { if (!this.redoS.length) return; this.undoS.push(JSON.stringify(this.c)); this.c = JSON.parse(this.redoS.pop()); this.cleanSel(); this.changed(); this.emit('select'); };
  P.cleanSel = function () { var self = this; this.sel.forEach(function (id) { if (!self.byId(id)) self.sel.delete(id); }); this.selW.forEach(function (id) { if (!self.c.wires.some(function (w) { return w.id === id; })) self.selW.delete(id); }); };
  P.rebuild = function (keep) {
    if (!this.running) { this.sim.reset(); this.sim.parts = []; this.needSolve = false; this.dirty = true; return; }
    this.sim.build(this.c, DL.parts, keep);
    this.computeDt();
    this.needSolve = true;
  };
  P.computeDt = function () {
    var dt = 0.0005;
    this.c.parts.forEach(function (p) {
      if ((p.type === 'acsrc' || p.type === 'siggen') && +p.props.f > 0) dt = Math.min(dt, 1 / (+p.props.f * 60));
      if (p.type === 'scope') dt = Math.min(dt, +p.props.tdiv * 10 / 400);
    });
    this.dt = Math.max(dt, 2e-6);
  };
  P.setPower = function (on) {
    this.running = !!on; this.sim.st = {}; this.sim.t = 0; this.rebuild(false); this.dirty = true; this.emit('power', this.running);
    if (!on && DL.sound) DL.sound.set(this, null);
  };
  P.nextId = function (prefix) {
    var n = 0, re = new RegExp('^' + prefix + '(\\d+)$');
    this.c.parts.forEach(function (p) { var m = re.exec(p.id); if (m) n = Math.max(n, +m[1]); });
    this.c.wires.forEach(function (w) { var m = re.exec(w.id); if (m) n = Math.max(n, +m[1]); });
    return prefix + (n + 1);
  };
  P.add = function (type, wx, wy) {
    var d = DL.parts[type]; if (!d) return null;
    if (wx === undefined) { wx = this.cam.x; wy = this.cam.y; }
    var p = { id: this.nextId('p'), type: type, x: snap(wx), y: snap(wy), rot: 0, name: '', props: JSON.parse(JSON.stringify(d.props)) };
    // find a free spot
    for (var k = 0; k < 40 && this.overlaps(p); k++) { p.x += U * 2 * ((k % 6) + 1) * (k % 2 ? -1 : 1); if (k % 6 === 5) p.y += U * 3; p.x = snap(p.x); }
    this.snapshot();
    this.c.parts.push(p);
    this.sel.clear(); this.selW.clear(); this.sel.add(p.id);
    this.changed(); this.emit('select');
    return p;
  };
  P.overlaps = function (p) {
    var b = partBox(p);
    return this.c.parts.some(function (q) { var c = partBox(q); return !(c[2] < b[0] - 4 || c[0] > b[2] + 4 || c[3] < b[1] - 4 || c[1] > b[3] + 4); });
  };
  P.removeSel = function () {
    if (!this.sel.size && !this.selW.size) return;
    var self = this; this.snapshot();
    this.c.parts = this.c.parts.filter(function (p) { return !self.sel.has(p.id); });
    this.c.wires = this.c.wires.filter(function (w) { return !self.selW.has(w.id) && !self.sel.has(w.a.p) && !self.sel.has(w.b.p); });
    this.sel.clear(); this.selW.clear(); this.changed(); this.emit('select');
  };
  P.rotateSel = function (dir) {
    var self = this, ps = this.c.parts.filter(function (p) { return self.sel.has(p.id); }); if (!ps.length) return;
    this.snapshot();
    if (ps.length === 1) ps[0].rot = ((ps[0].rot || 0) + (dir || 1) + 4) & 3;
    else {
      var cx = 0, cy = 0; ps.forEach(function (p) { cx += p.x; cy += p.y; }); cx = snap(cx / ps.length); cy = snap(cy / ps.length);
      ps.forEach(function (p) { var q = rotPt(p.x - cx, p.y - cy, dir === -1 ? 3 : 1); p.x = cx + q[0]; p.y = cy + q[1]; p.rot = ((p.rot || 0) + (dir || 1) + 4) & 3; });
    }
    this.changed();
  };
  P.copySel = function () {
    var self = this, ps = this.c.parts.filter(function (p) { return self.sel.has(p.id); }); if (!ps.length) return null;
    var ws = this.c.wires.filter(function (w) { return self.sel.has(w.a.p) && self.sel.has(w.b.p); });
    var clip = JSON.stringify({ parts: ps, wires: ws });
    try { localStorage.setItem('diylab.clip', clip); } catch (e) {}
    this.clip = clip; return clip;
  };
  P.paste = function (clip, dx, dy) {
    clip = clip || this.clip; if (!clip) { try { clip = localStorage.getItem('diylab.clip'); } catch (e) {} }
    if (!clip) return;
    var data; try { data = sanitize(JSON.parse(clip)); } catch (e) { return; }
    if (!data.parts.length) return;
    var self = this, map = {}, cx = 0, cy = 0;
    data.parts.forEach(function (p) { cx += p.x; cy += p.y; }); cx /= data.parts.length; cy /= data.parts.length;
    if (dx === undefined) { dx = snap(this.cam.x - cx) + 2 * U; dy = snap(this.cam.y - cy) + 2 * U; }
    this.snapshot(); this.sel.clear(); this.selW.clear();
    data.parts.forEach(function (p) { var id = self.nextId('p'); map[p.id] = id; p.id = id; p.x = snap(p.x + dx); p.y = snap(p.y + dy); self.c.parts.push(p); self.sel.add(id); });
    data.wires.forEach(function (w) { if (!map[w.a.p] || !map[w.b.p]) return; w.id = self.nextId('w'); w.a.p = map[w.a.p]; w.b.p = map[w.b.p]; self.c.wires.push(w); });
    this.changed(); this.emit('select');
  };
  P.duplicate = function () { var c = this.copySel(); if (c) this.paste(c, 2 * U, 2 * U); };
  P.selectAll = function () { var self = this; this.c.parts.forEach(function (p) { self.sel.add(p.id); }); this.dirty = true; this.emit('select'); };
  P.selected = function () { var self = this; return this.c.parts.filter(function (p) { return self.sel.has(p.id); }); };
  P.setProp = function (p, k, v, live) {
    if (!live) this.snapshot();
    p.props[k] = v;
    this.changed();
  };
  P.setName = function (p, name) { this.snapshot(); p.name = String(name).slice(0, 60); this.dirty = true; this.emit('change'); };
  P.selectPart = function (id, center) {
    this.sel.clear(); this.selW.clear(); var p = this.byId(id); if (!p) return;
    this.sel.add(id); if (center) this.flyTo(p.x, p.y, Math.max(this.cam.z, 1.1));
    this.dirty = true; this.emit('select');
  };
  P.flyTo = function (x, y, z) {
    var self = this, s = { x: this.cam.x, y: this.cam.y, z: this.cam.z }, t0 = performance.now(), dur = 380;
    this.anim = function (t) { var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); self.cam.x = s.x + (x - s.x) * e; self.cam.y = s.y + (y - s.y) * e; self.cam.z = s.z + (z - s.z) * e; self.dirty = true; if (k >= 1) self.anim = null; };
  };
  function haloText(g, s, x, y, col) { g.lineJoin = 'round'; g.strokeStyle = col.bg; g.lineWidth = 3.5; g.strokeText(s, x, y); g.fillStyle = col.label; g.fillText(s, x, y); }
  P.fit = function (instant) {
    if (!this.c.parts.length) { this.cam = { x: 0, y: 0, z: 1 }; this.dirty = true; return; }
    var b = [1e9, 1e9, -1e9, -1e9];
    this.c.parts.forEach(function (p) { var q = partBox(p); b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); });
    var pt = typeof this.opt.padTop === 'function' ? this.opt.padTop() : (this.opt.padTop || 0);
    var pad = 60, W = Math.max(100, this.W || 600), H = Math.max(100, (this.H || 400) - pt);
    var z = Math.min((W - pad) / (b[2] - b[0] + 40), (H - pad) / (b[3] - b[1] + 60)); z = Math.max(0.15, Math.min(this.opt.maxFit || 1.6, z));
    var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2 - pt / 2 / z;
    if (instant) { this.cam = { x: cx, y: cy, z: z }; this.dirty = true; } else this.flyTo(cx, cy, z);
  };
  P.zoomBy = function (f, sx, sy) {
    if (sx === undefined) { sx = this.W / 2; sy = this.H / 2; }
    var w = this.toWorld(sx, sy), z = Math.max(0.08, Math.min(5, this.cam.z * f));
    this.cam.z = z; var w2 = this.toWorld(sx, sy); this.cam.x += w[0] - w2[0]; this.cam.y += w[1] - w2[1]; this.dirty = true; this.emit('cam');
  };
  P.find = function (q) {
    q = String(q || '').trim().toLowerCase(); if (!q) return [];
    var lang = DL.lang || 'en';
    return this.c.parts.filter(function (p) {
      var d = DL.parts[p.type], nm = (d.name[lang] || d.name.en).toLowerCase();
      return (p.name || '').toLowerCase().indexOf(q) >= 0 || nm.indexOf(q) >= 0 || d.name.en.toLowerCase().indexOf(q) >= 0 || p.id === q || (p.type === 'note' && String(p.props.text).toLowerCase().indexOf(q) >= 0);
    });
  };

  /* ---------- hit testing ---------- */
  P.hitPin = function (x, y, r) {
    var best = null, bd = r;
    for (var k = this.c.parts.length - 1; k >= 0; k--) {
      var p = this.c.parts[k], d = DL.parts[p.type];
      for (var i = 0; i < d.pins.length; i++) { var q = pinPos(p, i), dd = Math.hypot(q[0] - x, q[1] - y); if (dd < bd) { bd = dd; best = { p: p.id, i: i, x: q[0], y: q[1] }; } }
    }
    return best;
  };
  P.hitPart = function (x, y) { for (var k = this.c.parts.length - 1; k >= 0; k--) if (bodyHit(this.c.parts[k], x, y)) return this.c.parts[k]; return null; };
  P.wireGeo = function (w) {
    var pa = this.byId(w.a.p), pb = this.byId(w.b.p); if (!pa || !pb) return null;
    var a = pinPos(pa, w.a.i), b = pinPos(pb, w.b.i), key = a[0] + ',' + a[1] + ',' + b[0] + ',' + b[1] + (this.schem ? 's' : 'r');
    var g = this.geo.get(w.id); if (g && g.key === key) return g;
    var pts = [];
    if (this.schem) {
      if (Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1])) pts = [a[0], a[1], b[0], a[1], b[0], b[1]]; else pts = [a[0], a[1], a[0], b[1], b[0], b[1]];
    } else {
      var dx = b[0] - a[0], dy = b[1] - a[1], dist = Math.hypot(dx, dy), sag = Math.min(70, dist * 0.18) + 4;
      var c1x = a[0] + dx * 0.25, c1y = a[1] + dy * 0.25 + sag, c2x = b[0] - dx * 0.25, c2y = b[1] - dy * 0.25 + sag, n = Math.max(6, Math.min(24, Math.round(dist / 18)));
      for (var i = 0; i <= n; i++) { var t = i / n, mt = 1 - t; pts.push(mt * mt * mt * a[0] + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * b[0], mt * mt * mt * a[1] + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * b[1]); }
    }
    var len = 0, cum = [0]; for (i = 2; i < pts.length; i += 2) { len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]); cum.push(len); }
    g = { key: key, pts: pts, len: len, cum: cum }; this.geo.set(w.id, g); return g;
  };
  P.hitWire = function (x, y, r) {
    var best = null, bd = r;
    for (var k = this.c.wires.length - 1; k >= 0; k--) {
      var g = this.wireGeo(this.c.wires[k]); if (!g) continue;
      for (var i = 2; i < g.pts.length; i += 2) { var d = distSeg(x, y, g.pts[i - 2], g.pts[i - 1], g.pts[i], g.pts[i + 1]); if (d < bd) { bd = d; best = this.c.wires[k]; } }
    }
    return best;
  };

  /* ---------- input ---------- */
  P.bind = function () {
    var self = this, cv = this.cv;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', function (e) { self.down(e); });
    cv.addEventListener('pointermove', function (e) { self.move(e); });
    cv.addEventListener('pointerup', function (e) { self.up(e); });
    cv.addEventListener('pointercancel', function (e) { self.up(e, true); });
    cv.addEventListener('pointerleave', function () { if (!self.act) { self.hover = null; self.dirty = true; } });
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      var r = cv.getBoundingClientRect(), dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(dy) * 0.6 && Math.abs(e.deltaX) > 2) { self.cam.x += e.deltaX / self.cam.z; self.cam.y += dy / self.cam.z; self.dirty = true; self.emit('cam'); return; }
      self.zoomBy(Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    cv.addEventListener('dblclick', function (e) { var w = self.evWorld(e), p = self.hitPart(w[0], w[1]); if (p && self.opt.edit !== false) self.emit('rename', p); });
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  };
  P.evWorld = function (e) { var r = this.cv.getBoundingClientRect(); return this.toWorld(e.clientX - r.left, e.clientY - r.top); };
  P.down = function (e) {
    var self = this, r = this.cv.getBoundingClientRect();
    try { this.cv.setPointerCapture(e.pointerId); } catch (er) {}
    this.ptrs.set(e.pointerId, { x: e.clientX - r.left, y: e.clientY - r.top });
    if (DL.sound) DL.sound.unlock();
    if (this.ptrs.size === 2) {
      this.cancelAct();
      var a = Array.from(this.ptrs.values());
      this.act = { type: 'pinch', d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), cx: (a[0].x + a[1].x) / 2, cy: (a[0].y + a[1].y) / 2 };
      return;
    }
    if (this.ptrs.size > 2) return;
    var sx = e.clientX - r.left, sy = e.clientY - r.top, w = this.toWorld(sx, sy), z = this.cam.z, edit = this.opt.edit !== false;
    var touch = e.pointerType !== 'mouse', pinR = (touch ? 16 : 9) / z;
    var pinHit = edit && z > 0.25 ? this.hitPin(w[0], w[1], pinR) : null, part = this.hitPart(w[0], w[1]);
    // prefer the body of interactive parts over their pins when the press is on the body
    if (pinHit && part && part.id !== pinHit.p && bodyHit(part, w[0], w[1])) pinHit = null;
    if (pinHit && part && part.id === pinHit.p && DL.parts[part.type].interact && Math.hypot(pinHit.x - w[0], pinHit.y - w[1]) > 6 / z && bodyHit(part, w[0], w[1])) pinHit = null;
    if (pinHit && e.button !== 2) { this.act = { type: 'wire', from: pinHit, x: w[0], y: w[1], sx: sx, sy: sy }; this.dirty = true; return; }
    if (part && e.button !== 2) {
      var d = DL.parts[part.type];
      if (!this.sel.has(part.id)) { if (!e.shiftKey) { this.sel.clear(); this.selW.clear(); } this.sel.add(part.id); this.emit('select'); }
      else if (e.shiftKey) { this.sel.delete(part.id); this.emit('select'); this.dirty = true; return; }
      this.act = { type: 'part', part: part, sx: sx, sy: sy, wx: w[0], wy: w[1], moved: false, orig: this.selected().map(function (p) { return [p, p.x, p.y]; }) };
      if (d.interact === 'press' && this.running) { var st = this.sim.st[part.id]; if (st) { st.pressed = true; this.rebuild(true); this.act.pressed = part; } }
      this.lp = setTimeout(function () { if (self.act && self.act.type === 'part' && !self.act.moved) { self.act.long = true; self.emit('longpress', part); } }, 550);
      this.dirty = true; return;
    }
    var wire = edit ? this.hitWire(w[0], w[1], (touch ? 12 : 6) / z) : null;
    if (wire && e.button !== 2) { if (!e.shiftKey) { this.sel.clear(); this.selW.clear(); } this.selW.add(wire.id); this.emit('select'); this.dirty = true; this.act = { type: 'pan', sx: sx, sy: sy, cx: this.cam.x, cy: this.cam.y, moved: false, keepSel: true }; return; }
    if (edit && (e.shiftKey || this.boxMode)) { this.act = { type: 'box', x0: w[0], y0: w[1], x1: w[0], y1: w[1] }; return; }
    this.act = { type: 'pan', sx: sx, sy: sy, cx: this.cam.x, cy: this.cam.y, moved: false };
    if (edit) this.lp = setTimeout(function () { if (self.act && self.act.type === 'pan' && !self.act.moved) { self.act = { type: 'box', x0: w[0], y0: w[1], x1: w[0], y1: w[1] }; if (navigator.vibrate) navigator.vibrate(15); self.dirty = true; } }, 600);
  };
  P.move = function (e) {
    var r = this.cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (this.ptrs.has(e.pointerId)) this.ptrs.set(e.pointerId, { x: sx, y: sy });
    var a = this.act, w = this.toWorld(sx, sy);
    if (!a) {
      if (e.pointerType === 'mouse') {
        var h = this.opt.edit !== false && this.cam.z > 0.25 ? this.hitPin(w[0], w[1], 9 / this.cam.z) : null, part = h ? null : this.hitPart(w[0], w[1]);
        var key = h ? 'pin' + h.p + h.i : part ? 'part' + part.id : null;
        if (key !== (this.hover && this.hover.key)) { this.hover = h ? { key: key, pin: h } : part ? { key: key, part: part } : null; this.dirty = true; this.cv.style.cursor = h ? 'crosshair' : part ? (DL.parts[part.type].interact && this.running ? 'pointer' : 'grab') : ''; }
      }
      return;
    }
    if (a.type === 'pinch') {
      var pts = Array.from(this.ptrs.values()); if (pts.length < 2) return;
      var d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), cx = (pts[0].x + pts[1].x) / 2, cy = (pts[0].y + pts[1].y) / 2;
      this.cam.x -= (cx - a.cx) / this.cam.z; this.cam.y -= (cy - a.cy) / this.cam.z;
      if (a.d > 10) this.zoomBy(d / a.d, cx, cy);
      a.d = d; a.cx = cx; a.cy = cy; this.dirty = true; return;
    }
    if (a.type === 'wire') { a.x = w[0]; a.y = w[1]; a.target = this.hitPin(w[0], w[1], (e.pointerType === 'mouse' ? 10 : 18) / this.cam.z); this.dirty = true; return; }
    if (a.type === 'part') {
      if (!a.moved && Math.hypot(sx - a.sx, sy - a.sy) < (e.pointerType === 'mouse' ? 4 : 9)) return;
      if (this.opt.edit === false) return;
      if (!a.moved) { a.moved = true; clearTimeout(this.lp); this.snapshot(); if (a.pressed) { var st = this.sim.st[a.pressed.id]; if (st) st.pressed = false; a.pressed = null; this.rebuild(true); } }
      var dx = w[0] - a.wx, dy = w[1] - a.wy;
      a.orig.forEach(function (o) { o[0].x = snap(o[1] + dx); o[0].y = snap(o[2] + dy); });
      this.dirty = true; this.emit('moving'); return;
    }
    if (a.type === 'pan') {
      if (!a.moved && Math.hypot(sx - a.sx, sy - a.sy) < 5) return;
      a.moved = true; clearTimeout(this.lp);
      this.cam.x = a.cx - (sx - a.sx) / this.cam.z; this.cam.y = a.cy - (sy - a.sy) / this.cam.z; this.dirty = true; this.emit('cam'); return;
    }
    if (a.type === 'box') { a.x1 = w[0]; a.y1 = w[1]; this.dirty = true; }
  };
  P.cancelAct = function () {
    var a = this.act; clearTimeout(this.lp);
    if (a && a.type === 'part' && a.pressed) { var st = this.sim.st[a.pressed.id]; if (st) st.pressed = false; this.rebuild(true); }
    if (a && a.type === 'part' && a.moved) this.changed();
    this.act = null; this.dirty = true;
  };
  P.up = function (e, cancel) {
    this.ptrs.delete(e.pointerId); clearTimeout(this.lp);
    var a = this.act; if (!a) return;
    if (a.type === 'pinch') { if (this.ptrs.size < 2) this.act = null; return; }
    this.act = null; this.dirty = true;
    if (cancel) { if (a.type === 'part' && a.moved) this.changed(); return; }
    var self = this;
    if (a.type === 'wire') {
      var tgt = a.target, moved = Math.hypot(a.x - a.from.x, a.y - a.from.y) * this.cam.z;
      if (!tgt) {
        var part = this.hitPart(a.x, a.y);
        if (part && part.id !== a.from.p) { var best = null, bd = 2 * U; DL.parts[part.type].pins.forEach(function (pp, i) { var q = pinPos(part, i), d = Math.hypot(q[0] - a.x, q[1] - a.y); if (d < bd) { bd = d; best = { p: part.id, i: i }; } }); tgt = best; }
      }
      if (tgt && (tgt.p !== a.from.p || tgt.i !== a.from.i)) { this.connect(a.from, tgt); return; }
      if (!tgt && moved > 14) {
        // drop on empty space: create a junction so wires can be routed and branched
        this.snapshot(); var nid = this.nextId('p');
        this.c.parts.push({ id: nid, type: 'node', x: snap(a.x), y: snap(a.y), rot: 0, name: '', props: {} });
        this.c.wires.push({ id: this.nextId('w'), a: { p: a.from.p, i: a.from.i }, b: { p: nid, i: 0 }, color: this.newWireColor(a.from) });
        this.changed(); return;
      }
      if (!tgt) { var pp = this.byId(a.from.p); if (pp) { this.sel.clear(); this.selW.clear(); this.sel.add(pp.id); this.emit('select'); } }
      return;
    }
    if (a.type === 'part') {
      if (a.pressed) { var st = this.sim.st[a.pressed.id]; if (st) st.pressed = false; this.rebuild(true); }
      if (a.moved) { this.changed(); return; }
      if (a.long) return;
      var d = DL.parts[a.part.type];
      if (d.interact === 'toggle' && this.running && !e.shiftKey) {
        var k = d.toggleKey || 'on'; this.setProp(a.part, k, !a.part.props[k]); this.emit('select');
      }
      var now = performance.now();
      if (this.lastTap && this.lastTap.id === a.part.id && now - this.lastTap.t < 350 && e.pointerType !== 'mouse' && this.opt.edit !== false) this.emit('rename', a.part);
      this.lastTap = { id: a.part.id, t: now };
      return;
    }
    if (a.type === 'pan' && !a.moved && !a.keepSel) { if (this.sel.size || this.selW.size) { this.sel.clear(); this.selW.clear(); this.emit('select'); } this.emit('tapempty'); }
    if (a.type === 'box') {
      var x0 = Math.min(a.x0, a.x1), x1 = Math.max(a.x0, a.x1), y0 = Math.min(a.y0, a.y1), y1 = Math.max(a.y0, a.y1);
      this.c.parts.forEach(function (p) { if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) self.sel.add(p.id); });
      this.c.wires.forEach(function (w) { if (self.sel.has(w.a.p) && self.sel.has(w.b.p)) self.selW.add(w.id); });
      this.emit('select');
    }
  };
  P.newWireColor = function (from) {
    if (this.wireColor !== 'auto') return this.wireColor;
    var p = this.byId(from.p), d = p && DL.parts[p.type], n = d ? (d.pins[from.i].n || '') : '';
    if (/^(GND|−|K)$/.test(n) || (p && p.type === 'ground')) return 'black';
    if (/^(\+|V\+|VCC|5V|3V3)$/.test(n) || (p && p.type === 'rail')) return 'red';
    var list = ['blue', 'green', 'yellow', 'orange', 'purple', 'white'];
    return list[this.c.wires.length % list.length];
  };
  P.connect = function (a, b) {
    var dup = this.c.wires.some(function (w) { return (w.a.p === a.p && w.a.i === a.i && w.b.p === b.p && w.b.i === b.i) || (w.a.p === b.p && w.a.i === b.i && w.b.p === a.p && w.b.i === a.i); });
    if (dup) return;
    this.snapshot();
    this.c.wires.push({ id: this.nextId('w'), a: { p: a.p, i: a.i }, b: { p: b.p, i: b.i }, color: this.newWireColor(a) });
    this.changed();
  };
  P.key = function (e) {
    var k = e.key, mod = e.ctrlKey || e.metaKey, edit = this.opt.edit !== false;
    if (mod && (k === 'z' || k === 'Z') && edit) { if (e.shiftKey) this.redo(); else this.undo(); return true; }
    if (mod && (k === 'y' || k === 'Y') && edit) { this.redo(); return true; }
    if (mod && (k === 'c' || k === 'C')) { this.copySel(); return true; }
    if (mod && (k === 'x' || k === 'X') && edit) { if (this.copySel()) this.removeSel(); return true; }
    if (mod && (k === 'v' || k === 'V') && edit) { this.paste(); return true; }
    if (mod && (k === 'd' || k === 'D') && edit) { this.duplicate(); return true; }
    if (mod && (k === 'a' || k === 'A') && edit) { this.selectAll(); return true; }
    if (mod) return false;
    if ((k === 'Delete' || k === 'Backspace') && edit) { this.removeSel(); return true; }
    if ((k === 'r' || k === 'R') && edit) { this.rotateSel(e.shiftKey ? -1 : 1); return true; }
    if (k === 'Escape') { this.cancelAct(); this.sel.clear(); this.selW.clear(); this.emit('select'); return true; }
    if (k === 'f' || k === 'F') { this.fit(); return true; }
    if (k === '+' || k === '=') { this.zoomBy(1.2); return true; }
    if (k === '-' || k === '_') { this.zoomBy(1 / 1.2); return true; }
    var pan = 60 / this.cam.z;
    var arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, wasd = { a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1] };
    if (arrows[k] && this.sel.size && edit) {
      if (!e.repeat) this.snapshot();
      var self = this; this.selected().forEach(function (p) { p.x += arrows[k][0] * U; p.y += arrows[k][1] * U; }); this.changed(); return true;
    }
    var v = arrows[k] || wasd[k];
    if (v) { this.cam.x += v[0] * pan; this.cam.y += v[1] * pan; this.dirty = true; this.emit('cam'); return true; }
    return false;
  };

  /* ---------- simulation loop ---------- */
  P.tick = function (t) {
    var dtR = this.lastT ? Math.min(0.05, (t - this.lastT) / 1000) : 0.016; this.lastT = t;
    if (this.anim) this.anim(t);
    var sim = this.sim, stepped = false;
    if (this.running && sim.parts && sim.parts.length) {
      var t0 = performance.now();
      if (sim.dyn) {
        this.acc = (this.acc || 0) + dtR * this.speed;
        var n = 0, budget = 9;
        while (this.acc >= this.dt) { sim.step(this.dt); this.acc -= this.dt; n++; if ((n & 7) === 0 && performance.now() - t0 > budget) { this.acc = 0; break; } }
        stepped = n > 0;
        this.lag = n ? Math.min(1, (n * this.dt) / Math.max(1e-6, dtR * this.speed)) : this.lag;
      } else if (this.needSolve) { sim.step(this.dt || 0.0005); stepped = true; this.lag = 1; }
      this.needSolve = false;
      if (stepped) { sim.measure(); this.events(); }
    }
    var animate = this.running && sim.parts && sim.parts.length && (sim.dyn || this.showCurrent);
    if (stepped || animate || this.dirty) { this.draw(dtR); this.dirty = false; }
    if (this.running && DL.sound) DL.sound.update(this);
    this.emit('tick', stepped);
  };
  P.events = function () {
    var st = this.sim.st;
    for (var id in st) if (st[id].event) { this.emit('event', st[id].event, this.byId(id)); st[id].event = null; }
  };
  P.repair = function (p) { var st = this.sim.st[p.id]; if (st) { st.burnt = false; st.blown = false; st.heat = 0; } this.rebuild(true); };

  /* ---------- rendering ---------- */
  P.draw = function (dtR) {
    var g = this.g, W = this.W, H = this.H, z = this.cam.z, col = this.col, self = this, dpr = this.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = col.bg; g.fillRect(0, 0, W, H);
    var tl = this.toWorld(0, 0), br = this.toWorld(W, H);
    if (this.opt.grid !== false) this.drawGrid(g, tl, br);
    g.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - this.cam.x * z), dpr * (H / 2 - this.cam.y * z));
    var vis = function (b) { return !(b[2] < tl[0] - 40 || b[0] > br[0] + 40 || b[3] < tl[1] - 40 || b[1] > br[1] + 40); };
    var o = { schem: this.schem, ink: col.ink, paper: col.paper, faint: col.faint, dark: col.dark, mono: this.mono, t: this.sim.t || 0, rot: 0 };
    var sim = this.sim, live = this.running && sim.parts && sim.parts.length;
    // parts
    var lowDetail = z < 0.22;
    this.c.parts.forEach(function (p) {
      var b = partBox(p); if (!vis(b)) return;
      g.save(); g.translate(p.x, p.y); g.rotate((p.rot || 0) * Math.PI / 2); o.rot = p.rot || 0;
      if (lowDetail) { var d = DL.parts[p.type]; g.fillStyle = self.schem ? col.ink : '#56606e'; g.globalAlpha = 0.6; g.fillRect(-d.w * U / 2, -d.h * U / 2, d.w * U, d.h * U); g.globalAlpha = 1; }
      else DL.drawPart(g, p, live ? sim.st[p.id] : null, o);
      g.restore();
    });
    // wires
    var wc = live ? sim.wireCurrent : null, ends = {};
    this.c.wires.forEach(function (w) {
      var geo = self.wireGeo(w); if (!geo) return;
      var pts = geo.pts, n = pts.length;
      ends[w.a.p + ':' + w.a.i] = (ends[w.a.p + ':' + w.a.i] || 0) + 1; ends[w.b.p + ':' + w.b.i] = (ends[w.b.p + ':' + w.b.i] || 0) + 1;
      var x0 = Math.min(pts[0], pts[n - 2]) - 80, x1 = Math.max(pts[0], pts[n - 2]) + 80, y0 = Math.min(pts[1], pts[n - 1]) - 80, y1 = Math.max(pts[1], pts[n - 1]) + 80;
      if (!vis([x0, y0, x1, y1])) return;
      var sel = self.selW.has(w.id), c = self.schem ? col.ink : WIRE_COLORS[w.color] || '#2f6fe0';
      g.lineCap = 'round'; g.lineJoin = 'round';
      if (sel) { g.strokeStyle = col.sel; g.globalAlpha = 0.45; g.lineWidth = 10; strokePts(g, pts); g.globalAlpha = 1; }
      if (!self.schem) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 5; strokePts(g, pts); }
      g.strokeStyle = c; g.lineWidth = self.schem ? 2 : 3.6; strokePts(g, pts);
      if (!self.schem && !lowDetail) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.1; g.save(); g.translate(-0.6, -0.8); strokePts(g, pts); g.restore(); }
      // current dots
      if (wc && self.showCurrent && !lowDetail) {
        var I = wc.get(w) || 0, aI = Math.abs(I);
        if (aI > 1e-6) {
          var sp = Math.min(240, Math.max(12, (Math.log10(aI / 1e-6)) * 28)) * Math.sign(I) * Math.min(1, self.speed);
          var ph = (self.wirePh.get(w.id) || 0) + sp * dtR; ph = ((ph % 16) + 16) % 16; self.wirePh.set(w.id, ph);
          g.fillStyle = self.mono ? col.ink : col.dot;
          for (var s = ph; s < geo.len; s += 16) { var q = along(geo, s); g.fillRect(q[0] - 1.6, q[1] - 1.6, 3.2, 3.2); }
        }
      }
    });
    // pins & junction dots
    var hp = this.hover && this.hover.pin, showPins = this.opt.edit !== false && (this.act && this.act.type === 'wire' || z > 0.5);
    this.c.parts.forEach(function (p) {
      var d = DL.parts[p.type]; if (!d.pins.length) return; var b = partBox(p); if (!vis(b)) return;
      for (var i = 0; i < d.pins.length; i++) {
        var q = pinPos(p, i), k = p.id + ':' + i, cnt = ends[k] || 0;
        if (cnt >= 2 && p.type !== 'node' || (p.type === 'node' && cnt >= 3)) { g.fillStyle = self.schem ? col.ink : '#3a4250'; circle(g, q[0], q[1], 3.6); g.fill(); }
        if (!showPins || lowDetail) continue;
        var isHover = hp && hp.p === p.id && hp.i === i, isTarget = self.act && self.act.target && self.act.target.p === p.id && self.act.target.i === i;
        if (isHover || isTarget) { g.fillStyle = col.sel; circle(g, q[0], q[1], 6.5); g.fill(); g.fillStyle = '#fff'; circle(g, q[0], q[1], 2.5); g.fill(); continue; }
        if (!cnt && p.type !== 'node') { g.strokeStyle = self.schem ? col.ink : 'rgba(120,130,145,.9)'; g.lineWidth = 1.3; g.fillStyle = self.schem ? col.paper : 'rgba(255,255,255,.85)'; circle(g, q[0], q[1], 3.2); g.fill(); g.stroke(); }
      }
    });
    // selection
    g.setLineDash([5 / z, 4 / z]); g.lineWidth = 1.5 / z; g.strokeStyle = col.sel;
    this.c.parts.forEach(function (p) { if (!self.sel.has(p.id)) return; var b = partBox(p); DL.drawUtil.rr(g, b[0] - 6, b[1] - 6, b[2] - b[0] + 12, b[3] - b[1] + 12, 6); g.stroke(); });
    g.setLineDash([]);
    if (this.hover && this.hover.part && !this.sel.has(this.hover.part.id) && !this.act) { var hb = partBox(this.hover.part); g.strokeStyle = col.sel; g.globalAlpha = 0.35; g.lineWidth = 1.5 / z; DL.drawUtil.rr(g, hb[0] - 5, hb[1] - 5, hb[2] - hb[0] + 10, hb[3] - hb[1] + 10, 6); g.stroke(); g.globalAlpha = 1; }
    // wire being drawn
    var a = this.act;
    if (a && a.type === 'wire') {
      var tx = a.target ? a.target.x : a.x, ty = a.target ? a.target.y : a.y;
      g.strokeStyle = col.sel; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(a.from.x, a.from.y); g.lineTo(tx, ty); g.stroke(); g.setLineDash([]);
      g.fillStyle = col.sel; circle(g, a.from.x, a.from.y, 5); g.fill(); circle(g, tx, ty, 4); g.fill();
    }
    if (a && a.type === 'box') { g.fillStyle = 'rgba(14,159,143,.08)'; g.strokeStyle = col.sel; g.lineWidth = 1 / z; g.fillRect(Math.min(a.x0, a.x1), Math.min(a.y0, a.y1), Math.abs(a.x1 - a.x0), Math.abs(a.y1 - a.y0)); g.strokeRect(Math.min(a.x0, a.x1), Math.min(a.y0, a.y1), Math.abs(a.x1 - a.x0), Math.abs(a.y1 - a.y0)); }
    // labels (screen space so they never rotate)
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (this.showLabels && z > 0.32) {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      this.c.parts.forEach(function (p) {
        var d = DL.parts[p.type]; if (p.type === 'node' || p.type === 'note') return;
        var b = partBox(p); if (!vis(b)) return;
        var top = self.toScreen((b[0] + b[2]) / 2, b[1]), bot = self.toScreen((b[0] + b[2]) / 2, b[3]);
        var fs = Math.max(10, Math.min(13, 11 * Math.sqrt(z)));
        if (p.name) { g.font = '700 ' + fs + 'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'; labelPill(g, p.name, top[0], top[1] - fs * 0.9, col, true); }
        var val = d.label ? d.label(p) : '';
        if (val && !(p.type === 'battery' || p.type === 'cell' || p.type === 'coincell' || p.type === 'rail' || p.type === 'psu') ) { g.font = '600 ' + (fs - 1) + 'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'; haloText(g, val, bot[0], bot[1] + fs * 0.75, col); }
        else if (val && self.schem && p.type === 'psu') { g.font = '600 ' + (fs - 1) + 'px system-ui,sans-serif'; haloText(g, val, bot[0], bot[1] + fs * 0.75, col); }
      });
    }
    if (!this.c.parts.length && this.opt.emptyText) { g.fillStyle = col.label; g.globalAlpha = 0.7; g.font = '500 15px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'; g.textAlign = 'center'; g.fillText(this.opt.emptyText(), W / 2, H / 2); g.globalAlpha = 1; }
    this.emit('drawn');
  };
  function labelPill(g, t, x, y, col, bold) {
    var w = g.measureText(t).width + 12;
    g.fillStyle = col.dark ? 'rgba(20,26,36,.86)' : 'rgba(255,255,255,.9)'; DL.drawUtil.rr(g, x - w / 2, y - 9, w, 18, 9); g.fill();
    g.strokeStyle = col.sel; g.lineWidth = 1; g.stroke(); g.fillStyle = col.ink; g.fillText(t, x, y + 0.5);
  }
  function strokePts(g, p) { g.beginPath(); g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
  function along(geo, s) {
    var c = geo.cum, p = geo.pts, lo = 0, hi = c.length - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
    var seg = c[hi] - c[lo] || 1, t = (s - c[lo]) / seg;
    return [p[lo * 2] + (p[hi * 2] - p[lo * 2]) * t, p[lo * 2 + 1] + (p[hi * 2 + 1] - p[lo * 2 + 1]) * t];
  }
  P.drawGrid = function (g, tl, br) {
    var z = this.cam.z, step = U; while (step * z < 14) step *= 5;
    var big = step * 5, col = this.col;
    g.lineWidth = 1;
    var drawLines = function (s, color) {
      g.strokeStyle = color; g.beginPath();
      var x0 = Math.floor(tl[0] / s) * s, y0 = Math.floor(tl[1] / s) * s;
      for (var x = x0; x <= br[0]; x += s) { var sx = Math.round((x - this.cam.x) * z + this.W / 2) + 0.5; g.moveTo(sx, 0); g.lineTo(sx, this.H); }
      for (var y = y0; y <= br[1]; y += s) { var sy = Math.round((y - this.cam.y) * z + this.H / 2) + 0.5; g.moveTo(0, sy); g.lineTo(this.W, sy); }
      g.stroke();
    }.bind(this);
    drawLines(step, col.grid); drawLines(big, col.grid2);
  };
  // draw a thumbnail of the circuit (for saved projects)
  P.thumb = function (w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var save = { cv: this.cv, g: this.g, W: this.W, H: this.H, dpr: this.dpr, cam: this.cam, sel: this.sel, selW: this.selW, hover: this.hover, labels: this.showLabels };
    this.cv = c; this.g = c.getContext('2d'); this.W = w; this.H = h; this.dpr = 1; this.sel = new Set(); this.selW = new Set(); this.hover = null; this.showLabels = false;
    this.cam = { x: 0, y: 0, z: 1 }; var mf = this.opt.maxFit; this.opt.maxFit = 1; this.fit(true); this.opt.maxFit = mf;
    try { this.draw(0); } catch (e) {}
    var url = ''; try { url = c.toDataURL('image/jpeg', 0.7); } catch (e) {}
    this.cv = save.cv; this.g = save.g; this.W = save.W; this.H = save.H; this.dpr = save.dpr; this.cam = save.cam; this.sel = save.sel; this.selW = save.selW; this.hover = save.hover; this.showLabels = save.labels; this.dirty = true;
    return url;
  };

  function snap(v) { return Math.round(v / U) * U; }

  /* ---------- validation of loaded circuits (files, links, storage are untrusted) ---------- */
  function sanitize(c) {
    var out = { v: 1, parts: [], wires: [] }, ids = {};
    if (!c || typeof c !== 'object') return out;
    (Array.isArray(c.parts) ? c.parts : []).slice(0, 5000).forEach(function (p) {
      if (!p || typeof p !== 'object') return;
      var d = DL.parts[p.type]; if (!d) return;
      var id = String(p.id || ''); if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || ids[id]) return;
      var q = { id: id, type: p.type, x: num(p.x), y: num(p.y), rot: (p.rot | 0) & 3, name: typeof p.name === 'string' ? p.name.slice(0, 60) : '', props: {} };
      for (var k in d.props) {
        var v = p.props && Object.prototype.hasOwnProperty.call(p.props, k) ? p.props[k] : d.props[k], def = d.props[k];
        if (typeof def === 'number') { v = +v; if (!isFinite(v)) v = def; }
        else if (typeof def === 'boolean') v = !!v;
        else v = typeof v === 'string' ? v.slice(0, k === 'code' ? 100000 : 4000) : String(def);
        q.props[k] = v;
      }
      ids[id] = d; out.parts.push(q);
    });
    var wids = {};
    (Array.isArray(c.wires) ? c.wires : []).slice(0, 20000).forEach(function (w) {
      if (!w || !w.a || !w.b) return;
      var da = ids[w.a.p], db = ids[w.b.p]; if (!da || !db) return;
      var ai = w.a.i | 0, bi = w.b.i | 0; if (ai < 0 || ai >= da.pins.length || bi < 0 || bi >= db.pins.length) return;
      var id = String(w.id || ''); if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || wids[id]) id = 'w' + (out.wires.length + 1) + 'x' + Math.floor(Math.random() * 1e6);
      wids[id] = 1;
      out.wires.push({ id: id, a: { p: String(w.a.p), i: ai }, b: { p: String(w.b.p), i: bi }, color: WIRE_COLORS[w.color] ? w.color : '' });
    });
    return out;
  }
  function num(v) { v = +v; return isFinite(v) ? Math.max(-1e7, Math.min(1e7, Math.round(v / U) * U)) : 0; }
  DL.sanitize = sanitize;

  /* ---------- sound (buzzers) ---------- */
  DL.sound = {
    on: true, ctx: null, osc: null, gain: null, owner: null,
    unlock: function () {
      if (this.ctx || !this.on) return;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try { this.ctx = new AC(); this.osc = this.ctx.createOscillator(); this.gain = this.ctx.createGain(); this.osc.type = 'square'; this.gain.gain.value = 0; this.osc.connect(this.gain); this.gain.connect(this.ctx.destination); this.osc.start(); } catch (e) { this.ctx = null; }
    },
    set: function (owner, f, level) {
      if (!this.ctx) return;
      if (f && this.on) { this.owner = owner; this.osc.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.01); this.gain.gain.setTargetAtTime(0.05 * (level || 1), this.ctx.currentTime, 0.01); }
      else if (!owner || this.owner === owner) this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.01);
    },
    update: function (view) {
      if (!this.ctx) return;
      var st = view.sim.st, f = 0, lvl = 0;
      for (var id in st) {
        var s = st[id]; if (s.type !== 'buzzer' || !s.on) continue;
        lvl = Math.max(lvl, s.level); f = 2300;
        // a microcontroller tone() on the same node sets the pitch
        for (var j in st) { var m = st[j]; if (m.type === 'mcu' && m.pins) for (var pn in m.pins) if (m.pins[pn].tone && view.sim.nodeOf[j + ':' + DL.MCU_IDX[pn]] === s.node) f = m.pins[pn].tone; }
      }
      this.set(view, f, lvl);
    }
  };

  DL.View = View;
})();
