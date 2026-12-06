/* DIYLab — drawing of every part, in two looks:
 *   real: a top-down "bench" look with shading
 *   schem: standard circuit symbols
 * The canvas is already translated to the part centre and rotated; 1 grid unit = U px.
 */
(function () {
  'use strict';
  var DL = window.DL = window.DL || {};
  var U = 20, TAU = Math.PI * 2;
  DL.U = U;

  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function line(g, pts) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); }
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
  function lead(g, x1, y1, x2, y2) { g.strokeStyle = '#9aa3ad'; g.lineWidth = 2.2; g.lineCap = 'round'; line(g, [x1, y1, x2, y2]); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.8; line(g, [x1, y1 - 0.5, x2, y2 - 0.5]); }
  function shadow(g, fn) { g.save(); g.translate(2, 3); g.fillStyle = 'rgba(0,0,0,.18)'; fn(); g.fill(); g.restore(); }
  function lg(g, x0, y0, x1, y1, stops) { var gr = g.createLinearGradient(x0, y0, x1, y1); for (var i = 0; i < stops.length; i += 2) gr.addColorStop(stops[i], stops[i + 1]); return gr; }
  function rg(g, x, y, r0, r1, stops) { var gr = g.createRadialGradient(x, y, r0, x, y, r1); for (var i = 0; i < stops.length; i += 2) gr.addColorStop(stops[i], stops[i + 1]); return gr; }
  function text(g, t, x, y, size, color, rot, weight) {
    g.save(); g.translate(x, y); if (rot) g.rotate(-rot * Math.PI / 2);
    g.fillStyle = color; g.font = (weight || 600) + ' ' + size + 'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t, 0, 0); g.restore();
  }
  function glow(g, x, y, r, rgb, a) {
    if (a <= 0.01) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.fillStyle = rg(g, x, y, 0, r, [0, 'rgba(' + rgb + ',' + Math.min(0.9, a) + ')', 0.4, 'rgba(' + rgb + ',' + Math.min(0.45, a * 0.5) + ')', 1, 'rgba(' + rgb + ',0)']);
    circle(g, x, y, r); g.fill(); g.restore();
  }
  DL.drawUtil = { rr: rr, line: line, circle: circle, text: text };

  /* ---------- resistor colour code ---------- */
  var BAND = ['#1b1b1b', '#7a4a21', '#d62b2b', '#f07b16', '#f2d21b', '#2c9b3c', '#2f5fd0', '#8b3fc7', '#8d8d8d', '#f4f4f4'];
  function bands(R) {
    if (!(R > 0)) return [0, 0, 0];
    var e = Math.floor(Math.log10(R) + 1e-9) - 1, d = Math.round(R / Math.pow(10, e));
    if (d >= 100) { d = Math.round(d / 10); e++; }
    var m = e < -2 ? -2 : e;
    return [Math.floor(d / 10) % 10, d % 10, m];
  }
  function bandColor(m) { return m === -1 ? '#c9a640' : m === -2 ? '#c0c0c0' : BAND[Math.max(0, Math.min(9, m))]; }

  /* ---------- schematic helpers ---------- */
  function sx(g, o) { g.strokeStyle = o.ink; g.fillStyle = o.ink; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round'; }
  function zig(g, x1, x2, h) { var n = 6, w = (x2 - x1) / n; g.beginPath(); g.moveTo(x1, 0); for (var i = 0; i < n; i++) g.lineTo(x1 + w * (i + 0.5), i % 2 ? h : -h); g.lineTo(x2, 0); g.stroke(); }
  function arrowHead(g, x, y, ang, s) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - s * Math.cos(ang - 0.45), y - s * Math.sin(ang - 0.45)); g.lineTo(x - s * Math.cos(ang + 0.45), y - s * Math.sin(ang + 0.45)); g.closePath(); g.fill(); }
  function box(g, o, x, y, w, h) { g.fillStyle = o.paper; rr(g, x, y, w, h, 3); g.fill(); g.stroke(); g.fillStyle = o.ink; }
  function schemTwo(g, o, a, b) { line(g, [-2 * U, 0, a, 0]); line(g, [b, 0, 2 * U, 0]); }

  /* ---------- drawing table ---------- */
  var R = {}, S = {};

  // power -------------------------------------------------
  R.battery = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.6 * U, 0); lead(g, 1.6 * U, 0, 2 * U, 0);
    shadow(g, function () { rr(g, -1.6 * U, -0.9 * U, 3.2 * U, 1.8 * U, 4); });
    g.fillStyle = lg(g, 0, -0.9 * U, 0, 0.9 * U, [0, '#3a3f4a', 0.5, '#20242c', 1, '#15181e']); rr(g, -1.6 * U, -0.9 * U, 3.2 * U, 1.8 * U, 4); g.fill();
    g.fillStyle = lg(g, 0, -0.9 * U, 0, 0.9 * U, [0, '#f6b73c', 0.5, '#e08a12', 1, '#b86a08']); rr(g, 0.25 * U, -0.9 * U, 1.35 * U, 1.8 * U, 4); g.fill(); g.fillRect(0.25 * U, -0.9 * U, 6, 1.8 * U);
    text(g, fmtV(p.props.V), -0.65 * U, 0, 9, '#fff', o.rot, 800);
    text(g, '+', -1.35 * U, -0.5 * U, 9, '#ff9c9c', o.rot); text(g, '−', 1.38 * U, -0.5 * U, 9, '#2a1a00', o.rot);
    if (st && st.short) glow(g, 0, 0, 2.2 * U, '255,80,40', 0.6);
  };
  S.battery = S.cell = S.coincell = function (g, p, st, o) {
    sx(g, o); schemTwo(g, o, -0.3 * U, 0.3 * U);
    g.lineWidth = 2.5; line(g, [-0.3 * U, -0.9 * U, -0.3 * U, 0.9 * U]); g.lineWidth = 4; line(g, [0.3 * U, -0.45 * U, 0.3 * U, 0.45 * U]);
    text(g, '+', -0.8 * U, -0.75 * U, 11, o.ink, o.rot); text(g, fmtV(p.props.V), 0, 1.35 * U, 10, o.ink, o.rot);
  };
  R.cell = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.7 * U, 0); lead(g, 1.6 * U, 0, 2 * U, 0);
    shadow(g, function () { rr(g, -1.6 * U, -0.6 * U, 3.2 * U, 1.2 * U, 5); });
    g.fillStyle = lg(g, 0, -0.6 * U, 0, 0.6 * U, [0, '#c7ccd2', 0.3, '#f4f6f8', 1, '#7b828b']); rr(g, -1.75 * U, -0.22 * U, 0.3 * U, 0.44 * U, 2); g.fill();
    g.fillStyle = lg(g, 0, -0.6 * U, 0, 0.6 * U, [0, '#3fbf62', 0.35, '#70e08d', 1, '#1d6b33']); rr(g, -1.55 * U, -0.6 * U, 3.15 * U, 1.2 * U, 5); g.fill();
    g.fillStyle = lg(g, 0, -0.6 * U, 0, 0.6 * U, [0, '#2a2a2a', 0.35, '#555', 1, '#111']); rr(g, 0.6 * U, -0.6 * U, 1 * U, 1.2 * U, 5); g.fill(); g.fillRect(0.6 * U, -0.6 * U, 5, 1.2 * U);
    text(g, fmtV(p.props.V), -0.45 * U, 0, 8, '#0c3518', o.rot, 800); text(g, '+', -1.3 * U, 0, 9, '#0c3518', o.rot, 800);
    if (st && st.short) glow(g, 0, 0, 2 * U, '255,80,40', 0.6);
  };
  R.coincell = function (g, p, st, o) {
    lead(g, -2 * U, 0, -0.8 * U, 0); lead(g, 0.8 * U, 0, 2 * U, 0);
    shadow(g, function () { circle(g, 0, 0, 0.95 * U); });
    g.fillStyle = rg(g, -0.3 * U, -0.3 * U, 1, U, [0, '#ffffff', 0.5, '#c9ced4', 1, '#8a9099']); circle(g, 0, 0, 0.95 * U); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; circle(g, 0, 0, 0.75 * U); g.stroke();
    text(g, fmtV(p.props.V), 0, 0, 8, '#444', o.rot, 800);
  };
  R.psu = function (g, p, st, o) {
    shadow(g, function () { rr(g, -3 * U, -2 * U, 6 * U, 3.6 * U, 6); });
    g.fillStyle = lg(g, 0, -2 * U, 0, 1.6 * U, [0, '#e8ecf0', 1, '#b9c1ca']); rr(g, -3 * U, -2 * U, 6 * U, 3.6 * U, 6); g.fill();
    g.fillStyle = '#16202a'; rr(g, -2.6 * U, -1.6 * U, 3.4 * U, 1.5 * U, 3); g.fill();
    text(g, (+p.props.V).toFixed(1) + ' V', -0.9 * U, -0.85 * U, 13, '#5cf28c', o.rot, 700);
    var a = (+p.props.V / 30) * 4.7 - 2.35;
    g.fillStyle = lg(g, 0, -1.4 * U, 0, 0, [0, '#3c4550', 1, '#1b2128']); circle(g, 1.9 * U, -0.85 * U, 0.6 * U); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2; line(g, [1.9 * U, -0.85 * U, 1.9 * U + Math.sin(a) * 0.5 * U, -0.85 * U - Math.cos(a) * 0.5 * U]);
    jack(g, -1 * U, 1.2 * U, '#d8343a'); jack(g, 1 * U, 1.2 * U, '#222');
    lead(g, -1 * U, 1.5 * U, -1 * U, 2 * U); lead(g, 1 * U, 1.5 * U, 1 * U, 2 * U);
  };
  function jack(g, x, y, c) { g.fillStyle = c; circle(g, x, y, 0.42 * U); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; circle(g, x - 2, y - 2, 0.15 * U); g.fill(); g.fillStyle = '#c9a640'; circle(g, x, y, 0.15 * U); g.fill(); }
  S.psu = function (g, p, st, o) {
    sx(g, o); circle(g, 0, 0, 1.2 * U); g.fillStyle = o.paper; g.fill(); g.stroke();
    text(g, '+', -0.45 * U, 0.1 * U, 13, o.ink, o.rot); text(g, '−', 0.45 * U, 0.1 * U, 13, o.ink, o.rot);
    line(g, [-1 * U, 0.7 * U, -1 * U, 2 * U]); line(g, [1 * U, 0.7 * U, 1 * U, 2 * U]);
    text(g, fmtV(p.props.V), 0, -1.6 * U, 10, o.ink, o.rot);
  };
  R.acsrc = S.acsrc = function (g, p, st, o) {
    var real = !o.schem;
    if (real) { lead(g, -2 * U, 0, -1 * U, 0); lead(g, 1 * U, 0, 2 * U, 0); shadow(g, function () { circle(g, 0, 0, U); }); g.fillStyle = lg(g, 0, -U, 0, U, [0, '#5b6b7d', 1, '#2b3540']); circle(g, 0, 0, U); g.fill(); g.strokeStyle = '#ffd35c'; }
    else { sx(g, o); schemTwo(g, o, -U, U); circle(g, 0, 0, U); g.fillStyle = o.paper; g.fill(); g.stroke(); g.strokeStyle = o.ink; }
    g.lineWidth = 2; g.beginPath(); for (var i = 0; i <= 20; i++) { var x = -0.6 * U + i * 0.06 * U, y = -Math.sin(i / 20 * TAU) * 0.4 * U; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
  };
  R.siggen = S.siggen = function (g, p, st, o) {
    if (!o.schem) { lead(g, -2 * U, 0, -1.2 * U, 0); lead(g, 1.2 * U, 0, 2 * U, 0); shadow(g, function () { rr(g, -1.3 * U, -0.9 * U, 2.6 * U, 1.8 * U, 4); }); g.fillStyle = lg(g, 0, -U, 0, U, [0, '#4b5866', 1, '#232b33']); rr(g, -1.3 * U, -0.9 * U, 2.6 * U, 1.8 * U, 4); g.fill(); g.strokeStyle = (st && st.vs && st.vs.v > 0) ? '#7dffa8' : '#4fd1ff'; }
    else { sx(g, o); schemTwo(g, o, -U, U); circle(g, 0, 0, U); g.fillStyle = o.paper; g.fill(); g.stroke(); g.strokeStyle = o.ink; }
    g.lineWidth = 2; line(g, [-0.6 * U, 0.35 * U, -0.6 * U, -0.35 * U, 0, -0.35 * U, 0, 0.35 * U, 0.6 * U, 0.35 * U, 0.6 * U, -0.35 * U]);
  };
  R.solar = function (g, p, st, o) {
    lead(g, -1 * U, 1.6 * U, -1 * U, 2 * U); lead(g, 1 * U, 1.6 * U, 1 * U, 2 * U);
    shadow(g, function () { rr(g, -3 * U, -2 * U, 6 * U, 3.6 * U, 3); });
    g.fillStyle = '#c9ced4'; rr(g, -3 * U, -2 * U, 6 * U, 3.6 * U, 3); g.fill();
    var l = +p.props.light / 100;
    g.fillStyle = lg(g, -3 * U, -2 * U, 3 * U, 1.6 * U, [0, 'rgb(' + (30 + 40 * l) + ',' + (60 + 60 * l) + ',' + (140 + 60 * l) + ')', 1, '#0d1f4a']); rr(g, -2.8 * U, -1.8 * U, 5.6 * U, 3.2 * U, 2); g.fill();
    g.strokeStyle = 'rgba(220,230,255,.45)'; g.lineWidth = 1;
    for (var i = 1; i < 6; i++) line(g, [-2.8 * U + i * 5.6 * U / 6, -1.8 * U, -2.8 * U + i * 5.6 * U / 6, 1.4 * U]);
    for (i = 1; i < 3; i++) line(g, [-2.8 * U, -1.8 * U + i * 3.2 * U / 3, 2.8 * U, -1.8 * U + i * 3.2 * U / 3]);
    if (l > 0) { g.fillStyle = 'rgba(255,255,255,' + 0.25 * l + ')'; g.beginPath(); g.moveTo(-2.8 * U, -1.8 * U); g.lineTo(-0.5 * U, -1.8 * U); g.lineTo(-2.8 * U, 0.2 * U); g.fill(); }
  };
  S.solar = function (g, p, st, o) {
    sx(g, o); line(g, [-1 * U, 2 * U, -1 * U, 0.5 * U, -0.3 * U, 0.5 * U]); line(g, [1 * U, 2 * U, 1 * U, 0.5 * U, 0.3 * U, 0.5 * U]);
    g.lineWidth = 2.5; line(g, [-0.3 * U, -0.2 * U, -0.3 * U, 1.2 * U]); g.lineWidth = 4; line(g, [0.3 * U, 0.2 * U, 0.3 * U, 0.8 * U]);
    g.lineWidth = 1.5; line(g, [-1.2 * U, -1.6 * U, -0.5 * U, -0.6 * U]); line(g, [-0.4 * U, -1.6 * U, 0.3 * U, -0.6 * U]);
    arrowHead(g, -0.5 * U, -0.6 * U, Math.atan2(1, 0.7), 6); arrowHead(g, 0.3 * U, -0.6 * U, Math.atan2(1, 0.7), 6);
  };
  R.ground = S.ground = function (g, p, st, o) {
    g.strokeStyle = o.schem ? o.ink : o.dark ? '#cfd6de' : '#39424d'; g.lineWidth = 2; g.lineCap = 'round';
    line(g, [0, -U, 0, 0]); line(g, [-0.75 * U, 0, 0.75 * U, 0]); line(g, [-0.48 * U, 0.28 * U, 0.48 * U, 0.28 * U]); line(g, [-0.2 * U, 0.56 * U, 0.2 * U, 0.56 * U]);
  };
  R.rail = S.rail = function (g, p, st, o) {
    var c = o.schem ? o.ink : '#d8343a';
    g.strokeStyle = o.schem ? o.ink : o.dark ? '#cfd6de' : '#39424d'; g.lineWidth = 2; line(g, [0, U, 0, -0.1 * U]);
    g.fillStyle = c; g.beginPath(); g.moveTo(0, -0.7 * U); g.lineTo(-0.45 * U, -0.05 * U); g.lineTo(0.45 * U, -0.05 * U); g.closePath(); g.fill();
    text(g, (+p.props.V >= 0 ? '+' : '') + fmtV(p.props.V), 0, -1.05 * U, 10, o.schem ? o.ink : o.dark ? '#ffb3b3' : '#b02227', o.rot, 800);
  };

  // passive ----------------------------------------------
  R.resistor = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.2 * U, 0); lead(g, 1.2 * U, 0, 2 * U, 0);
    shadow(g, function () { rr(g, -1.3 * U, -0.42 * U, 2.6 * U, 0.84 * U, 8); });
    var hot = st && st.hot > 1;
    g.fillStyle = lg(g, 0, -0.42 * U, 0, 0.42 * U, hot ? [0, '#ff9a6a', 0.4, '#ffc9a8', 1, '#9a3a1a'] : [0, '#d9bd8c', 0.35, '#f3e2bf', 1, '#a88d5c']);
    rr(g, -1.3 * U, -0.42 * U, 2.6 * U, 0.84 * U, 8); g.fill();
    var b = bands(+p.props.R), xs = [-0.75, -0.4, -0.05, 0.75];
    [BAND[b[0]], BAND[b[1]], bandColor(b[2]), '#c9a640'].forEach(function (c, i) { g.fillStyle = c; g.fillRect(xs[i] * U, -0.42 * U, 0.18 * U, 0.84 * U); });
    g.fillStyle = 'rgba(255,255,255,.35)'; rr(g, -1.2 * U, -0.36 * U, 2.4 * U, 0.16 * U, 3); g.fill();
    if (hot) glow(g, 0, 0, 2 * U, '255,90,30', Math.min(1, (st.hot - 1) * 0.5 + 0.3));
  };
  S.resistor = function (g, p, st, o) { sx(g, o); schemTwo(g, o, -1.2 * U, 1.2 * U); if (o.iec) { g.fillStyle = o.paper; rr(g, -1.2 * U, -0.4 * U, 2.4 * U, 0.8 * U, 0); g.fill(); g.stroke(); } else zig(g, -1.2 * U, 1.2 * U, 0.4 * U); };
  R.pot = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.3 * U, 0); lead(g, 1.3 * U, 0, 2 * U, 0); lead(g, 0, 1.2 * U, 0, 2 * U);
    shadow(g, function () { rr(g, -1.4 * U, -1.4 * U, 2.8 * U, 2.6 * U, 4); });
    g.fillStyle = lg(g, 0, -1.4 * U, 0, 1.2 * U, [0, '#4f7fd6', 1, '#24488f']); rr(g, -1.4 * U, -1.4 * U, 2.8 * U, 2.6 * U, 4); g.fill();
    g.fillStyle = rg(g, -0.3 * U, -0.5 * U, 2, 1.1 * U, [0, '#f2f2f2', 0.7, '#b6bcc4', 1, '#7c848e']); circle(g, 0, -0.15 * U, 0.95 * U); g.fill();
    var a = (+p.props.pos / 100 - 0.5) * 4.7;
    g.strokeStyle = '#333'; g.lineWidth = 3; line(g, [0, -0.15 * U, Math.sin(a) * 0.8 * U, -0.15 * U - Math.cos(a) * 0.8 * U]);
  };
  S.pot = function (g, p, st, o) {
    sx(g, o); schemTwo(g, o, -1.2 * U, 1.2 * U); zig(g, -1.2 * U, 1.2 * U, 0.4 * U);
    var x = (+p.props.pos / 100 - 0.5) * 2 * U; line(g, [0, 2 * U, 0, 1.2 * U, x, 1.2 * U, x, 0.6 * U]); arrowHead(g, x, 0.5 * U, -Math.PI / 2, 7);
  };
  R.ldr = function (g, p, st, o) {
    lead(g, -2 * U, 0, -0.8 * U, 0); lead(g, 0.8 * U, 0, 2 * U, 0);
    shadow(g, function () { circle(g, 0, 0, 0.9 * U); });
    g.fillStyle = rg(g, -0.2 * U, -0.2 * U, 1, U, [0, '#fff2d6', 1, '#d8c39a']); circle(g, 0, 0, 0.9 * U); g.fill();
    g.strokeStyle = '#c4472b'; g.lineWidth = 2; g.beginPath();
    for (var i = 0; i < 6; i++) { var y = -0.5 * U + i * 0.2 * U; g.moveTo(-0.55 * U, y); g.lineTo(0.55 * U, y); }
    g.stroke();
    var l = +p.props.light / 100; if (l > 0.02) glow(g, 0, 0, 1.6 * U, '255,240,180', l * 0.5);
  };
  S.ldr = function (g, p, st, o) { S.resistor(g, p, st, o); g.lineWidth = 1.5; line(g, [-1.1 * U, -1.6 * U, -0.4 * U, -0.7 * U]); line(g, [-0.3 * U, -1.6 * U, 0.4 * U, -0.7 * U]); arrowHead(g, -0.4 * U, -0.7 * U, Math.atan2(0.9, 0.7), 6); arrowHead(g, 0.4 * U, -0.7 * U, Math.atan2(0.9, 0.7), 6); };
  R.ntc = function (g, p, st, o) {
    lead(g, -2 * U, 0, -0.4 * U, 0); lead(g, 0.4 * U, 0, 2 * U, 0);
    shadow(g, function () { g.beginPath(); g.ellipse(0, 0, 0.75 * U, 0.6 * U, 0, 0, TAU); });
    var T = +p.props.T, hot = Math.max(0, Math.min(1, (T - 25) / 80)), cold = Math.max(0, Math.min(1, (25 - T) / 40));
    g.fillStyle = rg(g, -0.2 * U, -0.2 * U, 1, 0.8 * U, [0, '#5a6', 1, '#163']); g.beginPath(); g.ellipse(0, 0, 0.75 * U, 0.6 * U, 0, 0, TAU); g.fill();
    if (hot) glow(g, 0, 0, 1.5 * U, '255,90,40', hot * 0.8); if (cold) glow(g, 0, 0, 1.5 * U, '120,180,255', cold * 0.8);
  };
  S.ntc = function (g, p, st, o) { sx(g, o); schemTwo(g, o, -1.2 * U, 1.2 * U); g.fillStyle = o.paper; rr(g, -1.2 * U, -0.4 * U, 2.4 * U, 0.8 * U, 0); g.fill(); g.stroke(); line(g, [-1.1 * U, 0.8 * U, -0.6 * U, 0.8 * U, 0.8 * U, -0.8 * U]); text(g, '−t°', 1.3 * U, -0.95 * U, 9, o.ink, o.rot); };
  R.cap = function (g, p, st, o) {
    lead(g, -2 * U, 0, -0.3 * U, 0); lead(g, 0.3 * U, 0, 2 * U, 0);
    shadow(g, function () { g.beginPath(); g.ellipse(0, 0, 0.7 * U, 0.85 * U, 0, 0, TAU); });
    g.fillStyle = rg(g, -0.2 * U, -0.3 * U, 1, U, [0, '#ffd27a', 1, '#d88a16']); g.beginPath(); g.ellipse(0, 0, 0.7 * U, 0.85 * U, 0, 0, TAU); g.fill();
    text(g, capCode(+p.props.C), 0, 0, 8, '#5a3200', o.rot, 800);
  };
  S.cap = function (g, p, st, o) { sx(g, o); schemTwo(g, o, -0.25 * U, 0.25 * U); g.lineWidth = 2.5; line(g, [-0.25 * U, -0.8 * U, -0.25 * U, 0.8 * U]); line(g, [0.25 * U, -0.8 * U, 0.25 * U, 0.8 * U]); };
  R.ecap = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.2 * U, 0); lead(g, 1.2 * U, 0, 2 * U, 0);
    shadow(g, function () { rr(g, -1.2 * U, -0.8 * U, 2.4 * U, 1.6 * U, 6); });
    var bulge = st && st.rev;
    g.fillStyle = lg(g, 0, -0.8 * U, 0, 0.8 * U, bulge ? [0, '#7a2d2d', 0.4, '#b85b5b', 1, '#4a1010'] : [0, '#25408f', 0.4, '#4b73d6', 1, '#132656']); rr(g, -1.2 * U, -0.8 * U, 2.4 * U, 1.6 * U, 6); g.fill();
    g.fillStyle = 'rgba(230,235,245,.85)'; g.fillRect(0.55 * U, -0.8 * U, 0.35 * U, 1.6 * U);
    g.fillStyle = '#25408f'; text(g, '−', 0.72 * U, 0, 10, '#25408f', o.rot, 900);
    text(g, fmtC(+p.props.C), -0.3 * U, 0, 8, '#fff', o.rot, 700);
    if (bulge) text(g, '!', -0.9 * U, -0.45 * U, 10, '#ffd35c', o.rot, 900);
  };
  S.ecap = function (g, p, st, o) { sx(g, o); schemTwo(g, o, -0.25 * U, 0.25 * U); g.lineWidth = 2.5; line(g, [-0.25 * U, -0.8 * U, -0.25 * U, 0.8 * U]); g.beginPath(); g.arc(0.9 * U, 0, 0.65 * U * 1.0, Math.PI * 0.72, Math.PI * 1.28); g.stroke(); text(g, '+', -0.7 * U, -0.7 * U, 11, o.ink, o.rot); };
  R.inductor = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.3 * U, 0); lead(g, 1.3 * U, 0, 2 * U, 0);
    shadow(g, function () { rr(g, -1.3 * U, -0.6 * U, 2.6 * U, 1.2 * U, 5); });
    g.fillStyle = '#4a4440'; rr(g, -1.3 * U, -0.45 * U, 2.6 * U, 0.9 * U, 4); g.fill();
    for (var i = 0; i < 9; i++) { var x = -1.15 * U + i * 0.29 * U; g.fillStyle = lg(g, x, 0, x + 0.25 * U, 0, [0, '#a65b1f', 0.5, '#f0a560', 1, '#7a3f10']); rr(g, x, -0.62 * U, 0.24 * U, 1.24 * U, 3); g.fill(); }
  };
  S.inductor = function (g, p, st, o) { sx(g, o); schemTwo(g, o, -1.2 * U, 1.2 * U); g.beginPath(); for (var i = 0; i < 4; i++) g.arc(-0.9 * U + i * 0.6 * U, 0, 0.3 * U, Math.PI, 0); g.stroke(); };
  R.fuse = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.3 * U, 0); lead(g, 1.3 * U, 0, 2 * U, 0);
    shadow(g, function () { rr(g, -1.4 * U, -0.5 * U, 2.8 * U, U, 5); });
    g.fillStyle = 'rgba(220,240,255,.55)'; rr(g, -1 * U, -0.42 * U, 2 * U, 0.84 * U, 4); g.fill(); g.strokeStyle = 'rgba(120,150,170,.8)'; g.lineWidth = 1; g.stroke();
    [-1, 1].forEach(function (s) { g.fillStyle = lg(g, 0, -0.5 * U, 0, 0.5 * U, [0, '#e6e9ed', 0.4, '#fff', 1, '#8b939c']); rr(g, s > 0 ? 0.9 * U : -1.4 * U, -0.5 * U, 0.5 * U, U, 3); g.fill(); });
    g.strokeStyle = st && st.blown ? '#555' : '#888'; g.lineWidth = 1.5;
    if (st && st.blown) { line(g, [-0.9 * U, 0, -0.2 * U, 0.1 * U]); line(g, [0.25 * U, -0.1 * U, 0.9 * U, 0]); g.fillStyle = 'rgba(40,30,20,.35)'; circle(g, 0, 0, 0.35 * U); g.fill(); }
    else line(g, [-0.9 * U, 0, 0.9 * U, 0]);
  };
  S.fuse = function (g, p, st, o) { sx(g, o); schemTwo(g, o, -1 * U, 1 * U); g.fillStyle = o.paper; rr(g, -1 * U, -0.35 * U, 2 * U, 0.7 * U, 0); g.fill(); g.stroke(); if (!(st && st.blown)) line(g, [-1 * U, 0, 1 * U, 0]); else text(g, '×', 0, 0, 12, o.ink, o.rot); };
  R.node = S.node = function (g, p, st, o) { g.fillStyle = o.schem ? o.ink : o.dark ? '#e6ebf1' : '#39424d'; circle(g, 0, 0, 4); g.fill(); };

  // semiconductors ------------------------------------------
  R.diode = function (g, p, st, o) {
    lead(g, -2 * U, 0, -0.9 * U, 0); lead(g, 0.9 * U, 0, 2 * U, 0);
    shadow(g, function () { rr(g, -0.95 * U, -0.35 * U, 1.9 * U, 0.7 * U, 5); });
    var glass = p.props.model === '1N4148';
    g.fillStyle = glass ? lg(g, 0, -0.35 * U, 0, 0.35 * U, [0, '#ff9a4a', 0.4, '#ffd0a0', 1, '#c4500c']) : lg(g, 0, -0.35 * U, 0, 0.35 * U, [0, '#444', 0.4, '#666', 1, '#111']);
    rr(g, -0.95 * U, -0.35 * U, 1.9 * U, 0.7 * U, 5); g.fill();
    g.fillStyle = glass ? '#1a1a1a' : '#d9dde2'; g.fillRect(0.45 * U, -0.35 * U, 0.22 * U, 0.7 * U);
  };
  S.diode = function (g, p, st, o) {
    sx(g, o); schemTwo(g, o, -0.5 * U, 0.5 * U);
    g.beginPath(); g.moveTo(-0.5 * U, -0.55 * U); g.lineTo(0.45 * U, 0); g.lineTo(-0.5 * U, 0.55 * U); g.closePath(); g.fill();
    line(g, [0.5 * U, -0.6 * U, 0.5 * U, 0.6 * U]);
    if (p.props.model === 'Schottky') { line(g, [0.5 * U, -0.6 * U, 0.7 * U, -0.6 * U, 0.7 * U, -0.45 * U]); line(g, [0.5 * U, 0.6 * U, 0.3 * U, 0.6 * U, 0.3 * U, 0.45 * U]); }
  };
  R.zener = function (g, p, st, o) { R.diode(g, { props: { model: '1N4148' } }, st, o); text(g, 'Z', -0.25 * U, 0, 8, '#5a2200', o.rot, 900); };
  S.zener = function (g, p, st, o) { S.diode(g, { props: {} }, st, o); line(g, [0.5 * U, -0.6 * U, 0.75 * U, -0.75 * U]); line(g, [0.5 * U, 0.6 * U, 0.25 * U, 0.75 * U]); text(g, p.props.Vz + 'V', 0, 1.1 * U, 9, o.ink, o.rot); };
  R.led = function (g, p, st, o) {
    var c = DL.LED_COLORS[p.props.color] || DL.LED_COLORS.red, rgb = c.rgb.join(','), b = st && !st.burnt ? st.bright || 0 : 0;
    lead(g, -2 * U, 0, -0.5 * U, 0); lead(g, 0.5 * U, 0, 2 * U, 0);
    shadow(g, function () { circle(g, 0, 0, 0.85 * U); });
    var dim = 'rgba(' + c.rgb.map(function (v) { return Math.round(v * 0.55 + 40); }).join(',') + ',0.95)';
    g.fillStyle = 'rgba(' + rgb + ',0.35)'; circle(g, 0, 0, 0.95 * U); g.fill(); // rim
    g.fillStyle = rg(g, -0.25 * U, -0.3 * U, 1, 0.85 * U, b > 0.05 ? [0, '#fff', 0.35, 'rgb(' + rgb + ')', 1, 'rgb(' + rgb + ')'] : [0, 'rgba(255,255,255,.8)', 0.3, dim, 1, dim]);
    circle(g, 0, 0, 0.8 * U); g.fill();
    if (st && st.burnt) { g.strokeStyle = '#222'; g.lineWidth = 1.5; line(g, [-0.4 * U, -0.3 * U, 0, 0.05 * U, 0.3 * U, -0.2 * U]); g.fillStyle = 'rgba(30,20,10,.5)'; circle(g, 0, 0, 0.8 * U); g.fill(); }
    // flat side = cathode
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; line(g, [0.82 * U, -0.5 * U, 0.82 * U, 0.5 * U]);
    if (b > 0.02) glow(g, 0, 0, (1.4 + b * 1.6) * U, rgb, 0.35 + b * 0.55);
  };
  S.led = function (g, p, st, o) {
    S.diode(g, { props: {} }, st, o);
    g.lineWidth = 1.5; line(g, [0 * U, -0.75 * U, 0.5 * U, -1.35 * U]); line(g, [0.45 * U, -0.6 * U, 0.95 * U, -1.2 * U]);
    arrowHead(g, 0.5 * U, -1.35 * U, -0.88, 6); arrowHead(g, 0.95 * U, -1.2 * U, -0.88, 6);
    var b = st && !st.burnt ? st.bright || 0 : 0, c = DL.LED_COLORS[p.props.color] || DL.LED_COLORS.red;
    if (b > 0.05 && !o.mono) glow(g, 0, 0, 1.5 * U, c.rgb.join(','), b * 0.7);
    if (b > 0.05 && o.mono) { g.fillStyle = o.ink; circle(g, -0.95 * U, -0.75 * U, 3); g.fill(); }
    if (st && st.burnt) text(g, '×', -0.9 * U, -0.8 * U, 12, o.ink, o.rot);
  };
  R.rgbled = function (g, p, st, o) {
    [-3, -1, 1, 3].forEach(function (x) { lead(g, x * U, 1 * U, x * U * 0.25, 0.3 * U); });
    shadow(g, function () { circle(g, 0, -0.3 * U, 1.1 * U); });
    var c = st && st.rgb ? st.rgb : [0, 0, 0], on = Math.max(c[0], c[1], c[2]);
    var mix = [Math.round(255 * c[0] * 1 + 230 * (1 - on)), Math.round(255 * c[1] + 230 * (1 - on)), Math.round(255 * c[2] + 235 * (1 - on))];
    g.fillStyle = rg(g, -0.3 * U, -0.6 * U, 1, 1.1 * U, [0, '#fff', 0.4, 'rgb(' + mix.join(',') + ')', 1, 'rgb(' + mix.map(function (v) { return Math.round(v * 0.85); }).join(',') + ')']);
    circle(g, 0, -0.3 * U, 1.05 * U); g.fill();
    if (on > 0.05) glow(g, 0, -0.3 * U, (1.6 + on * 1.4) * U, Math.round(255 * c[0]) + ',' + Math.round(255 * c[1]) + ',' + Math.round(255 * c[2]), 0.5 + on * 0.4);
  };
  S.rgbled = function (g, p, st, o) {
    sx(g, o); box(g, o, -2.4 * U, -1.4 * U, 4.8 * U, 1.8 * U);
    [-3, -1, 1, 3].forEach(function (x) { line(g, [x * U, 1 * U, x * U, 0.4 * U]); });
    ['R', 'K', 'G', 'B'].forEach(function (n, i) { text(g, n, (-1.8 + i * 1.2) * U, -0.5 * U, 10, o.ink, o.rot); });
  };
  function to92(g, label, o, c) {
    lead(g, 0, -2 * U, 0, -0.5 * U); lead(g, -2 * U, 0, -0.6 * U, 0); lead(g, 0, 2 * U, 0, 0.5 * U);
    shadow(g, function () { g.beginPath(); g.arc(0, 0, 0.95 * U, -Math.PI / 2, Math.PI / 2); g.lineTo(-0.5 * U, 0.95 * U); g.lineTo(-0.5 * U, -0.95 * U); g.closePath(); });
    g.fillStyle = lg(g, -0.5 * U, 0, U, 0, [0, '#2b2b2b', 0.5, c || '#4a4a4a', 1, '#151515']);
    g.beginPath(); g.arc(0, 0, 0.95 * U, -Math.PI / 2, Math.PI / 2); g.lineTo(-0.5 * U, 0.95 * U); g.lineTo(-0.5 * U, -0.95 * U); g.closePath(); g.fill();
    text(g, label, 0.15 * U, 0, 7, '#ddd', o.rot, 700);
  }
  R.npn = function (g, p, st, o) { to92(g, 'NPN', o); };
  R.pnp = function (g, p, st, o) { to92(g, 'PNP', o); };
  function bjtSym(g, o, pnp) {
    sx(g, o); circle(g, 0, 0, 1.1 * U); g.lineWidth = 1.5; g.stroke(); g.lineWidth = 2;
    line(g, [-2 * U, 0, -0.45 * U, 0]); line(g, [-0.45 * U, -0.65 * U, -0.45 * U, 0.65 * U]);
    var cy = pnp ? 1 : -1;
    line(g, [-0.45 * U, cy * 0.3 * U, 0.4 * U, cy * 0.85 * U, 0, cy * 1.0 * U, 0, cy * 2 * U]);
    line(g, [-0.45 * U, -cy * 0.3 * U, 0.4 * U, -cy * 0.85 * U, 0, -cy * 1.0 * U, 0, -cy * 2 * U]);
    if (pnp) arrowHead(g, -0.4 * U, -0.32 * U, Math.atan2(0.55, -0.85), 7); else arrowHead(g, 0.4 * U, 0.85 * U, Math.atan2(0.55, 0.85), 7);
  }
  S.npn = function (g, p, st, o) { bjtSym(g, o, false); };
  S.pnp = function (g, p, st, o) { bjtSym(g, o, true); };
  function to220(g, label, o) {
    lead(g, 0, -2 * U, 0, -1.1 * U); lead(g, -2 * U, 0, -0.9 * U, 0); lead(g, 0, 2 * U, 0, 1.1 * U);
    shadow(g, function () { rr(g, -0.9 * U, -1.2 * U, 1.8 * U, 2.4 * U, 2); });
    g.fillStyle = lg(g, -U, 0, U, 0, [0, '#c4cad1', 0.5, '#f3f5f7', 1, '#8d959e']); rr(g, -0.9 * U, -1.2 * U, 1.8 * U, 0.9 * U, 2); g.fill();
    g.fillStyle = '#9aa1a9'; circle(g, 0, -0.75 * U, 0.22 * U); g.fill();
    g.fillStyle = lg(g, -U, 0, U, 0, [0, '#1d1d1d', 0.5, '#3a3a3a', 1, '#111']); rr(g, -0.9 * U, -0.3 * U, 1.8 * U, 1.4 * U, 2); g.fill();
    text(g, label, 0, 0.4 * U, 7, '#ddd', o.rot, 700);
  }
  R.nmos = function (g, p, st, o) { to220(g, 'N-FET', o); };
  R.pmos = function (g, p, st, o) { to220(g, 'P-FET', o); };
  function mosSym(g, o, pch) {
    sx(g, o); line(g, [-2 * U, 0, -0.7 * U, 0]); line(g, [-0.7 * U, -0.7 * U, -0.7 * U, 0.7 * U]);
    line(g, [-0.4 * U, -0.8 * U, -0.4 * U, -0.35 * U]); line(g, [-0.4 * U, -0.2 * U, -0.4 * U, 0.2 * U]); line(g, [-0.4 * U, 0.35 * U, -0.4 * U, 0.8 * U]);
    var d = pch ? 1 : -1;
    line(g, [-0.4 * U, d * 0.6 * U, 0, d * 0.6 * U, 0, d * 2 * U]); line(g, [-0.4 * U, -d * 0.6 * U, 0, -d * 0.6 * U, 0, -d * 2 * U]); line(g, [-0.4 * U, 0, 0, 0, 0, -d * 0.6 * U]);
    if (pch) arrowHead(g, 0, 0, 0, 7); else arrowHead(g, -0.38 * U, 0, Math.PI, 7);
  }
  S.nmos = function (g, p, st, o) { mosSym(g, o, false); };
  S.pmos = function (g, p, st, o) { mosSym(g, o, true); };

  // outputs ---------------------------------------------------
  R.bulb = function (g, p, st, o) {
    lead(g, -2 * U, 0, -0.6 * U, 0.6 * U); lead(g, 2 * U, 0, 0.6 * U, 0.6 * U);
    var gl = st ? st.glow || 0 : 0;
    shadow(g, function () { circle(g, 0, -0.2 * U, 1.25 * U); });
    g.fillStyle = lg(g, 0, 0.5 * U, 0, 1.4 * U, [0, '#d5d9de', 0.5, '#f8f9fa', 1, '#8a939c']); rr(g, -0.6 * U, 0.5 * U, 1.2 * U, 0.9 * U, 2); g.fill();
    g.fillStyle = gl > 0.05 ? rg(g, 0, -0.3 * U, 1, 1.25 * U, [0, '#fffbe0', 0.5, 'rgba(255,230,140,' + (0.5 + gl * 0.4) + ')', 1, 'rgba(255,210,100,.5)']) : 'rgba(220,235,245,.55)';
    circle(g, 0, -0.2 * U, 1.2 * U); g.fill(); g.strokeStyle = 'rgba(140,160,180,.7)'; g.lineWidth = 1; g.stroke();
    g.strokeStyle = gl > 0.05 ? '#fff6c8' : '#7b6a52'; g.lineWidth = 1.5;
    line(g, [-0.4 * U, 0.5 * U, -0.3 * U, -0.3 * U]); line(g, [0.4 * U, 0.5 * U, 0.3 * U, -0.3 * U]);
    g.beginPath(); for (var i = 0; i <= 8; i++) { var x = -0.3 * U + i * 0.075 * U, y = -0.3 * U + (i % 2 ? -0.12 : 0.12) * U; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    if (gl > 0.03) glow(g, 0, -0.2 * U, (1.8 + gl * 2.2) * U, '255,220,120', 0.3 + gl * 0.6);
  };
  S.bulb = function (g, p, st, o) {
    sx(g, o); schemTwo(g, o, -0.9 * U, 0.9 * U); circle(g, 0, 0, 0.9 * U); g.fillStyle = o.paper; g.fill(); g.stroke();
    line(g, [-0.63 * U, -0.63 * U, 0.63 * U, 0.63 * U]); line(g, [-0.63 * U, 0.63 * U, 0.63 * U, -0.63 * U]);
    var gl = st ? st.glow || 0 : 0; if (gl > 0.05 && !o.mono) glow(g, 0, 0, 2 * U, '255,210,80', gl * 0.6);
  };
  R.buzzer = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.1 * U, 0); lead(g, 1.1 * U, 0, 2 * U, 0);
    shadow(g, function () { circle(g, 0, 0, 1.2 * U); });
    g.fillStyle = rg(g, -0.3 * U, -0.4 * U, 1, 1.3 * U, [0, '#555', 1, '#111']); circle(g, 0, 0, 1.2 * U); g.fill();
    g.fillStyle = '#000'; circle(g, 0, 0, 0.25 * U); g.fill();
    text(g, '+', -0.75 * U, -0.6 * U, 9, '#bbb', o.rot);
    if (st && st.on) { g.strokeStyle = 'rgba(80,200,255,' + (0.4 + 0.4 * Math.sin(o.t * 40)) + ')'; g.lineWidth = 2; for (var i = 1; i < 3; i++) { g.beginPath(); g.arc(0, 0, (1.2 + i * 0.4) * U, -0.6, 0.6); g.stroke(); g.beginPath(); g.arc(0, 0, (1.2 + i * 0.4) * U, Math.PI - 0.6, Math.PI + 0.6); g.stroke(); } }
  };
  S.buzzer = function (g, p, st, o) {
    sx(g, o); line(g, [-2 * U, 0, -0.6 * U, 0, -0.6 * U, 0.3 * U]); line(g, [2 * U, 0, 0.6 * U, 0, 0.6 * U, 0.3 * U]);
    g.beginPath(); g.arc(0, 0.3 * U, 0.9 * U, Math.PI, 0); g.closePath(); g.fillStyle = o.paper; g.fill(); g.stroke();
    if (st && st.on) { g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0.3 * U, 1.3 * U, -2.4, -0.7); g.stroke(); }
  };
  R.motor = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.3 * U, 0); lead(g, 1.3 * U, 0, 2 * U, 0);
    shadow(g, function () { circle(g, 0, 0, 1.5 * U); });
    g.fillStyle = rg(g, -0.5 * U, -0.5 * U, 1, 1.6 * U, [0, '#f6f7f8', 0.6, '#b8bfc7', 1, '#79818a']); circle(g, 0, 0, 1.5 * U); g.fill();
    g.save(); g.rotate((st ? st.ang || 0 : 0) * Math.PI / 180);
    g.fillStyle = 'rgba(230,80,60,.9)';
    for (var i = 0; i < 3; i++) { g.rotate(TAU / 3); g.beginPath(); g.ellipse(0, -0.75 * U, 0.3 * U, 0.7 * U, 0.3, 0, TAU); g.fill(); }
    g.restore();
    g.fillStyle = '#333'; circle(g, 0, 0, 0.22 * U); g.fill();
  };
  S.motor = function (g, p, st, o) { sx(g, o); schemTwo(g, o, -U, U); circle(g, 0, 0, U); g.fillStyle = o.paper; g.fill(); g.stroke(); text(g, 'M', 0, 0, 14, o.ink, o.rot, 700); };
  R.relay = function (g, p, st, o) {
    lead(g, -3 * U, -1 * U, -2.5 * U, -1 * U); lead(g, -3 * U, 1 * U, -2.5 * U, 1 * U);
    [-2, 0, 2].forEach(function (y) { lead(g, 2.5 * U, y * U, 3 * U, y * U); });
    shadow(g, function () { rr(g, -2.5 * U, -2.4 * U, 5 * U, 4.8 * U, 4); });
    g.fillStyle = lg(g, 0, -2.4 * U, 0, 2.4 * U, [0, '#3a74d9', 1, '#1d4594']); rr(g, -2.5 * U, -2.4 * U, 5 * U, 4.8 * U, 4); g.fill();
    text(g, 'RELAY', -0.2 * U, -1.6 * U, 9, '#e9f0ff', o.rot, 800);
    // small contact diagram
    g.strokeStyle = '#dce7ff'; g.lineWidth = 1.5;
    line(g, [1.5 * U, -1 * U, 2.2 * U, -1 * U]); line(g, [1.5 * U, 1 * U, 2.2 * U, 1 * U]);
    var on = st && st.on; line(g, [2.2 * U, 0, 0.9 * U, 0]); line(g, [0.9 * U, 0, 1.5 * U, on ? -1 * U : 1 * U]);
    g.strokeStyle = '#ffcf7a'; g.beginPath(); for (var i = 0; i < 4; i++) g.arc(-1.2 * U, (-0.6 + i * 0.4) * U, 0.2 * U, -Math.PI / 2, Math.PI / 2); g.stroke();
    text(g, 'NO', 1.85 * U, -1.5 * U, 7, '#cfe0ff', o.rot); text(g, 'NC', 1.85 * U, 1.5 * U, 7, '#cfe0ff', o.rot);
    if (on) { g.fillStyle = '#ff4646'; circle(g, -1.9 * U, 1.8 * U, 3); g.fill(); glow(g, -1.9 * U, 1.8 * U, 12, '255,60,60', 0.8); }
    if (st && st.spike) text(g, '⚡', 0, 0.6 * U, 14, '#ffe14a', o.rot);
  };
  S.relay = function (g, p, st, o) {
    sx(g, o); line(g, [-3 * U, -1 * U, -2 * U, -1 * U, -2 * U, -0.8 * U]); line(g, [-3 * U, 1 * U, -2 * U, 1 * U, -2 * U, 0.8 * U]);
    g.fillStyle = o.paper; rr(g, -2.5 * U, -0.8 * U, U, 1.6 * U, 0); g.fill(); g.stroke(); line(g, [-2.5 * U, 0.8 * U, -1.5 * U, -0.8 * U]);
    line(g, [3 * U, -2 * U, 1.6 * U, -2 * U, 1.6 * U, -1.3 * U]); line(g, [3 * U, 2 * U, 1.6 * U, 2 * U, 1.6 * U, 1.3 * U]); line(g, [3 * U, 0, 0.6 * U, 0]);
    var on = st && st.on; line(g, [0.6 * U, 0, 1.6 * U, on ? -1.3 * U : 1.3 * U]);
    g.setLineDash([3, 3]); g.lineWidth = 1; line(g, [-1.5 * U, 0, 0.9 * U, 0]); g.setLineDash([]);
  };
  R.servo = function (g, p, st, o) {
    [-1, 0, 1].forEach(function (y, i) { g.strokeStyle = ['#5a3a1a', '#d8343a', '#f08a1a'][i]; g.lineWidth = 3; line(g, [-4 * U, y * U, -3 * U, y * 0.3 * U]); });
    shadow(g, function () { rr(g, -3 * U, -1.6 * U, 6 * U, 3.2 * U, 4); });
    g.fillStyle = lg(g, 0, -1.6 * U, 0, 1.6 * U, [0, '#3d6fd8', 1, '#1f3f8a']); rr(g, -3 * U, -1.6 * U, 6 * U, 3.2 * U, 4); g.fill();
    g.fillStyle = '#e8ecf1'; circle(g, 1.3 * U, 0, 0.6 * U); g.fill();
    var a = ((st && st.a !== undefined ? st.a : 90) - 90) * Math.PI / 180;
    g.save(); g.translate(1.3 * U, 0); g.rotate(a); g.fillStyle = '#fafafa'; rr(g, -0.3 * U, -2.2 * U, 0.6 * U, 2.5 * U, 0.3 * U); g.fill(); g.strokeStyle = '#aab'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#ccc'; for (var i = 0; i < 4; i++) { circle(g, 0, (-1.9 + i * 0.45) * U, 2); g.fill(); } g.restore();
    text(g, 'SERVO', -1.2 * U, 0, 9, '#e9f0ff', o.rot, 800);
  };
  S.servo = function (g, p, st, o) {
    sx(g, o); box(g, o, -3 * U, -1.6 * U, 6 * U, 3.2 * U); [-1, 0, 1].forEach(function (y) { line(g, [-4 * U, y * U, -3 * U, y * U]); });
    text(g, 'M', -1.4 * U, 0, 14, o.ink, o.rot, 700);
    var a = ((st && st.a !== undefined ? st.a : 90) - 90) * Math.PI / 180;
    line(g, [1.3 * U, 0, 1.3 * U + Math.sin(a) * 1.2 * U, -Math.cos(a) * 1.2 * U]); circle(g, 1.3 * U, 0, 3); g.fill();
  };
  var SEGPATH = { a: [-0.8, -2, 0.8, -2], b: [1, -1.8, 1, -0.2], c: [1, 0.2, 1, 1.8], d: [-0.8, 2, 0.8, 2], e: [-1, 0.2, -1, 1.8], f: [-1, -1.8, -1, -0.2], g: [-0.8, 0, 0.8, 0] };
  R.sevenseg = S.sevenseg = function (g, p, st, o) {
    var real = !o.schem;
    for (var i = 0; i < 10; i++) { var x = (-2 + (i % 5)) * U, y = i < 5 ? -4 * U : 4 * U; if (real) lead(g, x, y, x, y * 0.75); else { sx(g, o); line(g, [x, y, x, y * 0.75]); } }
    if (real) { shadow(g, function () { rr(g, -2.4 * U, -3 * U, 4.8 * U, 6 * U, 3); }); g.fillStyle = '#1b1d21'; rr(g, -2.4 * U, -3 * U, 4.8 * U, 6 * U, 3); g.fill(); }
    else { sx(g, o); box(g, o, -2.4 * U, -3 * U, 4.8 * U, 6 * U); }
    var c = DL.LED_COLORS[p.props.color] || DL.LED_COLORS.red, rgb = c.rgb.join(','), lit = st && st.lit || {};
    g.lineCap = 'round'; g.lineWidth = 0.35 * U;
    g.save(); g.transform(1, 0, -0.1, 1, 0, 0);
    Object.keys(SEGPATH).forEach(function (k) {
      var s = SEGPATH[k], v = lit[k] || 0;
      g.strokeStyle = real ? (v > 0.05 ? 'rgba(' + rgb + ',' + (0.4 + v * 0.6) + ')' : 'rgba(255,255,255,.07)') : (v > 0.05 ? o.ink : o.faint);
      line(g, [s[0] * U * 0.9, s[1] * U * 1.1, s[2] * U * 0.9, s[3] * U * 1.1]);
    });
    g.restore();
    var dp = lit.dp || 0; g.fillStyle = real ? (dp > 0.05 ? 'rgb(' + rgb + ')' : 'rgba(255,255,255,.07)') : (dp > 0.05 ? o.ink : o.faint); circle(g, 1.55 * U, 2.25 * U, 0.2 * U); g.fill();
    if (real) { var any = 0; for (var k in lit) any = Math.max(any, lit[k]); if (any > 0.05) glow(g, 0, 0, 3.5 * U, rgb, 0.25 + any * 0.2); }
  };

  // inputs ----------------------------------------------------
  R.switch = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.2 * U, 0); lead(g, 1.2 * U, 0, 2 * U, 0);
    shadow(g, function () { rr(g, -1.3 * U, -0.8 * U, 2.6 * U, 1.6 * U, 4); });
    g.fillStyle = lg(g, 0, -0.8 * U, 0, 0.8 * U, [0, '#3a3f47', 1, '#16191d']); rr(g, -1.3 * U, -0.8 * U, 2.6 * U, 1.6 * U, 4); g.fill();
    g.fillStyle = '#0c0e10'; rr(g, -0.9 * U, -0.35 * U, 1.8 * U, 0.7 * U, 3); g.fill();
    var on = !!p.props.on;
    g.fillStyle = lg(g, 0, -0.4 * U, 0, 0.4 * U, on ? [0, '#7ef0a0', 1, '#1f9a4a'] : [0, '#f4f5f7', 1, '#9aa3ad']);
    rr(g, (on ? 0.05 : -0.85) * U, -0.38 * U, 0.8 * U, 0.76 * U, 3); g.fill();
    text(g, on ? 'ON' : 'OFF', 0, -0.62 * U, 6, '#aab4bf', o.rot, 800);
  };
  S.switch = function (g, p, st, o) {
    sx(g, o); schemTwo(g, o, -0.9 * U, 0.9 * U); circle(g, -0.9 * U, 0, 3); g.fill(); circle(g, 0.9 * U, 0, 3); g.fill();
    if (p.props.on) line(g, [-0.9 * U, 0, 0.9 * U, -0.1 * U]); else line(g, [-0.9 * U, 0, 0.75 * U, -0.75 * U]);
  };
  R.button = function (g, p, st, o) {
    lead(g, -2 * U, 0, -0.9 * U, 0); lead(g, 0.9 * U, 0, 2 * U, 0);
    shadow(g, function () { rr(g, -0.9 * U, -0.9 * U, 1.8 * U, 1.8 * U, 3); });
    var pr = st && st.pressed;
    g.fillStyle = lg(g, 0, -0.9 * U, 0, 0.9 * U, [0, '#4a4f57', 1, '#1b1e22']); rr(g, -0.9 * U, -0.9 * U, 1.8 * U, 1.8 * U, 3); g.fill();
    g.fillStyle = rg(g, -0.15 * U, -0.2 * U, 1, 0.6 * U, pr ? [0, '#9b1c1c', 1, '#5a0f0f'] : [0, '#ff7070', 1, '#c21f1f']); circle(g, 0, 0, pr ? 0.5 * U : 0.58 * U); g.fill();
  };
  S.button = function (g, p, st, o) {
    sx(g, o); schemTwo(g, o, -0.9 * U, 0.9 * U); circle(g, -0.9 * U, 0, 3); g.fill(); circle(g, 0.9 * U, 0, 3); g.fill();
    var y = st && st.pressed ? -0.15 * U : -0.55 * U; line(g, [-1 * U, y, 1 * U, y]); line(g, [0, y, 0, y - 0.5 * U]); line(g, [-0.35 * U, y - 0.5 * U, 0.35 * U, y - 0.5 * U]);
  };
  R.spdt = function (g, p, st, o) {
    lead(g, -2 * U, 0, -1.2 * U, 0); lead(g, 2 * U, -1 * U, 1.2 * U, -0.6 * U); lead(g, 2 * U, 1 * U, 1.2 * U, 0.6 * U);
    shadow(g, function () { rr(g, -1.3 * U, -1.2 * U, 2.6 * U, 2.4 * U, 4); });
    g.fillStyle = lg(g, 0, -1.2 * U, 0, 1.2 * U, [0, '#d7dce2', 1, '#8e97a1']); rr(g, -1.3 * U, -1.2 * U, 2.6 * U, 2.4 * U, 4); g.fill();
    g.fillStyle = '#20242a'; rr(g, -0.35 * U, -0.95 * U, 0.7 * U, 1.9 * U, 3); g.fill();
    g.fillStyle = lg(g, 0, -0.4 * U, 0, 0.4 * U, [0, '#ffd35c', 1, '#d18a00']); rr(g, -0.32 * U, (p.props.up ? -0.92 : 0.02) * U, 0.64 * U, 0.9 * U, 3); g.fill();
    text(g, 'A', 0.85 * U, -0.85 * U, 7, '#333', o.rot, 800); text(g, 'B', 0.85 * U, 0.85 * U, 7, '#333', o.rot, 800);
  };
  S.spdt = function (g, p, st, o) {
    sx(g, o); line(g, [-2 * U, 0, -0.8 * U, 0]); line(g, [2 * U, -1 * U, 0.8 * U, -1 * U]); line(g, [2 * U, 1 * U, 0.8 * U, 1 * U]);
    [[-0.8, 0], [0.8, -1], [0.8, 1]].forEach(function (q) { circle(g, q[0] * U, q[1] * U, 3); g.fill(); });
    line(g, [-0.8 * U, 0, 0.75 * U, (p.props.up ? -0.85 : 0.85) * U]);
  };
  R.tempsensor = function (g, p, st, o) {
    [-1, 0, 1].forEach(function (x) { lead(g, x * U, 2 * U, x * U * 0.5, 0.7 * U); });
    shadow(g, function () { g.beginPath(); g.arc(0, 0, 1.1 * U, Math.PI, 0); g.lineTo(1.1 * U, 0.8 * U); g.lineTo(-1.1 * U, 0.8 * U); g.closePath(); });
    g.fillStyle = lg(g, 0, -1.1 * U, 0, 0.8 * U, [0, '#4a4a4a', 1, '#151515']);
    g.beginPath(); g.arc(0, 0, 1.1 * U, Math.PI, 0); g.lineTo(1.1 * U, 0.8 * U); g.lineTo(-1.1 * U, 0.8 * U); g.closePath(); g.fill();
    text(g, 'TEMP', 0, 0, 7, '#ddd', o.rot, 800); text(g, p.props.T + '°', 0, -0.55 * U, 7, '#ffb36b', o.rot, 800);
  };
  S.tempsensor = function (g, p, st, o) { sx(g, o); box(g, o, -1.5 * U, -1.2 * U, 3 * U, 2.4 * U); [-1, 0, 1].forEach(function (x) { line(g, [x * U, 2 * U, x * U, 1.2 * U]); }); text(g, 't°', 0, -0.2 * U, 12, o.ink, o.rot, 700); };
  R.pir = function (g, p, st, o) {
    [-1, 0, 1].forEach(function (x) { lead(g, x * U, 2 * U, x * U, 1.6 * U); });
    shadow(g, function () { rr(g, -1.9 * U, -1.9 * U, 3.8 * U, 3.6 * U, 3); });
    g.fillStyle = '#1f7a4a'; rr(g, -1.9 * U, -1.9 * U, 3.8 * U, 3.6 * U, 3); g.fill();
    g.fillStyle = rg(g, -0.4 * U, -0.5 * U, 1, 1.6 * U, [0, '#ffffff', 1, '#cfd3d8']); circle(g, 0, -0.1 * U, 1.45 * U); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; for (var i = -2; i <= 2; i++) { line(g, [i * 0.5 * U, -1.4 * U, i * 0.5 * U, 1.2 * U]); line(g, [-1.4 * U, i * 0.5 * U, 1.4 * U, i * 0.5 * U]); }
    if (p.props.motion) { g.fillStyle = '#ff3b3b'; circle(g, 1.5 * U, 1.3 * U, 3); g.fill(); glow(g, 1.5 * U, 1.3 * U, 14, '255,60,60', 0.8); text(g, '~', -1.3 * U, -1.5 * U, 14, '#ffd35c', o.rot, 900); }
  };
  S.pir = function (g, p, st, o) { sx(g, o); box(g, o, -1.8 * U, -1.8 * U, 3.6 * U, 3.4 * U); [-1, 0, 1].forEach(function (x) { line(g, [x * U, 2 * U, x * U, 1.6 * U]); }); text(g, 'PIR', 0, -0.4 * U, 11, o.ink, o.rot, 700); if (p.props.motion) text(g, '≈', 0, 0.6 * U, 14, o.ink, o.rot); };

  // measuring ---------------------------------------------------
  function meter(g, p, st, o, unit, val) {
    if (!o.schem) {
      lead(g, -1 * U, 2 * U, -1 * U, 1.6 * U); lead(g, 1 * U, 2 * U, 1 * U, 1.6 * U);
      shadow(g, function () { rr(g, -1.9 * U, -1.9 * U, 3.8 * U, 3.6 * U, 6); });
      g.fillStyle = lg(g, 0, -1.9 * U, 0, 1.7 * U, [0, '#ffd23f', 1, '#e0a400']); rr(g, -1.9 * U, -1.9 * U, 3.8 * U, 3.6 * U, 6); g.fill();
      g.fillStyle = '#b9c9a6'; rr(g, -1.55 * U, -1.55 * U, 3.1 * U, 1.5 * U, 3); g.fill();
      text(g, val, 0, -0.8 * U, 11, '#16210e', o.rot, 700);
      jack(g, -1 * U, 0.9 * U, '#d8343a'); jack(g, 1 * U, 0.9 * U, '#222');
      text(g, unit, 0, 0.9 * U, 10, '#3a2a00', o.rot, 900);
    } else {
      sx(g, o); line(g, [-1 * U, 2 * U, -1 * U, 1 * U]); line(g, [1 * U, 2 * U, 1 * U, 1 * U]);
      circle(g, 0, 0, 1.3 * U); g.fillStyle = o.paper; g.fill(); g.stroke(); text(g, unit, 0, -0.3 * U, 14, o.ink, o.rot, 700);
      text(g, val, 0, 0.55 * U, 9, o.ink, o.rot); text(g, '+', -1.4 * U, 1.5 * U, 10, o.ink, o.rot);
    }
  }
  R.voltmeter = S.voltmeter = function (g, p, st, o) { meter(g, p, st, o, 'V', DL.fmt(st && st.val !== undefined ? st.val : 0, 'V')); };
  R.ammeter = S.ammeter = function (g, p, st, o) { meter(g, p, st, o, 'A', DL.fmt(st && st.val !== undefined ? st.val : 0, 'A')); };
  R.scope = S.scope = function (g, p, st, o) {
    var real = !o.schem;
    if (real) { lead(g, -3 * U, 3 * U, -3 * U, 2.6 * U); lead(g, -1 * U, 3 * U, -1 * U, 2.6 * U); shadow(g, function () { rr(g, -4 * U, -3 * U, 8 * U, 5.8 * U, 6); }); g.fillStyle = lg(g, 0, -3 * U, 0, 3 * U, [0, '#4b5563', 1, '#252b33']); rr(g, -4 * U, -3 * U, 8 * U, 5.8 * U, 6); g.fill(); }
    else { sx(g, o); box(g, o, -4 * U, -3 * U, 8 * U, 5.8 * U); line(g, [-3 * U, 3 * U, -3 * U, 2.8 * U]); line(g, [-1 * U, 3 * U, -1 * U, 2.8 * U]); }
    var x0 = -3.6 * U, y0 = -2.6 * U, w = 7.2 * U, h = 4.4 * U;
    g.fillStyle = real ? '#0b1a12' : o.paper; g.fillRect(x0, y0, w, h);
    g.strokeStyle = real ? 'rgba(90,255,150,.13)' : o.faint; g.lineWidth = 1;
    for (var i = 1; i < 10; i++) line(g, [x0 + i * w / 10, y0, x0 + i * w / 10, y0 + h]);
    for (i = 1; i < 8; i++) line(g, [x0, y0 + i * h / 8, x0 + w, y0 + i * h / 8]);
    g.strokeStyle = real ? 'rgba(90,255,150,.3)' : o.ink; line(g, [x0, y0 + h / 2, x0 + w, y0 + h / 2]);
    if (st && st.buf) {
      var vd = +p.props.vdiv, buf = st.buf, n = buf.length;
      g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
      g.strokeStyle = real ? '#62ff9c' : o.ink; g.lineWidth = 2; g.beginPath();
      for (i = 0; i < n; i++) { var v = buf[(st.pos + i) % n], x = x0 + i / (n - 1) * w, y = y0 + h / 2 - v / vd * h / 8; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke(); g.restore();
    }
    text(g, DL.fmt(+p.props.vdiv, 'V') + '/div  ' + DL.fmt(+p.props.tdiv, 's') + '/div', 1.2 * U, 2.75 * U, 8, real ? '#cfe' : o.ink, 0);
    text(g, 'IN', -3 * U, 2.25 * U, 7, real ? '#ffd35c' : o.ink, 0); text(g, 'GND', -1 * U, 2.25 * U, 7, real ? '#ccc' : o.ink, 0);
  };

  // ICs ------------------------------------------------------------
  function chipBody(g, o, x, y, w, h, label, sub) {
    if (!o.schem) {
      shadow(g, function () { rr(g, x, y, w, h, 3); });
      g.fillStyle = lg(g, 0, y, 0, y + h, [0, '#2f3237', 1, '#141518']); rr(g, x, y, w, h, 3); g.fill();
      g.fillStyle = '#0a0b0c'; g.beginPath(); g.arc(x, y + h / 2, 0.3 * U, -Math.PI / 2, Math.PI / 2); g.fill();
      text(g, label, x + w / 2, y + h / 2 - (sub ? 5 : 0), 9, '#e4e7eb', o.rot, 800); if (sub) text(g, sub, x + w / 2, y + h / 2 + 7, 7, '#9aa3ad', o.rot, 600);
    } else { sx(g, o); box(g, o, x, y, w, h); text(g, label, x + w / 2, y + h / 2, 10, o.ink, o.rot, 700); }
  }
  function pinNames(g, p, o, d, inset) {
    var col = o.schem ? o.ink : '#c9d1da';
    d.pins.forEach(function (pp) {
      var x = pp.x * U, y = pp.y * U, dx = -Math.sign(pp.x) * (Math.abs(pp.x) >= Math.abs(pp.y) * 0.99 ? 1 : 0), dy = -Math.sign(pp.y) * (Math.abs(pp.y) > Math.abs(pp.x) ? 1 : 0);
      text(g, pp.n, x + dx * inset, y + dy * inset, 7, col, o.rot, 700);
    });
  }
  function legs(g, o, d, toX, toY) {
    d.pins.forEach(function (pp) {
      var x = pp.x * U, y = pp.y * U, ex = Math.abs(pp.x) * U >= toX - 1 ? Math.sign(pp.x) * toX : x, ey = ex === x ? Math.sign(pp.y) * toY : y;
      if (o.schem) { sx(g, o); line(g, [x, y, ex, ey]); } else lead(g, x, y, ex, ey);
    });
  }
  function opampDraw(g, p, st, o, lbl) {
    var real = !o.schem;
    if (real) { lead(g, -3 * U, 1 * U, -2 * U, 1 * U); lead(g, -3 * U, -1 * U, -2 * U, -1 * U); lead(g, 2 * U, 0, 3 * U, 0); lead(g, 0, -2 * U, 0, -0.9 * U); lead(g, 0, 2 * U, 0, 0.9 * U); }
    else { sx(g, o); line(g, [-3 * U, 1 * U, -1.8 * U, 1 * U]); line(g, [-3 * U, -1 * U, -1.8 * U, -1 * U]); line(g, [1.8 * U, 0, 3 * U, 0]); line(g, [0, -2 * U, 0, -0.9 * U]); line(g, [0, 2 * U, 0, 0.9 * U]); }
    var tri = function () { g.beginPath(); g.moveTo(-1.8 * U, -1.7 * U); g.lineTo(2 * U, 0); g.lineTo(-1.8 * U, 1.7 * U); g.closePath(); };
    if (real) { shadow(g, tri); g.fillStyle = lg(g, 0, -1.7 * U, 0, 1.7 * U, [0, '#363a40', 1, '#121417']); tri(); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 1; g.stroke(); }
    else { sx(g, o); tri(); g.fillStyle = o.paper; g.fill(); g.stroke(); }
    var c = real ? '#e4e7eb' : o.ink;
    text(g, '+', -1.3 * U, 1 * U, 12, c, o.rot, 800); text(g, '−', -1.3 * U, -1 * U, 12, c, o.rot, 800);
    text(g, lbl, -0.2 * U, 0, 7, real ? '#9aa3ad' : o.ink, o.rot, 700);
  }
  R.opamp = S.opamp = function (g, p, st, o) { opampDraw(g, p, st, o, 'OP'); };
  R.comparator = S.comparator = function (g, p, st, o) { opampDraw(g, p, st, o, 'CMP'); };
  R.timer555 = S.timer555 = function (g, p, st, o) {
    var d = DL.parts.timer555; legs(g, o, d, 4 * U, 1.6 * U);
    chipBody(g, o, -3.8 * U, -1.6 * U, 7.6 * U, 3.2 * U, 'NE555', o.schem ? '' : 'TIMER');
    pinNames(g, p, o, d, -2.1 * U);
    if (!o.schem && st && st.q) { g.fillStyle = '#ff4646'; circle(g, 3.2 * U, 1.1 * U, 2.5); g.fill(); }
  };
  var GATE_SHAPE = {
    and: function (g) { g.moveTo(-1.2 * U, -1.1 * U); g.lineTo(0.1 * U, -1.1 * U); g.arc(0.1 * U, 0, 1.1 * U, -Math.PI / 2, Math.PI / 2); g.lineTo(-1.2 * U, 1.1 * U); g.closePath(); },
    or: function (g) { g.moveTo(-1.3 * U, -1.1 * U); g.quadraticCurveTo(0.3 * U, -1.1 * U, 1.3 * U, 0); g.quadraticCurveTo(0.3 * U, 1.1 * U, -1.3 * U, 1.1 * U); g.quadraticCurveTo(-0.7 * U, 0, -1.3 * U, -1.1 * U); g.closePath(); },
    not: function (g) { g.moveTo(-1.1 * U, -0.9 * U); g.lineTo(0.8 * U, 0); g.lineTo(-1.1 * U, 0.9 * U); g.closePath(); }
  };
  function gateDraw(type) {
    var base = type === 'nand' ? 'and' : type === 'nor' || type === 'xor' || type === 'xnor' ? 'or' : type, inv = type === 'not' || type === 'nand' || type === 'nor' || type === 'xnor';
    return function (g, p, st, o) {
      var real = !o.schem, d = DL.parts[type], ink = real ? '#e9edf2' : o.ink;
      d.pins.forEach(function (pp) { var tx = pp.x < 0 ? -1.1 * U : 1.1 * U; if (real) lead(g, pp.x * U, pp.y * U, tx, pp.y * U); else { sx(g, o); line(g, [pp.x * U, pp.y * U, tx, pp.y * U]); } });
      if (real) { shadow(g, function () { rr(g, -1.6 * U, -1.4 * U, 3.2 * U, 2.8 * U, 4); }); g.fillStyle = lg(g, 0, -1.4 * U, 0, 1.4 * U, [0, '#384050', 1, '#1a1f28']); rr(g, -1.6 * U, -1.4 * U, 3.2 * U, 2.8 * U, 4); g.fill(); }
      g.save(); g.scale(0.85, 0.85); g.translate(-0.1 * U, 0);
      g.beginPath(); GATE_SHAPE[base](g); g.fillStyle = real ? (st && st.q ? '#2f9e5b' : '#4a5468') : o.paper; g.fill(); g.strokeStyle = ink; g.lineWidth = 2; g.stroke();
      if (type === 'xor' || type === 'xnor') { g.beginPath(); g.moveTo(-1.6 * U, -1.1 * U); g.quadraticCurveTo(-1 * U, 0, -1.6 * U, 1.1 * U); g.stroke(); }
      if (inv) { var bx = base === 'not' ? 0.98 * U : base === 'and' ? 1.38 * U : 1.48 * U; circle(g, bx, 0, 0.18 * U); g.fillStyle = real ? '#1a1f28' : o.paper; g.fill(); g.stroke(); }
      g.restore();
      text(g, type.toUpperCase(), 0, real ? -1.85 * U : -1.6 * U, 7, real ? (o.dark ? '#aab4c0' : '#5a6472') : o.ink, o.rot, 800);
    };
  }
  ['and', 'or', 'not', 'nand', 'nor', 'xor', 'xnor'].forEach(function (t) { R[t] = S[t] = gateDraw(t); });
  function blockChip(type, label) {
    return function (g, p, st, o) {
      var d = DL.parts[type], hw = d.w / 2 * U - 0.8 * U, hh = d.h / 2 * U - 0.4 * U;
      d.pins.forEach(function (pp) { var tx = Math.sign(pp.x) * hw; if (!o.schem) lead(g, pp.x * U, pp.y * U, tx, pp.y * U); else { sx(g, o); line(g, [pp.x * U, pp.y * U, tx, pp.y * U]); } });
      chipBody(g, o, -hw, -hh, 2 * hw, 2 * hh, '', '');
      var col = o.schem ? o.ink : '#d7dde4';
      text(g, label, 0, 0, 9, col, o.rot, 800);
      d.pins.forEach(function (pp) { text(g, pp.n, pp.x * U - Math.sign(pp.x) * (0.8 * U + 9), pp.y * U, 7, col, o.rot, 700); });
      if (type === 'counter' && st) text(g, String(st.n || 0), 0, 1.4 * U, 14, o.schem ? o.ink : '#ffd35c', o.rot, 800);
      if (type === 'dff' && st) text(g, st.q ? '1' : '0', 0, 0.9 * U, 11, o.schem ? o.ink : '#ffd35c', o.rot, 800);
    };
  }
  R.dff = S.dff = blockChip('dff', 'D-FF');
  R.counter = S.counter = blockChip('counter', 'COUNT');
  R.decoder = S.decoder = blockChip('decoder', 'BCD→7');
  R.reg7805 = function (g, p, st, o) {
    lead(g, -2 * U, 0, -0.5 * U, 0.6 * U); lead(g, 0, 2 * U, 0, 0.6 * U); lead(g, 2 * U, 0, 0.5 * U, 0.6 * U);
    shadow(g, function () { rr(g, -1.1 * U, -1.6 * U, 2.2 * U, 2.4 * U, 2); });
    g.fillStyle = lg(g, -U, 0, U, 0, [0, '#c4cad1', 0.5, '#f3f5f7', 1, '#8d959e']); rr(g, -1.1 * U, -1.6 * U, 2.2 * U, 1 * U, 2); g.fill();
    g.fillStyle = '#9aa1a9'; circle(g, 0, -1.1 * U, 0.22 * U); g.fill();
    g.fillStyle = lg(g, -U, 0, U, 0, [0, '#1d1d1d', 0.5, '#3a3a3a', 1, '#111']); rr(g, -1.1 * U, -0.6 * U, 2.2 * U, 1.4 * U, 2); g.fill();
    text(g, '78' + (p.props.V === 3.3 || p.props.V === '3.3' ? '33' : ('0' + p.props.V).slice(-2)), 0, 0.1 * U, 8, '#ddd', o.rot, 800);
  };
  S.reg7805 = function (g, p, st, o) {
    sx(g, o); line(g, [-2 * U, 0, -1.2 * U, 0]); line(g, [1.2 * U, 0, 2 * U, 0]); line(g, [0, 2 * U, 0, 0.8 * U]);
    box(g, o, -1.2 * U, -0.8 * U, 2.4 * U, 1.6 * U); text(g, 'REG', 0, -0.2 * U, 9, o.ink, o.rot, 700); text(g, fmtV(p.props.V), 0, 0.4 * U, 8, o.ink, o.rot);
  };

  // microcontroller ---------------------------------------------------
  R.mcu = S.mcu = function (g, p, st, o) {
    var real = !o.schem, W = 8 * U, H = 5 * U;
    if (real) {
      shadow(g, function () { rr(g, -W, -H, 2 * W, 2 * H, 10); });
      g.fillStyle = lg(g, -W, -H, W, H, [0, '#0f8f8f', 1, '#08605f']); rr(g, -W, -H, 2 * W, 2 * H, 10); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; for (var i = 0; i < 9; i++) line(g, [-W + 20 + i * 28, -2.2 * U, -W + 40 + i * 28, 2.4 * U]);
      // headers
      g.fillStyle = '#16181b'; rr(g, -7.5 * U, -5.45 * U, 13 * U, 0.9 * U, 2); g.fill(); rr(g, -5.5 * U, 4.55 * U, 9 * U, 0.9 * U, 2); g.fill();
      // usb + power jack
      g.fillStyle = lg(g, 0, -1 * U, 0, 1 * U, [0, '#e6e9ed', 1, '#9099a3']); rr(g, -W - 0.6 * U, -3.6 * U, 2.6 * U, 2.2 * U, 2); g.fill();
      g.fillStyle = '#111'; rr(g, -W - 0.4 * U, 1.4 * U, 2.6 * U, 2 * U, 3); g.fill();
      // chip
      g.fillStyle = lg(g, 0, -U, 0, U, [0, '#2f3237', 1, '#141518']); rr(g, 0.2 * U, -0.9 * U, 6 * U, 2 * U, 2); g.fill();
      g.fillStyle = '#9aa3ad'; for (i = 0; i < 10; i++) { g.fillRect(0.5 * U + i * 0.56 * U, -1.15 * U, 4, 5); g.fillRect(0.5 * U + i * 0.56 * U, 1.05 * U, 4, 5); }
      text(g, 'DIY-UNO', 3.2 * U, 0.1 * U, 10, '#cfd6de', o.rot, 800);
      text(g, 'DIYLab', -3.8 * U, -0.2 * U, 15, 'rgba(255,255,255,.9)', o.rot, 900);
      text(g, 'MICROCONTROLLER', -3.8 * U, 0.75 * U, 7, 'rgba(255,255,255,.6)', o.rot, 700);
      // built-in LED (D13) + power LED
      var on13 = st && st.pins && st.pins[13] && st.pins[13].mode === 'out' && st.pins[13].val > 0.05;
      g.fillStyle = on13 ? '#ffb020' : '#6b5a2a'; g.fillRect(-6.3 * U, -3.9 * U, 8, 5); if (on13) glow(g, -6.3 * U + 4, -3.9 * U + 2.5, 14, '255,170,30', 0.9);
      text(g, 'L', -6.3 * U + 4, -3.35 * U, 7, '#fff', o.rot, 700);
      g.fillStyle = '#3cff74'; g.fillRect(-1.8 * U, 2.9 * U, 7, 4); glow(g, -1.8 * U + 3, 2.9 * U + 2, 10, '60,255,120', 0.6); text(g, 'ON', -1.8 * U + 16, 2.9 * U + 2, 6, '#fff', o.rot, 700);
      if (st && st.err) { text(g, '⚠ ' + 'code error', 1.2 * U, 2.8 * U, 10, '#ffd35c', o.rot, 800); }
      else if (st && st.running) text(g, '▶ running', 3.2 * U, 2.8 * U, 8, '#bff5e9', o.rot, 700);
    } else {
      sx(g, o); box(g, o, -W, -H + 0.8 * U, 2 * W, 2 * H - 1.6 * U); text(g, 'MICROCONTROLLER', 0, 0, 12, o.ink, o.rot, 700);
      if (st && st.err) text(g, 'code error', 0, 1.2 * U, 9, o.ink, o.rot); else if (st && st.running) text(g, 'running', 0, 1.2 * U, 9, o.ink, o.rot);
    }
    var d = DL.parts.mcu;
    d.pins.forEach(function (pp) {
      var x = pp.x * U, y = pp.y * U;
      if (real) { g.fillStyle = '#000'; g.fillRect(x - 4, y - 4, 8, 8); }
      else line(g, [x, y, x, y - Math.sign(y) * 0.8 * U]);
      var lab = pp.n.replace(/^D/, '');
      text(g, lab, x, y - Math.sign(y) * (real ? 0.95 * U : 1.25 * U), lab.length > 2 ? 6 : 7, real ? '#e9fbfb' : o.ink, o.rot, 700);
    });
  };

  // misc -------------------------------------------------------------
  R.note = S.note = function (g, p, st, o) {
    var lines = noteLines(p), w = noteW(p), h = Math.max(1.6 * U, lines.length * 15 + 12);
    if (!o.schem) { shadow(g, function () { rr(g, -w / 2, -h / 2, w, h, 3); }); g.fillStyle = o.dark ? '#5b5326' : '#fff3a8'; rr(g, -w / 2, -h / 2, w, h, 3); g.fill(); }
    else { g.strokeStyle = o.faint; g.setLineDash([4, 4]); g.lineWidth = 1; rr(g, -w / 2, -h / 2, w, h, 3); g.stroke(); g.setLineDash([]); }
    g.fillStyle = o.schem ? o.ink : o.dark ? '#fff7cf' : '#3d3500'; g.font = '500 13px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
    lines.forEach(function (l, i) { g.fillText(l, -w / 2 + 8, -h / 2 + 7 + i * 15); });
  };
  function noteLines(p) { return String(p.props.text || '').slice(0, 2000).split('\n').slice(0, 30).map(function (l) { return l.slice(0, 80); }); }
  function noteW(p) { var m = 0; noteLines(p).forEach(function (l) { m = Math.max(m, l.length); }); return Math.max(4 * U, Math.min(80, m) * 7 + 16); }
  DL.noteSize = function (p) { var l = noteLines(p); return [noteW(p), Math.max(1.6 * U, l.length * 15 + 12)]; };

  function fmtV(v) { return DL.fmt(+v, 'V').replace(' ', ''); }
  function fmtC(c) { return DL.fmt(c, 'F').replace(' ', ''); }
  function capCode(c) { var pf = c * 1e12; if (pf < 10) return Math.round(pf) + 'p'; var e = Math.floor(Math.log10(pf)) - 1, d = Math.round(pf / Math.pow(10, e)); if (d >= 100) { d = 10; e++; } return String(d) + e; }

  DL.drawPart = function (g, p, st, o) {
    var f = (o.schem ? S : R)[p.type] || R[p.type];
    if (f) f(g, p, st, o);
  };
  DL.hasDraw = function (t) { return !!(R[t] && S[t]); };
})();
