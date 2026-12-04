/* Spark Lab — parts, part 1: helpers, power sources, passive parts, switches.
 * Units: one grid unit = 0.1 inch (a breadboard hole). Pins sit on whole grid points.
 */
(function () {
  'use strict';
  const SL = window.SL = window.SL || {};
  const P = SL.PARTS = SL.PARTS || {};
  const TAU = Math.PI * 2;

  /* ---------- numbers ---------- */
  const PREF = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  function fmt(v, unit, digits) {
    if (v === undefined || v === null || isNaN(v)) return '—';
    if (!isFinite(v)) return '∞ ' + (unit || '');
    const a = Math.abs(v);
    if (a < 1e-13) return '0 ' + (unit || '');
    for (const [m, p] of PREF) {
      if (a >= m * 0.9995) {
        let s = (v / m).toPrecision(digits || 3);
        if (s.indexOf('e') < 0 && s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
        return s + ' ' + p + (unit || '');
      }
    }
    return v.toExponential(2) + ' ' + (unit || '');
  }
  function parseSI(s) {
    if (typeof s === 'number') return s;
    s = String(s).trim().replace(',', '.').replace(/Ω|ohm|F|H|V|A|W|Hz|s$/gi, '').trim();
    const m = s.match(/^([-+]?\d*\.?\d+(?:e[-+]?\d+)?)\s*([GMkKmuµnp]?)/);
    if (!m) return NaN;
    const mult = { G: 1e9, M: 1e6, k: 1e3, K: 1e3, m: 1e-3, u: 1e-6, 'µ': 1e-6, n: 1e-9, p: 1e-12, '': 1 }[m[2]];
    return parseFloat(m[1]) * mult;
  }
  SL.fmt = fmt; SL.parseSI = parseSI;

  /* ---------- drawing helpers ---------- */
  const D = SL.draw = {};
  D.rr = function (c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  };
  D.line = function (c, pts, w, col) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.lineWidth = w; c.strokeStyle = col; c.stroke();
  };
  D.lead = function (c, x1, y1, x2, y2, L) {
    c.lineCap = 'round';
    if (L.real) { D.line(c, [x1, y1, x2, y2], 0.13, L.th.leadDark); D.line(c, [x1, y1, x2, y2], 0.07, L.th.lead); }
    else D.line(c, [x1, y1, x2, y2], 0.08, L.th.ink);
  };
  D.fs = function (c, fill, stroke, w) { if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = w || 0.06; c.strokeStyle = stroke; c.stroke(); } };
  D.circle = function (c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); };
  // upright text regardless of the part's rotation
  D.text = function (c, s, x, y, size, col, L, align, weight) {
    c.save(); c.translate(x, y);
    if (L) { if (L.flip) c.scale(-1, 1); c.rotate(-(L.rot || 0) * Math.PI / 2); }
    c.fillStyle = col; c.font = (weight || 600) + ' ' + size + 'px ' + SL.FONT;
    c.textAlign = align || 'center'; c.textBaseline = 'middle';
    c.fillText(s, 0, 0); c.restore();
  };
  D.glow = function (c, x, y, r, rgb, a) {
    if (a <= 0.01) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${Math.min(1, a)})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  };
  D.grad = function (c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  D.smoke = function (c, x, y, t) {
    for (let i = 0; i < 4; i++) {
      const ph = (t * 0.6 + i / 4) % 1;
      c.fillStyle = `rgba(120,120,120,${0.35 * (1 - ph)})`;
      D.circle(c, x + Math.sin(i * 2 + t) * 0.3, y - ph * 2.2, 0.25 + ph * 0.6); c.fill();
    }
  };
  D.broken = function (c, x, y, L) {
    D.smoke(c, x, y - 0.4, L.t);
    D.text(c, '✕', x, y, 0.9, '#e5484d', L, 'center', 800);
  };
  D.arrow = function (c, x1, y1, x2, y2, w, col) {
    D.line(c, [x1, y1, x2, y2], w, col);
    const a = Math.atan2(y2 - y1, x2 - x1), s = 0.32;
    c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - s * Math.cos(a - 0.45), y2 - s * Math.sin(a - 0.45)); c.lineTo(x2 - s * Math.cos(a + 0.45), y2 - s * Math.sin(a + 0.45)); c.closePath(); c.fillStyle = col; c.fill();
  };
  // two-lead axial body helper: leads from ±2 to ±hw
  D.axial = function (c, hw, L) { D.lead(c, -2, 0, -hw, 0, L); D.lead(c, hw, 0, 2, 0, L); };
  // schematic zig-zag resistor body between x=-1.2..1.2
  D.zigzag = function (c, L, x0, x1) {
    x0 = x0 === undefined ? -1.2 : x0; x1 = x1 === undefined ? 1.2 : x1;
    const n = 6, w = (x1 - x0) / n, pts = [x0, 0];
    for (let i = 0; i < n; i++) pts.push(x0 + w * (i + 0.5), i % 2 ? 0.35 : -0.35);
    pts.push(x1, 0);
    c.lineJoin = 'round'; D.line(c, pts, 0.08, L.th.ink);
  };
  D.schBox = function (c, L, w, h) { D.rr(c, -w / 2, -h / 2, w, h, 0.05); D.fs(c, L.th.paper, L.th.ink, 0.08); };

  const RES_COL = ['#1b1b1b', '#7a4a21', '#d33a2c', '#f08a24', '#f2d22e', '#3fa34d', '#3a6fd8', '#8b4fc7', '#8a8a8a', '#f4f4f4'];
  function bands(r) {
    if (!(r > 0)) return [0, 0, 0];
    let e = Math.floor(Math.log10(r)) - 1;
    let d = Math.round(r / Math.pow(10, e));
    if (d >= 100) { d = Math.round(d / 10); e++; }
    return [Math.floor(d / 10), d % 10, e];
  }
  SL.resBands = bands; SL.RES_COL = RES_COL;

  /* ---------- props ---------- */
  // prop kinds: num (with SI parsing), range (slider), sel (options), bool, text
  const num = (k, l, u, def, min, max, presets) => ({ k, l, t: 'num', u, def, min, max, presets });
  const range = (k, l, u, def, min, max, step) => ({ k, l, t: 'range', u, def, min, max, step: step || 1 });
  const sel = (k, l, def, opts) => ({ k, l, t: 'sel', def, opts });
  const bool = (k, l, def) => ({ k, l, t: 'bool', def });
  SL.propKinds = { num, range, sel, bool };

  function def(type, o) { o.type = type; P[type] = o; return o; }
  SL.defPart = def;
  const pr = (p, k) => p.props[k];

  // current through a two-terminal part, published to rt.I
  function pubI(el) { return { publish(sim, rt) { rt.I = el.cur(sim.x, sim); } }; }

  /* ======================= POWER ======================= */
  function batteryDraw(kind) {
    return function (c, p, rt, L) {
      const th = L.th;
      if (!L.real) {
        D.lead(c, -2, 0, -0.35, 0, L); D.lead(c, 0.35, 0, 2, 0, L);
        const cells = kind === 'pack' ? 2 : kind === 'aa' || kind === 'coin' ? 1 : 2;
        for (let i = 0; i < cells; i++) {
          const x = (i - (cells - 1) / 2) * 0.7;
          D.line(c, [x + 0.25, -0.75, x + 0.25, 0.75], 0.09, th.ink);
          D.line(c, [x - 0.15, -0.4, x - 0.15, 0.4], 0.2, th.ink);
          if (i < cells - 1) D.line(c, [x + 0.25, 0, x + 0.55, 0], 0.08, th.ink);
        }
        D.text(c, '+', 1.1, -0.65, 0.6, th.pos, L); D.text(c, '−', -1.1, -0.65, 0.6, th.ink, L);
        return;
      }
      if (kind === 'coin') {
        D.lead(c, -2, 0, -0.9, 0, L); D.lead(c, 0.9, 0, 2, 0, L);
        D.circle(c, 0, 0, 1.05); D.fs(c, D.grad(c, -1, -1, 1, 1, ['#f2f4f6', '#a9b0b8', '#6f7780']), '#5a6169', 0.06);
        D.circle(c, 0, 0, 0.8); D.fs(c, null, 'rgba(0,0,0,.25)', 0.04);
        D.text(c, '3V', 0, 0, 0.5, '#333', L, 'center', 800);
      } else if (kind === 'b9') {
        D.lead(c, -2, 0, -1.4, 0, L); D.lead(c, 1.4, 0, 2, 0, L);
        D.rr(c, -1.5, -0.95, 3, 1.9, 0.18); D.fs(c, D.grad(c, 0, -1, 0, 1, ['#3d4450', '#1f242b']), '#111', 0.05);
        D.rr(c, -0.3, -0.95, 1.8, 1.9, 0.18); D.fs(c, D.grad(c, 0, -1, 0, 1, ['#f1b43c', '#c07a12']));
        D.text(c, '9V', -0.85, 0, 0.62, '#fff', L, 'center', 800);
        D.text(c, '+', 1.15, -0.5, 0.5, '#5a3700', L, 'center', 800);
      } else {
        const n = kind === 'pack' ? Math.min(4, (p.props.cells || 4)) : 1;
        const len = kind === 'pack' ? 3.4 : 2.6;
        D.lead(c, -2, 0, -len / 2, 0, L); D.lead(c, len / 2, 0, 2, 0, L);
        if (kind === 'pack') { D.rr(c, -len / 2 - 0.1, -1, len + 0.2, 2, 0.15); D.fs(c, '#2a2f36', '#111', 0.05); }
        const h = kind === 'pack' ? 1.5 / Math.max(1, n / 2) : 1.1;
        const rows = kind === 'pack' ? Math.min(2, n) : 1;
        for (let r = 0; r < rows; r++) {
          const y = rows > 1 ? (r - 0.5) * 0.85 : 0, hh = rows > 1 ? 0.75 : h;
          D.rr(c, -len / 2 + 0.1, y - hh / 2, len - 0.35, hh, 0.12); D.fs(c, D.grad(c, 0, y - hh / 2, 0, y + hh / 2, ['#5b6470', '#2b3038', '#14171b']));
          D.rr(c, len / 2 - 1.0, y - hh / 2, 0.75, hh, 0.12); D.fs(c, D.grad(c, 0, y - hh / 2, 0, y + hh / 2, ['#ffcf5a', '#e0a21c', '#a86f00']));
          D.rr(c, len / 2 - 0.27, y - hh * 0.22, 0.17, hh * 0.44, 0.05); D.fs(c, '#c9ced4');
        }
        const v = kind === 'pack' ? (p.props.cells || 4) * 1.5 : 1.5;
        D.text(c, fmt(v, 'V').replace(' ', ''), -0.3, 0, rows > 1 ? 0.45 : 0.5, '#fff', L, 'center', 800);
      }
      if (rt && rt.short) { D.glow(c, 0, 0, 2.2, '255,80,40', 0.45 + 0.2 * Math.sin(L.t * 12)); }
    };
  }
  function batteryModel(v, rint) {
    return function (p, n, E) {
      const src = E.V(n[1], n[0], typeof v === 'function' ? () => v(p) : v, rint);
      return {
        publish(sim, rt) {
          rt.I = src.cur(sim.x, sim);
          const vn = typeof v === 'function' ? v(p) : v;
          rt.short = Math.abs(rt.I) * rint > vn * 0.45 && Math.abs(rt.I) > 0.3;
          if (rt.short) sim.warn.add('short');
        }
      };
    };
  }
  const PINS2 = [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }];
  const BATPINS = [{ n: '−', x: -2, y: 0 }, { n: '+', x: 2, y: 0 }];

  def('cell', { name: 'AA cell 1.5 V', cat: 'power', pins: BATPINS, groundPin: 0, box: [-2, -1, 4, 2], keys: 'battery aa cell 1.5v power source',
    model: batteryModel(1.5, 0.15), draw: batteryDraw('aa'), label: () => '1.5 V' });
  def('battery9', { name: '9 V battery', cat: 'power', pins: BATPINS, groundPin: 0, box: [-2, -1, 4, 2], keys: 'battery 9v pp3 power source',
    model: batteryModel(9, 1.5), draw: batteryDraw('b9'), label: () => '9 V' });
  def('coin', { name: 'Coin cell 3 V', cat: 'power', pins: BATPINS, groundPin: 0, box: [-2, -1.1, 4, 2.2], keys: 'battery coin cell cr2032 3v',
    model: batteryModel(3, 15), draw: batteryDraw('coin'), label: () => '3 V' });
  def('batpack', { name: 'Battery pack (AA)', cat: 'power', pins: BATPINS, groundPin: 0, box: [-2, -1, 4, 2], keys: 'battery pack holder aa cells series',
    props: [range('cells', 'Cells', '× 1.5 V', 4, 1, 8)],
    model: batteryModel(p => 1.5 * (p.props.cells || 4), 0.6), draw: batteryDraw('pack'), label: p => fmt(1.5 * p.props.cells, 'V') });
  def('dcsupply', { name: 'Lab power supply', cat: 'power', pins: BATPINS, groundPin: 0, box: [-2, -2, 4, 3.2], keys: 'dc power supply bench adjustable voltage',
    props: [range('v', 'Voltage', 'V', 5, 0, 30, 0.1)],
    model: function (p, n, E) { const src = E.V(n[1], n[0], () => p.props.v, 0.05); return { publish(sim, rt) { rt.I = src.cur(sim.x, sim); if (Math.abs(rt.I) > 5) sim.warn.add('short'); } }; },
    draw(c, p, rt, L) {
      const th = L.th;
      if (!L.real) {
        D.lead(c, -2, 0, -0.8, 0, L); D.lead(c, 0.8, 0, 2, 0, L);
        D.circle(c, 0, 0, 0.8); D.fs(c, th.paper, th.ink, 0.08);
        D.text(c, '+', 0.4, 0, 0.55, th.ink, L); D.text(c, '−', -0.4, 0, 0.55, th.ink, L);
        return;
      }
      D.lead(c, -2, 0, -1.2, 0, L); D.lead(c, 1.2, 0, 2, 0, L);
      D.rr(c, -1.9, -2, 3.8, 2.6, 0.2); D.fs(c, D.grad(c, 0, -2, 0, 0.6, ['#4a5361', '#2a3039']), '#15181d', 0.05);
      D.rr(c, -1.6, -1.75, 2.2, 0.95, 0.08); D.fs(c, '#0d1a12');
      D.text(c, (p.props.v || 0).toFixed(1), -0.5, -1.27, 0.62, '#43f08a', L, 'center', 700);
      D.circle(c, 1.15, -1.25, 0.42); D.fs(c, '#c8cdd3', '#222', 0.04);
      const a = -Math.PI * 0.75 + (p.props.v / 30) * Math.PI * 1.5;
      D.line(c, [1.15, -1.25, 1.15 + Math.cos(a) * 0.32, -1.25 + Math.sin(a) * 0.32], 0.08, '#222');
      D.circle(c, -1.2, 0, 0.26); D.fs(c, '#222', '#000', 0.03); D.circle(c, 1.2, 0, 0.26); D.fs(c, '#d33', '#700', 0.03);
    }, label: p => fmt(p.props.v, 'V') });

  def('acsource', { name: 'AC source', cat: 'power', pins: PINS2, groundPin: 0, box: [-2, -1, 4, 2], keys: 'ac alternating current mains transformer sine',
    props: [range('amp', 'Peak voltage', 'V', 9, 1, 30, 0.5), range('f', 'Frequency', 'Hz', 50, 0.2, 1000, 0.1)],
    model(p, n, E) {
      const src = E.V(n[1], n[0], sim => p.props.amp * Math.sin(TAU * p.props.f * sim.t), 0.2);
      src.maxDt = () => 1 / (p.props.f * 60);
      return { publish(sim, rt) { rt.I = src.cur(sim.x, sim); rt.ph = sim.t * p.props.f; } };
    },
    draw(c, p, rt, L) {
      D.lead(c, -2, 0, -0.9, 0, L); D.lead(c, 0.9, 0, 2, 0, L);
      D.circle(c, 0, 0, 0.9); D.fs(c, L.real ? D.grad(c, 0, -1, 0, 1, ['#fff', '#dfe4ea']) : L.th.paper, L.real ? '#56606c' : L.th.ink, 0.08);
      c.beginPath();
      for (let i = 0; i <= 24; i++) { const x = -0.55 + i / 24 * 1.1, y = -Math.sin(i / 24 * TAU) * 0.35; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.lineWidth = 0.08; c.strokeStyle = L.real ? '#3a6fd8' : L.th.ink; c.stroke();
    }, label: p => fmt(p.props.amp, 'V') + ' ' + fmt(p.props.f, 'Hz') });

  def('siggen', { name: 'Signal generator', cat: 'power', pins: PINS2, groundPin: 0, box: [-2, -1.6, 4, 2.6], keys: 'function generator signal square sine triangle wave',
    props: [sel('wave', 'Wave', 'square', [['square', 'Square'], ['sine', 'Sine'], ['triangle', 'Triangle']]), range('f', 'Frequency', 'Hz', 2, 0.1, 5000, 0.1), range('amp', 'High level', 'V', 5, 0.5, 20, 0.5)],
    model(p, n, E) {
      const src = E.V(n[1], n[0], sim => {
        const ph = (sim.t * p.props.f) % 1, a = p.props.amp;
        if (p.props.wave === 'sine') return a / 2 + a / 2 * Math.sin(TAU * ph);
        if (p.props.wave === 'triangle') return a * (ph < 0.5 ? ph * 2 : 2 - ph * 2);
        return ph < 0.5 ? a : 0;
      }, 50);
      src.maxDt = () => 1 / (p.props.f * 80);
      return { publish(sim, rt) { rt.I = src.cur(sim.x, sim); } };
    },
    draw(c, p, rt, L) {
      D.lead(c, -2, 0, -1, 0, L); D.lead(c, 1, 0, 2, 0, L);
      if (L.real) { D.rr(c, -1.7, -1.6, 3.4, 2.4, 0.2); D.fs(c, D.grad(c, 0, -1.6, 0, 0.8, ['#3f6fb5', '#264a80']), '#1a2c4a', 0.05); D.rr(c, -1.4, -1.35, 2.8, 1.2, 0.08); D.fs(c, '#0d1a12'); }
      else { D.schBox(c, L, 2.4, 1.6); }
      const col = L.real ? '#43f08a' : L.th.ink, y0 = L.real ? -0.75 : 0;
      c.beginPath();
      for (let i = 0; i <= 32; i++) {
        const ph = i / 32 * 2 % 1, x = -1 + i / 32 * 2; let y;
        if (p.props.wave === 'sine') y = -Math.sin(TAU * ph) * 0.35; else if (p.props.wave === 'triangle') y = (ph < 0.5 ? 0.35 - ph * 1.4 : -0.35 + (ph - 0.5) * 1.4); else y = ph < 0.5 ? -0.35 : 0.35;
        i ? c.lineTo(x, y0 + y) : c.moveTo(x, y0 + y);
      }
      c.lineWidth = 0.07; c.strokeStyle = col; c.stroke();
    }, label: p => fmt(p.props.f, 'Hz') });

  def('solar', { name: 'Solar panel', cat: 'power', pins: BATPINS, groundPin: 0, box: [-2, -1.6, 4, 3.2], keys: 'solar cell panel photovoltaic sun light',
    props: [range('light', 'Light', '%', 80, 0, 100)],
    model(p, n, E) {
      E.I(n[0], n[1], () => 0.1 * p.props.light / 100);
      E.D(n[1], n[0], { is: 4e-10, n: 6 });
      return {};
    },
    draw(c, p, rt, L) {
      D.lead(c, -2, 0, -1.6, 0, L); D.lead(c, 1.6, 0, 2, 0, L);
      if (!L.real) { D.schBox(c, L, 2.6, 1.6); D.arrow(c, -1.6, -1.6, -0.8, -0.9, 0.06, L.th.ink); D.arrow(c, -1.0, -1.8, -0.2, -1.1, 0.06, L.th.ink); D.text(c, '+', 0.9, 0, 0.55, L.th.ink, L); return; }
      D.rr(c, -1.65, -1.5, 3.3, 3, 0.12); D.fs(c, '#c9cfd6', '#8a939d', 0.05);
      const lit = p.props.light / 100;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { D.rr(c, -1.5 + i * 1.02, -1.37 + j * 0.92, 0.96, 0.86, 0.05); D.fs(c, D.grad(c, 0, -1.4 + j, 0, -0.5 + j, [`rgb(${30 + 40 * lit},${60 + 60 * lit},${120 + 80 * lit})`, '#14254a'])); }
      D.glow(c, 1.4, -1.4, 1.3 * lit + 0.1, '255,220,120', 0.6 * lit);
    }, label: p => p.props.light + ' % light' });

  def('rail', { name: 'Supply rail (+V)', cat: 'power', pins: [{ n: '+', x: 0, y: 1 }], box: [-1, -1, 2, 2], keys: 'vcc vdd rail supply plus voltage terminal',
    props: [range('v', 'Voltage', 'V', 5, 0, 24, 0.1)],
    model(p, n, E) { const s = E.V(n[0], 0, () => p.props.v, 0.05); return pubI(s); },
    draw(c, p, rt, L) {
      D.lead(c, 0, 1, 0, -0.2, L);
      D.line(c, [-0.7, -0.2, 0.7, -0.2], 0.1, L.real ? L.th.pos : L.th.ink);
      D.text(c, fmt(p.props.v, 'V').replace(' ', ''), 0, -0.75, 0.55, L.real ? L.th.pos : L.th.ink, L, 'center', 800);
    }, label: () => '' });

  def('ground', { name: 'Ground (0 V)', cat: 'power', pins: [{ n: 'GND', x: 0, y: -1 }], box: [-1, -1, 2, 2], keys: 'ground gnd 0v earth common reference',
    draw(c, p, rt, L) {
      const col = L.real ? '#6b7480' : L.th.ink;
      D.lead(c, 0, -1, 0, 0.1, L);
      D.line(c, [-0.7, 0.1, 0.7, 0.1], 0.09, col); D.line(c, [-0.45, 0.38, 0.45, 0.38], 0.09, col); D.line(c, [-0.2, 0.66, 0.2, 0.66], 0.09, col);
    }, label: () => '' });

  /* ======================= PASSIVE ======================= */
  def('resistor', { name: 'Resistor', cat: 'passive', pins: PINS2, box: [-2, -0.6, 4, 1.2], keys: 'resistor ohm resistance r current limit',
    props: [num('r', 'Resistance', 'Ω', 1000, 0.1, 1e8, [10, 100, 220, 330, 470, 1000, 2200, 4700, 10000, 47000, 100000, 1e6])],
    model(p, n, E) { const r = E.R(n[0], n[1], () => p.props.r); return { publish(sim, rt) { rt.I = r.cur(sim.x, sim); rt.P = rt.I * rt.I * p.props.r; } }; },
    draw(c, p, rt, L) {
      if (!L.real) { D.lead(c, -2, 0, -1.2, 0, L); D.lead(c, 1.2, 0, 2, 0, L); D.zigzag(c, L); return; }
      D.axial(c, 1.15, L);
      const hot = rt && rt.P > 0.25 ? Math.min(1, (rt.P - 0.25) / 0.75) : 0;
      c.beginPath(); c.moveTo(-1.2, -0.32); c.quadraticCurveTo(-1.25, -0.48, -0.95, -0.46); c.lineTo(-0.6, -0.36); c.lineTo(0.6, -0.36); c.lineTo(0.95, -0.46); c.quadraticCurveTo(1.25, -0.48, 1.2, -0.32);
      c.lineTo(1.2, 0.32); c.quadraticCurveTo(1.25, 0.48, 0.95, 0.46); c.lineTo(0.6, 0.36); c.lineTo(-0.6, 0.36); c.lineTo(-0.95, 0.46); c.quadraticCurveTo(-1.25, 0.48, -1.2, 0.32); c.closePath();
      D.fs(c, D.grad(c, 0, -0.5, 0, 0.5, hot ? [`rgb(255,${200 - 120 * hot},${150 - 120 * hot})`, `rgb(${200 + 40 * hot},${120 - 60 * hot},60)`] : ['#f3dcb0', '#d9b679', '#b48d50']), 'rgba(80,50,20,.5)', 0.04);
      const b = bands(p.props.r), xs = [-0.78, -0.42, -0.06];
      for (let i = 0; i < 3; i++) { const col = b[i] < 0 ? (b[i] === -1 ? '#c9a227' : '#c0c0c0') : RES_COL[b[i]]; c.fillStyle = col; c.fillRect(xs[i] - 0.09, -0.36, 0.18, 0.72); }
      c.fillStyle = '#c9a227'; c.fillRect(0.62, -0.42, 0.16, 0.84);
      if (hot > 0.6) D.smoke(c, 0, -0.5, L.t);
    }, label: p => fmt(p.props.r, 'Ω') });

  function potModel(p, n, E) {
    const r1 = E.R(n[0], n[2], () => Math.max(0.5, p.props.r * p.props.pos / 100));
    const r2 = E.R(n[2], n[1], () => Math.max(0.5, p.props.r * (1 - p.props.pos / 100)));
    return { publish(sim, rt) { rt.I = r1.cur(sim.x, sim); } };
  }
  function potDraw(trim) {
    return function (c, p, rt, L) {
      const th = L.th, pos = p.props.pos / 100;
      if (!L.real) {
        D.lead(c, -2, 0, -1.2, 0, L); D.lead(c, 1.2, 0, 2, 0, L); D.zigzag(c, L);
        const x = -1.0 + 2.0 * pos;
        D.lead(c, 0, -2, 0, -1.3, L); D.line(c, [0, -1.3, x, -1.3], 0.08, th.ink); D.arrow(c, x, -1.3, x, -0.42, 0.08, th.ink);
        return;
      }
      D.lead(c, -2, 0, -1, 0, L); D.lead(c, 1, 0, 2, 0, L); D.lead(c, 0, -2, 0, -1, L);
      if (trim) { D.rr(c, -1.05, -1.05, 2.1, 2.1, 0.15); D.fs(c, D.grad(c, 0, -1, 0, 1, ['#4b84d6', '#2a5bab']), '#1d3e75', 0.05); }
      else { D.circle(c, 0, 0, 1.15); D.fs(c, D.grad(c, 0, -1, 0, 1, ['#d3d8de', '#9aa2ab']), '#5c636b', 0.05); }
      D.circle(c, 0, 0, trim ? 0.6 : 0.82); D.fs(c, trim ? '#f2f2f2' : D.grad(c, 0, -0.8, 0, 0.8, ['#3a3f46', '#15181c']), trim ? '#888' : '#000', 0.04);
      const a = -Math.PI * 1.25 + pos * Math.PI * 1.5;
      D.line(c, [0, 0, Math.cos(a) * (trim ? 0.5 : 0.7), Math.sin(a) * (trim ? 0.5 : 0.7)], trim ? 0.14 : 0.1, trim ? '#555' : '#fff');
    };
  }
  const POTPINS = [{ n: '1', x: -2, y: 0 }, { n: '3', x: 2, y: 0 }, { n: 'W', x: 0, y: -2 }];
  def('pot', { name: 'Potentiometer', cat: 'passive', pins: POTPINS, box: [-2, -2, 4, 3.2], keys: 'potentiometer pot variable resistor knob dial volume wiper',
    props: [num('r', 'Total resistance', 'Ω', 10000, 10, 1e7, [1000, 10000, 100000]), range('pos', 'Knob position', '%', 50, 0, 100)],
    model: potModel, draw: potDraw(false), label: p => fmt(p.props.r, 'Ω') + ' · ' + p.props.pos + '%', knob: 'pos' });
  def('trimmer', { name: 'Trimmer', cat: 'passive', pins: POTPINS, box: [-2, -2, 4, 3.1], keys: 'trimmer trimpot preset adjustable resistor',
    props: [num('r', 'Total resistance', 'Ω', 10000, 10, 1e7, [1000, 10000, 100000]), range('pos', 'Screw position', '%', 50, 0, 100)],
    model: potModel, draw: potDraw(true), label: p => fmt(p.props.r, 'Ω') + ' · ' + p.props.pos + '%', knob: 'pos' });

  def('ldr', { name: 'Light sensor (LDR)', cat: 'sensors', pins: PINS2, box: [-2, -1, 4, 2], keys: 'ldr light dependent resistor photoresistor photocell sensor',
    props: [range('light', 'Light', '%', 60, 0, 100)],
    model(p, n, E) { const r = E.R(n[0], n[1], () => Math.pow(10, 6 - 3.5 * p.props.light / 100)); return { publish(sim, rt) { rt.I = r.cur(sim.x, sim); rt.R = Math.pow(10, 6 - 3.5 * p.props.light / 100); } }; },
    draw(c, p, rt, L) {
      const lit = p.props.light / 100;
      if (!L.real) {
        D.lead(c, -2, 0, -1, 0, L); D.lead(c, 1, 0, 2, 0, L); D.rr(c, -1, -0.38, 2, 0.76, 0.02); D.fs(c, L.th.paper, L.th.ink, 0.08);
        D.circle(c, 0, 0, 1.25); D.fs(c, null, L.th.ink, 0.06);
        D.arrow(c, -1.9, -1.9, -0.9, -1.0, 0.06, L.th.ink); D.arrow(c, -1.2, -2.2, -0.3, -1.3, 0.06, L.th.ink); return;
      }
      D.axial(c, 0.9, L);
      D.glow(c, 0, 0, 1.8, '255,230,140', 0.55 * lit);
      D.circle(c, 0, 0, 0.95); D.fs(c, D.grad(c, 0, -1, 0, 1, ['#f4e8c4', '#c9a564']), '#8c6a2d', 0.05);
      c.save(); D.circle(c, 0, 0, 0.75); c.clip();
      c.fillStyle = '#c03a1f';
      for (let i = -3; i <= 3; i++) { c.fillRect(-0.75, i * 0.22 - 0.05, 1.5, 0.08); }
      c.restore();
    }, label: p => p.props.light + ' % light' });

  def('thermistor', { name: 'Thermistor (NTC)', cat: 'sensors', pins: PINS2, box: [-2, -0.8, 4, 1.6], keys: 'thermistor ntc temperature sensor heat',
    props: [num('r', 'Resistance at 25 °C', 'Ω', 10000, 100, 1e6, [1000, 10000, 100000]), range('temp', 'Temperature', '°C', 25, -20, 120)],
    model(p, n, E) {
      const R = () => p.props.r * Math.exp(3950 * (1 / (p.props.temp + 273.15) - 1 / 298.15));
      const r = E.R(n[0], n[1], R); return { publish(sim, rt) { rt.I = r.cur(sim.x, sim); rt.R = R(); } };
    },
    draw(c, p, rt, L) {
      if (!L.real) {
        D.lead(c, -2, 0, -1, 0, L); D.lead(c, 1, 0, 2, 0, L); D.rr(c, -1, -0.38, 2, 0.76, 0.02); D.fs(c, L.th.paper, L.th.ink, 0.08);
        D.line(c, [-1.2, 0.8, -0.8, 0.8, 0.9, -0.8], 0.06, L.th.ink); D.text(c, 't°', 1.2, -0.75, 0.5, L.th.ink, L); return;
      }
      D.axial(c, 0.6, L);
      const h = (p.props.temp + 20) / 140;
      D.glow(c, 0, 0, 1.6, '255,90,40', Math.max(0, h - 0.4));
      c.beginPath(); c.ellipse(0, 0, 0.7, 0.6, 0, 0, TAU); D.fs(c, D.grad(c, 0, -0.6, 0, 0.6, ['#2e6fd8', '#123c86']), '#0b2a60', 0.05);
      D.text(c, Math.round(p.props.temp) + '°', 0, 0, 0.42, '#fff', L, 'center', 800);
    }, label: p => p.props.temp + ' °C' });

  function capModel(polar) {
    return function (p, n, E) {
      const cap = E.C(n[0], n[1], p.props.c);
      return {
        publish(sim, rt) { rt.Vc = cap.vnow; rt.I = cap.ilast; },
        step(sim, rt) {
          cap.C = p.props.c;
          if (polar && !rt.broken) {
            if (cap.vnow < -1.5 || cap.vnow > (p.props.vmax || 25) * 1.15) { rt.stress = (rt.stress || 0) + sim.dt; if (rt.stress > 0.15) { rt.broken = true; sim.warn.add('burst'); } }
            else rt.stress = 0;
          }
          if (rt.broken) cap.C = 1e-12;
        }
      };
    };
  }
  def('capacitor', { name: 'Capacitor (ceramic)', cat: 'passive', pins: PINS2, box: [-2, -1, 4, 2], keys: 'capacitor ceramic cap farad nf pf filter',
    props: [num('c', 'Capacitance', 'F', 100e-9, 1e-12, 1, [10e-12, 100e-12, 1e-9, 10e-9, 100e-9, 1e-6])],
    model: capModel(false),
    draw(c, p, rt, L) {
      if (!L.real) { D.lead(c, -2, 0, -0.25, 0, L); D.lead(c, 0.25, 0, 2, 0, L); D.line(c, [-0.25, -0.75, -0.25, 0.75], 0.1, L.th.ink); D.line(c, [0.25, -0.75, 0.25, 0.75], 0.1, L.th.ink); return; }
      D.lead(c, -2, 0, -0.35, 0.5, L); D.lead(c, 2, 0, 0.35, 0.5, L);
      c.beginPath(); c.ellipse(0, -0.05, 0.85, 0.75, 0, 0, TAU); D.fs(c, D.grad(c, 0, -0.8, 0, 0.7, ['#f0b25a', '#c97c1c']), '#8a5210', 0.05);
      const code = capCode(p.props.c);
      D.text(c, code, 0, -0.05, 0.42, '#5a3300', L, 'center', 800);
    }, label: p => fmt(p.props.c, 'F') });
  function capCode(C) { const pf = C * 1e12; if (pf < 10) return Math.round(pf) + ''; const e = Math.max(0, Math.floor(Math.log10(pf)) - 1); const d = Math.round(pf / Math.pow(10, e)); return e > 9 ? 'big' : '' + d + e; }
  SL.capCode = capCode;

  def('elcap', { name: 'Electrolytic capacitor', cat: 'passive', pins: [{ n: '+', x: -2, y: 0 }, { n: '−', x: 2, y: 0 }], box: [-2, -1.1, 4, 2.2], keys: 'electrolytic capacitor polarised polarized big cap uf microfarad smoothing',
    props: [num('c', 'Capacitance', 'F', 100e-6, 1e-7, 10, [1e-6, 10e-6, 47e-6, 100e-6, 470e-6, 1e-3]), sel('vmax', 'Voltage rating', 25, [[6.3, '6.3 V'], [16, '16 V'], [25, '25 V'], [50, '50 V']])],
    model: capModel(true),
    draw(c, p, rt, L) {
      if (!L.real) {
        D.lead(c, -2, 0, -0.25, 0, L); D.lead(c, 0.3, 0, 2, 0, L);
        D.line(c, [-0.25, -0.75, -0.25, 0.75], 0.1, L.th.ink);
        c.beginPath(); c.moveTo(0.55, -0.75); c.quadraticCurveTo(0.2, 0, 0.55, 0.75); c.lineWidth = 0.1; c.strokeStyle = L.th.ink; c.stroke();
        D.text(c, '+', -0.75, -0.6, 0.55, L.th.ink, L); return;
      }
      D.axial(c, 1.3, L);
      D.rr(c, -1.35, -0.95, 2.7, 1.9, 0.3); D.fs(c, rt && rt.broken ? '#555' : D.grad(c, 0, -1, 0, 1, ['#3a7bd5', '#1f4f99', '#173b73']), '#0d2a55', 0.05);
      c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(0.75, -0.95, 0.35, 1.9);
      D.text(c, '−', 0.93, -0.45, 0.4, '#1f4f99', L, 'center', 900); D.text(c, '−', 0.93, 0.35, 0.4, '#1f4f99', L, 'center', 900);
      D.text(c, fmt(p.props.c, 'F').replace(' ', ''), -0.3, 0, 0.42, '#fff', L, 'center', 700);
      if (rt && rt.Vc !== undefined && Math.abs(rt.Vc) > 0.05) {
        const f = Math.max(0, Math.min(1, Math.abs(rt.Vc) / 12));
        c.fillStyle = 'rgba(255,214,92,.9)'; c.fillRect(-1.15, 0.7, 1.75 * f, 0.12);
      }
      if (rt && rt.broken) D.broken(c, 0, 0, L);
    }, label: p => fmt(p.props.c, 'F') });

  def('inductor', { name: 'Inductor (coil)', cat: 'passive', pins: PINS2, box: [-2, -1, 4, 2], keys: 'inductor coil choke henry magnetic',
    props: [num('l', 'Inductance', 'H', 0.1, 1e-6, 100, [1e-3, 10e-3, 0.1, 1]), num('rs', 'Wire resistance', 'Ω', 2, 0.01, 1000, [0.1, 1, 10])],
    model(p, n, E) { const m = E.node(); const l = E.L(n[0], m, p.props.l); E.R(m, n[1], () => p.props.rs); return { publish(sim, rt) { rt.I = l.i0; } }; },
    draw(c, p, rt, L) {
      if (!L.real) {
        D.lead(c, -2, 0, -1.2, 0, L); D.lead(c, 1.2, 0, 2, 0, L);
        c.beginPath(); for (let i = 0; i < 4; i++) c.arc(-0.9 + i * 0.6, 0, 0.3, Math.PI, 0); c.lineWidth = 0.08; c.strokeStyle = L.th.ink; c.stroke(); return;
      }
      D.axial(c, 1.2, L);
      D.rr(c, -1.2, -0.7, 2.4, 1.4, 0.2); D.fs(c, '#3a3f46');
      for (let i = 0; i < 9; i++) { const x = -1.05 + i * 0.26; D.rr(c, x, -0.78, 0.2, 1.56, 0.08); D.fs(c, D.grad(c, x, 0, x + 0.2, 0, ['#e7a35a', '#b8661e', '#e7a35a'])); }
    }, label: p => fmt(p.props.l, 'H') });

  def('fuse', { name: 'Fuse', cat: 'passive', pins: PINS2, box: [-2, -0.6, 4, 1.2], keys: 'fuse protection overcurrent safety',
    props: [num('rating', 'Rating', 'A', 0.5, 0.01, 30, [0.1, 0.25, 0.5, 1, 2, 5])],
    model(p, n, E, rt) {
      const r = E.R(n[0], n[1], () => rt.broken ? 1e9 : 0.05);
      return { publish(sim, rt) { rt.I = r.cur(sim.x, sim); }, step(sim, rt) { const i = Math.abs(r.cur(sim.x, sim)); if (!rt.broken && i > p.props.rating) { rt.heat = (rt.heat || 0) + sim.dt * (i / p.props.rating); if (rt.heat > 0.05) { rt.broken = true; sim.warn.add('fuse'); } } else rt.heat = Math.max(0, (rt.heat || 0) - sim.dt); } };
    },
    draw(c, p, rt, L) {
      const bad = rt && rt.broken;
      if (!L.real) { D.axial(c, 1, L); D.rr(c, -1, -0.35, 2, 0.7, 0.02); D.fs(c, L.th.paper, L.th.ink, 0.08); D.line(c, bad ? [-1, 0, -0.2, 0.15] : [-1, 0, 1, 0], 0.06, L.th.ink); if (bad) D.line(c, [0.2, -0.15, 1, 0], 0.06, L.th.ink); return; }
      D.axial(c, 1.3, L);
      D.rr(c, -1.3, -0.42, 0.45, 0.84, 0.06); D.fs(c, '#c8cdd3', '#777', 0.04); D.rr(c, 0.85, -0.42, 0.45, 0.84, 0.06); D.fs(c, '#c8cdd3', '#777', 0.04);
      D.rr(c, -0.85, -0.36, 1.7, 0.72, 0.06); D.fs(c, 'rgba(210,235,255,.55)', 'rgba(120,140,160,.6)', 0.04);
      if (bad) { D.line(c, [-0.85, 0, -0.2, 0.1], 0.05, '#555'); D.line(c, [0.2, -0.1, 0.85, 0], 0.05, '#555'); D.circle(c, 0, 0, 0.18); D.fs(c, 'rgba(40,40,40,.6)'); }
      else D.line(c, [-0.85, 0, 0.85, 0], 0.05, '#777');
    }, label: p => fmt(p.props.rating, 'A') });

  /* ======================= SWITCHES ======================= */
  function swModel(onFn) { return function (p, n, E) { const s = E.SW(n[0], n[1], () => onFn(p)); return pubI(s); }; }
  def('switch', { name: 'Toggle switch', cat: 'switches', pins: PINS2, box: [-2, -1.2, 4, 2], keys: 'switch toggle spst on off slide',
    props: [bool('on', 'On', false)], tap: p => { p.props.on = !p.props.on; return true; },
    model: swModel(p => p.props.on),
    draw(c, p, rt, L) {
      const on = p.props.on;
      if (!L.real) {
        D.lead(c, -2, 0, -0.8, 0, L); D.lead(c, 0.8, 0, 2, 0, L);
        D.circle(c, -0.8, 0, 0.12); D.fs(c, L.th.ink); D.circle(c, 0.8, 0, 0.12); D.fs(c, L.th.ink);
        D.line(c, on ? [-0.8, 0, 0.8, -0.05] : [-0.8, 0, 0.65, -0.75], 0.08, L.th.ink); return;
      }
      D.axial(c, 1.2, L);
      D.rr(c, -1.25, -0.7, 2.5, 1.4, 0.2); D.fs(c, D.grad(c, 0, -0.7, 0, 0.7, ['#3a3f46', '#1c1f24']), '#000', 0.04);
      D.rr(c, -0.9, -0.35, 1.8, 0.7, 0.35); D.fs(c, on ? '#1f9d55' : '#555c66');
      D.circle(c, on ? 0.5 : -0.5, 0, 0.42); D.fs(c, D.grad(c, 0, -0.4, 0, 0.4, ['#ffffff', '#c9ced4']), '#777', 0.04);
      D.text(c, on ? 'ON' : 'OFF', 0, -1.0, 0.42, on ? '#1f9d55' : L.th.muted, L, 'center', 800);
    }, label: p => p.props.on ? 'on' : 'off' });

  function buttonDraw(nc) {
    return function (c, p, rt, L) {
      const pr = p.props.pressed;
      if (!L.real) {
        D.lead(c, -2, 0, -0.8, 0, L); D.lead(c, 0.8, 0, 2, 0, L);
        D.circle(c, -0.8, 0, 0.12); D.fs(c, L.th.ink); D.circle(c, 0.8, 0, 0.12); D.fs(c, L.th.ink);
        const y = nc ? (pr ? -0.75 : 0.15) : (pr ? -0.15 : -0.7);
        D.line(c, [-1, y, 1, y], 0.08, L.th.ink); D.line(c, [0, y, 0, y - 0.6], 0.08, L.th.ink); D.line(c, [-0.35, y - 0.6, 0.35, y - 0.6], 0.08, L.th.ink); return;
      }
      D.axial(c, 1.0, L);
      D.rr(c, -1.05, -1.05, 2.1, 2.1, 0.12); D.fs(c, D.grad(c, 0, -1, 0, 1, ['#4b525c', '#23272d']), '#000', 0.04);
      D.circle(c, 0, 0, pr ? 0.6 : 0.68); D.fs(c, D.grad(c, 0, -0.7, 0, 0.7, nc ? (pr ? ['#a3271f', '#7c1a14'] : ['#ff5a4f', '#c3342b']) : (pr ? ['#1d6b3b', '#155230'] : ['#41c97a', '#1f9d55'])), '#000', 0.04);
      if (!pr) { D.circle(c, -0.18, -0.2, 0.18); D.fs(c, 'rgba(255,255,255,.35)'); }
    };
  }
  const press = { down: p => { p.props.pressed = true; return true; }, up: p => { p.props.pressed = false; return true; } };
  def('button', { name: 'Push button', cat: 'switches', pins: PINS2, box: [-2, -1.1, 4, 2.2], keys: 'push button tactile momentary press key',
    props: [], hold: press, model: swModel(p => !!p.props.pressed), draw: buttonDraw(false), label: () => '' });
  def('buttonnc', { name: 'Push button (NC)', cat: 'switches', pins: PINS2, box: [-2, -1.1, 4, 2.2], keys: 'push button normally closed nc break',
    props: [], hold: press, model: swModel(p => !p.props.pressed), draw: buttonDraw(true), label: () => '' });

  def('spdt', { name: 'Two-way switch (SPDT)', cat: 'switches', pins: [{ n: 'COM', x: -2, y: 0 }, { n: 'A', x: 2, y: -1 }, { n: 'B', x: 2, y: 1 }], box: [-2, -1.6, 4, 3], keys: 'spdt changeover two way switch slide selector',
    props: [sel('pos', 'Position', 'A', [['A', 'A'], ['B', 'B']])], tap: p => { p.props.pos = p.props.pos === 'A' ? 'B' : 'A'; return true; },
    model(p, n, E) { E.SW(n[0], n[1], () => p.props.pos === 'A'); E.SW(n[0], n[2], () => p.props.pos === 'B'); return {}; },
    draw(c, p, rt, L) {
      const a = p.props.pos === 'A';
      if (!L.real) {
        D.lead(c, -2, 0, -0.8, 0, L); D.lead(c, 0.8, -1, 2, -1, L); D.lead(c, 0.8, 1, 2, 1, L);
        for (const [x, y] of [[-0.8, 0], [0.8, -1], [0.8, 1]]) { D.circle(c, x, y, 0.12); D.fs(c, L.th.ink); }
        D.line(c, [-0.8, 0, 0.75, a ? -0.9 : 0.9], 0.08, L.th.ink); return;
      }
      D.lead(c, -2, 0, -1.2, 0, L); D.lead(c, 1.2, -1, 2, -1, L); D.lead(c, 1.2, 1, 2, 1, L);
      D.rr(c, -1.25, -1.4, 2.5, 2.8, 0.2); D.fs(c, D.grad(c, 0, -1.4, 0, 1.4, ['#3a3f46', '#1c1f24']), '#000', 0.04);
      D.rr(c, -0.4, -1.1, 0.8, 2.2, 0.3); D.fs(c, '#555c66');
      D.rr(c, -0.38, a ? -1.05 : 0.05, 0.76, 1.0, 0.25); D.fs(c, D.grad(c, 0, -0.5, 0, 0.5, ['#ffffff', '#c9ced4']), '#777', 0.04);
      D.text(c, 'A', 0.85, -1.0, 0.4, '#bbb', L); D.text(c, 'B', 0.85, 1.0, 0.4, '#bbb', L);
    }, label: p => 'to ' + p.props.pos });

  def('reed', { name: 'Reed switch', cat: 'sensors', pins: PINS2, box: [-2, -1.4, 4, 2.4], keys: 'reed switch magnet magnetic door sensor',
    props: [bool('magnet', 'Magnet nearby', false)], tap: p => { p.props.magnet = !p.props.magnet; return true; },
    model: swModel(p => p.props.magnet),
    draw(c, p, rt, L) {
      const m = p.props.magnet;
      if (!L.real) {
        D.lead(c, -2, 0, -0.7, 0, L); D.lead(c, 0.7, 0, 2, 0, L);
        D.rr(c, -1.2, -0.55, 2.4, 1.1, 0.5); D.fs(c, null, L.th.ink, 0.06);
        D.line(c, [-0.7, 0, 0.6, m ? 0 : -0.35], 0.08, L.th.ink); if (m) D.text(c, 'N S', 0, -1.0, 0.45, L.th.ink, L); return;
      }
      D.axial(c, 1.5, L);
      D.rr(c, -1.5, -0.38, 3, 0.76, 0.38); D.fs(c, 'rgba(200,230,255,.45)', 'rgba(120,150,180,.7)', 0.04);
      D.line(c, [-1.5, 0, 0.15, m ? 0 : -0.12], 0.08, '#8a8f96'); D.line(c, [1.5, 0, -0.15, m ? 0 : 0.12], 0.08, '#8a8f96');
      if (m) { D.rr(c, -1.2, -1.35, 1.2, 0.6, 0.06); D.fs(c, '#d33a2c'); D.rr(c, 0, -1.35, 1.2, 0.6, 0.06); D.fs(c, '#3a6fd8'); D.text(c, 'N', -0.6, -1.05, 0.38, '#fff', L, 'center', 800); D.text(c, 'S', 0.6, -1.05, 0.38, '#fff', L, 'center', 800); }
    }, label: p => p.props.magnet ? 'magnet near' : 'no magnet' });

  def('touch', { name: 'Touch pad', cat: 'sensors', pins: PINS2, box: [-2, -1.2, 4, 2.4], keys: 'touch pad sensor finger skin capacitive',
    props: [], hold: press,
    model(p, n, E) { const s = E.R(n[0], n[1], () => p.props.pressed ? 1e6 : 1e12); return pubI(s); },
    draw(c, p, rt, L) {
      const t = p.props.pressed;
      D.axial(c, 1.1, L);
      if (!L.real) { D.rr(c, -1.1, -0.8, 2.2, 1.6, 0.1); D.fs(c, L.th.paper, L.th.ink, 0.08); D.line(c, [-0.7, 0, 0.7, 0], 0.06, L.th.ink); D.text(c, 'touch', 0, -1.05, 0.38, L.th.ink, L); return; }
      D.rr(c, -1.15, -1.15, 2.3, 2.3, 0.15); D.fs(c, '#1d7a46', '#0d4426', 0.05);
      for (let i = 0; i < 4; i++) { D.rr(c, -0.95, -0.95 + i * 0.5, 1.9, 0.3, 0.1); D.fs(c, i % 2 ? '#d7c06a' : '#e8d27a'); }
      if (t) { c.beginPath(); c.ellipse(0.1, 0.1, 0.75, 0.95, 0.3, 0, TAU); D.fs(c, 'rgba(230,170,140,.85)', 'rgba(160,100,80,.9)', 0.04); }
    }, label: p => p.props.pressed ? 'touched' : '' });

  def('relay', { name: 'Relay', cat: 'switches', pins: [{ n: 'coil+', x: -3, y: -2 }, { n: 'coil−', x: -3, y: 2 }, { n: 'COM', x: 3, y: 0 }, { n: 'NO', x: 3, y: -2 }, { n: 'NC', x: 3, y: 2 }], box: [-3, -2.4, 6, 4.8], keys: 'relay electromagnet coil switch contact',
    props: [num('rc', 'Coil resistance', 'Ω', 120, 10, 10000, [70, 120, 400])],
    model(p, n, E, rt) {
      const m = E.node();
      const coil = E.L(n[0], m, 0.05); E.R(m, n[1], () => p.props.rc);
      rt.on = false;
      E.SW(n[2], n[3], () => rt.on); E.SW(n[2], n[4], () => !rt.on);
      E.digital({ update() { const i = Math.abs(coil.i0); const was = rt.on; if (i > 0.025) rt.on = true; else if (i < 0.01) rt.on = false; return was !== rt.on; } });
      return { publish(sim, rt) { rt.I = coil.i0; } };
    },
    draw(c, p, rt, L) {
      const on = rt && rt.on;
      if (!L.real) {
        D.lead(c, -3, -2, -1.6, -2, L); D.lead(c, -3, 2, -1.6, 2, L); D.line(c, [-1.6, -2, -1.6, -1.1], 0.08, L.th.ink); D.line(c, [-1.6, 2, -1.6, 1.1], 0.08, L.th.ink);
        D.rr(c, -2.1, -1.1, 1, 2.2, 0.02); D.fs(c, L.th.paper, L.th.ink, 0.08); D.line(c, [-2.1, 1.1, -1.1, -1.1], 0.06, L.th.ink);
        D.lead(c, 3, 0, 1.0, 0, L); D.lead(c, 3, -2, 1.6, -2, L); D.lead(c, 3, 2, 1.6, 2, L);
        D.line(c, [1.6, -2, 1.6, -1.2], 0.08, L.th.ink); D.line(c, [1.6, 2, 1.6, 1.2], 0.08, L.th.ink);
        D.line(c, [1.0, 0, 1.6, on ? -1.15 : 1.15], 0.08, L.th.ink);
        c.setLineDash([0.2, 0.15]); D.line(c, [-1.1, 0, 1.3, on ? -0.6 : 0.6], 0.05, L.th.ink); c.setLineDash([]);
        return;
      }
      D.lead(c, -3, -2, -2.2, -2, L); D.lead(c, -3, 2, -2.2, 2, L); D.lead(c, 3, 0, 2.2, 0, L); D.lead(c, 3, -2, 2.2, -2, L); D.lead(c, 3, 2, 2.2, 2, L);
      D.rr(c, -2.3, -2.3, 4.6, 4.6, 0.25); D.fs(c, D.grad(c, 0, -2.3, 0, 2.3, ['#4a84d0', '#2a5ea8']), '#1a3e75', 0.06);
      D.rr(c, -1.9, -1.0, 1.6, 2.0, 0.2); D.fs(c, '#b8661e');
      for (let i = 0; i < 6; i++) D.line(c, [-1.9, -0.8 + i * 0.32, -0.3, -0.8 + i * 0.32], 0.05, '#e7a35a');
      D.line(c, [0.4, 1.4, 1.9, on ? -1.6 : 1.6], 0.14, '#d9dde2');
      D.circle(c, 1.9, -1.6, 0.15); D.fs(c, on ? '#ffd36e' : '#999'); D.circle(c, 1.9, 1.6, 0.15); D.fs(c, !on ? '#ffd36e' : '#999');
      D.text(c, on ? 'ON' : 'OFF', 0.8, 0, 0.45, '#fff', L, 'center', 800);
    }, label: () => '' });

  SL.PartsDraw = D;
})();
