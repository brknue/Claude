/* DIYLab — part definitions: pins, properties, electrical models and behaviour.
 * Geometry is in grid units (1 = 20 px), origin at the part centre, before rotation.
 */
(function () {
  'use strict';
  var DL = window.DL = window.DL || {};

  /* ---------- number formatting / parsing ---------- */
  var PRE = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  function fmt(v, unit, digits) {
    if (!isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a < 1e-12) return '0 ' + (unit || '');
    for (var i = 0; i < PRE.length; i++) if (a >= PRE[i][0] * 0.9995) {
      var s = v / PRE[i][0], d = digits === undefined ? (Math.abs(s) >= 100 ? 0 : Math.abs(s) >= 10 ? 1 : 2) : digits;
      var txt = s.toFixed(d);
      if (txt.indexOf('.') >= 0) txt = txt.replace(/0+$/, '').replace(/\.$/, '');
      return txt + ' ' + PRE[i][1] + (unit || '');
    }
    return v.toExponential(1) + ' ' + (unit || '');
  }
  function parseNum(str) {
    if (typeof str === 'number') return str;
    str = String(str).trim().replace(',', '.').replace(/\s+/g, '').replace(/[ΩVAFHWsz%°C]+$/i, '').replace(/^u/, 'µ');
    var m = /^(-?[0-9]*\.?[0-9]+(?:e-?[0-9]+)?)([GMkKmuµnp]?)$/.exec(str);
    if (!m) return NaN;
    var mult = { G: 1e9, M: 1e6, k: 1e3, K: 1e3, m: 1e-3, u: 1e-6, 'µ': 1e-6, n: 1e-9, p: 1e-12, '': 1 }[m[2]];
    return parseFloat(m[1]) * mult;
  }
  DL.fmt = fmt; DL.parseNum = parseNum;

  var LED_COLORS = {
    red: { vf: 1.85, rgb: [255, 40, 40] }, orange: { vf: 1.95, rgb: [255, 140, 20] }, yellow: { vf: 2.05, rgb: [255, 225, 30] },
    green: { vf: 2.2, rgb: [40, 230, 70] }, blue: { vf: 3.0, rgb: [50, 110, 255] }, white: { vf: 3.05, rgb: [255, 255, 255] }, uv: { vf: 3.3, rgb: [170, 80, 255] }
  };
  DL.LED_COLORS = LED_COLORS;
  function ledModel(vf) { var n = 2; return { is: 0.01 * Math.exp(-vf / (n * DL.VT)), n: n }; }

  function pin(x, y, n) { return { x: x, y: y, n: n }; }
  var two = function (a, b) { return [pin(-2, 0, a || '1'), pin(2, 0, b || '2')]; };

  var defs = {};
  function def(type, o) { o.type = type; defs[type] = o; return o; }

  /* ================= power ================= */
  function batteryBuild(b, p, st) { st.vs = b.src(b.pin(0), b.pin(1), +p.props.V, p.props.Rint !== undefined ? +p.props.Rint : st._rint); }
  function batteryPost(ctx, p, st) { st.i = st.vs.cur(ctx.sim); st.short = Math.abs(st.i) > 3; }
  def('battery', {
    cat: 'power', w: 4, h: 2, pins: two('+', '−'), ground: 1, props: { V: 9 }, spec: [{ k: 'V', t: 'num', u: 'V', min: 0, max: 1000 }],
    build: function (b, p, st) { st._rint = 1; batteryBuild(b, p, st); }, post: batteryPost,
    label: function (p) { return fmt(+p.props.V, 'V'); },
    read: function (s, p, st) { return [['V', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')], ['I', fmt(st.i || 0, 'A')], ['P', fmt((st.i || 0) * (s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1)), 'W')]]; },
    name: { en: '9 V battery', de: '9-V-Batterie' }, kw: 'battery cell power source dc block'
  });
  def('cell', {
    cat: 'power', w: 4, h: 2, pins: two('+', '−'), ground: 1, props: { V: 1.5 }, spec: [{ k: 'V', t: 'num', u: 'V', min: 0, max: 100 }],
    build: function (b, p, st) { st._rint = 0.15; batteryBuild(b, p, st); }, post: batteryPost,
    label: function (p) { return fmt(+p.props.V, 'V'); }, read: defs.battery.read,
    name: { en: 'AA cell', de: 'AA-Zelle' }, kw: 'battery cell aa mignon 1.5v'
  });
  def('coincell', {
    cat: 'power', w: 4, h: 2, pins: two('+', '−'), ground: 1, props: { V: 3 }, spec: [{ k: 'V', t: 'num', u: 'V', min: 0, max: 100 }],
    build: function (b, p, st) { st._rint = 15; batteryBuild(b, p, st); }, post: batteryPost,
    label: function (p) { return fmt(+p.props.V, 'V'); }, read: defs.battery.read,
    name: { en: 'Coin cell', de: 'Knopfzelle' }, kw: 'battery cr2032 coin button cell 3v'
  });
  def('psu', {
    cat: 'power', w: 6, h: 4, pins: [pin(-1, 2, '+'), pin(1, 2, '−')], ground: 1, props: { V: 5 },
    spec: [{ k: 'V', t: 'range', u: 'V', min: 0, max: 30, step: 0.1 }],
    build: function (b, p, st) { st._rint = 0.02; batteryBuild(b, p, st); }, post: batteryPost,
    label: function (p) { return fmt(+p.props.V, 'V'); }, read: defs.battery.read,
    name: { en: 'Bench power supply', de: 'Labornetzteil' }, kw: 'power supply psu lab adjustable voltage'
  });
  def('acsrc', {
    cat: 'power', w: 4, h: 2, pins: two('~', '~'), ground: 1, props: { V: 5, f: 1 }, dynamic: true,
    spec: [{ k: 'V', t: 'num', u: 'V', min: 0, max: 1000, lbl: 'peak' }, { k: 'f', t: 'num', u: 'Hz', min: 0.01, max: 500 }],
    build: function (b, p, st) { st.vs = b.src(b.pin(0), b.pin(1), 0, 0.5); },
    step: function (ctx, p, st) { st.vs.v = +p.props.V * Math.sin(2 * Math.PI * +p.props.f * ctx.t); },
    post: batteryPost, label: function (p) { return fmt(+p.props.V, 'V') + ' ' + fmt(+p.props.f, 'Hz'); }, read: defs.battery.read,
    name: { en: 'AC source', de: 'Wechselspannungsquelle' }, kw: 'ac alternating sine wave mains generator'
  });
  def('siggen', {
    cat: 'power', w: 4, h: 2, pins: two('+', '−'), ground: 1, props: { V: 5, f: 1, duty: 50 }, dynamic: true,
    spec: [{ k: 'V', t: 'num', u: 'V', min: 0, max: 100 }, { k: 'f', t: 'num', u: 'Hz', min: 0.01, max: 500 }, { k: 'duty', t: 'range', u: '%', min: 1, max: 99, step: 1 }],
    build: function (b, p, st) { st.vs = b.src(b.pin(0), b.pin(1), 0, 0.5); },
    step: function (ctx, p, st) { var ph = (ctx.t * +p.props.f) % 1; st.vs.v = ph < +p.props.duty / 100 ? +p.props.V : 0; },
    post: batteryPost, label: function (p) { return fmt(+p.props.f, 'Hz'); }, read: defs.battery.read,
    name: { en: 'Square-wave generator', de: 'Rechteckgenerator' }, kw: 'signal generator square pulse clock function'
  });
  def('solar', {
    cat: 'power', w: 6, h: 4, pins: [pin(-1, 2, '+'), pin(1, 2, '−')], ground: 1, props: { light: 80, V: 6 },
    spec: [{ k: 'light', t: 'range', u: '%', min: 0, max: 100, step: 1 }, { k: 'V', t: 'num', u: 'V', min: 0.5, max: 50, lbl: 'Voc' }],
    build: function (b, p, st) {
      var l = +p.props.light / 100, voc = +p.props.V * (l > 0 ? 0.8 + 0.2 * l : 0), isc = 0.25 * l + 1e-6;
      st.vs = b.src(b.pin(0), b.pin(1), voc, Math.max(voc / isc, 0.5));
    },
    post: batteryPost, label: function (p) { return p.props.light + '%'; }, read: defs.battery.read, live: ['light'],
    name: { en: 'Solar panel', de: 'Solarmodul' }, kw: 'solar cell photovoltaic sun light panel'
  });
  def('ground', {
    cat: 'power', w: 2, h: 2, pins: [pin(0, -1, 'GND')], ground: 0, isGround: true, props: {},
    name: { en: 'Ground', de: 'Masse' }, kw: 'ground gnd 0v earth reference'
  });
  def('rail', {
    cat: 'power', w: 2, h: 2, pins: [pin(0, 1, '+')], props: { V: 5 }, spec: [{ k: 'V', t: 'num', u: 'V', min: -1000, max: 1000 }],
    build: function (b, p, st) { st.vs = b.src(b.pin(0), b.gnd(), +p.props.V, 0.05); }, post: batteryPost,
    label: function (p) { return (+p.props.V >= 0 ? '+' : '') + fmt(+p.props.V, 'V'); },
    name: { en: 'Supply rail', de: 'Versorgungsanschluss' }, kw: 'vcc vdd rail supply +5v power label'
  });

  /* ================= passive ================= */
  def('resistor', {
    cat: 'passive', w: 4, h: 1, pins: two(), props: { R: 1000, P: 0.25 },
    spec: [{ k: 'R', t: 'num', u: 'Ω', min: 0.01, max: 1e9 }, { k: 'P', t: 'sel', u: 'W', opts: [0.125, 0.25, 0.5, 1, 2, 5] }],
    build: function (b, p, st) { st.r = b.R(b.pin(0), b.pin(1), +p.props.R); },
    post: function (ctx, p, st) { var i = st.r.cur(ctx.sim); st.i = i; st.pw = i * i * st.r.r; st.hot = st.pw / +p.props.P; },
    label: function (p) { return fmt(+p.props.R, 'Ω'); },
    read: function (s, p, st) { return [['V', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')], ['I', fmt(st.i || 0, 'A')], ['P', fmt(st.pw || 0, 'W')]]; },
    name: { en: 'Resistor', de: 'Widerstand' }, kw: 'resistor ohm r resistance'
  });
  def('pot', {
    cat: 'passive', w: 4, h: 3, pins: [pin(-2, 0, 'A'), pin(2, 0, 'B'), pin(0, 2, 'W')], props: { R: 10000, pos: 50 },
    spec: [{ k: 'R', t: 'num', u: 'Ω', min: 1, max: 1e8 }, { k: 'pos', t: 'range', u: '%', min: 0, max: 100, step: 1 }], live: ['pos'],
    build: function (b, p, st) {
      var R = +p.props.R, x = +p.props.pos / 100;
      st.r1 = b.R(b.pin(0), b.pin(2), Math.max(R * x, 0.5)); st.r2 = b.R(b.pin(2), b.pin(1), Math.max(R * (1 - x), 0.5));
    },
    label: function (p) { return fmt(+p.props.R, 'Ω'); },
    read: function (s, p) { return [['W', fmt(s.pinVolt(p.id, 2), 'V')], ['pos', p.props.pos + ' %']]; },
    name: { en: 'Potentiometer', de: 'Potentiometer' }, kw: 'potentiometer pot variable resistor knob trimmer rheostat'
  });
  function ldrR(p) { var l = +p.props.light / 100; return 1e6 * Math.pow(500 / 1e6, l); }
  def('ldr', {
    cat: 'passive', w: 4, h: 2, pins: two(), props: { light: 50 }, spec: [{ k: 'light', t: 'range', u: '%', min: 0, max: 100, step: 1 }], live: ['light'],
    build: function (b, p, st) { st.r = b.R(b.pin(0), b.pin(1), ldrR(p)); },
    label: function (p) { return fmt(ldrR(p), 'Ω'); },
    read: function (s, p) { return [['R', fmt(ldrR(p), 'Ω')], ['V', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')]]; },
    name: { en: 'Light sensor (LDR)', de: 'Fotowiderstand (LDR)' }, kw: 'ldr light dependent resistor photoresistor photocell sensor'
  });
  function ntcR(p) { var T = +p.props.T + 273.15; return +p.props.R25 * Math.exp(3950 * (1 / T - 1 / 298.15)); }
  def('ntc', {
    cat: 'passive', w: 4, h: 2, pins: two(), props: { T: 25, R25: 10000 },
    spec: [{ k: 'T', t: 'range', u: '°C', min: -20, max: 120, step: 1 }, { k: 'R25', t: 'num', u: 'Ω', min: 10, max: 1e7 }], live: ['T'],
    build: function (b, p, st) { st.r = b.R(b.pin(0), b.pin(1), ntcR(p)); },
    label: function (p) { return p.props.T + ' °C'; },
    read: function (s, p) { return [['R', fmt(ntcR(p), 'Ω')], ['T', p.props.T + ' °C']]; },
    name: { en: 'Thermistor (NTC)', de: 'Heißleiter (NTC)' }, kw: 'thermistor ntc temperature sensor resistor'
  });
  function capRead(s, p, st) { return [['V', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')], ['I', fmt(st.c ? st.c.ic : 0, 'A')], ['Q', fmt((s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1)) * +p.props.C, 'C')]]; }
  def('cap', {
    cat: 'passive', w: 4, h: 2, pins: two(), props: { C: 1e-7 }, spec: [{ k: 'C', t: 'num', u: 'F', min: 1e-12, max: 10 }], dynamic: true,
    build: function (b, p, st) { st.c = b.C(b.pin(0), b.pin(1), +p.props.C); },
    label: function (p) { return fmt(+p.props.C, 'F'); }, read: capRead,
    name: { en: 'Capacitor', de: 'Kondensator' }, kw: 'capacitor ceramic cap c farad'
  });
  def('ecap', {
    cat: 'passive', w: 4, h: 2, pins: two('+', '−'), props: { C: 1e-4 }, spec: [{ k: 'C', t: 'num', u: 'F', min: 1e-9, max: 10 }], dynamic: true,
    build: function (b, p, st) { st.c = b.C(b.pin(0), b.pin(1), +p.props.C); },
    post: function (ctx, p, st) { st.rev = ctx.v(0) - ctx.v(1) < -1; },
    label: function (p) { return fmt(+p.props.C, 'F'); }, read: capRead,
    name: { en: 'Electrolytic capacitor', de: 'Elektrolytkondensator' }, kw: 'electrolytic capacitor elko polarized cap'
  });
  def('inductor', {
    cat: 'passive', w: 4, h: 2, pins: two(), props: { L: 0.01 }, spec: [{ k: 'L', t: 'num', u: 'H', min: 1e-9, max: 100 }], dynamic: true,
    build: function (b, p, st) { var m = b.internal(); st.l = b.L(b.pin(0), m, +p.props.L); b.R(m, b.pin(1), 0.2); },
    label: function (p) { return fmt(+p.props.L, 'H'); },
    read: function (s, p, st) { return [['I', fmt(st.l ? st.l.ip : 0, 'A')], ['V', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')]]; },
    name: { en: 'Inductor (coil)', de: 'Spule (Induktivität)' }, kw: 'inductor coil choke henry l'
  });
  def('fuse', {
    cat: 'passive', w: 4, h: 2, pins: two(), props: { I: 0.5 }, spec: [{ k: 'I', t: 'num', u: 'A', min: 0.001, max: 100 }], dynamic: true,
    build: function (b, p, st) { st.r = b.R(b.pin(0), b.pin(1), st.blown ? 1e9 : 0.05); },
    post: function (ctx, p, st) {
      var i = Math.abs(st.r.cur(ctx.sim)); st.i = i;
      st.heat = Math.max(0, (st.heat || 0) + (i > +p.props.I ? (i / +p.props.I) * ctx.dt : -ctx.dt));
      if (!st.blown && st.heat > 0.05) { st.blown = true; st.r.set(1e9); st.event = 'blown'; }
    },
    label: function (p) { return fmt(+p.props.I, 'A'); }, repair: true,
    read: function (s, p, st) { return [['I', fmt(st.i || 0, 'A')]]; },
    name: { en: 'Fuse', de: 'Sicherung' }, kw: 'fuse protection overcurrent'
  });
  def('node', {
    cat: 'passive', w: 1, h: 1, pins: [pin(0, 0, '')], props: {},
    name: { en: 'Junction', de: 'Knotenpunkt' }, kw: 'junction node dot split connection point'
  });

  /* ================= semiconductors ================= */
  def('diode', {
    cat: 'semi', w: 4, h: 1, pins: two('A', 'K'), props: { model: '1N4148' }, spec: [{ k: 'model', t: 'sel', opts: ['1N4148', '1N4007', 'Schottky'] }],
    build: function (b, p, st) {
      var m = b.internal(), o = p.props.model === 'Schottky' ? { is: 2e-6, n: 1.05 } : p.props.model === '1N4007' ? { is: 3e-9, n: 1.9 } : { is: 1e-9, n: 1.8 };
      st.d = b.D(b.pin(0), m, o); b.R(m, b.pin(1), 0.3);
    },
    label: function (p) { return p.props.model; },
    read: function (s, p, st) { return [['Vd', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')], ['I', fmt(st.d ? st.d.i : 0, 'A')]]; },
    name: { en: 'Diode', de: 'Diode' }, kw: 'diode rectifier 1n4148 1n4007 schottky one way'
  });
  def('zener', {
    cat: 'semi', w: 4, h: 1, pins: two('A', 'K'), props: { Vz: 5.1 }, spec: [{ k: 'Vz', t: 'sel', u: 'V', opts: [2.7, 3.3, 3.9, 4.7, 5.1, 6.2, 9.1, 12] }],
    build: function (b, p, st) { var m = b.internal(); st.d = b.D(b.pin(0), m, { is: 1e-9, n: 1.8, vz: +p.props.Vz, isz: 5e-3 }); b.R(m, b.pin(1), 1); },
    label: function (p) { return p.props.Vz + ' V'; }, read: function (s, p, st) { return defs.diode.read(s, p, st); },
    name: { en: 'Zener diode', de: 'Z-Diode' }, kw: 'zener diode regulator breakdown reference'
  });
  def('led', {
    cat: 'semi', w: 4, h: 2, pins: two('A', 'K'), props: { color: 'red' }, spec: [{ k: 'color', t: 'sel', opts: Object.keys(LED_COLORS) }], dynamic: true,
    build: function (b, p, st) {
      var c = LED_COLORS[p.props.color] || LED_COLORS.red, m = b.internal();
      st.d = b.D(b.pin(0), m, ledModel(c.vf)); st.rs = b.R(m, b.pin(1), st.burnt ? 1e9 : 8);
    },
    post: function (ctx, p, st) {
      var i = st.d.i; st.i = i; st.bright = Math.max(0, Math.min(1.2, i / 0.015));
      st.heat = Math.max(0, (st.heat || 0) + (i > 0.05 ? (i / 0.05) * ctx.dt : -ctx.dt * 0.5));
      if (!st.burnt && st.heat > 0.15) { st.burnt = true; st.rs.set(1e9); st.event = 'burnt'; }
    },
    label: function (p) { return ''; }, repair: true,
    read: function (s, p, st) { return [['Vf', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')], ['I', fmt(st.i || 0, 'A')]]; },
    name: { en: 'LED', de: 'LED' }, kw: 'led light emitting diode lamp indicator red green blue'
  });
  def('rgbled', {
    cat: 'semi', w: 6, h: 3, pins: [pin(-3, 1, 'R'), pin(-1, 1, 'K'), pin(1, 1, 'G'), pin(3, 1, 'B')], props: {}, dynamic: true,
    build: function (b, p, st) {
      st.ds = [[0, 'red'], [2, 'green'], [3, 'blue']].map(function (q) { var m = b.internal(); var d = b.D(b.pin(q[0]), m, ledModel(LED_COLORS[q[1]].vf)); b.R(m, b.pin(1), 8); return d; });
    },
    post: function (ctx, p, st) { st.rgb = st.ds.map(function (d) { return Math.max(0, Math.min(1, d.i / 0.015)); }); },
    read: function (s, p, st) { return st.ds ? [['R', fmt(st.ds[0].i, 'A')], ['G', fmt(st.ds[1].i, 'A')], ['B', fmt(st.ds[2].i, 'A')]] : []; },
    name: { en: 'RGB LED', de: 'RGB-LED' }, kw: 'rgb led colour color mixing common cathode'
  });
  function bjtRead(s, p, st) { var q = st.q; return q ? [['Ic', fmt(Math.abs(q.ic), 'A')], ['Ib', fmt(Math.abs(q.ib), 'A')], ['Vce', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 2), 'V')]] : []; }
  def('npn', {
    cat: 'semi', w: 3, h: 4, pins: [pin(0, -2, 'C'), pin(-2, 0, 'B'), pin(0, 2, 'E')], props: { beta: 150 }, spec: [{ k: 'beta', t: 'num', u: '', min: 5, max: 2000, lbl: 'β' }],
    build: function (b, p, st) { var mb = b.internal(); b.R(b.pin(1), mb, 10); st.q = b.Q(b.pin(0), mb, b.pin(2), false, +p.props.beta); },
    label: function (p) { return 'NPN'; }, read: bjtRead,
    name: { en: 'NPN transistor', de: 'NPN-Transistor' }, kw: 'npn transistor bjt bc547 2n2222 switch amplifier'
  });
  def('pnp', {
    cat: 'semi', w: 3, h: 4, pins: [pin(0, 2, 'C'), pin(-2, 0, 'B'), pin(0, -2, 'E')], props: { beta: 150 }, spec: [{ k: 'beta', t: 'num', u: '', min: 5, max: 2000, lbl: 'β' }],
    build: function (b, p, st) { var mb = b.internal(); b.R(b.pin(1), mb, 10); st.q = b.Q(b.pin(0), mb, b.pin(2), true, +p.props.beta); },
    label: function (p) { return 'PNP'; }, read: bjtRead,
    name: { en: 'PNP transistor', de: 'PNP-Transistor' }, kw: 'pnp transistor bjt bc557 2n3906 high side'
  });
  function mosRead(s, p, st) { return st.m ? [['Id', fmt(Math.abs(st.m.id), 'A')], ['Vgs', fmt(s.pinVolt(p.id, 1) - s.pinVolt(p.id, 2), 'V')]] : []; }
  def('nmos', {
    cat: 'semi', w: 3, h: 4, pins: [pin(0, -2, 'D'), pin(-2, 0, 'G'), pin(0, 2, 'S')], props: { Vt: 2 }, spec: [{ k: 'Vt', t: 'num', u: 'V', min: 0.3, max: 6 }],
    build: function (b, p, st) { st.m = b.M(b.pin(0), b.pin(1), b.pin(2), false, +p.props.Vt, 1); b.R(b.pin(1), b.pin(2), 1e8); },
    label: function () { return 'N-FET'; }, read: mosRead,
    name: { en: 'N-channel MOSFET', de: 'N-Kanal-MOSFET' }, kw: 'mosfet nmos n-channel fet irlz44n transistor switch'
  });
  def('pmos', {
    cat: 'semi', w: 3, h: 4, pins: [pin(0, 2, 'D'), pin(-2, 0, 'G'), pin(0, -2, 'S')], props: { Vt: 2 }, spec: [{ k: 'Vt', t: 'num', u: 'V', min: 0.3, max: 6 }],
    build: function (b, p, st) { st.m = b.M(b.pin(0), b.pin(1), b.pin(2), true, +p.props.Vt, 1); b.R(b.pin(1), b.pin(2), 1e8); },
    label: function () { return 'P-FET'; }, read: mosRead,
    name: { en: 'P-channel MOSFET', de: 'P-Kanal-MOSFET' }, kw: 'mosfet pmos p-channel fet transistor high side'
  });

  /* ================= outputs ================= */
  def('bulb', {
    cat: 'output', w: 4, h: 3, pins: two(), props: { V: 6, P: 0.5 },
    spec: [{ k: 'V', t: 'num', u: 'V', min: 0.5, max: 400, lbl: 'rated V' }, { k: 'P', t: 'num', u: 'W', min: 0.01, max: 200, lbl: 'rated P' }],
    build: function (b, p, st) { st.r = b.R(b.pin(0), b.pin(1), (+p.props.V * +p.props.V) / +p.props.P); },
    post: function (ctx, p, st) { var i = st.r.cur(ctx.sim); st.i = i; st.pw = i * i * st.r.r; st.glow = Math.min(1.3, Math.sqrt(st.pw / +p.props.P)); },
    label: function (p) { return fmt(+p.props.V, 'V') + ' ' + fmt(+p.props.P, 'W'); },
    read: function (s, p, st) { return [['I', fmt(st.i || 0, 'A')], ['P', fmt(st.pw || 0, 'W')]]; },
    name: { en: 'Light bulb', de: 'Glühlampe' }, kw: 'bulb lamp light incandescent'
  });
  def('buzzer', {
    cat: 'output', w: 4, h: 3, pins: two('+', '−'), props: {},
    build: function (b, p, st) { st.r = b.R(b.pin(0), b.pin(1), 250); },
    post: function (ctx, p, st) { var v = ctx.v(0) - ctx.v(1); st.on = v > 2; st.level = Math.max(0, Math.min(1, (v - 2) / 3)); st.node = ctx.node(0); },
    read: function (s, p, st) { return [['V', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')], ['♪', st.on ? 'ON' : '—']]; },
    name: { en: 'Buzzer', de: 'Summer' }, kw: 'buzzer beeper piezo sound alarm speaker'
  });
  def('motor', {
    cat: 'output', w: 4, h: 4, pins: two(), props: {}, dynamic: true,
    build: function (b, p, st) { var m = b.internal(); st.r = b.R(b.pin(0), m, 5); st.emf = b.V(m, b.pin(1), 0); st.w = st.w || 0; st.ang = st.ang || 0; },
    step: function (ctx, p, st) { st.emf.v = 0.5 * st.w; },
    post: function (ctx, p, st) {
      var i = st.r.cur(ctx.sim); st.i = i;
      st.w += (0.5 * i - 0.002 * st.w) / 0.02 * ctx.dt; st.ang = (st.ang + st.w * ctx.dt * 360) % 360;
    },
    read: function (s, p, st) { return [['I', fmt(st.i || 0, 'A')], ['rpm', Math.round((st.w || 0) * 60)]]; },
    name: { en: 'DC motor', de: 'Gleichstrommotor' }, kw: 'motor dc fan spin rotation'
  });
  def('relay', {
    cat: 'output', w: 6, h: 5, pins: [pin(-3, -1, 'C1'), pin(-3, 1, 'C2'), pin(3, -2, 'NO'), pin(3, 0, 'COM'), pin(3, 2, 'NC')], props: {}, dynamic: true,
    build: function (b, p, st) {
      var m = b.internal(); st.coil = b.L(b.pin(0), m, 0.05); st.rc = b.R(m, b.pin(1), 70);
      st.no = b.R(b.pin(3), b.pin(2), st.on ? 0.02 : 1e9); st.nc = b.R(b.pin(3), b.pin(4), st.on ? 1e9 : 0.02);
    },
    step: function (ctx, p, st) {
      var i = Math.abs(st.coil.ip), on = st.on ? i > 0.025 : i > 0.045;
      if (on !== !!st.on) { st.on = on; st.no.set(on ? 0.02 : 1e9); st.nc.set(on ? 1e9 : 0.02); st.click = 1; }
    },
    post: function (ctx, p, st) { st.ic = st.coil.ip; st.spike = Math.abs(ctx.v(0) - ctx.v(1)) > 60; },
    read: function (s, p, st) { return [['coil', fmt(Math.abs(st.ic || 0), 'A')], ['', st.on ? 'ON' : 'OFF']]; },
    name: { en: 'Relay', de: 'Relais' }, kw: 'relay switch coil electromagnet contact'
  });
  def('servo', {
    cat: 'output', w: 6, h: 4, pins: [pin(-4, -1, 'GND'), pin(-4, 0, '+'), pin(-4, 1, 'SIG')], props: {}, dynamic: true,
    build: function (b, p, st) { b.R(b.pin(1), b.pin(0), 500); b.R(b.pin(2), b.pin(0), 1e5); st.a = st.a === undefined ? 90 : st.a; },
    post: function (ctx, p, st) {
      var pw = ctx.v(1) - ctx.v(0), sig = ctx.v(2) - ctx.v(0);
      if (pw > 4) { var tgt = Math.max(0, Math.min(180, sig / 5 * 180)), d = tgt - st.a, mx = 400 * ctx.dt; st.a += Math.max(-mx, Math.min(mx, d)); }
      st.pw = pw > 4;
    },
    read: function (s, p, st) { return [['angle', Math.round(st.a || 0) + '°']]; },
    name: { en: 'Servo motor', de: 'Servomotor' }, kw: 'servo motor sg90 angle position pwm'
  });
  var SEG = ['g', 'f', 'COM', 'a', 'b', 'e', 'd', 'COM', 'c', 'dp'];
  def('sevenseg', {
    cat: 'output', w: 5, h: 6, pins: SEG.map(function (n, i) { return pin(-2 + (i % 5), i < 5 ? -4 : 4, n); }), props: { color: 'red' },
    spec: [{ k: 'color', t: 'sel', opts: ['red', 'green', 'blue', 'yellow', 'white'] }],
    build: function (b, p, st) {
      var vf = LED_COLORS[p.props.color] ? LED_COLORS[p.props.color].vf : 1.85;
      b.R(b.pin(2), b.pin(7), 0.001);
      st.seg = {};
      SEG.forEach(function (n, i) { if (n === 'COM') return; var m = b.internal(); st.seg[n] = b.D(b.pin(i), m, ledModel(vf)); b.R(m, b.pin(2), 8); });
    },
    post: function (ctx, p, st) { st.lit = {}; for (var k in st.seg) st.lit[k] = Math.max(0, Math.min(1, st.seg[k].i / 0.01)); },
    name: { en: '7-segment display', de: '7-Segment-Anzeige' }, kw: 'seven segment display digit number 7seg led'
  });

  /* ================= inputs ================= */
  def('switch', {
    cat: 'input', w: 4, h: 2, pins: two(), props: { on: false }, spec: [{ k: 'on', t: 'bool' }], interact: 'toggle', live: ['on'],
    build: function (b, p, st) { st.r = b.R(b.pin(0), b.pin(1), p.props.on ? 0.01 : 1e10); },
    name: { en: 'Switch', de: 'Schalter' }, kw: 'switch toggle on off spst lever'
  });
  def('button', {
    cat: 'input', w: 4, h: 2, pins: two(), props: {}, interact: 'press',
    build: function (b, p, st) { st.r = b.R(b.pin(0), b.pin(1), st.pressed ? 0.01 : 1e10); },
    name: { en: 'Push button', de: 'Taster' }, kw: 'push button tactile momentary key press'
  });
  def('spdt', {
    cat: 'input', w: 4, h: 3, pins: [pin(-2, 0, 'COM'), pin(2, -1, 'A'), pin(2, 1, 'B')], props: { up: true }, spec: [{ k: 'up', t: 'bool', lbl: 'A' }], interact: 'toggle', toggleKey: 'up', live: ['up'],
    build: function (b, p, st) { b.R(b.pin(0), b.pin(1), p.props.up ? 0.01 : 1e10); b.R(b.pin(0), b.pin(2), p.props.up ? 1e10 : 0.01); },
    name: { en: 'Changeover switch', de: 'Umschalter' }, kw: 'spdt changeover two way switch selector'
  });
  def('tempsensor', {
    cat: 'input', w: 3, h: 3, pins: [pin(-1, 2, '+'), pin(0, 2, 'OUT'), pin(1, 2, 'GND')], props: { T: 25 }, spec: [{ k: 'T', t: 'range', u: '°C', min: -10, max: 110, step: 1 }], dynamic: true, live: ['T'],
    build: function (b, p, st) { b.R(b.pin(0), b.pin(2), 1e5); st.vs = b.src(b.pin(1), b.pin(2), 0, 100); },
    step: function (ctx, p, st) { st.vs.v = ctx.v(0) - ctx.v(2) > 3.5 ? Math.max(0, 0.01 * +p.props.T) : 0; },
    label: function (p) { return p.props.T + ' °C'; },
    read: function (s, p) { return [['OUT', fmt(s.pinVolt(p.id, 1) - s.pinVolt(p.id, 2), 'V')]]; },
    name: { en: 'Temperature sensor', de: 'Temperatursensor' }, kw: 'temperature sensor lm35 tmp36 analog thermometer'
  });
  def('pir', {
    cat: 'input', w: 4, h: 4, pins: [pin(-1, 2, '+'), pin(0, 2, 'OUT'), pin(1, 2, 'GND')], props: { motion: false }, spec: [{ k: 'motion', t: 'bool' }], interact: 'toggle', toggleKey: 'motion', dynamic: true, live: ['motion'],
    build: function (b, p, st) { b.R(b.pin(0), b.pin(2), 1e5); st.vs = b.src(b.pin(1), b.pin(2), 0, 100); },
    step: function (ctx, p, st) { st.vs.v = p.props.motion && ctx.v(0) - ctx.v(2) > 4 ? 3.3 : 0; },
    name: { en: 'Motion sensor (PIR)', de: 'Bewegungsmelder (PIR)' }, kw: 'pir motion sensor movement detector infrared'
  });

  /* ================= measuring ================= */
  def('voltmeter', {
    cat: 'measure', w: 4, h: 4, pins: [pin(-1, 2, '+'), pin(1, 2, '−')], props: {},
    build: function (b, p, st) { b.R(b.pin(0), b.pin(1), 1e7); },
    post: function (ctx, p, st) { st.val = ctx.v(0) - ctx.v(1); }, dynamic: false,
    read: function (s, p) { return [['V', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')]]; },
    name: { en: 'Voltmeter', de: 'Spannungsmesser' }, kw: 'voltmeter multimeter measure voltage volts meter'
  });
  def('ammeter', {
    cat: 'measure', w: 4, h: 4, pins: [pin(-1, 2, '+'), pin(1, 2, '−')], props: {},
    build: function (b, p, st) { st.vs = b.src(b.pin(0), b.pin(1), 0, 0.001); },
    post: function (ctx, p, st) { st.val = -st.vs.cur(ctx.sim); },
    read: function (s, p, st) { return [['I', fmt(st.val || 0, 'A')]]; },
    name: { en: 'Ammeter', de: 'Strommesser' }, kw: 'ammeter multimeter measure current amps meter'
  });
  def('scope', {
    cat: 'measure', w: 8, h: 6, pins: [pin(-3, 3, 'IN'), pin(-1, 3, 'GND')], props: { tdiv: 0.1, vdiv: 2 }, dynamic: true,
    spec: [{ k: 'tdiv', t: 'sel', u: 's', opts: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1], lbl: 'time/div' }, { k: 'vdiv', t: 'sel', u: 'V', opts: [0.1, 0.5, 1, 2, 5, 10], lbl: 'V/div' }],
    build: function (b, p, st) { b.R(b.pin(0), b.pin(1), 1e7); if (!st.buf) { st.buf = new Float32Array(400); st.pos = 0; st.acc = 0; } },
    post: function (ctx, p, st) {
      var iv = +p.props.tdiv * 10 / 400; st.acc += ctx.dt;
      while (st.acc >= iv) { st.acc -= iv; st.buf[st.pos] = ctx.v(0) - ctx.v(1); st.pos = (st.pos + 1) % 400; }
    },
    read: function (s, p) { return [['V', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')]]; },
    name: { en: 'Oscilloscope', de: 'Oszilloskop' }, kw: 'oscilloscope scope graph wave trace plot'
  });

  /* ================= ICs ================= */
  var oaPins = [pin(-3, 1, '+'), pin(-3, -1, '−'), pin(3, 0, 'OUT'), pin(0, -2, 'V+'), pin(0, 2, 'V−')];
  def('opamp', {
    cat: 'ic', w: 6, h: 4, pins: oaPins, props: {},
    build: function (b, p, st) { st.oa = b.OA(b.pin(0), b.pin(1), b.pin(2), b.pin(3), b.pin(4), { gain: 2e4, ro: 20, head: 0.8 }); b.R(b.pin(3), b.pin(4), 5e4); },
    read: function (s, p) { return [['OUT', fmt(s.pinVolt(p.id, 2), 'V')], ['V+ − V−', fmt(s.pinVolt(p.id, 0) - s.pinVolt(p.id, 1), 'V')]]; },
    name: { en: 'Op-amp', de: 'Operationsverstärker' }, kw: 'op-amp opamp operational amplifier lm358 amplifier'
  });
  def('comparator', {
    cat: 'ic', w: 6, h: 4, pins: oaPins, props: {},
    build: function (b, p, st) { st.oa = b.OA(b.pin(0), b.pin(1), b.pin(2), b.pin(3), b.pin(4), { gain: 2e5, ro: 20, head: 0.05 }); b.R(b.pin(3), b.pin(4), 5e4); },
    read: defs.opamp.read,
    name: { en: 'Comparator', de: 'Komparator' }, kw: 'comparator lm393 compare threshold'
  });
  def('timer555', {
    cat: 'ic', w: 8, h: 4, pins: [pin(-3, 3, 'GND'), pin(-1, 3, 'TRIG'), pin(1, 3, 'OUT'), pin(3, 3, 'RST'), pin(3, -3, 'CTRL'), pin(1, -3, 'THR'), pin(-1, -3, 'DIS'), pin(-3, -3, 'VCC')],
    ground: 0, props: {}, dynamic: true,
    build: function (b, p, st) {
      var m = b.internal();
      b.R(b.pin(7), b.pin(4), 5000); b.R(b.pin(4), m, 5000); b.R(m, b.pin(0), 5000); st.m = m;
      st.out = b.src(b.pin(2), b.pin(0), 0, 10); st.dis = b.R(b.pin(6), b.pin(0), st.q ? 1e9 : 5);
      b.R(b.pin(3), b.pin(7), 1e6);
    },
    step: function (ctx, p, st) {
      var g = ctx.v(0), vcc = ctx.v(7) - g, lo = ctx.nv(st.m.node) - g, hi = ctx.v(4) - g, q = !!st.q;
      if (vcc < 3 || ctx.v(3) - g < 0.7) q = false;
      else if (ctx.v(1) - g < lo) q = true;
      else if (ctx.v(5) - g > hi) q = false;
      if (q !== !!st.q) { st.q = q; st.dis.set(q ? 1e9 : 5); }
      st.out.v = q ? Math.max(0, vcc - 1.5) : 0;
    },
    read: function (s, p, st) { return [['OUT', st.q ? 'HIGH' : 'LOW'], ['THR', fmt(s.pinVolt(p.id, 5) - s.pinVolt(p.id, 0), 'V')]]; },
    name: { en: '555 timer', de: '555-Timer' }, kw: '555 timer ne555 astable monostable oscillator blink'
  });
  function gate(type, fn, n, nm, kw) {
    var pins = n === 1 ? [pin(-2, 0, 'A'), pin(2, 0, 'Y')] : [pin(-2, -1, 'A'), pin(-2, 1, 'B'), pin(2, 0, 'Y')];
    def(type, {
      cat: 'logic', w: 4, h: 3, pins: pins, props: {}, dynamic: true,
      build: function (b, p, st) {
        for (var i = 0; i < n; i++) b.R(b.pin(i), b.gnd(), 1e5);
        st.out = b.src(b.pin(n), b.gnd(), 0, 25);
      },
      step: function (ctx, p, st) {
        var a = ctx.v(0) > 2.5, bb = n > 1 ? ctx.v(1) > 2.5 : false;
        st.q = fn(a, bb); st.out.v = st.q ? 5 : 0;
      },
      read: function (s, p, st) { return [['Y', st.q ? '1' : '0']]; },
      name: nm, kw: kw
    });
  }
  gate('and', function (a, b) { return a && b; }, 2, { en: 'AND gate', de: 'UND-Gatter' }, 'and gate logic digital both');
  gate('or', function (a, b) { return a || b; }, 2, { en: 'OR gate', de: 'ODER-Gatter' }, 'or gate logic digital either');
  gate('not', function (a) { return !a; }, 1, { en: 'NOT gate', de: 'NICHT-Gatter' }, 'not gate inverter logic digital');
  gate('nand', function (a, b) { return !(a && b); }, 2, { en: 'NAND gate', de: 'NAND-Gatter' }, 'nand gate logic digital universal');
  gate('nor', function (a, b) { return !(a || b); }, 2, { en: 'NOR gate', de: 'NOR-Gatter' }, 'nor gate logic digital');
  gate('xor', function (a, b) { return a !== b; }, 2, { en: 'XOR gate', de: 'XOR-Gatter' }, 'xor exclusive or gate logic digital');
  gate('xnor', function (a, b) { return a === b; }, 2, { en: 'XNOR gate', de: 'XNOR-Gatter' }, 'xnor equal gate logic digital');
  def('dff', {
    cat: 'logic', w: 4, h: 4, pins: [pin(-2, -1, 'D'), pin(-2, 1, 'CLK'), pin(2, -1, 'Q'), pin(2, 1, 'Q̅')], props: {}, dynamic: true,
    build: function (b, p, st) { b.R(b.pin(0), b.gnd(), 1e5); b.R(b.pin(1), b.gnd(), 1e5); st.q1 = b.src(b.pin(2), b.gnd(), 0, 25); st.q2 = b.src(b.pin(3), b.gnd(), 5, 25); },
    step: function (ctx, p, st) {
      var clk = ctx.v(1) > 2.5;
      if (clk && !st.clk) st.q = ctx.v(0) > 2.5;
      st.clk = clk; st.q1.v = st.q ? 5 : 0; st.q2.v = st.q ? 0 : 5;
    },
    read: function (s, p, st) { return [['Q', st.q ? '1' : '0']]; },
    name: { en: 'D flip-flop', de: 'D-Flipflop' }, kw: 'flip flop dff latch memory register bit'
  });
  def('counter', {
    cat: 'logic', w: 6, h: 8, pins: [pin(-3, -1, 'CLK'), pin(-3, 1, 'RST'), pin(3, -3, 'Q0'), pin(3, -1, 'Q1'), pin(3, 1, 'Q2'), pin(3, 3, 'Q3')], props: {}, dynamic: true,
    build: function (b, p, st) { b.R(b.pin(0), b.gnd(), 1e5); b.R(b.pin(1), b.gnd(), 1e5); st.o = [2, 3, 4, 5].map(function (i) { return b.src(b.pin(i), b.gnd(), 0, 25); }); st.n = st.n || 0; },
    step: function (ctx, p, st) {
      var clk = ctx.v(0) > 2.5;
      if (ctx.v(1) > 2.5) st.n = 0; else if (clk && !st.clk) st.n = (st.n + 1) % 16;
      st.clk = clk; for (var i = 0; i < 4; i++) st.o[i].v = (st.n >> i) & 1 ? 5 : 0;
    },
    read: function (s, p, st) { return [['count', String(st.n || 0)]]; },
    name: { en: '4-bit counter', de: '4-Bit-Zähler' }, kw: 'counter binary 4 bit clock count 74hc393'
  });
  var DEC = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71];
  def('decoder', {
    cat: 'logic', w: 6, h: 8, pins: [pin(-3, -3, 'A'), pin(-3, -1, 'B'), pin(-3, 1, 'C'), pin(-3, 3, 'D')].concat('abcdefg'.split('').map(function (n, i) { return pin(3, -3 + i, n); })), props: {}, dynamic: true,
    build: function (b, p, st) { for (var i = 0; i < 4; i++) b.R(b.pin(i), b.gnd(), 1e5); st.o = []; for (i = 0; i < 7; i++) st.o.push(b.src(b.pin(4 + i), b.gnd(), 0, 150)); },
    step: function (ctx, p, st) {
      var v = 0; for (var i = 0; i < 4; i++) if (ctx.v(i) > 2.5) v |= 1 << i;
      st.n = v; var m = DEC[v]; for (i = 0; i < 7; i++) st.o[i].v = (m >> i) & 1 ? 5 : 0;
    },
    read: function (s, p, st) { return [['in', String(st.n || 0)]]; },
    name: { en: '7-segment decoder', de: '7-Segment-Decoder' }, kw: 'decoder bcd 7 segment driver 74hc4511 hex'
  });
  def('reg7805', {
    cat: 'ic', w: 4, h: 4, pins: [pin(-2, 0, 'IN'), pin(0, 2, 'GND'), pin(2, 0, 'OUT')], props: { V: 5 }, spec: [{ k: 'V', t: 'sel', u: 'V', opts: [3.3, 5, 9, 12] }], dynamic: true, ground: 1,
    build: function (b, p, st) { b.R(b.pin(0), b.pin(1), 2000); st.vs = b.src(b.pin(2), b.pin(1), 0, 0.1); st.vin = b.R(b.pin(0), b.pin(1), 1e9); },
    step: function (ctx, p, st) { st.vs.v = Math.max(0, Math.min(+p.props.V, ctx.v(0) - ctx.v(1) - 2)); },
    label: function (p) { return fmt(+p.props.V, 'V'); },
    read: function (s, p) { return [['OUT', fmt(s.pinVolt(p.id, 2) - s.pinVolt(p.id, 1), 'V')]]; },
    name: { en: 'Voltage regulator', de: 'Spannungsregler' }, kw: 'voltage regulator 7805 lm7805 ldo linear 5v'
  });

  /* ================= microcontroller ================= */
  // pins: top row GND, D13..D2 ; bottom row 3V3, 5V, GND, A0..A5
  var MCU_PINS = [pin(-7, -5, 'GND')];
  for (var d = 13; d >= 2; d--) MCU_PINS.push(pin(-6 + (13 - d), -5, 'D' + d));
  MCU_PINS.push(pin(-5, 5, '3V3'), pin(-4, 5, '5V'), pin(-3, 5, 'GND'));
  for (var a = 0; a < 6; a++) MCU_PINS.push(pin(-2 + a, 5, 'A' + a));
  var MCU_IDX = {}; // arduino pin number -> pin index
  for (d = 2; d <= 13; d++) MCU_IDX[d] = 1 + (13 - d);
  for (a = 0; a < 6; a++) MCU_IDX[14 + a] = 16 + a;
  DL.MCU_IDX = MCU_IDX;
  DL.MCU_DEFAULT = '// Blink: the LED on pin 13 turns on and off every half second\nvoid setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(500);\n  digitalWrite(13, LOW);\n  delay(500);\n}\n';
  def('mcu', {
    cat: 'mcu', w: 16, h: 10, pins: MCU_PINS, ground: 15, props: { code: DL.MCU_DEFAULT }, dynamic: true,
    build: function (b, p, st) {
      b.R(b.pin(0), b.pin(15), 0.001);
      st.v5 = b.src(b.pin(14), b.pin(15), 5, 0.05); st.v33 = b.src(b.pin(13), b.pin(15), 3.3, 0.2);
      st.io = {};
      Object.keys(MCU_IDX).forEach(function (n) {
        var i = MCU_IDX[n];
        if (b.connected(i)) { var s = b.src(b.pin(i), b.pin(15), 0, 1e9); st.io[n] = s; }
      });
      if (!st.pins) st.pins = {};
      Object.keys(st.pins).forEach(function (n) { DL.mcuApply(st, +n); });
      if (st.prog === undefined || st.code !== p.props.code) DL.mcuLoad && DL.mcuLoad(st, p.props.code);
    },
    step: function (ctx, p, st) { if (DL.mcuStep) DL.mcuStep(ctx, p, st); },
    read: function (s, p, st) { return [['', st.err ? 'error' : st.running ? 'running' : 'stopped']]; },
    name: { en: 'Microcontroller board', de: 'Mikrocontroller-Board' }, kw: 'microcontroller arduino uno board mcu program code esp32 chip'
  });
  // mode/level -> source settings
  DL.mcuApply = function (st, n) {
    var s = st.io[n], pm = st.pins[n]; if (!s || !pm) return;
    if (pm.mode === 'out') { s.rs.set(25); s.v = pm.val * 5; }
    else if (pm.mode === 'pullup') { s.rs.set(35000); s.v = 5; }
    else { s.rs.set(1e9); s.v = 0; }
  };

  /* ================= misc ================= */
  def('note', {
    cat: 'misc', w: 6, h: 2, pins: [], props: { text: 'Note' }, spec: [{ k: 'text', t: 'text' }],
    name: { en: 'Text note', de: 'Textnotiz' }, kw: 'note text label comment annotation'
  });

  DL.parts = defs;
  DL.CATS = ['power', 'passive', 'semi', 'output', 'input', 'measure', 'ic', 'logic', 'mcu', 'misc'];
})();
