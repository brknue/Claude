/* Spark Lab — the circuit editor: an infinite, zoomable board with live simulation.
 * Used by the workshop (full editing), lessons (editing with a starting circuit) and the parts guide (demos).
 */
(function () {
  'use strict';
  const SL = window.SL;
  const G = 20; // pixels per grid unit at zoom 1
  const LIVE = new Set(['r', 'pos', 'light', 'temp', 'on', 'pressed', 'magnet', 'v', 'amp', 'f', 'mode', 'cells', 'rating', 'w', 'rc', 'tb', 'vd', 'vl', 'wave', 'c', 'rs', 'vout', 'pos']);
  const WIRE_COLORS = { red: '#e5484d', black: '#2b2f36', blue: '#3b82f6', green: '#22a06b', yellow: '#e8b70b', orange: '#f08a24', white: '#e9ecef', purple: '#8b5cf6' };
  SL.WIRE_COLORS = WIRE_COLORS;
  const key = (x, y) => x + ',' + y;
  const isTouchDevice = () => matchMedia('(pointer: coarse)').matches;

  function theme() {
    const cs = getComputedStyle(document.documentElement), v = n => cs.getPropertyValue(n).trim();
    return { ink: v('--ink'), paper: v('--board'), bg: v('--board'), muted: v('--muted'), grid: v('--grid'), wire: v('--wire'), accent: v('--accent'), pos: '#e5484d',
      lead: v('--lead') || '#b9c0c8', leadDark: v('--lead-dark') || '#7c858f', sel: v('--accent'), dark: document.documentElement.dataset.theme === 'dark' };
  }
  SL.theme = theme;
  SL.G = G;

  function partBoxWorld(p) {
    const T = SL.PARTS[p.type]; const b = T.box || [-2, -1, 4, 2];
    const pts = [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0], b[1] + b[3]], [b[0] + b[2], b[1] + b[3]]].map(([x, y]) => SL.rotPt(x, y, p.rot || 0, p.flip));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return [p.x + x0, p.y + y0, p.x + x1, p.y + y1];
  }
  SL.partBoxWorld = partBoxWorld;

  function normWire(pts) {
    const out = [];
    for (const p of pts) { const q = out[out.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) out.push([p[0], p[1]]); }
    for (let i = out.length - 2; i > 0; i--) { const a = out[i - 1], b = out[i], c = out[i + 1]; if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) out.splice(i, 1); }
    return out;
  }
  function distSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
    const x = ax + t * dx - px, y = ay + t * dy - py; return Math.sqrt(x * x + y * y);
  }

  class Editor {
    constructor(host, opts) {
      this.host = host; this.opts = Object.assign({ edit: true, look: 'real', grid: true, labels: true, flow: true }, opts || {});
      this.canvas = document.createElement('canvas'); this.canvas.className = 'board';
      this.canvas.setAttribute('tabindex', '0'); this.canvas.setAttribute('role', 'application');
      this.canvas.setAttribute('aria-label', 'Circuit board');
      host.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d'); this.ctx.direction = 'ltr';
      this.cam = { x: 0, y: 0, z: 1 };
      this.circuit = { parts: [], wires: [] };
      this.sel = new Set(); this.selWires = new Set();
      this.sim = new SL.Sim(); this.dirty = true; this.needDraw = true; this.running = true;
      this.t = 0; this.undoStack = []; this.redoStack = [];
      this.pointers = new Map(); this.drag = null; this.pending = null; this.hover = null;
      this.flow = new Map(); this.th = theme();
      this.listeners = {};
      this.bind();
      this.resize();
      this.ro = new ResizeObserver(() => { this.resize(); });
      this.ro.observe(host);
      Editor.all.add(this);
    }
    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); return this; }
    emit(ev, a) { for (const f of this.listeners[ev] || []) f(a); }
    destroy() { this.ro.disconnect(); Editor.all.delete(this); this.canvas.remove(); this.stopSound(); }

    /* ---------- circuit ---------- */
    setCircuit(c, keepView) {
      this.circuit = c; this.sel.clear(); this.selWires.clear(); this.pending = null;
      this.rebuild(); if (!keepView) this.fit();
      this.emit('select'); this.needDraw = true;
    }
    rebuild() { this.dirty = true; this.needDraw = true; }
    commit(label) {
      // record undo snapshot of the state before this change
      if (this._before) { this.undoStack.push(this._before); if (this.undoStack.length > 120) this.undoStack.shift(); this.redoStack.length = 0; this._before = null; }
      this.rebuild(); this.emit('change', label);
    }
    snapshot() { this._before = JSON.stringify(SL.clone(this.circuit)); }
    undo() { if (!this.undoStack.length) return; this.redoStack.push(JSON.stringify(SL.clone(this.circuit))); this.circuit = JSON.parse(this.undoStack.pop()); this.sel.clear(); this.selWires.clear(); this.rebuild(); this.emit('change', 'undo'); this.emit('select'); }
    redo() { if (!this.redoStack.length) return; this.undoStack.push(JSON.stringify(SL.clone(this.circuit))); this.circuit = JSON.parse(this.redoStack.pop()); this.sel.clear(); this.selWires.clear(); this.rebuild(); this.emit('change', 'redo'); this.emit('select'); }
    partAt(x, y) {
      // topmost part under world point, breadboards last
      const ps = this.circuit.parts;
      let under = null;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i], b = partBoxWorld(p);
        if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) { if (SL.PARTS[p.type].under) { if (!under) under = p; } else return p; }
      }
      return under;
    }
    pinAt(x, y, r) {
      let best = null, bd = r;
      for (const p of this.circuit.parts) {
        const T = SL.PARTS[p.type], b = partBoxWorld(p);
        if (x < b[0] - r - 1 || x > b[2] + r + 1 || y < b[1] - r - 1 || y > b[3] + r + 1) continue;
        const n = SL.pinsOf(p).length;
        for (let i = 0; i < n; i++) {
          const [px, py] = SL.pinWorld(p, i), d = Math.hypot(px - x, py - y);
          if (d < bd || (d <= bd + 1e-9 && best && SL.PARTS[best.part.type].under && !T.under)) { bd = d; best = { part: p, i, x: px, y: py }; }
        }
      }
      return best;
    }
    wireEndAt(x, y, r) {
      for (const w of this.circuit.wires) for (const k of [0, w.pts.length - 1]) { const [px, py] = w.pts[k]; if (Math.hypot(px - x, py - y) < r) return { w, k, x: px, y: py }; }
      return null;
    }
    wireAt(x, y, r) {
      for (let j = this.circuit.wires.length - 1; j >= 0; j--) {
        const w = this.circuit.wires[j];
        for (let i = 1; i < w.pts.length; i++) if (distSeg(x, y, ...w.pts[i - 1], ...w.pts[i]) < r) return w;
      }
      return null;
    }
    addPart(type, x, y, props) {
      this.snapshot();
      const p = SL.newPart(type, x, y, props);
      p.name = SL.autoName(this.circuit.parts, type);
      if (SL.PARTS[type].under) this.circuit.parts.unshift(p); else this.circuit.parts.push(p);
      this.sel.clear(); this.selWires.clear(); this.sel.add(p);
      this.commit('add'); this.emit('select');
      return p;
    }
    addPartAtCenter(type, props) {
      const r = this.canvas.getBoundingClientRect();
      let [x, y] = this.toWorld(r.width / 2, r.height / 2); x = Math.round(x); y = Math.round(y);
      // nudge so new parts don't land exactly on top of each other
      for (let k = 0; k < 40 && this.circuit.parts.some(p => p.x === x && p.y === y); k++) { x += 2; y += 2; }
      return this.addPart(type, x, y, props);
    }
    deleteSel() {
      if (!this.sel.size && !this.selWires.size) return;
      this.snapshot();
      const gone = new Set();
      for (const p of this.sel) { const n = SL.pinsOf(p).length; for (let i = 0; i < n; i++) gone.add(key(...SL.pinWorld(p, i))); }
      this.circuit.parts = this.circuit.parts.filter(p => !this.sel.has(p));
      const keep = new Set();
      for (const p of this.circuit.parts) { const n = SL.pinsOf(p).length; for (let i = 0; i < n; i++) keep.add(key(...SL.pinWorld(p, i))); }
      this.circuit.wires = this.circuit.wires.filter(w => {
        if (this.selWires.has(w)) return false;
        const a = key(...w.pts[0]), b = key(...w.pts[w.pts.length - 1]);
        return !((gone.has(a) && !keep.has(a)) || (gone.has(b) && !keep.has(b)));
      });
      this.sel.clear(); this.selWires.clear();
      this.commit('delete'); this.emit('select');
    }
    rotateSel(dir) {
      if (!this.sel.size) return;
      this.snapshot();
      const ps = [...this.sel];
      if (ps.length === 1) { const p = ps[0]; this.withAttachedWires(ps, () => { p.rot = ((p.rot || 0) + (dir || 1) + 4) % 4; }); }
      else {
        // rotate the group around its centre
        const cx = Math.round(ps.reduce((s, p) => s + p.x, 0) / ps.length), cy = Math.round(ps.reduce((s, p) => s + p.y, 0) / ps.length);
        const rot = (x, y) => { const [a, b] = SL.rotPt(x - cx, y - cy, dir > 0 ? 1 : 3); return [cx + a, cy + b]; };
        for (const p of ps) { [p.x, p.y] = rot(p.x, p.y); p.rot = ((p.rot || 0) + (dir || 1) + 4) % 4; }
        for (const w of this.selWires) w.pts = w.pts.map(q => rot(q[0], q[1]));
      }
      this.commit('rotate');
    }
    flipSel() {
      if (!this.sel.size) return; this.snapshot();
      const ps = [...this.sel];
      this.withAttachedWires(ps, () => { for (const p of ps) p.flip = !p.flip; });
      this.commit('flip');
    }
    // run fn (which changes the selected parts' pin positions) and drag connected wire ends along
    withAttachedWires(ps, fn) {
      const att = this.attachments(ps);
      fn();
      this.applyAttachments(att);
    }
    attachments(ps) {
      const set = new Set(ps), list = [];
      const pinMap = new Map();
      for (const p of ps) { const n = SL.pinsOf(p).length; for (let i = 0; i < n; i++) pinMap.set(key(...SL.pinWorld(p, i)), [p, i]); }
      for (const w of this.circuit.wires) {
        if (this.selWires.has(w)) continue;
        for (const k of [0, w.pts.length - 1]) { const m = pinMap.get(key(...w.pts[k])); if (m) list.push({ w, k, p: m[0], i: m[1] }); }
      }
      return list;
    }
    applyAttachments(att) {
      const byWire = new Map();
      for (const a of att) { if (!byWire.has(a.w)) byWire.set(a.w, []); byWire.get(a.w).push(a); }
      for (const [w, list] of byWire) {
        const ends = list.map(a => ({ k: a.k, to: SL.pinWorld(a.p, a.i) }));
        if (ends.length === 2 && ends[0].k !== ends[1].k) {
          // both ends moved: if they moved together, translate, else re-route
          const d0 = [ends[0].to[0] - w.pts[ends[0].k][0], ends[0].to[1] - w.pts[ends[0].k][1]];
          const d1 = [ends[1].to[0] - w.pts[ends[1].k][0], ends[1].to[1] - w.pts[ends[1].k][1]];
          if (d0[0] === d1[0] && d0[1] === d1[1]) { w.pts = w.pts.map(q => [q[0] + d0[0], q[1] + d0[1]]); continue; }
        }
        for (const e of ends) this.moveWireEnd(w, e.k, e.to);
      }
    }
    moveWireEnd(w, k, to) {
      const pts = w.pts, last = pts.length - 1;
      const other = k === 0 ? pts[last] : pts[0];
      if (pts.length <= 3) { w.pts = SL.route(k === 0 ? to : other, k === 0 ? other : to); if (k !== 0) w.pts = SL.route(other, to); return; }
      const ni = k === 0 ? 1 : last - 1, end = pts[k], nb = pts[ni];
      const horiz = end[1] === nb[1];
      if (horiz) nb[1] = to[1]; else nb[0] = to[0];
      pts[k] = [to[0], to[1]];
      w.pts = normWire(pts);
      if (w.pts.length < 2) w.pts = [to.slice(), to.slice()];
    }
    moveSelBy(dx, dy) {
      if (!dx && !dy) return;
      const ps = [...this.sel];
      this.withAttachedWires(ps, () => { for (const p of ps) { p.x += dx; p.y += dy; } });
      for (const w of this.selWires) w.pts = w.pts.map(q => [q[0] + dx, q[1] + dy]);
    }
    duplicateSel() {
      if (!this.sel.size && !this.selWires.size) return;
      const data = this.copyData(); this.pasteData(data, 3);
    }
    copyData() {
      return JSON.stringify({ parts: [...this.sel].map(p => SL.clone({ parts: [p], wires: [] }).parts[0]), wires: [...this.selWires].map(w => ({ pts: w.pts.map(q => q.slice()), color: w.color })) });
    }
    pasteData(json, off) {
      let d; try { d = JSON.parse(json); } catch (e) { return; }
      if (!d || !Array.isArray(d.parts)) return;
      this.snapshot();
      off = off === undefined ? 3 : off;
      this.sel.clear(); this.selWires.clear();
      for (const p of d.parts) {
        if (!SL.PARTS[p.type]) continue;
        const q = SL.newPart(p.type, p.x + off, p.y + off, p.props); q.rot = p.rot || 0; q.flip = !!p.flip;
        q.name = p.name && !this.circuit.parts.some(z => z.name === p.name) ? p.name : SL.autoName(this.circuit.parts, p.type);
        this.circuit.parts.push(q); this.sel.add(q);
      }
      for (const w of d.wires || []) { const nw = { id: SL.uid(), pts: w.pts.map(q => [q[0] + off, q[1] + off]), color: w.color || null }; this.circuit.wires.push(nw); this.selWires.add(nw); }
      this.commit('paste'); this.emit('select');
    }
    setProp(p, k, v) {
      const before = JSON.stringify(SL.clone(this.circuit));
      p.props[k] = v;
      if (!LIVE.has(k) || p.type === 'netlabel') this.rebuild();
      this.needDraw = true;
      // group quick slider changes into one undo step
      const now = performance.now();
      if (!(this._lastProp && this._lastProp.p === p && this._lastProp.k === k && now - this._lastProp.t < 1500)) { this.undoStack.push(before); this.redoStack.length = 0; }
      this._lastProp = { p, k, t: now };
      this.emit('change', 'prop');
    }
    rename(p, name) { this.snapshot(); p.name = String(name).slice(0, 40); this.commit('rename'); }
    setWireColor(c) { if (!this.selWires.size) return; this.snapshot(); for (const w of this.selWires) w.color = c; this.commit('color'); }

    /* ---------- view ---------- */
    resize() {
      const r = this.host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = Math.max(1, r.width); this.h = Math.max(1, r.height); this.dpr = dpr;
      this.canvas.width = Math.round(this.w * dpr); this.canvas.height = Math.round(this.h * dpr);
      this.canvas.style.width = this.w + 'px'; this.canvas.style.height = this.h + 'px';
      this.needDraw = true;
    }
    toWorld(sx, sy) { const s = this.cam.z * G; return [(sx - this.w / 2) / s + this.cam.x, (sy - this.h / 2) / s + this.cam.y]; }
    toScreen(x, y) { const s = this.cam.z * G; return [(x - this.cam.x) * s + this.w / 2, (y - this.cam.y) * s + this.h / 2]; }
    bounds() {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of this.circuit.parts) { const b = partBoxWorld(p); x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
      for (const w of this.circuit.wires) for (const [x, y] of w.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return isFinite(x0) ? [x0, y0, x1, y1] : null;
    }
    fit(pad) {
      const b = this.bounds();
      if (!b) { this.cam = { x: 0, y: 0, z: 1.4 }; this.needDraw = true; return; }
      pad = pad === undefined ? 3 : pad;
      const w = b[2] - b[0] + pad * 2, h = b[3] - b[1] + pad * 2;
      const z = Math.min(this.w / (w * G), this.h / (h * G));
      this.cam = { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, z: Math.max(0.05, Math.min(3, z)) };
      this.needDraw = true; this.emit('view');
    }
    zoomAt(f, sx, sy) {
      const [wx, wy] = this.toWorld(sx, sy);
      this.cam.z = Math.max(0.04, Math.min(8, this.cam.z * f));
      const [nx, ny] = this.toWorld(sx, sy);
      this.cam.x += wx - nx; this.cam.y += wy - ny; this.needDraw = true; this.emit('view');
    }
    zoomBy(f) { this.zoomAt(f, this.w / 2, this.h / 2); }
    focusPart(p) {
      const b = partBoxWorld(p);
      this.cam.x = (b[0] + b[2]) / 2; this.cam.y = (b[1] + b[3]) / 2;
      this.cam.z = Math.max(this.cam.z, 1.6);
      this.sel.clear(); this.selWires.clear(); this.sel.add(p); this.flash = { p, t: 0 };
      this.needDraw = true; this.emit('select'); this.emit('view');
    }

    /* ---------- input ---------- */
    bind() {
      const cv = this.canvas;
      cv.addEventListener('pointerdown', e => this.down(e));
      cv.addEventListener('pointermove', e => this.move(e));
      cv.addEventListener('pointerup', e => this.up(e));
      cv.addEventListener('pointercancel', e => this.up(e, true));
      cv.addEventListener('pointerleave', () => { if (!this.pointers.size) { this.hover = null; this.needDraw = true; this.emit('hover', null); } });
      cv.addEventListener('wheel', e => {
        e.preventDefault();
        const r = cv.getBoundingClientRect();
        if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 40 && !e.deltaX) this.zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX - r.left, e.clientY - r.top);
        else { const s = this.cam.z * G; this.cam.x += e.deltaX / s; this.cam.y += e.deltaY / s; this.needDraw = true; this.emit('view'); }
      }, { passive: false });
      cv.addEventListener('contextmenu', e => e.preventDefault());
      cv.addEventListener('dblclick', e => {
        const [x, y] = this.evWorld(e); const p = this.partAt(x, y);
        if (p) this.emit('edit', p);
      });
      cv.addEventListener('keydown', e => this.key(e));
      cv.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/x-spark-part')) e.preventDefault(); });
      cv.addEventListener('drop', e => {
        const d = e.dataTransfer.getData('text/x-spark-part'); if (!d) return;
        e.preventDefault();
        const it = JSON.parse(d); const [x, y] = this.evWorld(e);
        this.addPart(it.t, Math.round(x), Math.round(y), it.p); this.canvas.focus();
      });
    }
    evWorld(e) { const r = this.canvas.getBoundingClientRect(); return this.toWorld(e.clientX - r.left, e.clientY - r.top); }
    hitR() { return Math.max(0.45, (isTouchDevice() ? 16 : 9) / (this.cam.z * G)); }
    down(e) {
      this.canvas.focus({ preventScroll: true });
      this.canvas.setPointerCapture(e.pointerId);
      const r = this.canvas.getBoundingClientRect();
      const sx = e.clientX - r.left, sy = e.clientY - r.top;
      this.pointers.set(e.pointerId, { sx, sy });
      if (this.pointers.size === 2) {
        // pinch: cancel whatever the first finger started
        if (this.drag && this.drag.kind === 'hold') this.release(this.drag.part);
        if (this.drag && this.drag.kind === 'move' && this.drag.moved) this.commit('move');
        const [a, b] = [...this.pointers.values()];
        this.drag = { kind: 'pinch', d: Math.hypot(a.sx - b.sx, a.sy - b.sy), cx: (a.sx + b.sx) / 2, cy: (a.sy + b.sy) / 2 };
        return;
      }
      if (this.pointers.size > 2) return;
      const [x, y] = this.toWorld(sx, sy), R = this.hitR();
      const gx = Math.round(x), gy = Math.round(y);
      const base = { sx, sy, x, y, moved: false, shift: e.shiftKey, button: e.button };
      if (e.button === 1 || e.button === 2) { this.drag = Object.assign(base, { kind: 'pan', cx: this.cam.x, cy: this.cam.y }); return; }
      const edit = this.opts.edit;
      // finishing a click-by-click wire
      if (this.pending && edit) { this.drag = Object.assign(base, { kind: 'pendingtap' }); return; }
      const part = this.partAt(x, y);
      const T = part && SL.PARTS[part.type];
      const pin = edit ? this.pinAt(x, y, R) : null;
      // interactive parts: buttons react on press, switches on click
      if (part && T.hold && !(pin && !T.under && Math.hypot(pin.x - x, pin.y - y) < R * 0.8)) {
        T.hold.down(part); this.needDraw = true; this.emit('interact', part);
        this.drag = Object.assign(base, { kind: 'hold', part }); return;
      }
      if (pin && (!part || T.under || SL.PARTS[pin.part.type] && !SL.PARTS[pin.part.type].under || Math.hypot(pin.x - x, pin.y - y) < R * 0.7)) {
        this.drag = Object.assign(base, { kind: 'wire', from: [pin.x, pin.y], to: [pin.x, pin.y], pin }); return;
      }
      const we = edit ? this.wireEndAt(x, y, R) : null;
      if (we) { this.drag = Object.assign(base, { kind: 'wireend', we, from: we.k === 0 ? we.w.pts[we.w.pts.length - 1] : we.w.pts[0] }); return; }
      if (part && !(T.under && (this.opts.boxSelect || e.shiftKey))) {
        if (edit) {
          if (!this.sel.has(part)) { if (!e.shiftKey) { this.sel.clear(); this.selWires.clear(); } this.sel.add(part); this.emit('select'); }
          else if (e.shiftKey) { this.sel.delete(part); this.emit('select'); }
        }
        this.drag = Object.assign(base, { kind: 'move', part, gx, gy, lx: 0, ly: 0 });
        this.needDraw = true; return;
      }
      const wire = edit ? this.wireAt(x, y, R * 0.7) : null;
      if (wire) {
        if (!e.shiftKey) { this.sel.clear(); this.selWires.clear(); }
        this.selWires.add(wire); this.emit('select'); this.needDraw = true;
        this.drag = Object.assign(base, { kind: 'movewire', wire, gx, gy, lx: 0, ly: 0 }); return;
      }
      if (edit && (this.opts.boxSelect || e.shiftKey)) { this.drag = Object.assign(base, { kind: 'box', x0: x, y0: y }); return; }
      this.drag = Object.assign(base, { kind: 'pan', cx: this.cam.x, cy: this.cam.y });
    }
    move(e) {
      const r = this.canvas.getBoundingClientRect();
      const sx = e.clientX - r.left, sy = e.clientY - r.top;
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { sx, sy });
      const [x, y] = this.toWorld(sx, sy);
      const d = this.drag;
      if (!d) {
        // hover info and the rubber wire of a click-by-click wire
        const p = this.partAt(x, y), pin = this.opts.edit ? this.pinAt(x, y, this.hitR()) : null;
        const h = { x, y, part: p, pin, wire: p ? null : this.wireAt(x, y, this.hitR() * 0.7), sx, sy };
        const changed = !this.hover || this.hover.part !== h.part || this.hover.pin !== h.pin && (!this.hover.pin || !h.pin || this.hover.pin.x !== h.pin.x || this.hover.pin.y !== h.pin.y) || this.hover.wire !== h.wire;
        this.hover = h;
        if (this.pending) { this.pending.to = [Math.round(x), Math.round(y)]; this.needDraw = true; }
        if (changed) { this.needDraw = true; this.emit('hover', h); }
        this.canvas.style.cursor = pin ? 'crosshair' : p ? (SL.PARTS[p.type].tap || SL.PARTS[p.type].hold ? 'pointer' : 'grab') : this.pending ? 'crosshair' : 'default';
        return;
      }
      if (d.kind === 'pinch') {
        if (this.pointers.size < 2) return;
        const [a, b] = [...this.pointers.values()];
        const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy), cx = (a.sx + b.sx) / 2, cy = (a.sy + b.sy) / 2;
        const s = this.cam.z * G;
        this.cam.x -= (cx - d.cx) / s; this.cam.y -= (cy - d.cy) / s;
        if (d.d > 10) this.zoomAt(dist / d.d, cx, cy);
        d.d = dist; d.cx = cx; d.cy = cy; this.needDraw = true; this.emit('view'); return;
      }
      if (!d.moved && Math.hypot(sx - d.sx, sy - d.sy) > (e.pointerType === 'touch' ? 8 : 4)) {
        d.moved = true;
        if (d.kind === 'move' || d.kind === 'movewire') this.snapshot();
        if (d.kind === 'move' && this.opts.edit && !this.sel.has(d.part)) { this.sel.clear(); this.selWires.clear(); this.sel.add(d.part); }
        if (d.kind === 'move' && !this.opts.edit) d.kind = 'pan', d.cx = this.cam.x, d.cy = this.cam.y;
        if (d.kind === 'hold') { /* keep holding while moving the finger */ }
        if (d.kind === 'wireend') { this.snapshot(); }
      }
      if (!d.moved) return;
      const s = this.cam.z * G;
      if (d.kind === 'pan') { this.cam.x = d.cx - (sx - d.sx) / s; this.cam.y = d.cy - (sy - d.sy) / s; this.needDraw = true; this.emit('view'); }
      else if (d.kind === 'move' || d.kind === 'movewire') {
        const dx = Math.round(x - d.x) - d.lx, dy = Math.round(y - d.y) - d.ly;
        if (dx || dy) {
          if (d.kind === 'movewire' && !this.sel.size) { for (const w of this.selWires) this.dragWireSegment(w, d, dx, dy); }
          else this.moveSelBy(dx, dy);
          d.lx += dx; d.ly += dy; this.needDraw = true; this.dirty = true;
        }
        this.autoPan(sx, sy);
      } else if (d.kind === 'wire') {
        d.to = [Math.round(x), Math.round(y)]; const pin = this.pinAt(x, y, this.hitR()); if (pin) d.to = [pin.x, pin.y];
        this.needDraw = true; this.autoPan(sx, sy);
      } else if (d.kind === 'wireend') {
        const pin = this.pinAt(x, y, this.hitR()); const to = pin ? [pin.x, pin.y] : [Math.round(x), Math.round(y)];
        this.moveWireEnd(d.we.w, d.we.k === 0 ? 0 : d.we.w.pts.length - 1, to); d.we.k = d.we.k === 0 ? 0 : d.we.w.pts.length - 1;
        this.needDraw = true; this.dirty = true;
      } else if (d.kind === 'box') { d.x1 = x; d.y1 = y; this.needDraw = true; }
    }
    dragWireSegment(w, d, dx, dy) {
      // move the whole wire if it is free, else bend the middle segment
      w.pts = w.pts.map(q => [q[0] + dx, q[1] + dy]);
    }
    autoPan(sx, sy) {
      const m = 28, sp = 8 / (this.cam.z * G);
      let vx = 0, vy = 0;
      if (sx < m) vx = -sp; else if (sx > this.w - m) vx = sp;
      if (sy < m) vy = -sp; else if (sy > this.h - m) vy = sp;
      if (vx || vy) { this.cam.x += vx; this.cam.y += vy; this.emit('view'); }
    }
    up(e, cancel) {
      const d = this.drag; this.pointers.delete(e.pointerId);
      if (d && d.kind === 'pinch') { if (this.pointers.size < 2) this.drag = null; return; }
      if (this.pointers.size) return;
      this.drag = null;
      if (!d) return;
      const r = this.canvas.getBoundingClientRect();
      const [x, y] = this.toWorld(e.clientX - r.left, e.clientY - r.top);
      if (d.kind === 'hold') { this.release(d.part); if (!d.moved && this.opts.edit) { this.sel.clear(); this.selWires.clear(); this.sel.add(d.part); this.emit('select'); } return; }
      if (cancel) { if (d.kind === 'wire' || d.kind === 'pendingtap') this.needDraw = true; return; }
      if (d.kind === 'move' || d.kind === 'movewire') {
        if (d.moved) {
          for (const w of this.circuit.wires) w.pts = normWire(w.pts);
          this.commit('move');
        } else if (d.kind === 'move') {
          const T = SL.PARTS[d.part.type];
          if (T.tap && !d.shift) { T.tap(d.part); this.needDraw = true; this.emit('interact', d.part); this.emit('change', 'interact'); }
          if (this.opts.edit && !d.shift) { this.sel.clear(); this.selWires.clear(); this.sel.add(d.part); this.emit('select'); }
          if (!this.opts.edit) this.emit('select-ro', d.part);
        }
        this.needDraw = true; return;
      }
      if (d.kind === 'wire') {
        if (!d.moved || (d.to[0] === d.from[0] && d.to[1] === d.from[1])) {
          // tap on a pin: start a click-by-click wire
          this.pending = { pts: [d.from.slice()], to: d.from.slice() }; this.needDraw = true; this.emit('pending', true); return;
        }
        this.snapshot();
        this.circuit.wires.push({ id: SL.uid(), pts: SL.route(d.from, d.to), color: this.opts.wireColor || null });
        this.commit('wire'); this.needDraw = true; return;
      }
      if (d.kind === 'wireend') { if (d.moved) { d.we.w.pts = normWire(d.we.w.pts); this.commit('wire'); } else { this.sel.clear(); this.selWires.clear(); this.selWires.add(d.we.w); this.emit('select'); } this.needDraw = true; return; }
      if (d.kind === 'pendingtap') {
        if (d.moved) return;
        const pin = this.pinAt(x, y, this.hitR());
        const tgt = pin ? [pin.x, pin.y] : [Math.round(x), Math.round(y)];
        const P = this.pending, last = P.pts[P.pts.length - 1];
        if (tgt[0] === last[0] && tgt[1] === last[1]) { this.finishPending(); return; }
        const seg = SL.route(last, tgt); seg.shift(); P.pts.push(...seg);
        const endsOnSomething = pin || this.wireEndAt(tgt[0], tgt[1], 0.1) || this.wireAt(tgt[0], tgt[1], 0.1);
        if (endsOnSomething) this.finishPending(); else this.needDraw = true;
        return;
      }
      if (d.kind === 'box') {
        if (!d.moved) { this.sel.clear(); this.selWires.clear(); this.emit('select'); this.needDraw = true; return; }
        const x0 = Math.min(d.x0, x), x1 = Math.max(d.x0, x), y0 = Math.min(d.y0, y), y1 = Math.max(d.y0, y);
        if (!e.shiftKey) { this.sel.clear(); this.selWires.clear(); }
        for (const p of this.circuit.parts) { const b = partBoxWorld(p); if (b[0] >= x0 && b[2] <= x1 && b[1] >= y0 && b[3] <= y1) this.sel.add(p); }
        for (const w of this.circuit.wires) if (w.pts.every(([px, py]) => px >= x0 && px <= x1 && py >= y0 && py <= y1)) this.selWires.add(w);
        this.emit('select'); this.needDraw = true; return;
      }
      if (d.kind === 'pan' && !d.moved) {
        if (this.sel.size || this.selWires.size) { this.sel.clear(); this.selWires.clear(); this.emit('select'); this.needDraw = true; }
        this.emit('tap-empty');
      }
    }
    finishPending() {
      const P = this.pending; this.pending = null; this.emit('pending', false);
      if (P && P.pts.length > 1) { this.snapshot(); this.circuit.wires.push({ id: SL.uid(), pts: normWire(P.pts), color: this.opts.wireColor || null }); this.commit('wire'); }
      this.needDraw = true;
    }
    cancelPending() { this.pending = null; this.emit('pending', false); this.needDraw = true; }
    release(part) { const T = SL.PARTS[part.type]; if (T.hold) { T.hold.up(part); this.needDraw = true; this.emit('interact', part); } }
    key(e) {
      const tag = (e.target && e.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (k === 'escape') { if (this.pending) this.cancelPending(); else { this.sel.clear(); this.selWires.clear(); this.emit('select'); } this.needDraw = true; return; }
      if (!this.opts.edit) return;
      if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); return; }
      if (mod && k === 'y') { e.preventDefault(); this.redo(); return; }
      if (mod && k === 'c') { if (this.sel.size || this.selWires.size) { SL.clipboard = this.copyData(); try { localStorage.setItem('spark:clip', SL.clipboard); } catch (x) {} } return; }
      if (mod && k === 'x') { if (this.sel.size || this.selWires.size) { SL.clipboard = this.copyData(); this.deleteSel(); } return; }
      if (mod && k === 'v') { const c = SL.clipboard || (function () { try { return localStorage.getItem('spark:clip'); } catch (x) { return null; } })(); if (c) this.pasteData(c, 3); return; }
      if (mod && k === 'd') { e.preventDefault(); this.duplicateSel(); return; }
      if (mod && k === 'a') { e.preventDefault(); this.circuit.parts.forEach(p => this.sel.add(p)); this.circuit.wires.forEach(w => this.selWires.add(w)); this.emit('select'); this.needDraw = true; return; }
      if (k === 'delete' || k === 'backspace') { e.preventDefault(); this.deleteSel(); return; }
      if (k === 'r' && !mod) { this.rotateSel(e.shiftKey ? -1 : 1); return; }
      if (k === 'f' && !mod) { this.flipSel(); return; }
      if (k.startsWith('arrow') && (this.sel.size || this.selWires.size)) {
        e.preventDefault(); this.snapshot();
        const dx = k === 'arrowleft' ? -1 : k === 'arrowright' ? 1 : 0, dy = k === 'arrowup' ? -1 : k === 'arrowdown' ? 1 : 0;
        this.moveSelBy(dx, dy); this.commit('move');
      }
    }

    /* ---------- simulation & frame ---------- */
    frame(dt) {
      this.t += dt;
      if (this.dirty) { this.sim.build(this.circuit); this.dirty = false; this.buildGraph(); this.emit('built'); }
      if (this.running) { this.sim.advance(dt, this.opts.budget || 7); this.computeFlow(dt); }
      const animated = this.running && (this.sim.dynamic || this.flowActive || this.hasAnim);
      if (this.needDraw || animated || this.flash) { this.draw(); this.needDraw = false; }
      if (this.running) this.updateSound(); else this.stopSound();
      this.emit('frame');
    }
    // currents into each pin of each part, then along each wire
    computeFlow(dt) {
      const sim = this.sim; if (!sim.parts || !this.opts.flow) { this.flowActive = false; return; }
      const inj = new Map(); // grid point -> current injected into the wire network at this point
      const add = (k, v) => inj.set(k, (inj.get(k) || 0) + v);
      this.hasAnim = false;
      for (const p of this.circuit.parts) {
        const rt = p.rt; if (!rt || !rt._els) continue;
        if (p.type === 'motor' || p.type === 'scope') this.hasAnim = true;
        const nodes = sim.partNodes.get(p); if (!nodes) continue;
        const nodeCur = new Map();
        for (const el of rt._els) { const t = SL.elTerms(sim, el); el.nodes.forEach((n, i) => { if (i < t.length) nodeCur.set(n, (nodeCur.get(n) || 0) + t[i]); }); }
        const count = new Map(); nodes.forEach(n => count.set(n, (count.get(n) || 0) + 1));
        nodes.forEach((n, i) => { const c = nodeCur.get(n) || 0; if (Math.abs(c) > 1e-12) add(key(...SL.pinWorld(p, i)), -c / count.get(n)); });
      }
      const { adj, edges } = this.graph || this.buildGraph(inj);
      for (const e of edges) e.I = 0;
      // peel leaves
      const deg = new Map(); for (const [k, l] of adj) deg.set(k, l.length);
      const done = new Set(), stack = [];
      for (const [k, d] of deg) if (d === 1) stack.push(k);
      const rem = new Map(inj);
      while (stack.length) {
        const k = stack.pop(); if (deg.get(k) !== 1) continue;
        const e = adj.get(k).find(e => !done.has(e)); if (!e) continue;
        done.add(e);
        const I = rem.get(k) || 0; // current entering the network here flows along e away from k
        e.I = e.a === k ? I : -I;
        const o = e.a === k ? e.b : e.a;
        rem.set(o, (rem.get(o) || 0) + I); rem.set(k, 0);
        deg.set(k, 0); deg.set(o, deg.get(o) - 1);
        if (deg.get(o) === 1) stack.push(o);
      }
      let active = false;
      for (const e of edges) {
        if (e.hidden) continue;
        const a = Math.abs(e.I);
        const v = a < 2e-5 ? 0 : Math.sign(e.I) * Math.min(9, 1.2 + Math.log10(a / 2e-5) * 1.5);
        e.v = v; if (v) active = true;
      }
      this.flowEdges = edges; this.flowActive = active;
      for (const w of this.circuit.wires) { w._ph = ((w._ph || 0) + dt) % 1000; }
    }

    buildGraph() {
      const used = new Set();
      for (const p of this.circuit.parts) { if (SL.PARTS[p.type].under) continue; const n = SL.pinsOf(p).length; for (let i = 0; i < n; i++) used.add(key(...SL.pinWorld(p, i))); }
      const wires = this.circuit.wires, adj = new Map(), edges = [];
      const pointsOn = new Map();
      const ends = new Set(); for (const w of wires) { ends.add(key(...w.pts[0])); ends.add(key(...w.pts[w.pts.length - 1])); }
      for (const w of wires) {
        w._segs = [];
        for (let i = 1; i < w.pts.length; i++) {
          const a = w.pts[i - 1], b = w.pts[i];
          // split points: wire ends lying inside this segment
          const cuts = [a];
          const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
          if (n > 1 && n < 400) for (let s = 1; s < n; s++) { const q = [a[0] + Math.sign(b[0] - a[0]) * s, a[1] + Math.sign(b[1] - a[1]) * s]; const kq = key(q[0], q[1]); if (ends.has(kq) || used.has(kq)) cuts.push(q); }
          cuts.push(b);
          for (let j = 1; j < cuts.length; j++) {
            const e = { a: key(...cuts[j - 1]), b: key(...cuts[j]), I: 0, w, p0: cuts[j - 1], p1: cuts[j], len: Math.abs(cuts[j][0] - cuts[j - 1][0]) + Math.abs(cuts[j][1] - cuts[j - 1][1]) };
            edges.push(e); w._segs.push(e);
            for (const k of [e.a, e.b]) { if (!adj.has(k)) adj.set(k, []); }
            adj.get(e.a).push(e); adj.get(e.b).push(e);
          }
        }
      }
      // breadboard strips act as hidden wires
      for (const p of this.circuit.parts) {
        const T = SL.PARTS[p.type]; if (!T.links || !T.under) continue;
        const links = typeof T.links === 'function' ? T.links(p) : T.links;
        for (const g of links) for (let j = 1; j < g.length; j++) {
          const e = { a: key(...SL.pinWorld(p, g[j - 1])), b: key(...SL.pinWorld(p, g[j])), I: 0, hidden: true };
          if (!used.has(e.a) && !adj.has(e.a) && !used.has(e.b) && !adj.has(e.b)) continue;
          edges.push(e); for (const k of [e.a, e.b]) { if (!adj.has(k)) adj.set(k, []); } adj.get(e.a).push(e); adj.get(e.b).push(e);
        }
      }
      // junction dots: three or more ends meet, or an end lands on another wire's middle
      const cnt = new Map(); this.junctions = [];
      for (const w of wires) for (const k of [0, w.pts.length - 1]) { const q = key(...w.pts[k]); cnt.set(q, (cnt.get(q) || 0) + 1); }
      for (const [q, l] of adj) { const n = l.filter(e => !e.hidden).length + (used.has(q) && !cnt.get(q) ? 1 : 0); if (n >= 3) this.junctions.push(q.split(',').map(Number)); }
      this.graph = { adj, edges };
      return this.graph;
    }

    /* ---------- sound ---------- */
    updateSound() {
      if (!SL.soundOn || !SL.audio) { if (this.osc && this.osc.size) this.stopSound(); return; }
      const want = new Map();
      for (const p of this.circuit.parts) if (p.rt && p.rt.sound) want.set(p.id, p.rt.sound);
      this.osc = this.osc || new Map();
      const ac = SL.audio;
      for (const [id, s] of want) {
        let o = this.osc.get(id);
        if (!o) { const osc = ac.createOscillator(), g = ac.createGain(); osc.type = s.kind || 'square'; g.gain.value = 0; osc.connect(g); g.connect(SL.audioOut); osc.start(); o = { osc, g }; this.osc.set(id, o); }
        o.osc.frequency.setTargetAtTime(Math.max(20, Math.min(12000, s.f)), ac.currentTime, 0.01);
        o.g.gain.setTargetAtTime((s.vol || 0.3) * 0.18, ac.currentTime, 0.02);
      }
      for (const [id, o] of this.osc) if (!want.has(id)) { o.g.gain.setTargetAtTime(0, ac.currentTime, 0.02); const oo = o; setTimeout(() => { try { oo.osc.stop(); } catch (e) {} }, 200); this.osc.delete(id); }
    }
    stopSound() { if (!this.osc) return; for (const [, o] of this.osc) { try { o.g.gain.value = 0; o.osc.stop(); } catch (e) {} } this.osc.clear(); }

    /* ---------- drawing ---------- */
    draw() {
      const c = this.ctx, dpr = this.dpr, th = this.th, s = this.cam.z * G;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = th.bg; c.fillRect(0, 0, this.w, this.h);
      const [wx0, wy0] = this.toWorld(0, 0), [wx1, wy1] = this.toWorld(this.w, this.h);
      // grid
      if (this.opts.grid) {
        let step = 1; while (step * s < 9) step *= 5;
        c.fillStyle = th.grid;
        const r = Math.max(0.8, Math.min(1.6, s / 18));
        const x0 = Math.floor(wx0 / step) * step, y0 = Math.floor(wy0 / step) * step;
        if ((wx1 - x0) / step * (wy1 - y0) / step < 40000) {
          for (let x = x0; x <= wx1; x += step) for (let y = y0; y <= wy1; y += step) { const [px, py] = this.toScreen(x, y); c.fillRect(px - r / 2, py - r / 2, r, r); }
        }
      }
      c.save(); c.translate(this.w / 2, this.h / 2); c.scale(s, s); c.translate(-this.cam.x, -this.cam.y);
      const L = { real: this.opts.look === 'real', th, t: this.t, rot: 0, flip: false, z: s };
      const vis = b => b[2] >= wx0 - 1 && b[0] <= wx1 + 1 && b[3] >= wy0 - 1 && b[1] <= wy1 + 1;
      const lod = s < 5;
      const parts = this.circuit.parts;
      // breadboards first
      for (const p of parts) if (SL.PARTS[p.type].under) this.drawPart(c, p, L, vis, lod);
      this.drawWires(c, L, wx0, wy0, wx1, wy1);
      for (const p of parts) if (!SL.PARTS[p.type].under) this.drawPart(c, p, L, vis, lod);
      if (!lod) this.drawPins(c, L, vis);
      if (!lod && this.opts.flow && this.running && this.flowEdges) this.drawFlow(c, L, wx0, wy0, wx1, wy1);
      // selection
      c.lineWidth = 2 / s; c.strokeStyle = th.sel; c.setLineDash([5 / s, 4 / s]);
      for (const p of this.sel) { const b = partBoxWorld(p); c.strokeRect(b[0] - 0.3, b[1] - 0.3, b[2] - b[0] + 0.6, b[3] - b[1] + 0.6); }
      c.setLineDash([]);
      if (this.flash) {
        this.flash.t += 1 / 60; const b = partBoxWorld(this.flash.p), k = 1 - this.flash.t / 1.4;
        if (k <= 0) this.flash = null; else { c.lineWidth = 6 / s; c.strokeStyle = `rgba(255,170,0,${k})`; const g = 0.4 + (1 - k) * 2; c.strokeRect(b[0] - g, b[1] - g, b[2] - b[0] + g * 2, b[3] - b[1] + g * 2); }
      }
      // wire being drawn
      const d = this.drag;
      if (d && d.kind === 'wire' && d.moved) this.drawTempWire(c, SL.route(d.from, d.to), L);
      if (this.pending) { const P = this.pending, last = P.pts[P.pts.length - 1]; this.drawTempWire(c, P.pts.concat(SL.route(last, P.to).slice(1)), L); }
      if (d && d.kind === 'box' && d.x1 !== undefined) { c.fillStyle = 'rgba(80,140,255,.12)'; c.strokeStyle = th.sel; c.lineWidth = 1.5 / s; c.fillRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0); c.strokeRect(d.x0, d.y0, d.x1 - d.x0, d.y1 - d.y0); }
      c.restore();
      // labels in screen space
      if (this.opts.labels && !lod && s > 9) this.drawLabels(c, vis);
    }
    drawPart(c, p, L, vis, lod) {
      const b = partBoxWorld(p); if (!vis(b)) return;
      const T = SL.PARTS[p.type];
      if (lod) { c.fillStyle = T.under ? 'rgba(200,190,170,.5)' : L.th.muted; c.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); return; }
      c.save(); c.translate(p.x, p.y); c.rotate((p.rot || 0) * Math.PI / 2); if (p.flip) c.scale(-1, 1);
      L.rot = p.rot || 0; L.flip = !!p.flip;
      try { T.draw.call(T, c, p, p.rt, L); } catch (e) { if (!this._warned) { console.warn(p.type, e); this._warned = true; } }
      c.restore();
    }
    wireColor(w, L) {
      if (!L.real) return L.th.ink;
      if (w.color && WIRE_COLORS[w.color]) return WIRE_COLORS[w.color];
      return L.th.wire;
    }
    drawWires(c, L, wx0, wy0, wx1, wy1) {
      const s = this.cam.z * G;
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (const w of this.circuit.wires) {
        const pts = w.pts;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < wx0 - 1 || x0 > wx1 + 1 || y1 < wy0 - 1 || y0 > wy1 + 1) continue;
        const sel = this.selWires.has(w);
        c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
        if (sel) { c.lineWidth = L.real ? 0.5 : 0.36; c.strokeStyle = L.th.sel; c.globalAlpha = 0.45; c.stroke(); c.globalAlpha = 1; }
        if (L.real) { c.lineWidth = Math.max(0.24, 2.4 / s); c.strokeStyle = 'rgba(0,0,0,.25)'; c.stroke(); }
        c.lineWidth = L.real ? Math.max(0.17, 1.6 / s) : Math.max(0.08, 1.2 / s); c.strokeStyle = this.wireColor(w, L); c.stroke();
        if (L.real) { c.lineWidth = Math.max(0.05, 0.6 / s); c.strokeStyle = 'rgba(255,255,255,.28)'; c.stroke(); }
      }
      c.fillStyle = L.real ? L.th.wire : L.th.ink;
      for (const [x, y] of this.junctions || []) { if (x < wx0 - 1 || x > wx1 + 1 || y < wy0 - 1 || y > wy1 + 1) continue; c.beginPath(); c.arc(x, y, L.real ? 0.26 : 0.2, 0, Math.PI * 2); c.fill(); }
    }
    drawTempWire(c, pts, L) {
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.lineWidth = 0.18; c.strokeStyle = L.th.sel; c.setLineDash([0.4, 0.3]); c.stroke(); c.setLineDash([]);
      const e = pts[pts.length - 1]; c.beginPath(); c.arc(e[0], e[1], 0.3, 0, Math.PI * 2); c.fillStyle = L.th.sel; c.fill();
    }
    drawPins(c, L, vis) {
      const showAll = this.opts.edit && (this.drag && (this.drag.kind === 'wire' || this.drag.kind === 'wireend') || this.pending);
      const h = this.hover;
      const connected = new Set();
      for (const w of this.circuit.wires) for (const k of [0, w.pts.length - 1]) connected.add(key(...w.pts[k]));
      for (const p of this.circuit.parts) {
        const T = SL.PARTS[p.type]; const b = partBoxWorld(p); if (!vis(b)) continue;
        if (T.hidePins && !showAll && !(h && h.part === p)) continue;
        const n = SL.pinsOf(p).length;
        for (let i = 0; i < n; i++) {
          const [x, y] = SL.pinWorld(p, i);
          const hov = h && h.pin && h.pin.x === x && h.pin.y === y;
          if (T.hidePins && !hov && !showAll) continue;
          if (hov) { c.beginPath(); c.arc(x, y, 0.5, 0, Math.PI * 2); c.fillStyle = 'rgba(80,140,255,.3)'; c.fill(); }
          if (!this.opts.edit && !hov) continue;
          if (connected.has(key(x, y)) && !hov) continue;
          if (T.hidePins && !hov) { c.fillStyle = 'rgba(80,140,255,.35)'; c.fillRect(x - 0.17, y - 0.17, 0.34, 0.34); continue; }
          c.beginPath(); c.arc(x, y, 0.2, 0, Math.PI * 2);
          c.fillStyle = L.real ? '#fff' : L.th.paper; c.fill(); c.lineWidth = 0.07; c.strokeStyle = hov ? L.th.sel : (L.real ? '#8a939d' : L.th.ink); c.stroke();
        }
      }
    }
    drawFlow(c, L, wx0, wy0, wx1, wy1) {
      const t = this.t;
      c.fillStyle = L.real ? '#ffe08a' : L.th.sel;
      const r = 0.13;
      for (const e of this.flowEdges) {
        if (e.hidden || !e.v || !e.len) continue;
        const [ax, ay] = e.p0, [bx, by] = e.p1;
        if (Math.max(ax, bx) < wx0 - 1 || Math.min(ax, bx) > wx1 + 1 || Math.max(ay, by) < wy0 - 1 || Math.min(ay, by) > wy1 + 1) continue;
        const ph = ((t * e.v) % 1 + 1) % 1;
        const dx = (bx - ax) / e.len, dy = (by - ay) / e.len;
        // dots spaced one unit apart, offset by distance from wire start so they line up across segments
        for (let d = ph; d < e.len; d += 1) { const x = ax + dx * d, y = ay + dy * d; c.fillRect(x - r, y - r, r * 2, r * 2); }
      }
    }
    drawLabels(c, vis) {
      const s = this.cam.z * G, th = this.th;
      const fs = Math.max(10, Math.min(14, s * 0.55));
      c.font = `600 ${fs}px ${SL.FONT}`; c.textAlign = 'center'; c.textBaseline = 'top';
      for (const p of this.circuit.parts) {
        const T = SL.PARTS[p.type]; if (T.under || p.type === 'note' || p.type === 'netlabel' || p.type === 'ground') continue;
        const b = partBoxWorld(p); if (!vis(b)) continue;
        const val = T.label ? T.label(p) : '';
        const txt = [p.name, val].filter(Boolean).join('  ');
        if (!txt) continue;
        const [sx, sy] = this.toScreen((b[0] + b[2]) / 2, b[3]);
        const w = c.measureText(txt).width + 8;
        c.fillStyle = th.dark ? 'rgba(20,24,30,.78)' : 'rgba(255,255,255,.82)';
        c.fillRect(sx - w / 2, sy + 3, w, fs + 4);
        c.fillStyle = th.muted; c.fillText(txt, sx, sy + 5);
      }
    }
  }
  Editor.all = new Set();
  SL.Editor = Editor;

  // one animation loop for every editor on the page
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    for (const ed of Editor.all) { if (ed.host.isConnected && ed.w > 2 && !document.hidden) ed.frame(dt); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  SL.retheme = function () { const th = theme(); for (const ed of Editor.all) { ed.th = th; ed.needDraw = true; } };
})();
