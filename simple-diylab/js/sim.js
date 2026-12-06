/* DIYLab — circuit simulator.
 * Modified nodal analysis with Newton iteration for diodes, transistors and op-amps,
 * backward-Euler companion models for capacitors and inductors, and behavioural parts
 * (logic, 555, microcontroller) that set sources between time steps.
 * Every voltage source is built with a small series resistance, so wires can never form
 * a loop of ideal sources and the matrix stays solvable; gmin ties floating nodes to ground.
 */
(function () {
  'use strict';
  var DL = window.DL = window.DL || {};
  var VT = 0.025852, GMIN = 1e-9;

  function pnjlim(vnew, vold, vt, vcrit) {
    if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
      if (vold > 0) {
        var arg = 1 + (vnew - vold) / vt;
        vnew = arg > 0 ? vold + vt * Math.log(arg) : vcrit;
      } else vnew = vt * Math.log(Math.max(vnew / vt, 1e-12));
    }
    return vnew;
  }
  function sexp(x) { return x < 80 ? Math.exp(x) : Math.exp(80) * (1 + x - 80); }

  /* ---------- dense LU with partial pivoting ---------- */
  function luFactor(A, n, piv) {
    for (var k = 0; k < n; k++) {
      var p = k, max = Math.abs(A[k * n + k]);
      for (var i = k + 1; i < n; i++) { var v = Math.abs(A[i * n + k]); if (v > max) { max = v; p = i; } }
      if (max < 1e-18) return false;
      piv[k] = p;
      if (p !== k) for (var j = 0; j < n; j++) { var tmp = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = tmp; }
      var d = A[k * n + k];
      for (i = k + 1; i < n; i++) {
        var f = A[i * n + k];
        if (f === 0) continue;
        f /= d; A[i * n + k] = f;
        var ri = i * n, rk = k * n;
        for (j = k + 1; j < n; j++) A[ri + j] -= f * A[rk + j];
      }
    }
    return true;
  }
  function luSolve(A, n, piv, b) {
    var i, j, s;
    for (i = 0; i < n; i++) { var p = piv[i]; if (p !== i) { s = b[i]; b[i] = b[p]; b[p] = s; } }
    for (i = 0; i < n; i++) { s = b[i]; for (j = 0; j < i; j++) s -= A[i * n + j] * b[j]; b[i] = s; }
    for (i = n - 1; i >= 0; i--) { s = b[i]; for (j = i + 1; j < n; j++) s -= A[i * n + j] * b[j]; b[i] = s / A[i * n + i]; }
  }

  /* ---------- elements ---------- */
  // Terminal t = {node, pin}; node 0 = ground. Row of node k is k-1.
  function Sim() { this.reset(); }
  var P = Sim.prototype;

  P.reset = function () {
    this.t = 0; this.parts = []; this.els = []; this.nl = []; this.dyn = false; this.ok = true; this.error = '';
    this.N = 1; this.nb = 0; this.x = null; this.st = {};
  };

  // circuit: {parts:[{id,type,props,...}], wires:[{a:{p,i},b:{p,i}}]}, defs: part definitions
  P.build = function (circuit, defs, keepState) {
    var oldSt = keepState ? this.st : {}, oldDyn = {};
    if (keepState) this.els.forEach(function (e) { if (e.key && e.save) oldDyn[e.key] = e.save(); });
    var oldT = keepState ? this.t : 0, oldV = null;
    // keep pin voltages so behavioural parts (555, logic, MCU) don't see a dead circuit right after a rebuild
    if (keepState && this.x && this.nodeOf) { oldV = {}; for (var pk in this.nodeOf) oldV[pk] = this.volt(this.nodeOf[pk]); }
    this.reset(); this.t = oldT; this.defs = defs;
    var self = this, parent = {}, pinKeys = [];
    function find(k) { while (parent[k] !== k) { parent[k] = parent[parent[k]]; k = parent[k]; } return k; }
    function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[a] = b; }
    var byId = {}, wireCount = {};
    circuit.parts.forEach(function (p) {
      var d = defs[p.type]; if (!d) return;
      byId[p.id] = p;
      for (var i = 0; i < d.pins.length; i++) { var k = p.id + ':' + i; parent[k] = k; pinKeys.push(k); }
    });
    var wires = [];
    circuit.wires.forEach(function (w) {
      var ka = w.a.p + ':' + w.a.i, kb = w.b.p + ':' + w.b.i;
      if (!(ka in parent) || !(kb in parent)) return;
      union(ka, kb); wires.push(w);
      wireCount[ka] = (wireCount[ka] || 0) + 1; wireCount[kb] = (wireCount[kb] || 0) + 1;
    });
    // ground: every ground pin; otherwise the first source's negative pin
    var groundRoot = null;
    circuit.parts.forEach(function (p) {
      var d = defs[p.type]; if (!d || d.ground === undefined) return;
      var r = find(p.id + ':' + d.ground);
      if (d.isGround) { if (groundRoot === null) groundRoot = r; else if (groundRoot !== r) { parent[r] = groundRoot; } }
    });
    if (groundRoot === null) circuit.parts.some(function (p) {
      var d = defs[p.type]; if (!d || d.ground === undefined || d.isGround) return false;
      groundRoot = find(p.id + ':' + d.ground); return true;
    });
    var nodeOf = {}, N = 1;
    pinKeys.forEach(function (k) {
      var r = find(k);
      if (r === groundRoot) { nodeOf[k] = 0; return; }
      if (!(r in nodeOf)) nodeOf[r] = N++;
      nodeOf[k] = nodeOf[r];
    });
    this.N = N; this.nodeOf = nodeOf; this.wires = wires; this.byId = byId; this.wireCount = wireCount;
    this.hasGround = groundRoot !== null;

    circuit.parts.forEach(function (p) {
      var d = defs[p.type]; if (!d || !d.build) return;
      var st = oldSt[p.id] && oldSt[p.id].type === p.type ? oldSt[p.id] : { type: p.type };
      st.part = p; self.st[p.id] = st; self.parts.push(p);
      var idx = 0;
      var b = {
        pin: function (i) { return { node: nodeOf[p.id + ':' + i], pin: i }; },
        connected: function (i) { return !!wireCount[p.id + ':' + i]; },
        internal: function () { return { node: self.N++, pin: -1 }; },
        gnd: function () { return { node: 0, pin: -1 }; }
      };
      function add(e) { e.pid = p.id; e.key = p.id + '#' + (idx++); if (oldDyn[e.key] && e.load) e.load(oldDyn[e.key]); self.els.push(e); if (e.nl) self.nl.push(e); if (e.dyn) self.dyn = true; return e; }
      b.R = function (a, c, ohm) { return add(new Res(a, c, ohm, self)); };
      b.V = function (a, c, v) { return add(new VSrc(a, c, v, self)); };
      b.I = function (a, c, amps) { return add(new ISrc(a, c, amps)); };
      b.C = function (a, c, f) { return add(new Cap(a, c, f)); };
      b.L = function (a, c, h) { return add(new Ind(a, c, h)); };
      b.D = function (a, c, o) { return add(new Diode(a, c, o)); };
      b.Q = function (c, bb, e, pnp, beta) { return add(new BJT(c, bb, e, pnp, beta)); };
      b.M = function (dd, g, s, pch, vt, k) { return add(new MOS(dd, g, s, pch, vt, k)); };
      b.OA = function (pp, nn, out, vcc, vee, o) { return add(new OpAmp(pp, nn, out, vcc, vee, o)); };
      b.src = function (a, c, v, rs) { var m = b.internal(); var vs = b.V(m, c, v); var r = b.R(a, m, rs || 0.05); vs.rs = r; return vs; };
      d.build(b, p, st);
      if (d.step || d.post) self.dyn = self.dyn || !!d.dynamic || !!d.step;
    });
    // branch indices
    var nb = 0;
    this.els.forEach(function (e) { if (e.isV) e.k = nb++; });
    this.nb = nb;
    this.n = (this.N - 1) + nb;
    this.x = new Float64Array(this.n);
    this.xo = new Float64Array(this.n);
    if (oldV) for (var vk in oldV) { var nd = nodeOf[vk]; if (nd > 0) { this.x[nd - 1] = oldV[vk]; this.xo[nd - 1] = oldV[vk]; } }
    this.A = new Float64Array(this.n * this.n);
    this.A0 = new Float64Array(this.n * this.n);
    this.b = new Float64Array(this.n);
    this.piv = new Int32Array(this.n);
    this.dirty = true; this.factored = false;
    this.pinI = {}; // pid -> array of currents into part per pin
    return this;
  };

  P.row = function (node) { return node - 1; };
  P.addA = function (A, i, j, v) { if (i > 0 && j > 0) A[(i - 1) * this.n + (j - 1)] += v; };
  P.addAr = function (A, r, c, v) { if (r >= 0 && c >= 0) A[r * this.n + c] += v; };
  P.addB = function (b, i, v) { if (i > 0) b[i - 1] += v; };
  P.cond = function (A, a, c, g) { this.addA(A, a, a, g); this.addA(A, c, c, g); this.addA(A, a, c, -g); this.addA(A, c, a, -g); };
  P.volt = function (node) { return node > 0 ? this.x[node - 1] : 0; };
  P.markDirty = function () { this.dirty = true; };

  function Res(a, c, ohm, sim) { this.a = a; this.c = c; this.set(ohm); this.sim = sim; }
  Res.prototype.set = function (ohm) { ohm = Math.max(ohm, 1e-6); if (this.r !== ohm) { this.r = ohm; this.g = 1 / ohm; if (this.sim) this.sim.dirty = true; } };
  Res.prototype.stampA = function (s, A) { s.cond(A, this.a.node, this.c.node, this.g); };
  Res.prototype.cur = function (s) { return this.g * (s.volt(this.a.node) - s.volt(this.c.node)); };
  Res.prototype.terms = function () { return [this.a, this.c]; };
  Res.prototype.tcur = function (s) { var i = this.cur(s); return [i, -i]; };

  function VSrc(a, c, v, sim) { this.a = a; this.c = c; this.v = v; this.isV = true; }
  VSrc.prototype.stampA = function (s, A) {
    var r = s.N - 1 + this.k, pa = this.a.node - 1, pc = this.c.node - 1;
    s.addAr(A, pa, r, 1); s.addAr(A, pc, r, -1); s.addAr(A, r, pa, 1); s.addAr(A, r, pc, -1);
  };
  VSrc.prototype.stampB = function (s, b) { b[s.N - 1 + this.k] += this.v; };
  VSrc.prototype.cur = function (s) { return -s.x[s.N - 1 + this.k]; }; // current delivered out of + terminal
  VSrc.prototype.terms = function () { return [this.a, this.c]; };
  VSrc.prototype.tcur = function (s) { var i = s.x[s.N - 1 + this.k]; return [i, -i]; };

  function ISrc(a, c, amps) { this.a = a; this.c = c; this.i = amps; }
  ISrc.prototype.stampB = function (s, b) { s.addB(b, this.a.node, -this.i); s.addB(b, this.c.node, this.i); };
  ISrc.prototype.terms = function () { return [this.a, this.c]; };
  ISrc.prototype.tcur = function () { return [this.i, -this.i]; };

  function Cap(a, c, f) { this.a = a; this.c = c; this.f = f; this.vp = 0; this.ic = 0; this.dyn = true; }
  Cap.prototype.stampA = function (s, A) { this.g = this.f / s.dt; s.cond(A, this.a.node, this.c.node, this.g); };
  Cap.prototype.stampB = function (s, b) { var j = this.g * this.vp; s.addB(b, this.a.node, j); s.addB(b, this.c.node, -j); };
  Cap.prototype.accept = function (s) { var v = s.volt(this.a.node) - s.volt(this.c.node); this.ic = this.g * (v - this.vp); this.vp = v; };
  Cap.prototype.terms = function () { return [this.a, this.c]; };
  Cap.prototype.tcur = function () { return [this.ic, -this.ic]; };
  Cap.prototype.save = function () { return { vp: this.vp }; };
  Cap.prototype.load = function (o) { this.vp = o.vp; };

  function Ind(a, c, h) { this.a = a; this.c = c; this.h = h; this.ip = 0; this.dyn = true; }
  Ind.prototype.stampA = function (s, A) { this.g = s.dt / this.h; s.cond(A, this.a.node, this.c.node, this.g); };
  Ind.prototype.stampB = function (s, b) { s.addB(b, this.a.node, -this.ip); s.addB(b, this.c.node, this.ip); };
  Ind.prototype.accept = function (s) { this.ip = this.ip + this.g * (s.volt(this.a.node) - s.volt(this.c.node)); };
  Ind.prototype.terms = function () { return [this.a, this.c]; };
  Ind.prototype.tcur = function () { return [this.ip, -this.ip]; };
  Ind.prototype.save = function () { return { ip: this.ip }; };
  Ind.prototype.load = function (o) { this.ip = o.ip; };

  // diode: o = {is, n, vz}
  function Diode(a, c, o) {
    this.a = a; this.c = c; this.is = o.is || 1e-14; this.nvt = (o.n || 1) * VT; this.vz = o.vz || 0; this.isz = o.isz || 5e-3;
    this.vcrit = this.nvt * Math.log(this.nvt / (Math.SQRT2 * this.is)); this.vcz = this.nvt * Math.log(this.nvt / (Math.SQRT2 * this.isz)); this.vd = 0; this.nl = true; this.i = 0;
  }
  Diode.prototype.calc = function (vd) {
    var e = sexp(vd / this.nvt), i = this.is * (e - 1), g = this.is * e / this.nvt;
    if (this.vz) { var er = sexp(-(vd + this.vz) / this.nvt); i -= this.isz * er; g += this.isz * er / this.nvt; }
    return [i + GMIN * vd, g + GMIN];
  };
  Diode.prototype.stampNL = function (s, A, b) {
    var vd = s.volt(this.a.node) - s.volt(this.c.node), vo = this.vd;
    var vin = vd;
    vd = pnjlim(vd, vo, this.nvt, this.vcrit);
    if (this.vz) { var w = -vd - this.vz, wo = -vo - this.vz; if (w > this.vcz) vd = -pnjlim(w, wo, this.nvt, this.vcz) - this.vz; }
    if (Math.abs(vd - vin) > 1e-9) s.limited = true;
    this.vd = vd;
    var r = this.calc(vd), ieq = r[0] - r[1] * vd;
    s.cond(A, this.a.node, this.c.node, r[1]);
    s.addB(b, this.a.node, -ieq); s.addB(b, this.c.node, ieq);
  };
  Diode.prototype.accept = function (s) { this.i = this.calc(s.volt(this.a.node) - s.volt(this.c.node))[0]; };
  Diode.prototype.terms = function () { return [this.a, this.c]; };
  Diode.prototype.tcur = function () { return [this.i, -this.i]; };
  Diode.prototype.save = function () { return { vd: this.vd }; };
  Diode.prototype.load = function (o) { this.vd = o.vd; };

  function BJT(c, bb, e, pnp, beta) {
    this.c = c; this.b = bb; this.e = e; this.s = pnp ? -1 : 1; this.bf = beta || 100; this.br = 1; this.is = 1e-14;
    this.vcrit = VT * Math.log(VT / (Math.SQRT2 * this.is)); this.vbe = 0; this.vbc = 0; this.nl = true; this.ic = 0; this.ib = 0;
  }
  BJT.prototype.calc = function (vbe, vbc) {
    var is = this.is, ebe = sexp(vbe / VT), ebc = sexp(vbc / VT);
    var ibe = is / this.bf * (ebe - 1), ibc = is / this.br * (ebc - 1);
    var ic = is * (ebe - ebc) - ibc, ib = ibe + ibc;
    var gbe = is * ebe / VT, gbc = is * ebc / VT;
    return { ic: ic + GMIN * (vbe - vbc) * 0, ib: ib, dic_be: gbe, dic_bc: -gbc - gbc / this.br, dib_be: gbe / this.bf + GMIN, dib_bc: gbc / this.br + GMIN };
  };
  BJT.prototype.stampNL = function (s, A, b) {
    var sg = this.s, vb = s.volt(this.b.node), vc = s.volt(this.c.node), ve = s.volt(this.e.node);
    var vbe0 = sg * (vb - ve), vbc0 = sg * (vb - vc);
    var vbe = pnjlim(vbe0, this.vbe, VT, this.vcrit), vbc = pnjlim(vbc0, this.vbc, VT, this.vcrit);
    if (Math.abs(vbe - vbe0) > 1e-9 || Math.abs(vbc - vbc0) > 1e-9) s.limited = true;
    this.vbe = vbe; this.vbc = vbc;
    var r = this.calc(vbe, vbc);
    // actual terminal currents (into device): Ic = s*ic, Ib = s*ib; junction voltages u = s*(...)
    // dI_actual/du_actual... using node form: dIc/dvb = dic_be + dic_bc, dIc/dve = -dic_be, dIc/dvc = -dic_bc (s*s = 1)
    var nC = this.c.node, nB = this.b.node, nE = this.e.node;
    var Ic = sg * r.ic, Ib = sg * r.ib;
    // linearisation point expressed through junction voltages
    var ubeA = sg * vbe, ubcA = sg * vbc; // actual vb-ve, vb-vc at the limited point
    var IcEq = Ic - (r.dic_be * ubeA + r.dic_bc * ubcA);
    var IbEq = Ib - (r.dib_be * ubeA + r.dib_bc * ubcA);
    // Ic row
    s.addA(A, nC, nB, r.dic_be + r.dic_bc); s.addA(A, nC, nE, -r.dic_be); s.addA(A, nC, nC, -r.dic_bc); s.addB(b, nC, -IcEq);
    s.addA(A, nB, nB, r.dib_be + r.dib_bc); s.addA(A, nB, nE, -r.dib_be); s.addA(A, nB, nC, -r.dib_bc); s.addB(b, nB, -IbEq);
    // Ie = -(Ic + Ib)
    var dbe = r.dic_be + r.dib_be, dbc = r.dic_bc + r.dib_bc;
    s.addA(A, nE, nB, -(dbe + dbc)); s.addA(A, nE, nE, dbe); s.addA(A, nE, nC, dbc); s.addB(b, nE, IcEq + IbEq);
  };
  BJT.prototype.accept = function (s) {
    var sg = this.s, vb = s.volt(this.b.node), r = this.calc(sg * (vb - s.volt(this.e.node)), sg * (vb - s.volt(this.c.node)));
    this.ic = sg * r.ic; this.ib = sg * r.ib;
  };
  BJT.prototype.terms = function () { return [this.c, this.b, this.e]; };
  BJT.prototype.tcur = function () { return [this.ic, this.ib, -(this.ic + this.ib)]; };
  BJT.prototype.save = function () { return { a: this.vbe, b: this.vbc }; };
  BJT.prototype.load = function (o) { this.vbe = o.a; this.vbc = o.b; };

  function MOS(d, g, s, pch, vt, k) { this.d = d; this.g = g; this.s = s; this.sg = pch ? -1 : 1; this.vt = vt || 2; this.k = k || 0.5; this.nl = true; this.id = 0; this.lam = 0.01; }
  MOS.prototype.calc = function (vg, vd, vs) {
    var sg = this.sg, swap = false;
    var vgs = sg * (vg - vs), vds = sg * (vd - vs);
    if (vds < 0) { swap = true; vds = -vds; vgs = sg * (vg - vd); }
    var vov = vgs - this.vt, id = 0, gm = 0, gds = 0, k = this.k;
    if (vov > 0) {
      if (vds < vov) { id = k * (vov * vds - vds * vds / 2) * (1 + this.lam * vds); gm = k * vds * (1 + this.lam * vds); gds = k * (vov - vds) * (1 + this.lam * vds) + k * (vov * vds - vds * vds / 2) * this.lam; }
      else { id = k / 2 * vov * vov * (1 + this.lam * vds); gm = k * vov * (1 + this.lam * vds); gds = k / 2 * vov * vov * this.lam; }
    }
    gds += GMIN;
    id += GMIN * vds;
    return { id: id, gm: gm, gds: gds, swap: swap };
  };
  MOS.prototype.stampNL = function (s, A, b) {
    var vg = s.volt(this.g.node), vd = s.volt(this.d.node), vs = s.volt(this.s.node);
    var r = this.calc(vg, vd, vs), sg = this.sg;
    var nD = this.d.node, nS = this.s.node, nG = this.g.node;
    if (r.swap) { var t = nD; nD = nS; nS = t; var tv = vd; vd = vs; vs = tv; }
    // current into (effective) drain: I = sg*id; dI/dvg = gm, dI/dvd = gds, dI/dvs = -gm-gds
    var I = sg * r.id, Ieq = I - (r.gm * vg + r.gds * vd - (r.gm + r.gds) * vs);
    s.addA(A, nD, nG, r.gm); s.addA(A, nD, nD, r.gds); s.addA(A, nD, nS, -r.gm - r.gds); s.addB(b, nD, -Ieq);
    s.addA(A, nS, nG, -r.gm); s.addA(A, nS, nD, -r.gds); s.addA(A, nS, nS, r.gm + r.gds); s.addB(b, nS, Ieq);
  };
  MOS.prototype.accept = function (s) {
    var r = this.calc(s.volt(this.g.node), s.volt(this.d.node), s.volt(this.s.node));
    this.id = this.sg * r.id * (r.swap ? -1 : 1);
  };
  MOS.prototype.terms = function () { return [this.d, this.g, this.s]; };
  MOS.prototype.tcur = function () { return [this.id, 0, -this.id]; };

  // op-amp: output tracks mid + h*tanh(A*(v+ - v-)/h), output resistance ro; output current drawn from the rails
  function OpAmp(p, n, out, vcc, vee, o) {
    o = o || {}; this.p = p; this.n = n; this.out = out; this.vcc = vcc; this.vee = vee;
    this.gain = o.gain || 2e4; this.ro = o.ro || 20; this.head = o.head === undefined ? 0.2 : o.head; this.nl = true; this.io = 0; this.zo = 0;
  }
  OpAmp.prototype.target = function (vp, vn, vcc, vee) {
    var h = (vcc - vee) / 2 - this.head; if (h < 0.01) h = 0.01;
    var mid = (vcc + vee) / 2, z = this.gain * (vp - vn) / h;
    return { z: z, h: h, mid: mid };
  };
  OpAmp.prototype.stampNL = function (s, A, b) {
    var vp = s.volt(this.p.node), vn = s.volt(this.n.node), vo = s.volt(this.out.node), vcc = s.volt(this.vcc.node), vee = s.volt(this.vee.node);
    var tg = this.target(vp, vn, vcc, vee), z = tg.z;
    if (z - this.zo > 3) z = this.zo + 3; else if (this.zo - z > 3) z = this.zo - 3; // damp
    this.zo = z;
    var th = Math.tanh(z), vt = tg.mid + tg.h * th, dvt = this.gain * (1 - th * th); // d vt / d(vp-vn)
    var vdLim = z * tg.h / this.gain;
    var g = 1 / this.ro;
    // current into device at out: Io = (vo - vt)/ro ; linear in vo, vp, vn (rails lagged)
    var Io = (vo - vt) * g;
    var dIo_vo = g, dIo_vp = -dvt * g, dIo_vn = dvt * g;
    var Ieq = Io - (dIo_vo * vo + dIo_vp * vdLim);
    var nO = this.out.node, nP = this.p.node, nN = this.n.node;
    s.addA(A, nO, nO, dIo_vo); s.addA(A, nO, nP, dIo_vp); s.addA(A, nO, nN, dIo_vn); s.addB(b, nO, -Ieq);
    // the rails supply the output current: sourcing (Io<0) from vcc, sinking (Io>0) into vee
    var rail = Io < 0 ? this.vcc.node : this.vee.node;
    s.addA(A, rail, nO, -dIo_vo); s.addA(A, rail, nP, -dIo_vp); s.addA(A, rail, nN, -dIo_vn); s.addB(b, rail, Ieq);
  };
  OpAmp.prototype.accept = function (s) {
    var vp = s.volt(this.p.node), vn = s.volt(this.n.node), tg = this.target(vp, vn, s.volt(this.vcc.node), s.volt(this.vee.node));
    this.io = (s.volt(this.out.node) - (tg.mid + tg.h * Math.tanh(tg.z))) / this.ro;
  };
  OpAmp.prototype.terms = function () { return [this.p, this.n, this.out, this.vcc, this.vee]; };
  OpAmp.prototype.tcur = function () { return [0, 0, this.io, this.io < 0 ? -this.io : 0, this.io > 0 ? -this.io : 0]; };

  /* ---------- solving ---------- */
  P.stampBase = function () {
    var A0 = this.A0, n = this.n, self = this;
    A0.fill(0);
    for (var i = 0; i < this.N - 1; i++) A0[i * n + i] += GMIN;
    this.els.forEach(function (e) { if (e.stampA) e.stampA(self, A0); });
    this.dirty = false; this.factored = false;
  };

  P.solveOnce = function () {
    var n = this.n, self = this;
    if (n === 0) return true;
    if (this.dirty) this.stampBase();
    var b = this.b; b.fill(0);
    this.els.forEach(function (e) { if (e.stampB) e.stampB(self, b); });
    if (!this.nl.length) {
      if (!this.factored) { this.A.set(this.A0); if (!luFactor(this.A, n, this.piv)) return this.fail(); this.factored = true; }
      this.x.set(b); luSolve(this.A, n, this.piv, this.x); return this.check();
    }
    var bb = new Float64Array(n), x = this.x, xo = this.xo, N1 = this.N - 1;
    for (var it = 0; it < 80; it++) {
      xo.set(x); this.limited = false;
      this.A.set(this.A0); bb.set(b);
      for (var k = 0; k < this.nl.length; k++) this.nl[k].stampNL(this, this.A, bb);
      if (!luFactor(this.A, n, this.piv)) return this.fail();
      luSolve(this.A, n, this.piv, bb);
      var conv = true;
      for (var i = 0; i < n; i++) {
        var dv = bb[i] - xo[i];
        if (i < N1 && Math.abs(dv) > 1e-6 + 1e-5 * Math.abs(bb[i])) conv = false;
        x[i] = bb[i];
      }
      if (conv && it > 0 && !this.limited) { this.converged = true; return this.check(); }
    }
    this.converged = false;
    return this.check();
  };
  P.check = function () {
    for (var i = 0; i < this.n; i++) if (!isFinite(this.x[i])) { this.x.fill(0); return this.fail(); }
    this.ok = true; return true;
  };
  P.fail = function () { this.ok = false; this.error = 'singular'; return false; };

  // advance one time step dt (seconds)
  P.step = function (dt) {
    var self = this;
    if (this.dt !== dt) { this.dt = dt; this.dirty = true; }
    var ctx = this.ctx || (this.ctx = this.makeCtx());
    for (var i = 0; i < this.parts.length; i++) {
      var p = this.parts[i], d = this.defs[p.type];
      if (d.step) { ctx.p = p; ctx.st = this.st[p.id]; d.step(ctx, p, ctx.st); }
    }
    var ok = this.solveOnce();
    this.els.forEach(function (e) { if (e.accept) e.accept(self); });
    for (i = 0; i < this.parts.length; i++) {
      p = this.parts[i]; d = this.defs[p.type];
      if (d.post) { ctx.p = p; ctx.st = this.st[p.id]; d.post(ctx, p, ctx.st); }
    }
    this.t += dt;
    return ok;
  };

  P.makeCtx = function () {
    var self = this;
    var ctx = {
      sim: self,
      v: function (i) { return self.volt(self.nodeOf[ctx.p.id + ':' + i]); },
      node: function (i) { return self.nodeOf[ctx.p.id + ':' + i]; },
      nv: function (node) { return self.volt(node); },
      connected: function (i) { return !!self.wireCount[ctx.p.id + ':' + i]; }
    };
    Object.defineProperty(ctx, 't', { get: function () { return self.t; } });
    Object.defineProperty(ctx, 'dt', { get: function () { return self.dt; } });
    return ctx;
  };

  // per-pin currents (into each part) for display and wire animation
  P.measure = function () {
    var pinI = {}, self = this;
    this.parts.forEach(function (p) { pinI[p.id] = new Float64Array(self.defs[p.type].pins.length); });
    this.els.forEach(function (e) {
      if (!e.terms) return;
      var ts = e.terms(), cs = e.tcur(self), arr = pinI[e.pid];
      for (var i = 0; i < ts.length; i++) if (ts[i].pin >= 0 && arr) arr[ts[i].pin] += cs[i];
    });
    this.pinI = pinI;
    // wire currents: spanning tree per node, leaf pruning
    var adj = {}, wc = this.wireCurrent = new Map();
    this.wires.forEach(function (w) {
      var ka = w.a.p + ':' + w.a.i, kb = w.b.p + ':' + w.b.i;
      (adj[ka] = adj[ka] || []).push([kb, w, 1]); (adj[kb] = adj[kb] || []).push([ka, w, -1]);
    });
    var seen = {};
    Object.keys(adj).forEach(function (root) {
      if (seen[root]) return;
      var order = [root], parentEdge = {}; seen[root] = true;
      for (var q = 0; q < order.length; q++) {
        var k = order[q];
        adj[k].forEach(function (e) { if (!seen[e[0]]) { seen[e[0]] = true; parentEdge[e[0]] = [k, e[1], e[2]]; order.push(e[0]); } });
      }
      var sub = {};
      for (q = order.length - 1; q >= 0; q--) {
        k = order[q];
        var ix = k.lastIndexOf(':'), pid = k.slice(0, ix), pi = +k.slice(ix + 1);
        var inj = (pinI[pid] ? pinI[pid][pi] : 0) + (sub[k] || 0); // current leaving the wire net at this subtree
        var pe = parentEdge[k];
        if (pe) {
          // current flows parent -> k equal to inj; edge direction: dir 1 means w.a = parent
          wc.set(pe[1], pe[2] === 1 ? inj : -inj);
          sub[pe[0]] = (sub[pe[0]] || 0) + inj;
        }
      }
    });
    this.wires.forEach(function (w) { if (!wc.has(w)) wc.set(w, 0); });
  };

  P.pinVolt = function (pid, i) { return this.volt(this.nodeOf[pid + ':' + i]); };
  P.pinCur = function (pid, i) { return this.pinI[pid] ? this.pinI[pid][i] : 0; };

  DL.Sim = Sim;
  DL.VT = VT;
})();
