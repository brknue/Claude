/* Spark Lab — parts, part 2: diodes, LEDs, transistors, outputs, meters. */
(function () {
  'use strict';
  const SL = window.SL, D = SL.draw, fmt = SL.fmt, def = SL.defPart;
  const { num, range, sel, bool } = SL.propKinds;
  const TAU = Math.PI * 2, VT = SL.VT;

  /* ======================= DIODES & LEDS ======================= */
  const DPINS = [{ n: 'A', x: -2, y: 0 }, { n: 'K', x: 2, y: 0 }];
  function diodeSym(c, L, kind) {
    const ink = L.th.ink;
    D.lead(c, -2, 0, -0.5, 0, L); D.lead(c, 0.5, 0, 2, 0, L);
    c.beginPath(); c.moveTo(-0.5, -0.55); c.lineTo(0.5, 0); c.lineTo(-0.5, 0.55); c.closePath(); D.fs(c, kind === 'led' ? L.th.paper : ink, ink, 0.08);
    if (kind === 'zener') D.line(c, [0.3, -0.75, 0.5, -0.55, 0.5, 0.55, 0.7, 0.75], 0.08, ink);
    else if (kind === 'schottky') D.line(c, [0.7, -0.4, 0.7, -0.55, 0.5, -0.55, 0.5, 0.55, 0.3, 0.55, 0.3, 0.4], 0.08, ink);
    else D.line(c, [0.5, -0.55, 0.5, 0.55], 0.08, ink);
  }
  function diodeDraw(kind) {
    return function (c, p, rt, L) {
      if (!L.real) { diodeSym(c, L, kind); return; }
      D.axial(c, 1.1, L);
      const body = kind === 'schottky' ? ['#3a3f46', '#15181c'] : kind === 'zener' ? ['#d97a5a', '#a8452a'] : ['#3a3f46', '#15181c'];
      D.rr(c, -1.1, -0.42, 2.2, 0.84, 0.3); D.fs(c, D.grad(c, 0, -0.45, 0, 0.45, body));
      c.fillStyle = kind === 'zener' ? '#222' : '#d6dbe1'; c.fillRect(0.55, -0.42, 0.25, 0.84);
    };
  }
  function diodeModel(params) {
    return function (p, n, E) {
      const d = E.D(n[0], n[1], typeof params === 'function' ? params(p) : params);
      return { publish(sim, rt) { rt.I = d.cur(sim.x); } };
    };
  }
  def('diode', { name: 'Diode', cat: 'semis', pins: DPINS, box: [-2, -0.6, 4, 1.2], keys: 'diode rectifier 1n4001 one way valve',
    model: diodeModel({ is: 3e-9, n: 1.8 }), draw: diodeDraw('diode'), label: () => '1N4001' });
  def('schottky', { name: 'Schottky diode', cat: 'semis', pins: DPINS, box: [-2, -0.6, 4, 1.2], keys: 'schottky diode low drop fast 1n5819',
    model: diodeModel({ is: 2.6e-7, n: 1.1 }), draw: diodeDraw('schottky'), label: () => '0.3 V' });
  def('zener', { name: 'Zener diode', cat: 'semis', pins: DPINS, box: [-2, -0.8, 4, 1.6], keys: 'zener diode voltage reference regulator breakdown',
    props: [num('vz', 'Zener voltage', 'V', 5.1, 1.8, 30, [3.3, 4.7, 5.1, 6.2, 9.1, 12])],
    model(p, n, E) { const d = E.D(n[0], n[1], { is: 3e-9, n: 1.8, bv: p.props.vz - 0.665 }) /* reads vz at about 5 mA */; return { publish(sim, rt) { rt.I = d.cur(sim.x); } }; },
    draw: diodeDraw('zener'), label: p => fmt(p.props.vz, 'V') });

  const LEDC = {
    red: { vf: 1.9, rgb: '255,40,30', body: '#ff3b2f', dim: '#a8231c', nm: 'Red' },
    orange: { vf: 2.0, rgb: '255,140,20', body: '#ff8c1a', dim: '#a85a10', nm: 'Orange' },
    yellow: { vf: 2.05, rgb: '255,220,40', body: '#ffd92e', dim: '#a89020', nm: 'Yellow' },
    green: { vf: 2.2, rgb: '60,230,90', body: '#3be05a', dim: '#23843a', nm: 'Green' },
    blue: { vf: 3.0, rgb: '60,120,255', body: '#3b7bff', dim: '#23489a', nm: 'Blue' },
    white: { vf: 3.1, rgb: '255,255,240', body: '#ffffff', dim: '#c9ced6', nm: 'White' },
    uv: { vf: 3.3, rgb: '170,60,255', body: '#a03cff', dim: '#5e2396', nm: 'Ultraviolet' },
    ir: { vf: 1.3, rgb: '120,40,40', body: '#5a3a3a', dim: '#3a2a2a', nm: 'Infrared' }
  };
  SL.LEDC = LEDC;
  function ledParams(color) { const vf = (LEDC[color] || LEDC.red).vf; return { is: 0.02 / Math.exp(vf / (2 * VT)), n: 2 }; }
  SL.ledParams = ledParams;
  function ledHooks(d, rt) {
    return {
      publish(sim, rt2) { rt.I = rt.broken ? 0 : d.cur(sim.x); rt.b = Math.max(0, Math.min(1.6, rt.I / 0.02)); rt.lit = rt.I > 0.0004; },
      step(sim, rt2) {
        if (rt.broken) return;
        const i = d.cur(sim.x);
        if (i > 0.07) { rt.stress = (rt.stress || 0) + sim.dt * (i / 0.07); if (rt.stress > 0.04) { rt.broken = true; d.open = true; sim.warn.add('led'); } }
        else rt.stress = Math.max(0, (rt.stress || 0) - sim.dt);
      }
    };
  }
  function ledLook(c, x, y, r, col, b, L, broken) {
    const C = LEDC[col] || LEDC.red;
    if (b > 0.02 && !broken) D.glow(c, x, y, r * (2.2 + 1.8 * Math.min(1, b)), C.rgb, 0.35 + 0.55 * Math.min(1, b));
    D.circle(c, x, y, r * 1.12); D.fs(c, D.grad(c, 0, y - r, 0, y + r, [C.body, C.dim]), 'rgba(0,0,0,.35)', 0.04);
    D.circle(c, x, y, r); D.fs(c, D.grad(c, x - r * 0.4, y - r * 0.5, x + r * 0.5, y + r * 0.6, [b > 0.02 && !broken ? '#ffffff' : C.body, broken ? '#444' : C.body, C.dim]));
    if (b > 0.02 && !broken) { D.circle(c, x, y, r * 0.55); D.fs(c, `rgba(255,255,255,${0.5 * Math.min(1, b)})`); }
    D.circle(c, x - r * 0.35, y - r * 0.4, r * 0.22); D.fs(c, 'rgba(255,255,255,.55)');
  }
  SL.ledLook = ledLook;
  def('led', { name: 'LED', cat: 'semis', pins: DPINS, box: [-2, -1.2, 4, 2.2], keys: 'led light emitting diode lamp indicator red green blue yellow white',
    props: [sel('color', 'Colour', 'red', Object.keys(LEDC).map(k => [k, LEDC[k].nm]))],
    model(p, n, E, rt) { const d = E.D(n[0], n[1], ledParams(p.props.color)); return ledHooks(d, rt); },
    draw(c, p, rt, L) {
      const b = rt && rt.b || 0, br = rt && rt.broken;
      if (!L.real) {
        diodeSym(c, L, 'led');
        if (b > 0.02) { c.beginPath(); c.moveTo(-0.5, -0.55); c.lineTo(0.5, 0); c.lineTo(-0.5, 0.55); c.closePath(); c.fillStyle = `rgba(${LEDC[p.props.color].rgb},${Math.min(1, b) * 0.8})`; c.fill(); }
        D.arrow(c, 0.1, -0.7, 0.6, -1.2, 0.06, L.th.ink); D.arrow(c, 0.5, -0.5, 1.0, -1.0, 0.06, L.th.ink);
        if (br) D.broken(c, 0, 0, L); return;
      }
      D.lead(c, -2, 0, -0.5, 0, L); D.lead(c, 2, 0, 0.5, 0, L);
      ledLook(c, 0, 0, 0.78, p.props.color, b, L, br);
      // flat side marks the cathode (−)
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0.72, -0.5, 0.12, 1.0);
      if (br) D.broken(c, 0, 0, L);
    }, label: p => (LEDC[p.props.color] || LEDC.red).nm });

  def('rgbled', { name: 'RGB LED', cat: 'semis', pins: [{ n: 'R', x: -3, y: 2 }, { n: '−', x: -1, y: 2 }, { n: 'G', x: 1, y: 2 }, { n: 'B', x: 3, y: 2 }], box: [-3, -1.4, 6, 3.4], keys: 'rgb led colour mixing common cathode',
    model(p, n, E, rt) {
      const dr = E.D(n[0], n[1], ledParams('red')), dg = E.D(n[2], n[1], ledParams('green')), db = E.D(n[3], n[1], ledParams('blue'));
      return { publish(sim, rt) { rt.r = Math.min(1, dr.cur(sim.x) / 0.02); rt.g = Math.min(1, dg.cur(sim.x) / 0.02); rt.bl = Math.min(1, db.cur(sim.x) / 0.02); rt.lit = rt.r + rt.g + rt.bl > 0.03; rt.I = dr.cur(sim.x) + dg.cur(sim.x) + db.cur(sim.x); } };
    },
    draw(c, p, rt, L) {
      const r = rt && rt.r || 0, g = rt && rt.g || 0, b = rt && rt.bl || 0;
      for (const [x] of [[-3], [-1], [1], [3]]) D.lead(c, x, 2, x * 0.2, 0.5, L);
      const mix = `${Math.round(Math.min(255, 255 * r * 1.3))},${Math.round(Math.min(255, 255 * g * 1.3))},${Math.round(Math.min(255, 255 * b * 1.3))}`;
      const lum = Math.max(r, g, b);
      if (!L.real) { D.circle(c, 0, 0, 1.1); D.fs(c, lum > 0.03 ? `rgb(${mix})` : L.th.paper, L.th.ink, 0.08); D.text(c, 'RGB', 0, 0, 0.5, lum > 0.4 ? '#000' : L.th.ink, L); return; }
      if (lum > 0.03) D.glow(c, 0, 0, 3, mix, 0.4 + 0.5 * lum);
      D.circle(c, 0, 0, 1.1); D.fs(c, lum > 0.03 ? `rgb(${mix})` : 'rgba(235,238,242,.92)', 'rgba(0,0,0,.25)', 0.04);
      D.circle(c, -0.4, -0.45, 0.25); D.fs(c, 'rgba(255,255,255,.6)');
      D.text(c, 'R', -3, 2.7, 0.4, '#d33a2c', L); D.text(c, 'G', 1, 2.7, 0.4, '#1f9d55', L); D.text(c, 'B', 3, 2.7, 0.4, '#3a6fd8', L); D.text(c, '−', -1, 2.7, 0.5, L.th.muted, L);
    }, label: () => '' });

  def('bridge', { name: 'Bridge rectifier', cat: 'semis', pins: [{ n: '~1', x: -2, y: 0 }, { n: '~2', x: 2, y: 0 }, { n: '+', x: 0, y: -2 }, { n: '−', x: 0, y: 2 }], box: [-2, -2, 4, 4], keys: 'bridge rectifier four diodes ac to dc',
    model(p, n, E) { const P = { is: 3e-9, n: 1.8 }; E.D(n[0], n[2], P); E.D(n[1], n[2], P); E.D(n[3], n[0], P); E.D(n[3], n[1], P); return {}; },
    draw(c, p, rt, L) {
      D.lead(c, -2, 0, -1.1, 0, L); D.lead(c, 2, 0, 1.1, 0, L); D.lead(c, 0, -2, 0, -1.1, L); D.lead(c, 0, 2, 0, 1.1, L);
      if (L.real) { D.rr(c, -1.3, -1.3, 2.6, 2.6, 0.2); D.fs(c, D.grad(c, 0, -1.3, 0, 1.3, ['#3a3f46', '#15181c'])); D.text(c, '~', -0.75, 0, 0.6, '#ddd', L); D.text(c, '~', 0.75, 0, 0.6, '#ddd', L); D.text(c, '+', 0, -0.75, 0.6, '#ff6b5f', L); D.text(c, '−', 0, 0.75, 0.6, '#ddd', L); return; }
      c.save(); c.rotate(Math.PI / 4);
      c.beginPath(); c.rect(-0.8, -0.8, 1.6, 1.6); D.fs(c, null, L.th.ink, 0.08); c.restore();
      const tri = (x, y, a) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-0.2, -0.22); c.lineTo(0.2, 0); c.lineTo(-0.2, 0.22); c.closePath(); D.fs(c, L.th.ink); D.line(c, [0.2, -0.22, 0.2, 0.22], 0.06, L.th.ink); c.restore(); };
      tri(-0.57, -0.57, -Math.PI / 4); tri(0.57, -0.57, -3 * Math.PI / 4); tri(-0.57, 0.57, -Math.PI / 4); tri(0.57, 0.57, -3 * Math.PI / 4);
    }, label: () => '' });

  /* ======================= TRANSISTORS ======================= */
  function to92(c, L, label, pins) {
    // three legs from the body to the pins
    for (const [x, y] of pins) D.lead(c, x, y, x * 0.15, y * 0.25, L);
    c.beginPath(); c.moveTo(-0.9, 0.55); c.lineTo(-0.9, -0.2); c.arc(0, -0.2, 0.9, Math.PI, 0); c.lineTo(0.9, 0.55); c.closePath();
    D.fs(c, D.grad(c, -0.9, 0, 0.9, 0, ['#2a2e34', '#4a5059', '#1b1e22']), '#000', 0.04);
    D.text(c, label, 0, 0.05, 0.38, '#cfd3d8', L, 'center', 700);
  }
  function bjtSym(c, L, pnp, mos) {
    const ink = L.th.ink;
    D.circle(c, 0.3, 0, 1.25); D.fs(c, null, ink, 0.06);
    D.lead(c, -2, 0, mos ? -0.55 : -0.35, 0, L);
    if (mos) {
      D.line(c, [-0.55, -0.7, -0.55, 0.7], 0.08, ink);
      D.line(c, [-0.3, -0.8, -0.3, -0.35], 0.09, ink); D.line(c, [-0.3, -0.2, -0.3, 0.2], 0.09, ink); D.line(c, [-0.3, 0.35, -0.3, 0.8], 0.09, ink);
      D.line(c, [-0.3, -0.6, 1, -0.6, 1, -2], 0.08, ink); D.line(c, [-0.3, 0.6, 1, 0.6, 1, 2], 0.08, ink); D.line(c, [-0.3, 0, 1, 0, 1, 0.6], 0.08, ink);
      if (pnp) D.arrow(c, 0.5, 0, -0.2, 0, 0.06, ink); else D.arrow(c, 0.3, 0, 1.0, 0, 0.06, ink);
      return;
    }
    D.line(c, [-0.35, -0.75, -0.35, 0.75], 0.12, ink);
    D.line(c, [-0.35, -0.3, 1, -1.1, 1, -2], 0.08, ink);
    D.line(c, [-0.35, 0.3, 1, 1.1, 1, 2], 0.08, ink);
    if (pnp) D.arrow(c, 0.9, -1.05, 0.0, -0.5, 0.07, ink); else D.arrow(c, 0.1, 0.55, 0.85, 1.02, 0.07, ink);
  }
  const TPINS = (a, b, cc) => [{ n: a, x: 1, y: -2 }, { n: b, x: -2, y: 0 }, { n: cc, x: 1, y: 2 }];
  function transDraw(pnp, mos, label) {
    return function (c, p, rt, L) {
      if (!L.real) { D.lead(c, 1, -2, 1, -1.1, L); D.lead(c, 1, 2, 1, 1.1, L); bjtSym(c, L, pnp, mos); return; }
      to92(c, L, label, [[1, -2], [-2, 0], [1, 2]]);
      if (rt && rt.on) D.glow(c, 0, 0, 1.4, '255,200,80', 0.25 * rt.on);
    };
  }
  function bjtModel(pol, darl) {
    return function (p, n, E) {
      // pin order for NPN: C, B, E. For PNP: E, B, C
      const c = pol > 0 ? n[0] : n[2], b = n[1], e = pol > 0 ? n[2] : n[0];
      let q;
      if (darl) { const m = E.node(); const q1 = E.Q(c, b, m, pol, { bf: 150 }); q = E.Q(c, m, e, pol, { bf: 150 }); E.R(m, e, 8000); return { publish(sim, rt) { rt.Ic = Math.abs(q1.curs(sim.x)[0] + q.curs(sim.x)[0]); rt.Ib = Math.abs(q1.curs(sim.x)[1]); rt.on = Math.min(1, rt.Ic / 0.02); } }; }
      q = E.Q(c, b, e, pol, { bf: p.props.beta || 200 });
      return { publish(sim, rt) { const I = q.curs(sim.x); rt.Ic = pol * I[0]; rt.Ib = pol * I[1]; rt.on = Math.max(0, Math.min(1, rt.Ic / 0.02)); } };
    };
  }
  def('npn', { name: 'NPN transistor', cat: 'semis', pins: TPINS('C', 'B', 'E'), box: [-2, -2, 3.4, 4], keys: 'npn transistor bjt bc547 2n2222 switch amplifier',
    props: [range('beta', 'Current gain (β)', '', 200, 20, 600)],
    model: bjtModel(1), draw: transDraw(false, false, 'NPN'), label: () => 'NPN' });
  def('pnp', { name: 'PNP transistor', cat: 'semis', pins: TPINS('E', 'B', 'C'), box: [-2, -2, 3.4, 4], keys: 'pnp transistor bjt bc557 2n3906',
    props: [range('beta', 'Current gain (β)', '', 200, 20, 600)],
    model: bjtModel(-1), draw: transDraw(true, false, 'PNP'), label: () => 'PNP' });
  def('darlington', { name: 'Darlington transistor', cat: 'semis', pins: TPINS('C', 'B', 'E'), box: [-2, -2, 3.4, 4], keys: 'darlington pair tip120 high gain transistor',
    model: bjtModel(1, true), draw: transDraw(false, false, 'TIP'), label: () => 'Darlington' });
  function mosModel(pol) {
    return function (p, n, E) {
      const d = pol > 0 ? n[0] : n[2], g = n[1], s = pol > 0 ? n[2] : n[0];
      const m = E.M(d, g, s, pol, { vth: p.props.vth || 2, k: 1 });
      E.R(g, s, 1e9);
      return { publish(sim, rt) { rt.Id = Math.abs(m.curs(sim.x)[0]); rt.on = Math.min(1, rt.Id / 0.02); } };
    };
  }
  function mosDraw(pnp) {
    return function (c, p, rt, L) {
      if (!L.real) { D.lead(c, 1, -2, 1, -1.1, L); D.lead(c, 1, 2, 1, 1.1, L); bjtSym(c, L, pnp, true); return; }
      for (const [x, y] of [[1, -2], [-2, 0], [1, 2]]) D.lead(c, x, y, x * 0.15, y * 0.25, L);
      D.rr(c, -1, -1.0, 2, 1.7, 0.08); D.fs(c, D.grad(c, -1, 0, 1, 0, ['#2a2e34', '#4a5059', '#1b1e22']));
      D.rr(c, -1, -1.6, 2, 0.7, 0.08); D.fs(c, '#c8cdd3', '#777', 0.04); D.circle(c, 0, -1.25, 0.18); D.fs(c, '#888');
      D.text(c, pnp ? 'P-FET' : 'N-FET', 0, -0.15, 0.36, '#cfd3d8', L, 'center', 700);
      if (rt && rt.on) D.glow(c, 0, 0, 1.4, '255,200,80', 0.25 * rt.on);
    };
  }
  def('nmos', { name: 'N-channel MOSFET', cat: 'semis', pins: TPINS('D', 'G', 'S'), box: [-2, -2, 3.4, 4], keys: 'mosfet n channel fet transistor irlz44 logic level gate',
    props: [range('vth', 'Threshold voltage', 'V', 2, 0.5, 4, 0.1)], model: mosModel(1), draw: mosDraw(false), label: () => 'N-MOSFET' });
  def('pmos', { name: 'P-channel MOSFET', cat: 'semis', pins: TPINS('S', 'G', 'D'), box: [-2, -2, 3.4, 4], keys: 'mosfet p channel fet transistor high side',
    props: [range('vth', 'Threshold voltage', 'V', 2, 0.5, 4, 0.1)], model: mosModel(-1), draw: mosDraw(true), label: () => 'P-MOSFET' });

  /* ======================= OUTPUTS ======================= */
  def('lamp', { name: 'Light bulb', cat: 'outputs', pins: PINS(), box: [-2, -1.8, 4, 2.6], keys: 'lamp bulb light incandescent filament',
    props: [num('v', 'Rated voltage', 'V', 6, 1, 240, [1.5, 3, 6, 9, 12]), num('w', 'Rated power', 'W', 0.5, 0.01, 100, [0.1, 0.3, 0.5, 1, 5])],
    model(p, n, E, rt) {
      const r = E.R(n[0], n[1], () => rt.broken ? 1e9 : p.props.v * p.props.v / p.props.w);
      return {
        publish(sim, rt) { rt.I = r.cur(sim.x, sim); const P = rt.I * rt.I * p.props.v * p.props.v / p.props.w; rt.b = rt.broken ? 0 : Math.min(1.5, P / p.props.w); rt.lit = rt.b > 0.05; },
        step(sim, rt) { const i = r.cur(sim.x, sim), P = i * i * p.props.v * p.props.v / p.props.w; if (!rt.broken && P > p.props.w * 2.5) { rt.stress = (rt.stress || 0) + sim.dt; if (rt.stress > 0.1) { rt.broken = true; sim.warn.add('lamp'); } } }
      };
    },
    draw(c, p, rt, L) {
      const b = rt && rt.b || 0;
      if (!L.real) {
        D.lead(c, -2, 0, -0.75, 0, L); D.lead(c, 0.75, 0, 2, 0, L);
        D.circle(c, 0, 0, 0.75); D.fs(c, b > 0.05 ? `rgba(255,214,92,${Math.min(1, b)})` : L.th.paper, L.th.ink, 0.08);
        D.line(c, [-0.53, -0.53, 0.53, 0.53], 0.07, L.th.ink); D.line(c, [-0.53, 0.53, 0.53, -0.53], 0.07, L.th.ink); return;
      }
      D.lead(c, -2, 0, -0.55, 0.3, L); D.lead(c, 2, 0, 0.55, 0.3, L);
      D.glow(c, 0, -0.6, 1.5 + 2.2 * Math.min(1, b), '255,200,90', 0.75 * Math.min(1, b));
      D.rr(c, -0.6, 0.0, 1.2, 0.8, 0.1); D.fs(c, D.grad(c, -0.6, 0, 0.6, 0, ['#9aa2ab', '#e5e8ec', '#8a939d']), '#666', 0.04);
      D.circle(c, 0, -0.75, 1.0); D.fs(c, b > 0.05 ? `rgba(255,${235 - 30 * Math.min(1, b)},${170 - 80 * Math.min(1, b)},${0.55 + 0.4 * Math.min(1, b)})` : 'rgba(225,235,245,.55)', 'rgba(110,130,150,.7)', 0.05);
      c.beginPath(); c.moveTo(-0.25, 0); c.lineTo(-0.25, -0.75); for (let i = 0; i < 5; i++) c.lineTo(-0.25 + (i + 0.5) * 0.1, -0.75 + (i % 2 ? 0.1 : -0.1)); c.lineTo(0.25, -0.75); c.lineTo(0.25, 0);
      c.lineWidth = 0.05; c.strokeStyle = b > 0.05 ? '#fff6c8' : '#777'; c.stroke();
      if (rt && rt.broken) D.broken(c, 0, -0.7, L);
    }, label: p => fmt(p.props.v, 'V') + ' ' + fmt(p.props.w, 'W') });
  function PINS() { return [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }]; }

  def('buzzer', { name: 'Buzzer', cat: 'outputs', pins: [{ n: '+', x: -2, y: 0 }, { n: '−', x: 2, y: 0 }], box: [-2, -1.3, 4, 2.6], keys: 'buzzer beeper alarm sound piezo active',
    props: [range('f', 'Tone', 'Hz', 2400, 200, 5000, 10)],
    model(p, n, E) {
      const m = E.node(); E.R(n[0], m, 220); // the sounder's own resistance: about 35 mA at 9 V
      const d = E.D(m, n[1], { is: 1e-12, n: 2.5 });
      return { publish(sim, rt) { rt.I = d.cur(sim.x); const v = rt.v[0] - rt.v[1]; rt.on = v > 1.5 && rt.I > 0.0005; rt.sound = rt.on ? { f: p.props.f, vol: Math.min(1, v / 9) * 0.5, kind: 'square' } : null; } };
    },
    draw(c, p, rt, L) {
      const on = rt && rt.on;
      D.lead(c, -2, 0, -1, 0, L); D.lead(c, 2, 0, 1, 0, L);
      if (!L.real) {
        c.beginPath(); c.arc(0, 0.2, 0.9, Math.PI, 0); c.closePath(); D.fs(c, L.th.paper, L.th.ink, 0.08); D.text(c, '+', -1.2, -0.5, 0.5, L.th.ink, L);
      } else {
        D.circle(c, 0, 0, 1.15); D.fs(c, D.grad(c, 0, -1.2, 0, 1.2, ['#3a3f46', '#111']), '#000', 0.04);
        D.circle(c, 0, 0, 0.25); D.fs(c, '#000'); D.text(c, '+', -0.65, -0.55, 0.4, '#ddd', L);
      }
      if (on) for (let i = 0; i < 3; i++) { const ph = (L.t * 3 + i / 3) % 1; c.beginPath(); c.arc(0, 0, 1.2 + ph * 1.2, -0.6, 0.6); c.strokeStyle = `rgba(255,170,40,${1 - ph})`; c.lineWidth = 0.08; c.stroke(); }
    }, label: () => '' });

  def('speaker', { name: 'Speaker', cat: 'outputs', pins: PINS(), box: [-2, -1.5, 4, 3], keys: 'speaker loudspeaker sound audio tone 8 ohm',
    model(p, n, E, rt) {
      const r = E.R(n[0], n[1], 8);
      const st = { last: 0, lastT: 0, periods: [], amp: 0, mean: 0 };
      return {
        publish(sim, rt) {
          rt.I = r.cur(sim.x, sim);
          const f = st.periods.length ? 1 / (st.periods.reduce((a, b) => a + b, 0) / st.periods.length) : 0;
          const fresh = sim.t - st.lastT < 0.15;
          rt.f = fresh ? f : 0;
          rt.sound = fresh && f > 20 && f < 15000 && st.amp > 0.005 ? { f, vol: Math.min(0.6, st.amp * 4), kind: 'square' } : null;
        },
        step(sim) {
          const i = r.cur(sim.x, sim);
          st.mean += (i - st.mean) * Math.min(1, sim.dt * 20);
          const s = i > st.mean ? 1 : 0;
          st.amp = Math.max(st.amp * (1 - sim.dt * 5), Math.abs(i - st.mean));
          if (s && !st.last) { if (st.lastT) { st.periods.push(sim.t - st.lastT); if (st.periods.length > 6) st.periods.shift(); } st.lastT = sim.t; }
          st.last = s;
        }
      };
    },
    draw(c, p, rt, L) {
      D.lead(c, -2, 0, -1.1, 0, L); D.lead(c, 2, 0, 1.1, 0, L);
      if (!L.real) { D.rr(c, -1.1, -0.45, 0.7, 0.9, 0.02); D.fs(c, L.th.paper, L.th.ink, 0.08); c.beginPath(); c.moveTo(-0.4, -0.45); c.lineTo(0.5, -1.2); c.lineTo(0.5, 1.2); c.lineTo(-0.4, 0.45); D.fs(c, null, L.th.ink, 0.08); return; }
      D.circle(c, 0, 0, 1.4); D.fs(c, D.grad(c, 0, -1.4, 0, 1.4, ['#4a5059', '#1b1e22']), '#000', 0.04);
      D.circle(c, 0, 0, 1.05); D.fs(c, D.grad(c, -1, -1, 1, 1, ['#2b2f35', '#0b0c0e']));
      const s = rt && rt.sound ? 0.06 * Math.sin(L.t * 60) : 0;
      D.circle(c, 0, 0, 0.45 + s); D.fs(c, '#3a3f46', '#000', 0.04);
    }, label: p => '8 Ω' });

  def('motor', { name: 'DC motor (fan)', cat: 'outputs', pins: PINS(), box: [-2, -2, 4, 3.4], keys: 'motor dc fan spin rotate', dynamic: true,
    model(p, n, E, rt) {
      const k = 0.01, J = 6e-6, b = 1.7e-6, R = 5;
      rt.w = 0; rt.ang = rt.ang || 0;
      const src = E.V(n[0], n[1], () => k * rt.w, R);
      // current delivered out of pin 1 is negative when the motor consumes power
      return {
        publish(sim, rt) { rt.I = -src.cur(sim.x, sim); rt.rpm = rt.w * 60 / TAU; },
        step(sim, rt) { const i = -src.cur(sim.x, sim); rt.w += sim.dt * (k * i - b * rt.w - (Math.sign(rt.w) * 2e-5)) / J; if (Math.abs(rt.w) < 1 && Math.abs(i) < 0.02) rt.w = 0; rt.ang += rt.w * sim.dt * 0.15; }
      };
    },
    draw(c, p, rt, L) {
      D.lead(c, -2, 0, -1, 0.5, L); D.lead(c, 2, 0, 1, 0.5, L);
      if (!L.real) { D.circle(c, 0, 0, 1); D.fs(c, L.th.paper, L.th.ink, 0.08); D.text(c, 'M', 0, 0, 0.9, L.th.ink, L, 'center', 700); return; }
      D.rr(c, -1, -0.2, 2, 1.2, 0.3); D.fs(c, D.grad(c, 0, -0.2, 0, 1, ['#d9dde2', '#8a939d']), '#555', 0.04);
      const a = rt && rt.ang || 0;
      c.save(); c.translate(0, -0.6); c.rotate(a);
      for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.ellipse(0.7, 0, 0.72, 0.28, 0.2, 0, TAU); D.fs(c, 'rgba(58,111,216,.85)', '#1d3e75', 0.04); }
      c.restore();
      D.circle(c, 0, -0.6, 0.22); D.fs(c, '#444');
    }, label: () => '' });

  def('seg7', { name: '7-segment display', cat: 'outputs',
    pins: [{ n: 'g', x: -2, y: -4 }, { n: 'f', x: -1, y: -4 }, { n: '−', x: 0, y: -4 }, { n: 'a', x: 1, y: -4 }, { n: 'b', x: 2, y: -4 }, { n: 'e', x: -2, y: 4 }, { n: 'd', x: -1, y: 4 }, { n: '−', x: 0, y: 4 }, { n: 'c', x: 1, y: 4 }, { n: 'dp', x: 2, y: 4 }],
    links: [[2, 7]], box: [-2.6, -4, 5.2, 8], keys: 'seven segment display 7seg digit number common cathode',
    props: [sel('color', 'Colour', 'red', [['red', 'Red'], ['green', 'Green'], ['blue', 'Blue'], ['yellow', 'Yellow']])],
    model(p, n, E) {
      const order = { a: 3, b: 4, c: 8, d: 6, e: 5, f: 1, g: 0, dp: 9 };
      const ds = {};
      for (const s in order) ds[s] = E.D(n[order[s]], n[2], ledParams(p.props.color));
      return { publish(sim, rt) { rt.seg = {}; let any = false; for (const s in ds) { const b = Math.min(1.2, ds[s].cur(sim.x) / 0.015); rt.seg[s] = b; if (b > 0.03) any = true; } rt.lit = any; } };
    },
    draw(c, p, rt, L) {
      for (const pn of this.pins) D.lead(c, pn.x, pn.y, pn.x * 0.9, pn.y > 0 ? 3.2 : -3.2, L);
      const seg = rt && rt.seg || {}, C = LEDC[p.props.color] || LEDC.red;
      if (L.real) { D.rr(c, -2.4, -3.3, 4.8, 6.6, 0.2); D.fs(c, '#1b1d21', '#000', 0.05); }
      else { D.rr(c, -2.4, -3.3, 4.8, 6.6, 0.1); D.fs(c, L.th.paper, L.th.ink, 0.08); }
      const S = { a: [-0.9, -2.4, 0.9, -2.4], b: [1.15, -2.15, 1.0, -0.2], c: [0.95, 0.2, 0.8, 2.15], d: [-1.1, 2.4, 0.6, 2.4], e: [-1.35, 0.2, -1.5, 2.15], f: [-1.15, -2.15, -1.3, -0.2], g: [-1.0, 0, 0.8, 0] };
      for (const s in S) {
        const b = seg[s] || 0, q = S[s];
        if (b > 0.03 && L.real) { c.save(); c.shadowColor = `rgba(${C.rgb},.9)`; c.shadowBlur = 14; D.line(c, q, 0.42, `rgba(${C.rgb},${0.5 + 0.5 * Math.min(1, b)})`); c.restore(); }
        c.lineCap = 'round';
        D.line(c, q, 0.38, b > 0.03 ? `rgb(${C.rgb})` : (L.real ? '#2d3036' : L.th.grid));
      }
      D.circle(c, 1.45, 2.45, 0.2); D.fs(c, (seg.dp || 0) > 0.03 ? `rgb(${C.rgb})` : (L.real ? '#2d3036' : L.th.grid));
    }, label: () => '' });

  /* ======================= METERS ======================= */
  const MPINS = [{ n: '−', x: -1, y: 2 }, { n: '+', x: 1, y: 2 }];
  function meterDraw(kind) {
    return function (c, p, rt, L) {
      D.lead(c, -1, 2, -1, 1.1, L); D.lead(c, 1, 2, 1, 1.1, L);
      const txt = rt && rt.text !== undefined ? rt.text : '—';
      if (!L.real) {
        D.circle(c, 0, -0.1, 1.2); D.fs(c, L.th.paper, L.th.ink, 0.08);
        D.text(c, kind, 0, -0.55, 0.65, L.th.ink, L, 'center', 700);
        D.text(c, txt, 0, 0.35, 0.42, L.th.ink, L, 'center', 600);
        return;
      }
      D.rr(c, -1.9, -1.7, 3.8, 2.9, 0.3); D.fs(c, D.grad(c, 0, -1.7, 0, 1.2, kind === 'V' ? ['#ffcf3a', '#e0a700'] : ['#ff8a3a', '#d9620c']), 'rgba(0,0,0,.4)', 0.05);
      D.rr(c, -1.6, -1.4, 3.2, 1.35, 0.12); D.fs(c, '#c9d8b6', '#59664a', 0.04);
      D.text(c, txt, 0, -0.72, 0.66, '#1c2414', L, 'center', 700);
      D.circle(c, -1, 0.65, 0.28); D.fs(c, '#222', '#000', 0.03); D.circle(c, 1, 0.65, 0.28); D.fs(c, '#d33', '#600', 0.03);
      D.text(c, kind, 0, 0.62, 0.55, '#3a2a00', L, 'center', 800);
    };
  }
  def('voltmeter', { name: 'Voltmeter', cat: 'meters', pins: MPINS, box: [-2, -1.8, 4, 3.8], keys: 'voltmeter volt meter measure voltage',
    model(p, n, E) { E.R(n[1], n[0], 1e7); return { publish(sim, rt) { rt.read = rt.v[1] - rt.v[0]; rt.text = fmt(rt.read, 'V'); } }; },
    draw: meterDraw('V'), label: () => '' });
  def('ammeter', { name: 'Ammeter', cat: 'meters', pins: MPINS, box: [-2, -1.8, 4, 3.8], keys: 'ammeter amp meter measure current',
    model(p, n, E) { const r = E.R(n[1], n[0], 0.01); return { publish(sim, rt) { rt.read = r.cur(sim.x, sim); rt.text = fmt(rt.read, 'A'); } }; },
    draw: meterDraw('A'), label: () => '' });

  def('multimeter', { name: 'Multimeter', cat: 'meters', pins: [{ n: 'COM', x: -1, y: 3 }, { n: 'VΩA', x: 1, y: 3 }], box: [-2.2, -3.2, 4.4, 6.2], keys: 'multimeter dmm meter volts amps ohms continuity tester',
    props: [sel('mode', 'Dial', 'V', [['V', 'Volts (V)'], ['A', 'Amps (A)'], ['Ω', 'Ohms (Ω)'], ['beep', 'Continuity (beep)']])],
    tap: p => { const m = ['V', 'A', 'Ω', 'beep']; p.props.mode = m[(m.indexOf(p.props.mode) + 1) % 4]; return true; },
    model(p, n, E) {
      const ohm = () => p.props.mode === 'Ω' || p.props.mode === 'beep';
      const s = E.V(n[1], n[0], () => ohm() ? 1 : 0, () => p.props.mode === 'V' ? 1e7 : p.props.mode === 'A' ? 0.01 : 1000);
      return {
        publish(sim, rt) {
          const I = s.cur(sim.x, sim), m = p.props.mode;
          if (m === 'V') { rt.read = rt.v[1] - rt.v[0]; rt.text = fmt(rt.read, 'V'); }
          else if (m === 'A') { rt.read = -I; rt.text = fmt(rt.read, 'A'); }
          else {
            const R = I > 1e-9 ? 1 / I - 1000 : Infinity;
            rt.read = R; rt.text = !isFinite(R) || R > 4e7 ? 'OL' : R < 0 ? 'ERR' : fmt(Math.max(0, R), 'Ω');
            rt.sound = m === 'beep' && R < 50 && R >= 0 ? { f: 2700, vol: 0.25, kind: 'sine' } : null;
          }
        }
      };
    },
    draw(c, p, rt, L) {
      D.lead(c, -1, 3, -1, 2.4, L); D.lead(c, 1, 3, 1, 2.4, L);
      const txt = rt && rt.text !== undefined ? rt.text : '—';
      if (!L.real) { D.rr(c, -2, -3, 4, 5.6, 0.2); D.fs(c, L.th.paper, L.th.ink, 0.08); D.text(c, txt, 0, -1.8, 0.62, L.th.ink, L); D.text(c, 'Dial: ' + p.props.mode, 0, 0, 0.5, L.th.ink, L); return; }
      D.rr(c, -2.1, -3.1, 4.2, 5.8, 0.35); D.fs(c, D.grad(c, 0, -3, 0, 3, ['#ffd23a', '#e5a800']), '#7a5a00', 0.05);
      D.rr(c, -1.75, -2.75, 3.5, 5.1, 0.25); D.fs(c, '#2a2d33');
      D.rr(c, -1.5, -2.5, 3, 1.3, 0.1); D.fs(c, '#c9d8b6');
      D.text(c, txt, 0, -1.85, 0.62, '#1c2414', L, 'center', 700);
      D.circle(c, 0, 0.2, 0.95); D.fs(c, D.grad(c, 0, -0.8, 0, 1.1, ['#4a5059', '#16181b']), '#000', 0.04);
      const ang = { V: -2.3, A: -0.85, 'Ω': 0.85, beep: 2.3 }[p.props.mode] - Math.PI / 2;
      D.line(c, [0, 0.2, Math.cos(ang) * 0.8, 0.2 + Math.sin(ang) * 0.8], 0.14, '#fff');
      const labels = [['V', -2.3], ['A', -0.85], ['Ω', 0.85], ['♪', 2.3]];
      for (const [t, a] of labels) D.text(c, t, Math.cos(a - Math.PI / 2) * 1.35, 0.2 + Math.sin(a - Math.PI / 2) * 1.35, 0.38, '#ffd23a', L, 'center', 700);
      D.circle(c, -1, 2.0, 0.26); D.fs(c, '#111', '#555', 0.04); D.circle(c, 1, 2.0, 0.26); D.fs(c, '#c22', '#600', 0.04);
    }, label: p => p.props.mode });

  def('scope', { name: 'Oscilloscope', cat: 'meters', pins: [{ n: 'CH1', x: -2, y: 3 }, { n: 'CH2', x: 0, y: 3 }, { n: 'GND', x: 2, y: 3 }], box: [-4.2, -3.2, 8.4, 6.2], keys: 'oscilloscope scope graph waveform signal trace',
    props: [sel('tb', 'Time per screen', 1, [[0.002, '2 ms'], [0.01, '10 ms'], [0.05, '50 ms'], [0.2, '200 ms'], [1, '1 s'], [5, '5 s'], [20, '20 s']]), sel('vd', 'Volts per division', 2, [[0.5, '0.5 V'], [1, '1 V'], [2, '2 V'], [5, '5 V']])],
    model(p, n, E, rt) {
      E.R(n[0], n[2], 1e7); E.R(n[1], n[2], 1e7);
      const N = 240; rt.buf1 = new Float32Array(N); rt.buf2 = new Float32Array(N); rt.pos = 0; let acc = 0;
      return {
        step(sim, rt) {
          acc += sim.dt; const ival = p.props.tb / N;
          while (acc >= ival) { acc -= ival; rt.buf1[rt.pos] = rt.v[0] - rt.v[2]; rt.buf2[rt.pos] = rt.v[1] - rt.v[2]; rt.pos = (rt.pos + 1) % N; }
        },
        publish(sim, rt) { const k = (rt.pos + rt.buf1.length - 1) % rt.buf1.length; rt.text = fmt(rt.buf1[k], 'V'); }
      };
    },
    draw(c, p, rt, L) {
      for (const x of [-2, 0, 2]) D.lead(c, x, 3, x, 2.4, L);
      const real = L.real;
      D.rr(c, -4.1, -3.1, 8.2, 5.6, 0.3); D.fs(c, real ? D.grad(c, 0, -3, 0, 2.5, ['#e6e9ed', '#b9c0c8']) : L.th.paper, real ? '#6b7480' : L.th.ink, 0.06);
      D.rr(c, -3.8, -2.8, 7.6, 4.4, 0.15); D.fs(c, real ? '#0b1a14' : L.th.paper, real ? '#000' : L.th.ink, 0.04);
      c.strokeStyle = real ? 'rgba(80,200,140,.18)' : L.th.grid; c.lineWidth = 0.03;
      for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(-3.8 + i * 0.95, -2.8); c.lineTo(-3.8 + i * 0.95, 1.6); c.stroke(); }
      for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(-3.8, -2.8 + i * 1.1); c.lineTo(3.8, -2.8 + i * 1.1); c.stroke(); }
      if (rt && rt.buf1) {
        const N = rt.buf1.length, vd = p.props.vd, y0 = -0.6, scale = 1.1 / vd;
        for (const [buf, col] of [[rt.buf1, real ? '#ffd23a' : L.th.ink], [rt.buf2, real ? '#4fd1ff' : L.th.muted]]) {
          c.beginPath();
          for (let i = 0; i < N; i++) { const v = buf[(rt.pos + i) % N]; const x = -3.8 + i / (N - 1) * 7.6, y = Math.max(-2.8, Math.min(1.6, y0 - v * scale)); i ? c.lineTo(x, y) : c.moveTo(x, y); }
          c.lineWidth = 0.07; c.strokeStyle = col; c.stroke();
        }
      }
      D.text(c, 'CH1', -2, 2.0, 0.36, real ? '#a07c00' : L.th.ink, L); D.text(c, 'CH2', 0, 2.0, 0.36, real ? '#0b7fa8' : L.th.ink, L); D.text(c, 'GND', 2, 2.0, 0.36, real ? '#333' : L.th.ink, L);
    }, label: p => fmt(p.props.tb, 's') + ' · ' + fmt(p.props.vd, 'V') + '/div' });

  def('logicprobe', { name: 'Logic probe', cat: 'meters', pins: [{ n: 'IN', x: 0, y: 2 }], box: [-1, -1.6, 2, 3.6], keys: 'logic probe high low tester',
    model(p, n, E) { E.R(n[0], 0, 1e6); return { publish(sim, rt) { const v = rt.v[0]; rt.state = v > 3 ? 1 : v < 1.5 ? 0 : -1; rt.text = rt.state === 1 ? '1' : rt.state === 0 ? '0' : '?'; } }; },
    draw(c, p, rt, L) {
      D.lead(c, 0, 2, 0, 1, L);
      const s = rt ? rt.state : 0;
      D.rr(c, -0.8, -1.5, 1.6, 2.5, 0.3); D.fs(c, L.real ? '#2a2d33' : L.th.paper, L.real ? '#000' : L.th.ink, 0.06);
      if (L.real && s === 1) D.glow(c, 0, -0.55, 1.4, '255,60,40', 0.7);
      D.circle(c, 0, -0.55, 0.45); D.fs(c, s === 1 ? '#ff3b2f' : s === 0 ? (L.real ? '#2f6b3d' : L.th.paper) : '#e0a700', L.real ? '#000' : L.th.ink, 0.04);
      D.text(c, s === 1 ? '1' : s === 0 ? '0' : '?', 0, 0.45, 0.55, L.real ? '#fff' : L.th.ink, L, 'center', 800);
    }, label: () => '' });
})();
