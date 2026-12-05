/* Spark Lab — circuit simulator.
 * Modified nodal analysis with Newton–Raphson for diodes, transistors and op-amps,
 * backward-Euler time steps for capacitors, inductors and motors, and event-style
 * updates for logic chips, 555 timers and relays.
 * Shared by the lessons, the workshop and the component guide.
 */
(function () {
  'use strict';
  const SL = window.SL = window.SL || {};
  const VT = 0.025852;
  const PARTS = () => SL.PARTS;

  /* ---------- geometry ---------- */
  function rotPt(x, y, rot, flip) {
    if (flip) x = -x;
    switch (rot & 3) {
      case 1: return [-y, x];
      case 2: return [-x, -y];
      case 3: return [y, -x];
      default: return [x, y];
    }
  }
  function pinsOf(part) {
    const T = PARTS()[part.type];
    if (!T) return [];
    return T.pins ? (typeof T.pins === 'function' ? T.pins(part) : T.pins) : [];
  }
  function pinWorld(part, i) {
    const pin = pinsOf(part)[i];
    const [dx, dy] = rotPt(pin.x, pin.y, part.rot || 0, part.flip);
    return [part.x + dx, part.y + dy];
  }
  SL.rotPt = rotPt; SL.pinsOf = pinsOf; SL.pinWorld = pinWorld;

  /* ---------- small dense solver ---------- */
  function solve(A, b, n) {
    // Gaussian elimination with partial pivoting, in place. Returns false if singular.
    for (let k = 0; k < n; k++) {
      let p = k, max = Math.abs(A[k * n + k]);
      for (let i = k + 1; i < n; i++) { const v = Math.abs(A[i * n + k]); if (v > max) { max = v; p = i; } }
      if (max < 1e-18) return false;
      if (p !== k) {
        for (let j = k; j < n; j++) { const t = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = t; }
        const t = b[k]; b[k] = b[p]; b[p] = t;
      }
      const piv = A[k * n + k];
      for (let i = k + 1; i < n; i++) {
        const f = A[i * n + k] / piv;
        if (f === 0) continue;
        A[i * n + k] = 0;
        for (let j = k + 1; j < n; j++) A[i * n + j] -= f * A[k * n + j];
        b[i] -= f * b[k];
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      let s = b[i];
      for (let j = i + 1; j < n; j++) s -= A[i * n + j] * b[j];
      b[i] = s / A[i * n + i];
    }
    return true;
  }

  function safeExp(x) { return x > 80 ? Math.exp(80) * (1 + x - 80) : Math.exp(x); }
  function pnjlim(vnew, vold, vt, vcrit) {
    if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
      if (vold > 0) { const arg = 1 + (vnew - vold) / vt; vnew = arg > 0 ? vold + vt * Math.log(arg) : vcrit; }
      else vnew = vt * Math.log(vnew / vt);
    }
    return vnew;
  }

  /* ---------- the stamping context ---------- */
  class Stamp {
    constructor() { this.n = 0; this.A = null; this.b = null; }
    reset(n) {
      if (!this.A || this.A.length !== n * n) { this.A = new Float64Array(n * n); this.b = new Float64Array(n); }
      else { this.A.fill(0); this.b.fill(0); }
      this.n = n;
    }
    // matrix index of node k (1-based nodes, 0 = ground)
    g(a, b, G) { // conductance between nodes a and b
      const n = this.n, A = this.A;
      if (a) A[(a - 1) * n + (a - 1)] += G;
      if (b) A[(b - 1) * n + (b - 1)] += G;
      if (a && b) { A[(a - 1) * n + (b - 1)] -= G; A[(b - 1) * n + (a - 1)] -= G; }
    }
    i(a, b, I) { // current I flowing from a through the element to b (leaves a, enters b)
      if (a) this.b[a - 1] -= I;
      if (b) this.b[b - 1] += I;
    }
    a(r, c, v) { if (r && c) this.A[(r - 1) * this.n + (c - 1)] += v; }
    rhs(r, v) { if (r) this.b[r - 1] += v; }
  }

  /* ---------- elements ---------- */
  // Every element: nodes[], nb (branch count), stamp(S, x, sim), currents(x) -> per-node currents into the element,
  // optional accept(x, sim), update(x, sim) -> true if a digital state changed, maxDt(sim).
  function V(x, k) { return k ? x[k - 1] : 0; }

  function Resistor(a, b, r) { // r: number or function(sim) -> ohms
    return {
      nodes: [a, b], nb: 0, r,
      R(sim) { const v = typeof this.r === 'function' ? this.r(sim) : this.r; return Math.max(1e-6, v); },
      stamp(S, x, sim) { S.g(a, b, 1 / this.R(sim)); },
      cur(x, sim) { return (V(x, a) - V(x, b)) / this.R(sim); }
    };
  }

  function VSource(a, b, v, rint) { // a = +, b = −; branch current flows from + out into the circuit
    return {
      nodes: [a, b], nb: 1, v, rint: rint || 0,
      val(sim) { return typeof this.v === 'function' ? this.v(sim) : this.v; },
      ri(sim) { return typeof this.rint === 'function' ? this.rint(sim) : this.rint; },
      stamp(S, x, sim) {
        const k = sim.nn + this.br + 1; // matrix row/col (1-based like nodes)
        // branch current I_k flows from b through the source to a (source pushes current out of +)
        S.a(a, k, -1); S.a(b, k, 1);
        S.a(k, a, 1); S.a(k, b, -1); S.a(k, k, this.ri(sim));
        S.rhs(k, this.val(sim));
      },
      cur(x, sim) { return x[sim.nn + this.br]; }, // current delivered out of +
      terms(x, sim) { const c = this.cur(x, sim); return [-c, c]; }
    };
  }

  function ISource(a, b, i) { // pushes current i out of a... convention: current flows from a to b through the source
    return {
      nodes: [a, b], nb: 0, iv: i,
      val(sim) { return typeof this.iv === 'function' ? this.iv(sim) : this.iv; },
      stamp(S, x, sim) { S.i(a, b, this.val(sim)); },
      cur(x, sim) { return this.val(sim); }
    };
  }

  function Capacitor(a, b, C, opt) {
    return {
      nodes: [a, b], nb: 0, C, v0: (opt && opt.v0) || 0, vnow: 0, ilast: 0, reactive: true,
      stamp(S, x, sim) { const G = this.C / sim.dt; S.g(a, b, G); S.i(b, a, G * this.v0); },
      cur(x, sim) { return this.C / sim.dt * ((V(x, a) - V(x, b)) - this.v0); },
      accept(x, sim) { this.ilast = this.cur(x, sim); this.v0 = V(x, a) - V(x, b); this.vnow = this.v0; }
    };
  }

  function Inductor(a, b, L) {
    return {
      nodes: [a, b], nb: 0, L, i0: 0, reactive: true,
      stamp(S, x, sim) { const G = sim.dt / this.L; S.g(a, b, G); S.i(a, b, this.i0); },
      cur(x, sim) { return this.i0 + sim.dt / this.L * (V(x, a) - V(x, b)); },
      accept(x, sim) { this.i0 = this.cur(x, sim); }
    };
  }

  // Diode / LED / zener. p: {is, n, bv (reverse breakdown, optional), rs}
  function Diode(a, b, p) {
    const nvt = p.n * VT;
    const vcrit = nvt * Math.log(nvt / (Math.SQRT2 * p.is));
    return {
      nodes: [a, b], nb: 0, p, vd: 0, vr: 0, nonlinear: true, id: 0, open: false,
      stamp(S, x, sim) {
        if (this.open) { S.g(a, b, 1e-12); return; }
        let vd = V(x, a) - V(x, b);
        let id, gd;
        if (p.bv) { // zener: forward diode + reverse breakdown diode
          const raw = vd;
          const vf = pnjlim(vd, this.vd, nvt, vcrit);
          const vr = pnjlim(-vd - p.bv, this.vr, nvt, vcrit);
          // choose whichever limited value moved less from the raw guess
          vd = Math.abs(vf - vd) < Math.abs((-vr - p.bv) - vd) ? vf : -vr - p.bv;
          if (Math.abs(vd - raw) > 1e-7) sim.limited = true;
          this.vd = vd; this.vr = -vd - p.bv;
          const ef = safeExp(vd / nvt), er = safeExp((-vd - p.bv) / nvt);
          id = p.is * (ef - 1) - p.is * (er - 1);
          gd = p.is / nvt * ef + p.is / nvt * er;
        } else {
          const raw = vd; vd = pnjlim(vd, this.vd, nvt, vcrit); this.vd = vd;
          if (Math.abs(vd - raw) > 1e-7) sim.limited = true;
          const e = safeExp(vd / nvt);
          id = p.is * (e - 1); gd = p.is / nvt * e;
        }
        gd += 1e-12;
        S.g(a, b, gd); S.i(a, b, id - gd * vd);
      },
      cur(x) {
        if (this.open) return (V(x, a) - V(x, b)) * 1e-12;
        const vd = V(x, a) - V(x, b);
        let id = p.is * (safeExp(vd / nvt) - 1);
        if (p.bv) id -= p.is * (safeExp((-vd - p.bv) / nvt) - 1);
        return id;
      },
      accept(x) { this.id = this.cur(x); }
    };
  }

  // Generic nonlinear multi-terminal element: f(vnodes) -> {I:[currents into each terminal], G:[[dI_k/dv_j]]}
  function stampNL(S, nodes, v, I, G) {
    for (let k = 0; k < nodes.length; k++) {
      const r = nodes[k]; if (!r) continue;
      let s = I[k];
      for (let j = 0; j < nodes.length; j++) {
        const c = nodes[j], g = G[k][j];
        if (!g) continue;
        s -= g * v[j];
        if (c) S.a(r, c, g);
      }
      S.rhs(r, -s);
    }
  }

  // Bipolar transistor (Ebers–Moll). pol = 1 NPN, -1 PNP. nodes c, b, e.
  function BJT(c, b, e, pol, p) {
    const is = p.is || 1e-14, bf = p.bf || 200, br = p.br || 2;
    const vcrit = VT * Math.log(VT / (Math.SQRT2 * is));
    const el = {
      nodes: [c, b, e], nb: 0, nonlinear: true, vbe: 0, vbc: 0, ic: 0, ib: 0,
      eval(x, limit, sim) {
        let vbe = pol * (V(x, b) - V(x, e)), vbc = pol * (V(x, b) - V(x, c));
        if (limit) {
          const r1 = vbe, r2 = vbc;
          vbe = pnjlim(vbe, this.vbe, VT, vcrit); vbc = pnjlim(vbc, this.vbc, VT, vcrit); this.vbe = vbe; this.vbc = vbc;
          if (Math.abs(vbe - r1) > 1e-7 || Math.abs(vbc - r2) > 1e-7) sim.limited = true;
        }
        const ebe = safeExp(vbe / VT), ebc = safeExp(vbc / VT);
        const ibe = is / bf * (ebe - 1), ibc = is / br * (ebc - 1), ict = is * (ebe - ebc);
        const gbe = is / bf / VT * ebe + 1e-12, gbc = is / br / VT * ebc + 1e-12, gmf = is / VT * ebe, gmr = is / VT * ebc;
        const Ic = ict - ibc, Ib = ibe + ibc;
        // derivatives wrt (vc, vb, ve) — independent of polarity (pol^2 = 1)
        const dIc = [gmr + gbc, gmf - gmr - gbc, -gmf];
        const dIb = [-gbc, gbe + gbc, -gbe];
        const dIe = [-(dIc[0] + dIb[0]), -(dIc[1] + dIb[1]), -(dIc[2] + dIb[2])];
        // linearisation point in node voltages consistent with limited junction voltages
        const vb0 = V(x, b), ve = vb0 - pol * vbe, vc = vb0 - pol * vbc;
        return { I: [pol * Ic, pol * Ib, -pol * (Ic + Ib)], G: [dIc, dIb, dIe], v: [vc, vb0, ve] };
      },
      stamp(S, x, sim) { const r = this.eval(x, true, sim); stampNL(S, this.nodes, r.v, r.I, r.G); S.g(c, e, 1e-12); },
      curs(x) { return this.eval(x, false).I; },
      accept(x) { const I = this.curs(x); this.ic = pol * I[0]; this.ib = pol * I[1]; }
    };
    return el;
  }

  // MOSFET (square law, smooth). pol = 1 N-channel, -1 P-channel. nodes d, g, s.
  function MOS(d, g, s, pol, p) {
    const vth = p.vth || 2, K = p.k || 1, lam = 0.01, sm = 0.04;
    return {
      nodes: [d, g, s], nb: 0, nonlinear: true, id: 0,
      eval(x) {
        let vd = pol * V(x, d), vg = pol * V(x, g), vs = pol * V(x, s);
        let swap = false;
        if (vd < vs) { const t = vd; vd = vs; vs = t; swap = true; }
        const vgs = vg - vs, vds = vd - vs;
        const z = (vgs - vth) / sm;
        const vov = z > 30 ? vgs - vth : sm * Math.log1p(Math.exp(z));
        const dvov = z > 30 ? 1 : 1 / (1 + Math.exp(-z));
        let Id, gm, gds;
        if (vds < vov) { Id = K * (vov * vds - vds * vds / 2) * (1 + lam * vds); gm = K * vds * (1 + lam * vds) * dvov; gds = K * (vov - vds) * (1 + lam * vds) + K * (vov * vds - vds * vds / 2) * lam; }
        else { Id = K / 2 * vov * vov * (1 + lam * vds); gm = K * vov * (1 + lam * vds) * dvov; gds = K / 2 * vov * vov * lam; }
        gds += 1e-9;
        Id += 1e-9 * vds;
        // currents into (D, G, S) in "high side/low side" frame, then map back
        // dId/d(vhi, vg, vlo)
        let I = [Id, 0, -Id], G = [[gds, gm, -gm - gds], [0, 0, 0], [-gds, -gm, gm + gds]];
        if (swap) { I = [-Id, 0, Id]; G = [[gm + gds, -gm, -gds], [0, 0, 0], [-gm - gds, gm, gds]]; }
        return { I: I.map(v => pol * v), G, v: [V(x, d), V(x, g), V(x, s)] };
      },
      stamp(S, x) { const r = this.eval(x); stampNL(S, this.nodes, r.v, r.I, r.G); },
      curs(x) { return this.eval(x).I; },
      accept(x) { this.id = this.curs(x)[0]; }
    };
  }

  // Controlled voltage source: V(out) − V(ref) = f(inputs) with output resistance rout.
  // f(vals) returns the value; derivatives are taken numerically. Optional `from`: the output current is drawn from that node instead of `ref`.
  function VCtl(out, ref, inputs, f, rout, from) {
    return {
      nodes: [out, ref].concat(inputs, from ? [from] : []), nb: 1, nonlinear: true, f, rout: rout || 0,
      stamp(S, x, sim) {
        const k = sim.nn + this.br + 1;
        const vals = inputs.map(n => V(x, n));
        const val = this.f(vals, sim), der = [];
        for (let j = 0; j < vals.length; j++) { const o = vals[j]; vals[j] = o + 1e-6; der.push((this.f(vals, sim) - val) / 1e-6); vals[j] = o; }
        S.a(out, k, -1);
        if (from) S.a(from, k, 1); else S.a(ref, k, 1);
        S.a(k, out, 1); S.a(k, ref, -1); S.a(k, k, this.rout);
        let rhs = val;
        for (let j = 0; j < inputs.length; j++) { if (!der[j]) continue; S.a(k, inputs[j], -der[j]); rhs -= der[j] * vals[j]; }
        S.rhs(k, rhs);
      },
      cur(x, sim) { return x[sim.nn + this.br]; },
      terms(x, sim) { const c = this.cur(x, sim), t = this.nodes.map(() => 0); t[0] = -c; if (from) t[t.length - 1] = c; else t[1] = c; return t; }
    };
  }

  // Switch (resistance chosen by a predicate evaluated each step)
  function Switch(a, b, on, ron, roff) {
    return {
      nodes: [a, b], nb: 0, on, ron: ron || 0.01, roff: roff || 1e9,
      R(sim) { return this.on(sim) ? this.ron : this.roff; },
      stamp(S, x, sim) { S.g(a, b, 1 / this.R(sim)); },
      cur(x, sim) { return (V(x, a) - V(x, b)) / this.R(sim); }
    };
  }

  /* ---------- netlist ---------- */
  class UF {
    constructor() { this.p = new Map(); }
    find(k) { let p = this.p.get(k); if (p === undefined) { this.p.set(k, k); return k; } if (p === k) return k; const r = this.find(p); this.p.set(k, r); return r; }
    union(a, b) { const ra = this.find(a), rb = this.find(b); if (ra !== rb) this.p.set(ra, rb); }
  }
  const key = (x, y) => x + ',' + y;

  function onSeg(px, py, ax, ay, bx, by) {
    if (ax === bx) return px === ax && py > Math.min(ay, by) && py < Math.max(ay, by);
    if (ay === by) return py === ay && px > Math.min(ax, bx) && px < Math.max(ax, bx);
    return false;
  }

  // Connectivity: returns {uf, pinKey(part,i)}
  function connectivity(circuit) {
    const uf = new UF();
    const wires = circuit.wires || [];
    for (const w of wires) {
      const pts = w.pts;
      for (let i = 1; i < pts.length; i++) uf.union(key(pts[0][0], pts[0][1]), key(pts[i][0], pts[i][1]));
    }
    // T junctions: wire endpoints that sit on another wire's segment
    if (wires.length) {
      // bucket segments by grid cell rows/cols for speed
      const ends = [];
      for (const w of wires) { const p = w.pts; ends.push(p[0], p[p.length - 1]); }
      const pins = [];
      // breadboard holes only connect at a wire's ends, like a real jumper
      for (const part of circuit.parts) { const T = PARTS()[part.type]; if (T && T.under) continue; const n = pinsOf(part).length; for (let i = 0; i < n; i++) pins.push(pinWorld(part, i)); }
      const segs = new Map(); // key: 'h'+y or 'v'+x -> list of [a,b,wire]
      for (const w of wires) {
        const p = w.pts;
        for (let i = 1; i < p.length; i++) {
          const a = p[i - 1], b = p[i];
          const k = a[1] === b[1] ? 'h' + a[1] : a[0] === b[0] ? 'v' + a[0] : null;
          if (!k) continue;
          let l = segs.get(k); if (!l) segs.set(k, l = []);
          l.push([a, b]);
        }
      }
      for (const e of ends) {
        for (const k of ['h' + e[1], 'v' + e[0]]) {
          const l = segs.get(k); if (!l) continue;
          for (const [a, b] of l) if (onSeg(e[0], e[1], a[0], a[1], b[0], b[1])) uf.union(key(e[0], e[1]), key(a[0], a[1]));
        }
      }
      // a pin that a wire runs over is connected to it (what you see is what you get)
      for (const e of pins) {
        for (const k of ['h' + e[1], 'v' + e[0]]) {
          const l = segs.get(k); if (!l) continue;
          for (const [a, b] of l) if (onSeg(e[0], e[1], a[0], a[1], b[0], b[1])) uf.union(key(e[0], e[1]), key(a[0], a[1]));
        }
      }
    }
    // pins join the point they sit on; internal links (breadboard strips, switches' shared pins…)
    for (const part of circuit.parts) {
      const n = pinsOf(part).length;
      for (let i = 0; i < n; i++) { const [x, y] = pinWorld(part, i); uf.find(key(x, y)); }
      const T = PARTS()[part.type];
      const links = T && (typeof T.links === 'function' ? T.links(part) : T.links);
      if (part.type === 'netlabel') {
        const t = String((part.props && part.props.text) || '').trim().toLowerCase();
        if (t) { const k = 'label:' + t; uf.union(key(...pinWorld(part, 0)), k); }
      }
      if (links) for (const grp of links) { const k0 = key(...pinWorld(part, grp[0])); for (let j = 1; j < grp.length; j++) uf.union(k0, key(...pinWorld(part, grp[j]))); }
    }
    return uf;
  }

  /* ---------- simulator ---------- */
  class Sim {
    constructor() {
      this.S = new Stamp();
      this.t = 0; this.dt = 1e-3; this.x = new Float64Array(0);
      this.elements = []; this.nn = 0; this.nbr = 0;
      this.ok = true; this.warn = new Set(); this.speed = 1; this.slow = 1;
      this.version = -1;
    }
    // Build the netlist from a circuit {parts, wires}
    build(circuit) {
      const uf = connectivity(circuit);
      const P = PARTS();
      // ground: ground symbols, else negative of the first source, else nothing (gmin keeps it solvable)
      let gnd = null;
      for (const part of circuit.parts) if (part.type === 'ground') { const r = uf.find(key(...pinWorld(part, 0))); if (gnd === null) gnd = r; else uf.union(r, gnd); gnd = uf.find(gnd); }
      if (gnd === null) for (const part of circuit.parts) { const T = P[part.type]; if (T && T.groundPin !== undefined) { gnd = uf.find(key(...pinWorld(part, T.groundPin))); break; } }
      const nodeOf = new Map(); let nn = 0;
      const nodeFor = (k) => {
        const r = uf.find(k);
        if (gnd !== null && r === uf.find(gnd)) return 0;
        let n = nodeOf.get(r); if (n === undefined) { n = ++nn; nodeOf.set(r, n); }
        return n;
      };
      this.elements = []; this.parts = circuit.parts; this.digital = []; this.steppers = [];
      const self = this;
      const E = {
        node() { return ++nn; },
        add(el) { self.elements.push(el); return el; },
        R(a, b, r) { return E.add(Resistor(a, b, r)); },
        V(a, b, v, rint) { return E.add(VSource(a, b, v, rint)); },
        I(a, b, i) { return E.add(ISource(a, b, i)); },
        C(a, b, c, o) { return E.add(Capacitor(a, b, c, o)); },
        L(a, b, l) { return E.add(Inductor(a, b, l)); },
        D(a, b, p) { return E.add(Diode(a, b, p)); },
        Q(c, b, e, pol, p) { return E.add(BJT(c, b, e, pol, p || {})); },
        M(d, g, s, pol, p) { return E.add(MOS(d, g, s, pol, p || {})); },
        VCtl(out, ref, inputs, f, rout, from) { return E.add(VCtl(out, ref, inputs, f, rout, from)); },
        SW(a, b, on, ron, roff) { return E.add(Switch(a, b, on, ron, roff)); },
        digital(obj) { self.digital.push(obj); return obj; }
      };
      this.partNodes = new Map();
      for (const part of circuit.parts) {
        const T = P[part.type]; if (!T || !T.model) { part.rt = part.rt || {}; continue; }
        const n = pinsOf(part).map((_, i) => nodeFor(key(...pinWorld(part, i))));
        this.partNodes.set(part, n);
        const rt = part.rt = { v: n.map(() => 0), i: n.map(() => 0) };
        const start = this.elements.length;
        const hooks = T.model(part, n, E, rt) || {};
        rt._els = this.elements.slice(start);
        rt._hooks = hooks;
        if (hooks.step) this.steppers.push([hooks, rt, part]);
      }
      this.nn = nn;
      let nb = 0; for (const el of this.elements) { el.br = nb; nb += el.nb || 0; }
      this.nbr = nb;
      this.size = nn + nb;
      this.x = new Float64Array(this.size);
      this.nonlinear = this.elements.some(e => e.nonlinear);
      this.dynamic = this.elements.some(e => e.reactive || e.maxDt) || this.digital.length > 0 || this.steppers.length > 0;
      this.uf = uf; this.gndRoot = gnd === null ? null : uf.find(gnd);
      this.nodeOf = nodeOf;
      this.warn = new Set();
      this.t = 0; this.chooseDt();
      this.solveStep(true);
    }
    netNode(x, y) { const r = this.uf.find(key(x, y)); if (this.gndRoot !== null && r === this.gndRoot) return 0; const n = this.nodeOf.get(r); return n === undefined ? -1 : n; }
    nodeV(n) { return n > 0 ? this.x[n - 1] : 0; }
    chooseDt() {
      let dt = 1e-3;
      for (const el of this.elements) if (el.maxDt) dt = Math.min(dt, el.maxDt(this));
      for (const d of this.digital) if (d.maxDt) dt = Math.min(dt, d.maxDt(this));
      this.dt = Math.max(2e-7, dt);
    }
    newton(maxIter) {
      const S = this.S, n = this.size;
      let x = this.x;
      for (let it = 0; it < maxIter; it++) {
        S.reset(n); this.limited = false;
        for (const el of this.elements) el.stamp(S, x, this);
        for (let k = 0; k < this.nn; k++) S.A[k * n + k] += 1e-9; // gmin
        const b = S.b;
        if (!solve(S.A, b, n)) { this.ok = false; return false; }
        let conv = true;
        for (let k = 0; k < n; k++) {
          if (!isFinite(b[k])) { this.ok = false; return false; }
          if (Math.abs(b[k] - x[k]) > 1e-6 + 1e-5 * Math.abs(b[k])) conv = false;
        }
        x = this.x = Float64Array.from(b);
        if (!this.nonlinear || (conv && it > 0 && !this.limited)) { this.ok = true; return true; }
      }
      this.ok = true; // accept the best answer we have
      return false;
    }
    solveStep(first) {
      if (!this.size) { this.publish(); return; }
      this.newton(first ? 120 : 40);
      // digital parts react within the same step (limited so loops still oscillate)
      for (let r = 0; r < 3 && this.digital.length; r++) {
        let changed = false;
        for (const d of this.digital) if (d.update && d.update(this)) changed = true;
        if (!changed) break;
        this.newton(40);
      }
      for (const el of this.elements) if (el.accept) el.accept(this.x, this);
      for (const d of this.digital) if (d.accept) d.accept(this);
      for (const [h, rt, part] of this.steppers) h.step(this, rt, part);
      this.t += this.dt;
    }
    // Advance by real time `real` seconds; spends at most `budget` ms.
    advance(real, budget) {
      if (!this.size) { this.publish(); return; }
      if (!this.dynamic) { this.solveStep(false); this.publish(); this.slow = 1; return; }
      const want = Math.min(real, 0.05) * this.speed;
      const steps = Math.ceil(want / this.dt);
      const t0 = performance.now();
      let done = 0;
      for (; done < steps; done++) {
        this.solveStep(false);
        if ((done & 7) === 7 && performance.now() - t0 > budget) { done++; break; }
      }
      this.slow = steps ? Math.min(1, done / steps) : 1;
      this.chooseDt();
      this.publish();
    }
    publish() {
      // pin voltages and currents for drawing and checks
      for (const part of this.parts || []) {
        const rt = part.rt; const n = this.partNodes && this.partNodes.get(part);
        if (!rt || !n) continue;
        for (let i = 0; i < n.length; i++) rt.v[i] = this.nodeV(n[i]);
        if (rt._hooks && rt._hooks.publish) rt._hooks.publish(this, rt);
      }
    }
  }

  // currents flowing into each node of an element
  SL.elTerms = function (sim, el) {
    if (el.terms) return el.terms(sim.x, sim);
    if (el.curs) return el.curs(sim.x);
    const c = el.cur ? el.cur(sim.x, sim) : 0; return [c, -c];
  };
  // current through an element (positive = from its first node to its second)
  SL.elCurrent = function (sim, el) { return el.cur ? el.cur(sim.x, sim) : 0; };
  SL.Sim = Sim;
  SL.solveDense = solve;
  SL.VT = VT;
})();
