/* Spark Lab — parts, part 3: chips (op-amp, 555, regulator), logic, breadboard, labels. */
(function () {
  'use strict';
  const SL = window.SL, D = SL.draw, fmt = SL.fmt, def = SL.defPart;
  const { num, range, sel, bool } = SL.propKinds;
  const TAU = Math.PI * 2;

  // A chip body with notch and label
  function chip(c, L, x, y, w, h, label, sub) {
    if (L.real) {
      D.rr(c, x, y, w, h, 0.18); D.fs(c, D.grad(c, 0, y, 0, y + h, ['#3a3f46', '#1b1e22']), '#000', 0.04);
      c.beginPath(); c.arc(x, y + h / 2, 0.3, -Math.PI / 2, Math.PI / 2); D.fs(c, '#111');
      D.text(c, label, x + w / 2, y + h / 2 - (sub ? 0.25 : 0), Math.min(0.6, w / label.length * 1.1), '#e3e6ea', L, 'center', 700);
      if (sub) D.text(c, sub, x + w / 2, y + h / 2 + 0.4, 0.32, '#9aa2ab', L, 'center', 600);
    } else {
      D.rr(c, x, y, w, h, 0.05); D.fs(c, L.th.paper, L.th.ink, 0.08);
      D.text(c, label, x + w / 2, y + h / 2, Math.min(0.55, w / label.length * 1.1), L.th.ink, L, 'center', 700);
    }
  }
  function pinLabels(c, L, pins, inset, size) {
    for (const p of pins) {
      const ax = p.x === 0 ? 0 : Math.sign(p.x), ay = p.y === 0 ? 0 : Math.sign(p.y);
      const horiz = Math.abs(p.x) >= Math.abs(p.y) - 0.01 && p.side !== 'v';
      const tx = horiz ? p.x - ax * inset : p.x, ty = horiz ? p.y : p.y - ay * inset;
      D.text(c, p.n, tx, ty, size || 0.34, L.real ? '#c9ced4' : L.th.ink, L, 'center', 600);
    }
  }

  /* ======================= OP-AMPS ======================= */
  const OPINS = [{ n: '−', x: -3, y: -1 }, { n: '+', x: -3, y: 1 }, { n: 'out', x: 3, y: 0 }, { n: 'V+', x: 0, y: -3 }, { n: 'V−', x: 0, y: 3 }];
  // Op-amps are stepped like a real amplifier with a dominant pole: the output moves towards
  // whatever makes its inputs equal (fast and stable with feedback). A comparator just snaps to a rail.
  function opModel(comp) {
    return function (p, n, E, rt) {
      const [inn, inp, out, vp, vm] = n;
      E.R(vp, vm, 9000);
      const st = { vo: 0 };
      E.V(out, vm, sim => st.vo - sim.nodeV(vm), 40);
      E.digital({
        update(sim) {
          const hi = sim.nodeV(vp) - 0.05, lo = sim.nodeV(vm) + 0.05;
          const vd = sim.nodeV(inp) - sim.nodeV(inn);
          let vo = comp ? (vd > 0 ? hi : lo) : st.vo + 0.6 * vd;
          if (hi - lo < 0.2) vo = sim.nodeV(vm);
          vo = Math.max(lo, Math.min(hi, vo));
          const ch = Math.abs(vo - st.vo) > 1e-6;
          st.vo = vo;
          return ch;
        }
      });
      return { publish(sim, rt) { rt.out = rt.v[2]; rt.high = rt.v[2] - rt.v[4] > (rt.v[3] - rt.v[4]) / 2; } };
    };
  }
  function opDraw(label) {
    return function (c, p, rt, L) {
      D.lead(c, -3, -1, -1.7, -1, L); D.lead(c, -3, 1, -1.7, 1, L); D.lead(c, 3, 0, 1.6, 0, L); D.lead(c, 0, -3, 0, -0.85, L); D.lead(c, 0, 3, 0, 0.85, L);
      c.beginPath(); c.moveTo(-1.7, -1.9); c.lineTo(1.7, 0); c.lineTo(-1.7, 1.9); c.closePath();
      if (L.real) D.fs(c, D.grad(c, 0, -1.9, 0, 1.9, ['#3a3f46', '#1b1e22']), '#000', 0.05); else D.fs(c, L.th.paper, L.th.ink, 0.08);
      const col = L.real ? '#e3e6ea' : L.th.ink;
      D.text(c, '−', -1.25, -1, 0.6, col, L, 'center', 800); D.text(c, '+', -1.25, 1, 0.6, col, L, 'center', 800);
      D.text(c, label, -0.35, 0, 0.36, L.real ? '#9aa2ab' : L.th.muted, L);
      D.text(c, 'V+', 0.45, -2.3, 0.32, L.th.muted, L); D.text(c, 'V−', 0.45, 2.3, 0.32, L.th.muted, L);
      if (L.real && rt && rt.high) D.glow(c, 1.7, 0, 0.8, '255,200,60', 0.6);
    };
  }
  def('opamp', { name: 'Op-amp', cat: 'ics', pins: OPINS, box: [-3, -3, 6, 6], keys: 'op amp opamp operational amplifier lm358 follower gain',
    model: opModel(false), draw: opDraw('op-amp'), label: () => '' });
  def('comparator', { name: 'Comparator', cat: 'ics', pins: OPINS, box: [-3, -3, 6, 6], keys: 'comparator lm393 compare threshold',
    model: opModel(true), draw: opDraw('comp'), label: () => '' });

  /* ======================= 555 TIMER ======================= */
  // block-diagram layout (not the DIP order): inputs on the left, output on the right, power top and bottom
  const P555 = [{ n: 'GND', x: 0, y: 5 }, { n: 'TRIG', x: -4, y: 2 }, { n: 'OUT', x: 4, y: 0 }, { n: 'RESET', x: 1, y: -5 }, { n: 'CTRL', x: 4, y: 2 }, { n: 'THR', x: -4, y: 0 }, { n: 'DIS', x: -4, y: -2 }, { n: 'VCC', x: -1, y: -5 }];
  def('timer555', { name: '555 timer', cat: 'ics', pins: P555, box: [-4, -5, 8, 10], keys: '555 timer ne555 astable monostable oscillator flasher pwm',
    model(p, n, E, rt) {
      const [gnd, trg, out, rst, ctl, thr, dis, vcc] = n;
      const x = E.node();
      E.R(vcc, ctl, 5000); E.R(ctl, x, 5000); E.R(x, gnd, 5000); E.R(vcc, gnd, 3000);
      rt.q = false;
      E.SW(vcc, out, () => rt.q, 15, 1e9);
      E.SW(out, gnd, () => !rt.q, 10, 1e9);
      E.SW(dis, gnd, () => !rt.q, 10, 1e9);
      const st = { lastT: 0, period: 0 };
      E.digital({
        update(sim) {
          const V = k => sim.nodeV(k) - sim.nodeV(gnd);
          const was = rt.q, vc = V(vcc);
          if (vc < 2 || V(rst) < 0.7) rt.q = false;
          else if (V(trg) < V(x)) rt.q = true;
          else if (V(thr) > V(ctl)) rt.q = false;
          if (rt.q && !was) { if (st.lastT) st.period = sim.t - st.lastT; st.lastT = sim.t; }
          return was !== rt.q;
        },
        maxDt(sim) { return st.period ? Math.min(1e-3, Math.max(5e-7, st.period / 90)) : 5e-5; }
      });
      return { publish(sim, rt) { rt.f = st.period && sim.t - st.lastT < st.period * 3 + 0.2 ? 1 / st.period : 0; } };
    },
    draw(c, p, rt, L) {
      for (const pn of P555) D.lead(c, pn.x, pn.y, Math.abs(pn.x) === 4 ? Math.sign(pn.x) * 2.6 : pn.x, Math.abs(pn.y) === 5 ? Math.sign(pn.y) * 3.2 : pn.y, L);
      chip(c, L, -2.6, -3.2, 5.2, 6.4, '555', 'TIMER');
      pinLabels(c, L, P555.filter(q => Math.abs(q.x) === 4), 2.15, 0.34);
      pinLabels(c, L, P555.filter(q => Math.abs(q.y) === 5), 2.35, 0.34);
      if (rt && rt.q && L.real) D.glow(c, 3.3, 0, 0.8, '255,200,60', 0.7);
    }, label: () => '' });

  /* ======================= REGULATOR ======================= */
  def('regulator', { name: 'Voltage regulator', cat: 'ics', pins: [{ n: 'IN', x: -3, y: 0 }, { n: 'GND', x: 0, y: 2 }, { n: 'OUT', x: 3, y: 0 }], box: [-3, -2.2, 6, 4.2], keys: 'voltage regulator 7805 lm7805 ldo 5v 3.3v linear',
    props: [sel('vout', 'Output', 5, [[3.3, '3.3 V'], [5, '5 V (7805)'], [9, '9 V'], [12, '12 V']])],
    model(p, n, E) {
      E.R(n[0], n[1], 2000);
      E.VCtl(n[2], n[1], [n[0], n[1]], v => { const head = v[0] - v[1] - 2; const vo = p.props.vout; return head <= 0 ? 0 : head > vo ? vo - 0.0 : head; }, 0.1, n[0]);
      return { publish(sim, rt) { rt.ok = rt.v[2] - rt.v[1] > p.props.vout * 0.97; } };
    },
    draw(c, p, rt, L) {
      D.lead(c, -3, 0, -1.6, 0, L); D.lead(c, 3, 0, 1.6, 0, L); D.lead(c, 0, 2, 0, 0.9, L);
      if (L.real) {
        D.rr(c, -1.7, -2.1, 3.4, 1.2, 0.1); D.fs(c, D.grad(c, 0, -2, 0, -1, ['#dfe3e8', '#9aa2ab']), '#666', 0.04); D.circle(c, 0, -1.5, 0.3); D.fs(c, '#555');
        D.rr(c, -1.7, -1.0, 3.4, 2.0, 0.1); D.fs(c, D.grad(c, 0, -1, 0, 1, ['#3a3f46', '#1b1e22']));
        D.text(c, '78' + String(p.props.vout).replace('.', 'V').padStart(2, '0'), 0, -0.25, 0.48, '#e3e6ea', L, 'center', 700);
        D.text(c, 'IN  G  OUT', 0, 0.45, 0.3, '#9aa2ab', L);
      } else { chip(c, L, -1.6, -0.9, 3.2, 1.8, fmt(p.props.vout, 'V').replace(' ', '')); D.text(c, 'IN', -2.3, -0.45, 0.32, L.th.ink, L); D.text(c, 'OUT', 2.3, -0.45, 0.32, L.th.ink, L); }
    }, label: p => fmt(p.props.vout, 'V') });

  /* ======================= LOGIC ======================= */
  function level(v, vl, prev) { return v > 0.6 * vl ? 1 : v < 0.4 * vl ? 0 : prev; }
  // generic logic: ins = pin indexes, outs = pin indexes, fn(inBits, st, sim) -> outBits
  function logicModel(ins, outs, fn, init) {
    return function (p, n, E, rt) {
      const vl = () => p.props.vl || 5;
      for (const i of ins) E.R(n[i], 0, 1e6);
      rt.q = outs.map(() => 0); rt.inb = ins.map(() => 0);
      const st = Object.assign({}, init || {});
      outs.forEach((o, k) => E.V(n[o], 0, () => rt.q[k] ? vl() : 0, 25));
      E.digital({
        update(sim) {
          const bits = ins.map((i, k) => (rt.inb[k] = level(sim.nodeV(n[i]), vl(), rt.inb[k])));
          const q = fn(bits, st, sim, p);
          let ch = false;
          for (let k = 0; k < q.length; k++) if (q[k] !== rt.q[k]) { rt.q[k] = q[k]; ch = true; }
          return ch;
        },
        accept() { if (st.accept) st.accept(st); }
      });
      return {};
    };
  }
  const GATES = {
    and: { n: 'AND', f: (a, b) => a & b, desc: 'AND' }, or: { n: 'OR', f: (a, b) => a | b }, nand: { n: 'NAND', f: (a, b) => 1 - (a & b) },
    nor: { n: 'NOR', f: (a, b) => 1 - (a | b) }, xor: { n: 'XOR', f: (a, b) => a ^ b }, xnor: { n: 'XNOR', f: (a, b) => 1 - (a ^ b) },
    not: { n: 'NOT', f: a => 1 - a, one: true }, buffer: { n: 'Buffer', f: a => a, one: true }
  };
  function gateShape(c, L, g) {
    c.beginPath();
    const base = g.replace(/^n(?=and|or)/, '').replace(/^x(n)?or/, 'or');
    if (g === 'not' || g === 'buffer') { c.moveTo(-1.1, -0.9); c.lineTo(0.9, 0); c.lineTo(-1.1, 0.9); c.closePath(); }
    else if (base === 'and') { c.moveTo(-1.1, -1.0); c.lineTo(0, -1.0); c.arc(0, 0, 1.0, -Math.PI / 2, Math.PI / 2); c.lineTo(-1.1, 1.0); c.closePath(); }
    else { c.moveTo(-1.1, -1.0); c.quadraticCurveTo(0.4, -1.0, 1.1, 0); c.quadraticCurveTo(0.4, 1.0, -1.1, 1.0); c.quadraticCurveTo(-0.6, 0, -1.1, -1.0); c.closePath(); }
    if (L.real) D.fs(c, D.grad(c, 0, -1, 0, 1, ['#3a3f46', '#1b1e22']), '#000', 0.05); else D.fs(c, L.th.paper, L.th.ink, 0.08);
    if (g === 'xor' || g === 'xnor') { c.beginPath(); c.moveTo(-1.4, -1.0); c.quadraticCurveTo(-0.9, 0, -1.4, 1.0); c.lineWidth = 0.08; c.strokeStyle = L.real ? '#3a3f46' : L.th.ink; c.stroke(); }
    const bubble = /^n|xnor/.test(g) || g === 'not';
    const tip = g === 'not' || g === 'buffer' ? 0.9 : base === 'and' ? 1.0 : 1.1;
    if (bubble) { D.circle(c, tip + 0.2, 0, 0.2); D.fs(c, L.real ? '#2a2e34' : L.th.paper, L.real ? '#000' : L.th.ink, 0.07); }
  }
  for (const g in GATES) {
    const G = GATES[g];
    const pins = G.one ? [{ n: 'A', x: -2, y: 0 }, { n: 'Y', x: 2, y: 0 }] : [{ n: 'A', x: -2, y: -1 }, { n: 'B', x: -2, y: 1 }, { n: 'Y', x: 2, y: 0 }];
    def(g, { name: G.n + ' gate', cat: 'logic', pins, box: [-2, -1.2, 4, 2.4], keys: G.n.toLowerCase() + ' gate logic digital boolean',
      props: [range('vl', 'Logic supply', 'V', 5, 1.8, 15, 0.1)],
      model: logicModel(G.one ? [0] : [0, 1], [G.one ? 1 : 2], bits => [G.f(bits[0], bits[1])]),
      draw(c, p, rt, L) {
        if (G.one) D.lead(c, -2, 0, -1.1, 0, L); else { D.lead(c, -2, -1, -0.95, -1, L); D.lead(c, -2, 1, -0.95, 1, L); }
        if (g === 'xor' || g === 'xnor') { D.lead(c, -2, -1, -1.3, -1, L); D.lead(c, -2, 1, -1.3, 1, L); }
        D.lead(c, 2, 0, 1.2, 0, L);
        gateShape(c, L, g);
        D.text(c, G.n, -0.25, 0, 0.36, L.real ? '#e3e6ea' : L.th.ink, L, 'center', 700);
        if (rt && rt.q && rt.q[0] && L.real) D.glow(c, 1.9, 0, 0.6, '255,200,60', 0.7);
      }, label: () => '' });
  }

  def('dff', { name: 'D flip-flop', cat: 'logic', pins: [{ n: 'D', x: -3, y: -1 }, { n: 'CLK', x: -3, y: 1 }, { n: 'Q', x: 3, y: -1 }, { n: 'Q̄', x: 3, y: 1 }], box: [-3, -2, 6, 4], keys: 'd flip flop latch memory register clock edge',
    props: [range('vl', 'Logic supply', 'V', 5, 1.8, 15, 0.1)],
    model: logicModel([0, 1], [2, 3], (b, st) => {
      if (b[1] && !st.clk) st.q = st.d;
      st.next = { clk: b[1], d: b[0] };
      return [st.q, 1 - st.q];
    }, { q: 0, d: 0, clk: 0, accept: st => { if (st.next) { st.clk = st.next.clk; st.d = st.next.d; } } }),
    draw(c, p, rt, L) {
      for (const pn of this.pins) D.lead(c, pn.x, pn.y, Math.sign(pn.x) * 1.6, pn.y, L);
      chip(c, L, -1.6, -1.8, 3.2, 3.6, '');
      const col = L.real ? '#c9ced4' : L.th.ink;
      D.text(c, 'D', -1.15, -1, 0.42, col, L); D.text(c, 'Q', 1.15, -1, 0.42, col, L); D.text(c, 'Q̄', 1.15, 1, 0.42, col, L);
      c.beginPath(); c.moveTo(-1.6, 0.7); c.lineTo(-1.2, 1); c.lineTo(-1.6, 1.3); c.lineWidth = 0.06; c.strokeStyle = col; c.stroke();
      if (L.real && rt && rt.q) { if (rt.q[0]) D.glow(c, 2.4, -1, 0.6, '255,200,60', 0.7); }
    }, label: () => '' });

  const CNTPINS = [{ n: 'CLK', x: -3, y: -1 }, { n: 'RST', x: -3, y: 1 }, { n: 'Q0', x: 3, y: -3 }, { n: 'Q1', x: 3, y: -1 }, { n: 'Q2', x: 3, y: 1 }, { n: 'Q3', x: 3, y: 3 }];
  def('counter', { name: '4-bit counter', cat: 'logic', pins: CNTPINS, box: [-3, -3.6, 6, 7.2], keys: 'binary counter 4 bit 74hc393 ripple count',
    props: [range('vl', 'Logic supply', 'V', 5, 1.8, 15, 0.1)],
    model: logicModel([0, 1], [2, 3, 4, 5], (b, st) => {
      let m = st.n;
      if (b[1]) m = 0; else if (b[0] && !st.clk) m = (m + 1) & 15;
      st.nn = m; st.nc = b[0];
      return [m & 1, (m >> 1) & 1, (m >> 2) & 1, (m >> 3) & 1];
    }, { n: 0, nn: 0, clk: 0, accept: st => { st.clk = st.nc; st.n = st.nn; } }),
    draw(c, p, rt, L) {
      for (const pn of CNTPINS) D.lead(c, pn.x, pn.y, Math.sign(pn.x) * 1.7, pn.y, L);
      chip(c, L, -1.7, -3.5, 3.4, 7, 'COUNT');
      pinLabels(c, L, CNTPINS.map(q => ({ n: q.n, x: Math.sign(q.x) * 1.15, y: q.y })), 0, 0.32);
      if (rt && rt.q) { let v = 0; rt.q.forEach((b, i) => { v |= b << i; if (b && L.real) D.glow(c, 2.4, -3 + i * 2, 0.55, '255,200,60', 0.7); }); D.text(c, '= ' + v, 0, 2.6, 0.42, L.real ? '#ffd23a' : L.th.ink, L); }
    }, label: () => '' });

  const DEC_IN = [{ n: 'A', x: -3, y: -3 }, { n: 'B', x: -3, y: -1 }, { n: 'C', x: -3, y: 1 }, { n: 'D', x: -3, y: 3 }];
  const DEC_OUT = 'abcdefg'.split('').map((s, i) => ({ n: s, x: 3, y: -6 + i * 2 }));
  const SEG = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71];
  def('decoder7', { name: '7-segment decoder', cat: 'logic', pins: DEC_IN.concat(DEC_OUT), box: [-3, -6.6, 6, 13.2], keys: 'bcd decoder seven segment driver 7447 4511 hex',
    props: [range('vl', 'Logic supply', 'V', 5, 1.8, 15, 0.1)],
    model: logicModel([0, 1, 2, 3], [4, 5, 6, 7, 8, 9, 10], b => { const v = b[0] | b[1] << 1 | b[2] << 2 | b[3] << 3; const m = SEG[v]; return [0, 1, 2, 3, 4, 5, 6].map(i => (m >> i) & 1); }),
    draw(c, p, rt, L) {
      for (const pn of this.pins) D.lead(c, pn.x, pn.y, Math.sign(pn.x) * 1.7, pn.y, L);
      chip(c, L, -1.7, -6.5, 3.4, 13, '');
      pinLabels(c, L, this.pins.map(q => ({ n: q.n, x: Math.sign(q.x) * 1.15, y: q.y })), 0, 0.34);
      D.text(c, 'BCD→7', 0, 0, 0.42, L.real ? '#e3e6ea' : L.th.ink, L, 'center', 700);
    }, label: () => '' });

  def('clock', { name: 'Clock (pulse source)', cat: 'logic', pins: [{ n: 'OUT', x: 2, y: 0 }], groundPin: undefined, box: [-1.6, -1.2, 3.6, 2.4], keys: 'clock pulse oscillator square wave timing logic',
    props: [range('f', 'Frequency', 'Hz', 1, 0.1, 1000, 0.1), range('vl', 'High level', 'V', 5, 1.8, 15, 0.1)],
    model(p, n, E, rt) {
      const s = E.V(n[0], 0, sim => ((sim.t * p.props.f) % 1) < 0.5 ? p.props.vl : 0, 25);
      s.maxDt = () => 1 / (p.props.f * 40);
      return { publish(sim, rt) { rt.on = ((sim.t * p.props.f) % 1) < 0.5; } };
    },
    draw(c, p, rt, L) {
      D.lead(c, 2, 0, 1.2, 0, L);
      if (L.real) { D.rr(c, -1.5, -1.1, 2.7, 2.2, 0.2); D.fs(c, D.grad(c, 0, -1, 0, 1, ['#3f6fb5', '#264a80']), '#1a2c4a', 0.05); }
      else { D.rr(c, -1.5, -1.1, 2.7, 2.2, 0.05); D.fs(c, L.th.paper, L.th.ink, 0.08); }
      const col = L.real ? '#fff' : L.th.ink;
      D.line(c, [-1.1, 0.4, -0.7, 0.4, -0.7, -0.4, -0.2, -0.4, -0.2, 0.4, 0.3, 0.4, 0.3, -0.4, 0.8, -0.4], 0.08, col);
      if (L.real && rt && rt.on) D.glow(c, 1.6, 0, 0.6, '255,200,60', 0.8);
    }, label: p => fmt(p.props.f, 'Hz') });

  def('hall', { name: 'Hall-effect sensor', cat: 'sensors', pins: [{ n: 'VCC', x: -2, y: 2 }, { n: 'GND', x: 0, y: 2 }, { n: 'OUT', x: 2, y: 2 }], box: [-2.2, -1.6, 4.4, 3.6], keys: 'hall effect sensor magnet magnetic a3144 switch',
    props: [bool('magnet', 'Magnet nearby', false)], tap: p => { p.props.magnet = !p.props.magnet; return true; },
    model(p, n, E) {
      E.R(n[0], n[1], 5000); E.R(n[0], n[2], 10000);
      E.SW(n[2], n[1], sim => p.props.magnet && sim.nodeV(n[0]) - sim.nodeV(n[1]) > 2.5, 20, 1e9);
      return {};
    },
    draw(c, p, rt, L) {
      for (const x of [-2, 0, 2]) D.lead(c, x, 2, x * 0.3, 0.4, L);
      if (L.real) { c.beginPath(); c.moveTo(-1, 0.5); c.lineTo(-1, -0.6); c.lineTo(-0.7, -0.9); c.lineTo(0.7, -0.9); c.lineTo(1, -0.6); c.lineTo(1, 0.5); c.closePath(); D.fs(c, D.grad(c, -1, 0, 1, 0, ['#2a2e34', '#4a5059', '#1b1e22'])); D.text(c, 'HALL', 0, -0.2, 0.34, '#cfd3d8', L, 'center', 700); }
      else { D.rr(c, -1.1, -0.9, 2.2, 1.4, 0.05); D.fs(c, L.th.paper, L.th.ink, 0.08); D.text(c, 'H', 0, -0.2, 0.6, L.th.ink, L, 'center', 700); }
      if (p.props.magnet) { D.rr(c, -1.2, -1.55, 1.2, 0.5, 0.06); D.fs(c, '#d33a2c'); D.rr(c, 0, -1.55, 1.2, 0.5, 0.06); D.fs(c, '#3a6fd8'); }
      D.text(c, 'V', -2, 2.6, 0.3, L.th.muted, L); D.text(c, 'G', 0, 2.6, 0.3, L.th.muted, L); D.text(c, 'O', 2, 2.6, 0.3, L.th.muted, L);
    }, label: p => p.props.magnet ? 'magnet near' : '' });

  /* ======================= BREADBOARD & LABELS ======================= */
  const BB_COLS = 30;
  const bbPins = (() => {
    const pins = [];
    // top rails: y=-4 (+), y=-3 (−)
    for (const [y, nm] of [[-4, '+'], [-3, '−']]) for (let x = 0; x < BB_COLS; x++) pins.push({ n: nm, x, y, rail: true });
    for (let r = 0; r < 5; r++) for (let x = 0; x < BB_COLS; x++) pins.push({ n: 'abcde'[r] + (x + 1), x, y: r });
    for (let r = 0; r < 5; r++) for (let x = 0; x < BB_COLS; x++) pins.push({ n: 'fghij'[r] + (x + 1), x, y: r + 8 });
    for (const [y, nm] of [[15, '+'], [16, '−']]) for (let x = 0; x < BB_COLS; x++) pins.push({ n: nm, x, y, rail: true });
    return pins;
  })();
  const bbLinks = (() => {
    const L = [], idx = (y, x) => bbPins.findIndex(p => p.x === x && p.y === y);
    for (const y of [-4, -3, 15, 16]) L.push(Array.from({ length: BB_COLS }, (_, x) => idx(y, x)));
    for (let x = 0; x < BB_COLS; x++) { L.push([0, 1, 2, 3, 4].map(r => idx(r, x))); L.push([8, 9, 10, 11, 12].map(r => idx(r, x))); }
    return L;
  })();
  def('breadboard', { name: 'Breadboard', cat: 'misc', pins: bbPins, links: bbLinks, under: true, box: [-1, -5, BB_COLS + 1, 23], keys: 'breadboard solderless prototype board strips rails', hidePins: true,
    draw(c, p, rt, L) {
      const W = BB_COLS + 1;
      D.rr(c, -1, -5, W, 23, 0.35); D.fs(c, L.real ? '#f4f1ea' : L.th.paper, L.real ? '#cfc8b8' : L.th.ink, 0.06);
      c.fillStyle = L.real ? '#e6e0d2' : L.th.grid; c.fillRect(-1, 5.6, W, 1.8);
      for (const [y, col] of [[-4.6, '#d33a2c'], [-2.4, '#3a6fd8'], [14.4, '#d33a2c'], [16.6, '#3a6fd8']]) { c.fillStyle = L.real ? col : L.th.muted; c.fillRect(-0.6, y - 0.04, W - 0.8, 0.08); }
      c.fillStyle = L.real ? '#3c3a35' : L.th.muted;
      for (const q of bbPins) c.fillRect(q.x - 0.17, q.y - 0.17, 0.34, 0.34);
      const lab = L.real ? '#9b927f' : L.th.muted;
      for (let r = 0; r < 5; r++) { D.text(c, 'abcde'[r], -0.6, r, 0.36, lab, L); D.text(c, 'fghij'[r], -0.6, r + 8, 0.36, lab, L); }
      for (let x = 0; x < BB_COLS; x += 5) { D.text(c, String(x + 1), x, -1.6, 0.34, lab, L); D.text(c, String(x + 1), x, 13.7, 0.34, lab, L); }
      D.text(c, '+', -0.6, -4, 0.5, '#d33a2c', L, 'center', 800); D.text(c, '−', -0.6, -3, 0.5, '#3a6fd8', L, 'center', 800);
      D.text(c, '+', -0.6, 15, 0.5, '#d33a2c', L, 'center', 800); D.text(c, '−', -0.6, 16, 0.5, '#3a6fd8', L, 'center', 800);
    }, label: () => '' });

  def('netlabel', { name: 'Net label (named link)', cat: 'misc', pins: [{ n: 'net', x: -2, y: 0 }], box: [-2, -0.8, 4, 1.6], keys: 'net label name link tag connect wireless jump',
    props: [{ k: 'text', l: 'Name (same name = connected)', t: 'text', def: 'A' }],
    draw(c, p, rt, L) {
      D.lead(c, -2, 0, -1.2, 0, L);
      c.beginPath(); c.moveTo(-1.2, 0); c.lineTo(-0.7, -0.55); c.lineTo(1.7, -0.55); c.lineTo(1.7, 0.55); c.lineTo(-0.7, 0.55); c.closePath();
      D.fs(c, L.real ? '#fff4d6' : L.th.paper, L.real ? '#c99a1c' : L.th.ink, 0.07);
      D.text(c, String(p.props.text || '').slice(0, 8), 0.5, 0, 0.5, L.real ? '#6b4f00' : L.th.ink, L, 'center', 700);
    }, label: () => '' });

  const MATS = { copper: [0.01, 'Copper'], aluminium: [0.02, 'Aluminium foil'], steel: [0.2, 'Steel nail'], graphite: [400, 'Pencil graphite'], salt: [3000, 'Salt water'], water: [150000, 'Tap water'], skin: [1e6, 'Skin'], wood: [1e10, 'Dry wood'], plastic: [1e13, 'Plastic'], glass: [1e14, 'Glass'], air: [1e15, 'Air gap'] };
  SL.MATS = MATS;
  def('material', { name: 'Material sample', cat: 'misc', pins: [{ n: '1', x: -2, y: 0 }, { n: '2', x: 2, y: 0 }], box: [-2, -1, 4, 2], keys: 'material conductor insulator test sample copper plastic wood',
    props: [sel('mat', 'Material', 'copper', Object.keys(MATS).map(k => [k, MATS[k][1]]))],
    tap: p => { const k = Object.keys(MATS); p.props.mat = k[(k.indexOf(p.props.mat) + 1) % k.length]; return true; },
    model(p, n, E) { const r = E.R(n[0], n[1], () => MATS[p.props.mat][0]); return { publish(sim, rt) { rt.I = r.cur(sim.x, sim); } }; },
    draw(c, p, rt, L) {
      const m = p.props.mat;
      D.lead(c, -2, 0, -1.3, 0, L); D.lead(c, 1.3, 0, 2, 0, L);
      const col = { copper: '#c77b3a', aluminium: '#c9ced4', steel: '#7d8691', graphite: '#3a3f46', salt: '#bfe3ff', water: '#9fd0ff', skin: '#e8b49a', wood: '#b07a45', plastic: '#e85d75', glass: 'rgba(200,230,255,.6)', air: 'rgba(0,0,0,0)' }[m];
      if (!L.real) { D.rr(c, -1.3, -0.5, 2.6, 1, 0.1); D.fs(c, L.th.paper, L.th.ink, 0.07); D.text(c, MATS[m][1].split(' ')[0], 0, 0, 0.42, L.th.ink, L); return; }
      D.circle(c, -1.3, 0, 0.25); D.fs(c, '#d33', '#700', 0.03); D.circle(c, 1.3, 0, 0.25); D.fs(c, '#222', '#000', 0.03);
      D.rr(c, -1.1, -0.45, 2.2, 0.9, 0.12); D.fs(c, col, m === 'air' ? 'rgba(120,120,120,.5)' : 'rgba(0,0,0,.3)', 0.04);
      D.text(c, MATS[m][1], 0, -0.95, 0.4, L.th.muted, L, 'center', 650);
    }, label: () => '' });

  def('note', { name: 'Text note', cat: 'misc', pins: [], box: [-3, -1, 6, 2], keys: 'note text label comment annotation sticky',
    props: [{ k: 'text', l: 'Text', t: 'text', def: 'Note' }],
    draw(c, p, rt, L) {
      const s = String(p.props.text || ''); const w = Math.max(3, Math.min(14, s.length * 0.34 + 1));
      D.rr(c, -w / 2, -0.8, w, 1.6, 0.15); D.fs(c, L.real ? '#fff3a8' : L.th.paper, L.real ? '#d8c25a' : L.th.ink, 0.05);
      D.text(c, s.slice(0, 40), 0, 0, 0.6, L.real ? '#4a4000' : L.th.ink, L, 'center', 600);
    }, label: () => '' });
})();
