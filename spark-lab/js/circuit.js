/* Spark Lab — circuit data helpers: new parts, default props, building circuits from a compact spec. */
(function () {
  'use strict';
  const SL = window.SL;
  let seq = 0;
  SL.uid = () => (Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5));

  SL.defaults = function (type) {
    const T = SL.PARTS[type], o = {};
    for (const pr of (T && T.props) || []) o[pr.k] = pr.def;
    return o;
  };
  SL.newPart = function (type, x, y, props, name) {
    return { id: SL.uid(), type, x: Math.round(x), y: Math.round(y), rot: 0, flip: false, name: name || '', props: Object.assign(SL.defaults(type), props || {}) };
  };
  // short prefix used for automatic names (R1, LED2…)
  const PREFIX = { resistor: 'R', pot: 'VR', trimmer: 'VR', ldr: 'LDR', thermistor: 'TH', capacitor: 'C', elcap: 'C', inductor: 'L', fuse: 'F', switch: 'S', button: 'SW', buttonnc: 'SW', spdt: 'S', reed: 'RS', touch: 'T', relay: 'K',
    diode: 'D', schottky: 'D', zener: 'ZD', led: 'LED', rgbled: 'LED', bridge: 'BR', npn: 'Q', pnp: 'Q', darlington: 'Q', nmos: 'Q', pmos: 'Q', lamp: 'LP', buzzer: 'BZ', speaker: 'SPK', motor: 'M', seg7: 'DIS',
    voltmeter: 'V', ammeter: 'A', multimeter: 'DMM', scope: 'SCOPE', logicprobe: 'P', opamp: 'U', comparator: 'U', timer555: 'U', regulator: 'U', dff: 'U', counter: 'U', decoder7: 'U', clock: 'CLK', hall: 'H',
    cell: 'B', battery9: 'B', coin: 'B', batpack: 'B', dcsupply: 'PSU', acsource: 'AC', siggen: 'GEN', solar: 'PV', rail: 'VCC', ground: 'GND', breadboard: 'BB', netlabel: 'N', note: 'NOTE',
    and: 'G', or: 'G', nand: 'G', nor: 'G', xor: 'G', xnor: 'G', not: 'G', buffer: 'G' };
  SL.PREFIX = PREFIX;
  SL.autoName = function (parts, type) {
    const pre = PREFIX[type] || 'X';
    const used = new Set(parts.map(p => p.name));
    for (let i = 1; ; i++) if (!used.has(pre + i)) return pre + i;
  };

  SL.pinIndex = function (part, ref) {
    const pins = SL.pinsOf(part);
    if (/^#\d+$/.test(ref)) return +ref.slice(1);
    let i = pins.findIndex(p => p.n === ref);
    if (i < 0) i = pins.findIndex(p => p.n.toLowerCase() === String(ref).toLowerCase());
    if (i < 0 && /^\d+$/.test(ref)) i = +ref - 1;
    return i;
  };

  // Orthogonal route between two grid points: straight, L-shaped, or through given via points.
  SL.route = function (a, b, mode) {
    const pts = [a.slice()];
    if (Array.isArray(mode)) for (const v of mode) {
      const q = pts[pts.length - 1];
      if (q[0] !== v[0] && q[1] !== v[1]) pts.push([v[0], q[1]]); // never a diagonal: turn the corner first
      pts.push(v.slice());
    }
    const last = pts[pts.length - 1];
    if (last[0] !== b[0] && last[1] !== b[1]) pts.push(mode === 'v' ? [last[0], b[1]] : [b[0], last[1]]);
    pts.push(b.slice());
    // drop repeated points and merge straight runs
    const out = [];
    for (const p of pts) { const q = out[out.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) out.push(p); }
    for (let i = out.length - 2; i > 0; i--) { const p = out[i - 1], q = out[i], r = out[i + 1]; if ((p[0] === q[0] && q[0] === r[0]) || (p[1] === q[1] && q[1] === r[1])) out.splice(i, 1); }
    return out;
  };

  /* Compact spec:
   *   parts: [type, name, x, y, rot?, props?]
   *   wires: ['R1.1', 'B1.+', mode?, color?]  (mode: 'v' = vertical first, or an array of via points)
   *          or ['@x,y', 'R1.2'] for a free grid point
   */
  SL.build = function (spec) {
    const parts = [], by = {};
    for (const s of spec.parts || []) {
      const [type, name, x, y, rot, props, flip] = s;
      if (!SL.PARTS[type]) throw new Error('Unknown part type ' + type);
      const p = SL.newPart(type, x, y, props, name);
      p.rot = rot || 0; p.flip = !!flip;
      parts.push(p); by[name] = p;
    }
    const pt = ref => {
      if (ref[0] === '@') return ref.slice(1).split(',').map(Number);
      const k = ref.lastIndexOf('.');
      const part = by[ref.slice(0, k)];
      if (!part) throw new Error('No part ' + ref);
      const i = SL.pinIndex(part, ref.slice(k + 1));
      if (i < 0) throw new Error('No pin ' + ref);
      return SL.pinWorld(part, i);
    };
    const wires = [];
    // points a wire must not run through (other pins and wire ends), so automatic routes never short anything
    const busy = new Set();
    for (const p of parts) { if (SL.PARTS[p.type].under) continue; const n = SL.pinsOf(p).length; for (let i = 0; i < n; i++) busy.add(SL.pinWorld(p, i).join(',')); }
    const clear = pts => {
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by2] = pts[i];
        const n = Math.max(Math.abs(bx - ax), Math.abs(by2 - ay));
        for (let k = 1; k < n; k++) { const x = ax + Math.sign(bx - ax) * k, y = ay + Math.sign(by2 - ay) * k; if (busy.has(x + ',' + y)) return false; }
        if (i < pts.length - 1 && busy.has(bx + ',' + by2)) return false;
      }
      return true;
    };
    for (const w of spec.wires || []) {
      const [a, b, mode, color] = w;
      const A = pt(a), B = pt(b);
      let pts = SL.route(A, B, mode);
      // a straight run between two free points is a bus the author drew on purpose: keep it straight
      const bus = a[0] === '@' && b[0] === '@' && (A[0] === B[0] || A[1] === B[1]);
      if (!mode && !bus && !clear(pts)) {
        const alt = SL.route(A, B, 'v');
        if (clear(alt)) pts = alt;
        else {
          // try Z-shaped routes, then detours sideways
          const cands = [];
          const x0 = Math.min(A[0], B[0]), x1 = Math.max(A[0], B[0]), y0 = Math.min(A[1], B[1]), y1 = Math.max(A[1], B[1]);
          for (let x = x0 + 1; x < x1; x++) cands.push([[x, A[1]], [x, B[1]]]);
          for (let y = y0 + 1; y < y1; y++) cands.push([[A[0], y], [B[0], y]]);
          for (let d = 1; d <= 10; d++) for (const s of [-1, 1]) {
            cands.push([[A[0], A[1] + s * d], [B[0], A[1] + s * d]], [[A[0] + s * d, A[1]], [A[0] + s * d, B[1]]]);
            cands.push([[A[0], B[1] + s * d], [B[0], B[1] + s * d]], [[B[0] + s * d, A[1]], [B[0] + s * d, B[1]]]);
          }
          let found = false;
          for (const v of cands) { const c = SL.route(A, B, v); if (clear(c)) { pts = c; found = true; break; } }
          if (!found && SL.onRouteFail) SL.onRouteFail(a, b);
        }
      }
      wires.push({ id: SL.uid(), pts, color: color || null });
      busy.add(A.join(',')); busy.add(B.join(','));
    }
    return { parts, wires };
  };

  SL.clone = function (circuit) {
    return {
      parts: circuit.parts.map(p => ({ id: p.id, type: p.type, x: p.x, y: p.y, rot: p.rot || 0, flip: !!p.flip, name: p.name || '', props: JSON.parse(JSON.stringify(p.props || {})) })),
      wires: circuit.wires.map(w => ({ id: w.id, pts: w.pts.map(q => q.slice()), color: w.color || null }))
    };
  };
  SL.findPart = (circuit, name) => circuit.parts.find(p => p.name === name);
})();
