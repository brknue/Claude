/* Spark Lab — 3D view of a board. Loaded only when someone presses the 3D button.
 * Every part is a small 3D model built in code (no downloads): resistors with real colour bands, LEDs with glowing
 * domes, bulbs with filaments, chips on breakout boards, transistors, batteries with clip leads, switches that move…
 * Instruments (meters, scope, supplies, displays) are 3D cases with their live screen printed on top.
 * Wires are smooth insulated cables lying on a cutting mat. Drag to orbit, pinch or wheel to zoom, tap switches.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';

const SL = window.SL;
const PPU = 48;                // texture pixels per grid unit for printed tops
const BB_H = 0.55;             // breadboard height
const MAX_LIGHTS = 6;          // real point lights (the rest glow with emissive + halo only)

export function create(host, ed) {
  const th = () => SL.theme();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environment = envTex;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 5000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.48; controls.screenSpacePanning = true;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x6b6458, 0.35); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff6ea, 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  scene.add(sun); scene.add(sun.target);

  /* ---------- caches: shared geometry, materials and textures live as long as the view ---------- */
  const gCache = new Map(), mCache = new Map(), tCache = new Map();
  const geo = (k, f) => { let g = gCache.get(k); if (!g) { g = f(); gCache.set(k, g); } return g; };
  const matc = (k, f) => { let m = mCache.get(k); if (!m) { m = f(); mCache.set(k, m); } return m; };
  const texc = (k, f) => { let t = tCache.get(k); if (!t) { t = f(); tCache.set(k, t); } return t; };
  let owned = [];                                  // things made for one build only
  const own = x => (owned.push(x), x);
  const std = (color, rough = 0.5, metal = 0) => matc(`s|${color}|${rough}|${metal}`, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, metalness: metal }));
  const plastic = c => matc('pl|' + c, () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.35 }));
  const MAT = {
    lead: () => std('#d5d9de', 0.28, 1),
    tin: () => std('#c3c8ce', 0.22, 1),
    gold: () => std('#d8ae52', 0.25, 1),
    copper: () => std('#c77a4a', 0.3, 1),
    chrome: () => std('#eef1f4', 0.12, 1),
    alu: () => std('#b9bfc6', 0.35, 1),
    black: () => plastic('#1c1e22'),
    chip: () => std('#18191c', 0.55, 0),
    white: () => plastic('#f1efe9'),
    glass: () => matc('glass', () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, side: THREE.DoubleSide }))
  };
  function canvasTex(w, h, fn, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.direction = 'ltr'; fn(x, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return t;
  }
  // RoundedBoxGeometry already maps its top face like the 2D drawing (u along +x, the drawing's top edge toward −z)
  const forTop = t => t;
  const FONT = '600 {s}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const font = s => FONT.replace('{s}', s);
  // a printed label (chip markings etc.)
  function labelTex(lines, bg, fg, w = 256, h = 128) {
    return texc(`lbl|${lines.join('/')}|${bg}|${fg}|${w}|${h}`, () => canvasTex(w, h, (x) => {
      x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
      const n = lines.length, fs = Math.min(h / (n + 0.6), w / Math.max(...lines.map(l => l.length)) * 1.55);
      lines.forEach((l, i) => { x.font = font(Math.round(fs * (i ? 0.72 : 1))); x.fillText(l, w / 2, h / 2 + (i - (n - 1) / 2) * fs * 1.05); });
    }));
  }
  const haloTex = () => texc('halo', () => canvasTex(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }));

  /* ---------- small building blocks ---------- */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function mesh(g, m, parent, x = 0, y = 0, z = 0) {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; if (parent) parent.add(o); return o;
  }
  // a path through points with rounded corners, for leads and cables
  function roundPath(pts, rad) {
    const path = new THREE.CurvePath(); let cur = pts[0].clone();
    for (let i = 1; i < pts.length; i++) {
      const P = pts[i];
      if (i === pts.length - 1) { if (cur.distanceTo(P) > 1e-4) path.add(new THREE.LineCurve3(cur, P.clone())); break; }
      const A = pts[i - 1], B = pts[i + 1];
      const da = P.distanceTo(A), db = P.distanceTo(B);
      const d = Math.min(rad, da / 2, db / 2);
      const p1 = P.clone().add(A.clone().sub(P).setLength(d)), p2 = P.clone().add(B.clone().sub(P).setLength(d));
      if (cur.distanceTo(p1) > 1e-4) path.add(new THREE.LineCurve3(cur, p1));
      if (d > 1e-4) path.add(new THREE.QuadraticBezierCurve3(p1, P.clone(), p2));
      cur = p2;
    }
    return path;
  }
  function tube(pts, r, m, parent, rad = 0.22, radial = 8) {
    const clean = [pts[0]]; for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(clean[clean.length - 1]) > 1e-3) clean.push(pts[i]);
    if (clean.length < 2) return null;
    const path = roundPath(clean, rad), len = path.getLength();
    const g = own(new THREE.TubeGeometry(path, Math.max(4, Math.ceil(len * 5 + clean.length * 4)), r, radial, false));
    return mesh(g, m, parent);
  }
  // a component lead from a point on the body down to its pin hole, bending neatly
  function lead(g, from, pin, opts = {}) {
    const bend = opts.bend != null ? opts.bend : Math.min(from.y, 0.45);
    const pts = [from];
    if (opts.horizontal) pts.push(V(pin.x, from.y, pin.y));
    else { pts.push(V(from.x, bend, from.z)); pts.push(V(pin.x, bend, pin.y)); }
    pts.push(V(pin.x, -0.06, pin.y));
    return tube(pts, opts.r || 0.06, opts.mat || MAT.lead(), g, opts.rad || 0.2, 6);
  }
  const pinsOf = T => (T.pins || []);
  const pinN = (T, n) => pinsOf(T).find(q => q.n === n) || pinsOf(T)[0];
  function rbox(w, h, d, r, m, parent, x, y, z) {
    const g = geo(`rb|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
    return mesh(g, m, parent, x, y, z);
  }
  const cyl = (rt, rb, h, seg = 24) => geo(`cy|${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  const sph = (r, a = 24) => geo(`sp|${r}|${a}`, () => new THREE.SphereGeometry(r, a, Math.round(a * 0.7)));

  /* ---------- the printed top of a part (its live 2D drawing) ---------- */
  function drawPart(p, cv, T, scale) {
    const b = T.box || [-2, -1, 4, 2];
    const W = Math.ceil(b[2] * PPU * scale), H = Math.ceil(b[3] * PPU * scale);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const c = cv.getContext('2d'); c.direction = 'ltr'; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    c.scale(PPU * scale, PPU * scale); c.translate(-b[0], -b[1]);
    const L = { real: true, th: th(), t: ed.t, rot: 0, flip: false, z: PPU * scale };
    try { T.draw.call(T, c, p, p.rt, L); } catch (e) { /* a drawing error must not stop the 3D view */ }
    return cv;
  }
  function sampleColor(cv, fx, fy, fallback) {
    try {
      const d = cv.getContext('2d').getImageData(Math.floor(cv.width * fx), Math.floor(cv.height * fy), 1, 1).data;
      if (d[3] > 200) return `rgb(${d[0]},${d[1]},${d[2]})`;
    } catch (e) {}
    return fallback;
  }
  // a case shaped like the part's box with the live drawing printed on top
  function device(p, g, T, o, it) {
    const b = T.box || [-2, -1, 4, 2];
    const cv = drawPart(p, document.createElement('canvas'), T, o.scale || 1);
    const tex = own(new THREE.CanvasTexture(cv)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    if (!o.flat) forTop(tex);
    const inset = o.inset != null ? o.inset : 0.08;
    const w = b[2] - inset * 2, d = b[3] - inset * 2, h = o.h || 0.6;
    const body = o.color || sampleColor(cv, 0.5, 0.06, '#2a2d33');
    const side = plastic(body);
    const top = own(new THREE.MeshPhysicalMaterial({ map: tex, roughness: o.rough != null ? o.rough : 0.4, clearcoat: 0.3, clearcoatRoughness: 0.4, transparent: !!o.cutout, alphaTest: o.cutout ? 0.4 : 0 }));
    if (o.glow) { top.emissive = new THREE.Color(0xffffff); top.emissiveMap = tex; top.emissiveIntensity = o.glow; }
    let m;
    if (o.flat) {
      m = mesh(own(new THREE.PlaneGeometry(b[2], b[3])), top, g, b[0] + b[2] / 2, h, b[1] + b[3] / 2);
      m.rotation.x = -Math.PI / 2; m.castShadow = !!o.shadow; m.receiveShadow = true;
    } else {
      const geom = own(new RoundedBoxGeometry(w, h, d, 3, Math.min(o.radius || 0.18, h / 2.1)));
      m = mesh(geom, [side, side, top, side, side, side], g, b[0] + b[2] / 2, h / 2 + (o.lift || 0), b[1] + b[3] / 2);
    }
    it.decal = { cv, tex, T, scale: o.scale || 1 };
    // terminals where wires plug in
    if (!o.noPins) for (const q of pinsOf(T)) {
      const post = mesh(cyl(0.16, 0.16, 0.16, 16), MAT.tin(), g, q.x, (o.lift || 0) + 0.08, q.y);
      post.castShadow = false;
    }
    return m;
  }

  /* ---------- builders for each kind of part (local frame: x right, z = 2D y, y up) ---------- */
  const B = {};
  const RES_COL = SL.RES_COL || ['#1b1b1b', '#7a4a21', '#d33a2c', '#f08a24', '#f2d22e', '#3fa34d', '#3a6fd8', '#8b4fc7', '#8a8a8a', '#f4f4f4'];
  const axialGeo = (len, r, bulge) => geo(`ax|${len}|${r}|${bulge}`, () => {
    const h = len / 2, pts = [V(0.001, -h, 0), V(r * 0.85, -h, 0), V(bulge, -h + 0.12, 0), V(bulge, -h + 0.42, 0), V(r, -h + 0.62, 0), V(r, h - 0.62, 0), V(bulge, h - 0.42, 0), V(bulge, h - 0.12, 0), V(r * 0.85, h, 0), V(0.001, h, 0)];
    const g = new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q.x, q.y)), 28); g.rotateZ(Math.PI / 2); return g;
  });
  function axialLeads(g, T, y, half) {
    const p1 = pinsOf(T)[0], p2 = pinsOf(T)[1];
    lead(g, V(-half, y, 0), p1, { horizontal: true });
    lead(g, V(half, y, 0), p2, { horizontal: true });
  }
  B.resistor = (p, g, T) => {
    const y = 0.6;
    mesh(axialGeo(2.5, 0.37, 0.47), plastic('#e3c99a'), g, 0, y, 0);
    const bands = SL.resBands ? SL.resBands(p.props.r) : [1, 0, 2];
    const cols = [RES_COL[bands[0]], RES_COL[bands[1]], bands[2] >= 0 ? RES_COL[bands[2]] : (bands[2] === -1 ? '#c9a227' : '#b8bec6'), '#c9a227'];
    const xs = [-0.92, -0.42, -0.08, 0.92];
    cols.forEach((c, i) => {
      const r = Math.abs(xs[i]) > 0.7 ? 0.475 : 0.378;
      const band = mesh(cyl(r, r, 0.17, 28), i === 3 ? std(c, 0.3, 0.8) : std(c, 0.45, 0), g, xs[i], y, 0);
      band.rotation.z = Math.PI / 2;
    });
    axialLeads(g, T, y, 1.2);
  };
  function diodeLike(p, g, T, o) {
    const y = 0.5, body = mesh(cyl(o.r, o.r, 1.7, 24), o.mat, g, 0, y, 0); body.rotation.z = Math.PI / 2;
    const band = mesh(cyl(o.r + 0.006, o.r + 0.006, 0.26, 24), std(o.band, 0.35, o.bandMetal || 0), g, 0.55, y, 0); band.rotation.z = Math.PI / 2;
    if (o.inner) { const inner = mesh(cyl(0.12, 0.12, 0.9, 12), o.inner, g, 0, y, 0); inner.rotation.z = Math.PI / 2; }
    axialLeads(g, T, y, 0.85);
  }
  B.diode = (p, g, T) => diodeLike(p, g, T, { r: 0.32, mat: plastic('#1f2125'), band: '#d7dbe0', bandMetal: 0.6 });
  B.schottky = (p, g, T) => diodeLike(p, g, T, { r: 0.36, mat: plastic('#25272c'), band: '#c9ced4', bandMetal: 0.6 });
  B.zener = (p, g, T) => diodeLike(p, g, T, { r: 0.26, mat: matc('zglass', () => new THREE.MeshPhysicalMaterial({ color: 0xe58a3a, roughness: 0.1, transparent: true, opacity: 0.7, clearcoat: 1 })), band: '#151515', inner: std('#7a3c16', 0.5, 0.3) });
  B.fuse = (p, g, T, it) => {
    const y = 0.55;
    const glass = mesh(cyl(0.34, 0.34, 1.7, 24), MAT.glass(), g, 0, y, 0); glass.rotation.z = Math.PI / 2; glass.castShadow = false;
    for (const s of [-1, 1]) { const cap = mesh(cyl(0.37, 0.37, 0.42, 24), MAT.chrome(), g, s * 0.95, y, 0); cap.rotation.z = Math.PI / 2; }
    const wire = mesh(cyl(0.025, 0.025, 1.6, 6), MAT.tin(), g, 0, y, 0); wire.rotation.z = Math.PI / 2;
    const soot = mesh(sph(0.2, 12), std('#2b2620', 0.9), g, 0, y, 0); soot.scale.set(1.6, 0.9, 0.9); soot.visible = false;
    axialLeads(g, T, y, 1.15);
    it.update = (r) => { const br = !!(r && r.broken); wire.visible = !br; soot.visible = br; };
  };
  // LEDs
  function ledModel(g, color, diffuse) {
    const h0 = 1.05, bodyMat = own(new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), roughness: diffuse ? 0.55 : 0.1, transmission: 0, transparent: true, opacity: diffuse ? 0.94 : 0.86, clearcoat: 1, clearcoatRoughness: 0.08, emissive: new THREE.Color(color), emissiveIntensity: 0, depthWrite: true }));
    mesh(cyl(0.64, 0.64, 0.14, 32), bodyMat, g, 0, h0 + 0.07, 0);
    mesh(cyl(0.55, 0.55, 0.95, 32), bodyMat, g, 0, h0 + 0.6, 0);
    const dome = mesh(geo('dome', () => new THREE.SphereGeometry(0.55, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)), bodyMat, g, 0, h0 + 1.07, 0);
    // anvil and post inside
    mesh(geo('anvil', () => new THREE.BoxGeometry(0.34, 0.5, 0.08)), std('#9aa0a6', 0.35, 0.9), g, 0.14, h0 + 0.45, 0).castShadow = false;
    mesh(geo('post', () => new THREE.BoxGeometry(0.12, 0.6, 0.08)), std('#9aa0a6', 0.35, 0.9), g, -0.18, h0 + 0.42, 0).castShadow = false;
    const halo = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(color), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })));
    halo.position.set(0, h0 + 0.9, 0); halo.scale.setScalar(3.2); g.add(halo);
    return { h0, bodyMat, halo, dome };
  }
  function glowUpdate(L, k, broken) {
    L.bodyMat.emissiveIntensity = broken ? 0 : k * 1.1;
    L.halo.material.opacity = broken ? 0 : Math.min(1, k * 0.9);
    L.halo.scale.setScalar(2.2 + k * 2.2);
    if (L.light) L.light.intensity = broken ? 0 : k * 14;
  }
  B.led = (p, g, T, it) => {
    const C = (SL.LEDC && (SL.LEDC[p.props.color] || SL.LEDC.red)) || { body: '#ff3b2f' };
    const L = ledModel(g, C.body, false);
    const a = pinN(T, 'A'), k = pinN(T, 'K');
    lead(g, V(-0.22, L.h0, 0), a, { bend: 0.5 }); lead(g, V(0.22, L.h0, 0), k, { bend: 0.38 });
    it.glow = { L, color: C.body, y: L.h0 + 1 };
    it.update = (r) => {
      const br = !!(r && r.broken), b = br ? 0 : Math.min(1.5, (r && r.b) || (r && r.lit ? 1 : 0));
      glowUpdate(L, b, br);
      L.bodyMat.color.set(br ? '#3a302c' : C.body);
    };
  };
  B.rgbled = (p, g, T, it) => {
    const L = ledModel(g, '#f2f0ee', true);
    const xs = [-0.36, -0.12, 0.12, 0.36];
    pinsOf(T).forEach((q, i) => lead(g, V(xs[i], L.h0, 0), q, { bend: 0.3 + i * 0.05 }));
    it.glow = { L, color: '#ffffff', y: L.h0 + 1 };
    const c = new THREE.Color();
    it.update = (r) => {
      const R = (r && r.r) || 0, G = (r && r.g) || 0, Bl = (r && r.bl) || 0, k = Math.max(R, G, Bl);
      c.setRGB(R / (k || 1), G / (k || 1), Bl / (k || 1));
      L.bodyMat.emissive.copy(c); L.halo.material.color.copy(c); if (L.light) L.light.color.copy(c);
      glowUpdate(L, Math.min(1.5, k * 1.2), false);
    };
  };
  B.lamp = (p, g, T, it) => {
    rbox(3.0, 0.3, 1.7, 0.12, plastic('#2b2e34'), g, 0, 0.15, -0.3);
    mesh(cyl(0.6, 0.66, 0.55, 32), MAT.white(), g, 0, 0.57, -0.3);
    const screw = mesh(cyl(0.43, 0.43, 0.6, 32), MAT.alu(), g, 0, 1.12, -0.3);
    for (let i = 0; i < 4; i++) { const t = mesh(geo('thread', () => new THREE.TorusGeometry(0.43, 0.04, 6, 32)), MAT.alu(), g, 0, 0.9 + i * 0.13, -0.3); t.rotation.x = Math.PI / 2; }
    void screw;
    const bulbGeo = geo('bulb', () => { const pts = []; pts.push(new THREE.Vector2(0.4, 0)); pts.push(new THREE.Vector2(0.42, 0.25)); for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + 0.55 + (Math.PI - 0.55) * i / 20; pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * 0.95), 1.15 + Math.sin(a) * 0.95)); } return new THREE.LatheGeometry(pts, 40); });
    const bulb = mesh(bulbGeo, MAT.glass(), g, 0, 1.42, -0.3); bulb.castShadow = false;
    const filMat = own(new THREE.MeshStandardMaterial({ color: 0x3a3a3a, emissive: new THREE.Color('#ffb347'), emissiveIntensity: 0, roughness: 0.5, metalness: 0.6 }));
    const fil = mesh(geo('fil', () => { const pts = []; for (let i = 0; i <= 80; i++) { const t = i / 80; pts.push(V(-0.32 + 0.64 * t, 0.06 * Math.sin(t * Math.PI * 16), 0.06 * Math.cos(t * Math.PI * 16))); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.018, 5); }), filMat, g, 0, 2.55, -0.3);
    for (const s of [-1, 1]) tube([V(s * 0.12, 1.5, -0.3), V(s * 0.32, 2.55, -0.3)], 0.016, MAT.tin(), g, 0.1, 4);
    for (const s of [-1, 1]) { mesh(cyl(0.18, 0.18, 0.12, 16), MAT.tin(), g, s * 1.15, 0.36, -0.3); }
    const p1 = pinsOf(T)[0], p2 = pinsOf(T)[1];
    lead(g, V(-1.15, 0.38, -0.3), p1, { bend: 0.38 }); lead(g, V(1.15, 0.38, -0.3), p2, { bend: 0.38 });
    const halo = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color('#ffcf7a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })));
    halo.position.set(0, 2.5, -0.3); halo.scale.setScalar(4); g.add(halo);
    const L = { bodyMat: filMat, halo };
    it.glow = { L, color: '#ffc46b', y: 2.5, z: -0.3 };
    it.update = (r) => {
      const br = !!(r && r.broken), b = br ? 0 : Math.min(1.5, (r && r.b) || 0);
      filMat.emissiveIntensity = b * 6; halo.material.opacity = Math.min(1, b * 0.85); halo.scale.setScalar(3 + b * 3.5);
      if (L.light) L.light.intensity = b * 22;
      fil.visible = !br;
    };
  };
  B.capacitor = (p, g, T) => {
    const disc = mesh(cyl(0.72, 0.72, 0.26, 32), plastic('#d9822b'), g, 0, 1.15, 0); disc.rotation.x = Math.PI / 2;
    const top = mesh(geo('capdot', () => new THREE.SphereGeometry(0.73, 24, 12)), plastic('#d9822b'), g, 0, 1.15, 0); top.scale.set(1, 1, 0.22);
    const [a, b] = pinsOf(T); lead(g, V(-0.3, 0.6, 0), a, { bend: 0.4 }); lead(g, V(0.3, 0.6, 0), b, { bend: 0.4 });
  };
  B.elcap = (p, g, T, it) => {
    const plus = pinN(T, '+'), minus = pinN(T, '−');
    const sleeve = texc('elcap', () => canvasTex(512, 256, (x, w, h) => {
      x.fillStyle = '#1d3d8c'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c9d2df'; x.fillRect(w * 0.18, 0, w * 0.14, h);
      x.fillStyle = '#1d3d8c'; x.font = font(50); x.textAlign = 'center';
      for (let i = 0; i < 4; i++) x.fillText('−', w * 0.25, 40 + i * 60);
      x.fillStyle = '#e8edf5'; x.font = font(34); x.save(); x.translate(w * 0.7, h / 2); x.rotate(-Math.PI / 2); x.fillText(SL.fmt ? SL.fmt(p.props.c, 'F').replace(' ', '') : '100µF', 0, 0); x.restore();
    }));
    const topTex = texc('elcaptop', () => canvasTex(256, 256, (x, w) => {
      x.fillStyle = '#c4cad2'; x.beginPath(); x.arc(w / 2, w / 2, w / 2, 0, 7); x.fill();
      x.strokeStyle = '#8d949c'; x.lineWidth = 10; x.beginPath(); x.moveTo(w * 0.25, w / 2); x.lineTo(w * 0.75, w / 2); x.moveTo(w / 2, w * 0.25); x.lineTo(w / 2, w * 0.75); x.moveTo(w * 0.32, w * 0.32); x.lineTo(w * 0.68, w * 0.68); x.stroke();
    }));
    const sideM = own(new THREE.MeshPhysicalMaterial({ map: sleeve, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 }));
    const topM = matc('elcapTopM', () => new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.3, metalness: 0.9 }));
    const body = mesh(cyl(0.75, 0.75, 1.9, 40), [sideM, topM, std('#222', 0.6)], g, 0, 0.45 + 0.95, 0);
    // stripe faces the − leg
    body.rotation.y = minus.x >= 0 ? 0 : Math.PI;   // the stripe (u = 0.25) faces +x
    lead(g, V(-0.3, 0.45, 0), plus, { bend: 0.3 }); lead(g, V(0.3, 0.45, 0), minus, { bend: 0.3 });
    it.update = (r) => { const br = !!(r && r.broken); body.scale.y = br ? 1.08 : 1; topM.color.set(br ? '#6b4a2e' : '#ffffff'); };
  };
  B.inductor = (p, g, T) => {
    mesh(cyl(0.72, 0.72, 0.16, 32), plastic('#2a2a2e'), g, 0, 0.55, 0);
    mesh(cyl(0.72, 0.72, 0.16, 32), plastic('#2a2a2e'), g, 0, 1.85, 0);
    mesh(cyl(0.3, 0.3, 1.2, 20), std('#3a3a3c', 0.6), g, 0, 1.2, 0);
    const pts = []; for (let i = 0; i <= 300; i++) { const t = i / 300, a = t * Math.PI * 2 * 22, r = 0.42 + 0.12 * Math.floor((i % 300) / 100); pts.push(V(Math.cos(a) * r, 0.68 + t * 1.04, Math.sin(a) * r)); }
    mesh(geo('coilw', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 900, 0.05, 5)), MAT.copper(), g, 0, 0, 0);
    const [a, b] = pinsOf(T); lead(g, V(-0.45, 0.5, 0), a, { bend: 0.3, mat: MAT.copper() }); lead(g, V(0.45, 0.5, 0), b, { bend: 0.3, mat: MAT.copper() });
  };
  // batteries
  function cellModel(g, x, y, z, len, r, axis) {
    const sleeve = texc('cell', () => canvasTex(512, 128, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#2c2f34'); gr.addColorStop(0.62, '#2c2f34'); gr.addColorStop(0.64, '#3aa35c'); gr.addColorStop(1, '#2e8d4c');
      c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#f4f4f4'; c.font = font(44); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('1.5V', w * 0.3, h / 2); c.fillText('+', w * 0.86, h / 2);
    }));
    const m = matc('cellM', () => new THREE.MeshPhysicalMaterial({ map: sleeve, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.15 }));
    const b = mesh(cyl(r, r, len, 32), [m, MAT.alu(), MAT.alu()], g, x, y, z);
    if (axis === 'x') { b.rotation.z = -Math.PI / 2; const nub = mesh(cyl(0.17, 0.17, 0.14, 16), MAT.chrome(), g, x + len / 2 + 0.07, y, z); nub.rotation.z = Math.PI / 2; }
    return b;
  }
  B.cell = (p, g, T) => {
    rbox(4.0, 0.3, 1.35, 0.1, plastic('#1f2125'), g, 0, 0.15, 0);
    for (const s of [-1, 1]) rbox(0.18, 1.0, 1.15, 0.05, plastic('#1f2125'), g, s * 1.92, 0.5, 0);
    cellModel(g, -0.05, 0.86, 0, 3.4, 0.55, 'x');
    for (const s of [-1, 1]) mesh(geo('clip', () => new THREE.BoxGeometry(0.06, 0.6, 0.5)), MAT.tin(), g, s * 1.8, 0.7, 0);
    const [m, pl] = [pinN(T, '−'), pinN(T, '+')];
    lead(g, V(-2.0, 0.4, 0), m, { horizontal: true, r: 0.07 }); lead(g, V(2.0, 0.4, 0), pl, { horizontal: true, r: 0.07 });
  };
  B.coin = (p, g, T) => {
    mesh(cyl(1.05, 1.05, 0.3, 40), plastic('#1f2125'), g, 0, 0.15, 0);
    const t = labelTex(['CR2032', '3V'], '#c9ced4', '#5b6168', 256, 256);
    mesh(cyl(0.9, 0.9, 0.2, 48), [MAT.chrome(), matc('coinTop', () => new THREE.MeshStandardMaterial({ map: t, metalness: 0.9, roughness: 0.25 })), MAT.chrome()], g, 0, 0.4, 0);
    mesh(geo('coinclip', () => new THREE.BoxGeometry(1.2, 0.05, 0.5)), MAT.tin(), g, 0.5, 0.52, 0);
    const [m, pl] = [pinN(T, '−'), pinN(T, '+')];
    lead(g, V(-1.0, 0.15, 0), m, { horizontal: true, r: 0.07 }); lead(g, V(1.0, 0.5, 0), pl, { bend: 0.5, r: 0.07 });
  };
  function clipLeads(g, T, fromMinus, fromPlus) {
    const m = pinN(T, '−'), pl = pinN(T, '+');
    tube([fromMinus, V(fromMinus.x, fromMinus.y + 0.25, fromMinus.z), V((fromMinus.x + m.x) / 2, 0.5, (fromMinus.z + m.y) / 2 + 0.3), V(m.x, 0.25, m.y), V(m.x, -0.05, m.y)], 0.09, plastic('#1d1f23'), g, 0.35, 8);
    tube([fromPlus, V(fromPlus.x, fromPlus.y + 0.25, fromPlus.z), V((fromPlus.x + pl.x) / 2, 0.5, (fromPlus.z + pl.y) / 2 + 0.3), V(pl.x, 0.25, pl.y), V(pl.x, -0.05, pl.y)], 0.09, plastic('#d8332b'), g, 0.35, 8);
  }
  B.battery9 = (p, g, T) => {
    const topT = texc('9vtop', () => canvasTex(512, 256, (c, w, h) => {
      c.fillStyle = '#25282d'; c.fillRect(0, 0, w * 0.45, h); const gr = c.createLinearGradient(w * 0.45, 0, w, 0); gr.addColorStop(0, '#f2a516'); gr.addColorStop(1, '#d98a0b'); c.fillStyle = gr; c.fillRect(w * 0.45, 0, w * 0.55, h);
      c.fillStyle = '#fff'; c.font = font(110); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('9V', w * 0.24, h / 2 + 6);
    }));
    const sideT = texc('9vside', () => canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#25282d'; c.fillRect(0, 0, w * 0.45, h); c.fillStyle = '#e8990f'; c.fillRect(w * 0.45, 0, w * 0.55, h); }));
    const top = matc('9vT', () => new THREE.MeshPhysicalMaterial({ map: forTop(topT), roughness: 0.35, clearcoat: 0.7 }));
    const side = matc('9vS', () => new THREE.MeshPhysicalMaterial({ map: sideT, roughness: 0.35, clearcoat: 0.7 }));
    const sideF = matc('9vSF', () => { const t = sideT.clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.35, clearcoat: 0.7 }); });
    const g9 = own(new RoundedBoxGeometry(3.4, 1.1, 1.75, 3, 0.16));
    mesh(g9, [plastic('#e8990f'), plastic('#25282d'), top, std('#222', 0.6), side, sideF], g, 0, 0.55, 0);
    // snaps on the top: hexagon (−) and round (+)
    mesh(cyl(0.26, 0.26, 0.22, 6), MAT.chrome(), g, 0.75, 1.21, 0);
    mesh(cyl(0.2, 0.2, 0.22, 24), MAT.chrome(), g, 1.3, 1.21, 0);
    clipLeads(g, T, V(0.75, 1.3, 0), V(1.3, 1.3, 0));
  };
  B.batpack = (p, g, T) => {
    const n = Math.max(1, Math.min(6, Math.round(p.props.cells || 4))), d = n * 0.62 + 0.3;
    rbox(3.9, 0.35, d, 0.08, plastic('#1f2125'), g, 0, 0.17, -0.2);
    for (const s of [-1, 1]) rbox(0.16, 0.9, d, 0.05, plastic('#1f2125'), g, s * 1.87, 0.45, -0.2);
    for (let i = 0; i < n; i++) cellModel(g, 0, 0.62, -0.2 - d / 2 + 0.45 + i * 0.62, 3.3, 0.28, 'x');
    clipLeads(g, T, V(-1.95, 0.75, -0.2 - d / 2 + 0.45), V(1.95, 0.75, -0.2 + d / 2 - 0.45));
  };
  // switches
  B.switch = (p, g, T, it) => {
    rbox(1.7, 0.85, 1.2, 0.1, plastic('#1f2125'), g, 0, 0.62, 0);
    mesh(cyl(0.4, 0.4, 0.35, 24), MAT.chrome(), g, 0, 1.2, 0);
    mesh(cyl(0.5, 0.5, 0.14, 6), MAT.chrome(), g, 0, 1.12, 0);
    const pivot = new THREE.Group(); pivot.position.set(0, 1.35, 0); g.add(pivot);
    mesh(cyl(0.11, 0.15, 1.2, 16), MAT.chrome(), pivot, 0, 0.6, 0);
    mesh(sph(0.16, 16), MAT.chrome(), pivot, 0, 1.2, 0);
    for (const q of pinsOf(T)) lead(g, V(q.x * 0.3, 0.2, 0), q, { bend: 0.2, r: 0.08 });
    it.update = () => { const target = p.props.on ? -0.45 : 0.45; pivot.rotation.z += (target - pivot.rotation.z) * 0.35; };
  };
  function tactile(p, g, T, it, cap) {
    rbox(1.3, 0.45, 1.3, 0.06, plastic('#1f2125'), g, 0, 0.52, 0);
    mesh(geo('tplate', () => new THREE.BoxGeometry(1.32, 0.05, 1.32)), MAT.tin(), g, 0, 0.77, 0);
    const c = mesh(cyl(0.42, 0.42, 0.42, 32), plastic(cap), g, 0, 1.0, 0);
    for (const s of [-1, 1]) for (const zz of [-0.45, 0.45]) { const q = pinsOf(T)[s < 0 ? 0 : 1]; lead(g, V(s * 0.66, 0.35, zz), q, { bend: 0.22, r: 0.05 }); }
    it.update = () => { const target = p.props.pressed ? 0.85 : 1.0; c.position.y += (target - c.position.y) * 0.5; };
  }
  B.button = (p, g, T, it) => tactile(p, g, T, it, '#d8392f');
  B.buttonnc = (p, g, T, it) => tactile(p, g, T, it, '#2f6fd8');
  B.spdt = (p, g, T, it) => {
    rbox(1.2, 0.7, 2.4, 0.06, plastic('#1f2125'), g, 0.6, 0.55, 0);
    mesh(geo('spdtshell', () => new THREE.BoxGeometry(1.24, 0.06, 2.44)), MAT.tin(), g, 0.6, 0.92, 0);
    const knob = rbox(0.5, 0.5, 0.55, 0.06, plastic('#2a2d33'), g, 0.6, 1.18, 0);
    for (const q of pinsOf(T)) lead(g, V(0.6 + (q.x < 0 ? -0.3 : 0.3), 0.2, q.y * 0.5), q, { bend: 0.2, r: 0.07 });
    it.update = () => { const target = p.props.pos === 'B' ? 0.5 : -0.5; knob.position.z += (target - knob.position.z) * 0.4; };
  };
  B.reed = (p, g, T, it) => {
    const y = 0.55;
    const cap = mesh(geo('reedcap', () => new THREE.CapsuleGeometry(0.27, 1.7, 8, 20)), MAT.glass(), g, 0, y, 0); cap.rotation.z = Math.PI / 2; cap.castShadow = false;
    const r1 = mesh(geo('reed', () => new THREE.BoxGeometry(1.2, 0.03, 0.14)), std('#9aa0a6', 0.3, 1), g, -0.45, y + 0.04, 0);
    const r2 = mesh(geo('reed', () => new THREE.BoxGeometry(1.2, 0.03, 0.14)), std('#9aa0a6', 0.3, 1), g, 0.45, y - 0.04, 0);
    const mag = new THREE.Group(); g.add(mag); mag.position.set(0, 1.6, 0);
    rbox(1.0, 0.45, 0.6, 0.06, plastic('#d8392f'), mag, -0.5, 0, 0); rbox(1.0, 0.45, 0.6, 0.06, plastic('#2f5fd8'), mag, 0.5, 0, 0);
    axialLeads(g, T, y, 1.1);
    it.update = () => { const m = !!p.props.magnet; mag.visible = m; r1.rotation.z = m ? -0.03 : 0; r2.rotation.z = m ? -0.03 : 0; };
  };
  // pots and sensors
  B.pot = (p, g, T, it) => {
    mesh(cyl(1.05, 1.05, 0.55, 40), MAT.alu(), g, 0, 0.55, -0.4);
    mesh(cyl(0.38, 0.38, 0.45, 24), MAT.chrome(), g, 0, 1.03, -0.4);
    const knob = new THREE.Group(); knob.position.set(0, 1.25, -0.4); g.add(knob);
    mesh(geo('knob', () => { const g2 = new THREE.CylinderGeometry(0.62, 0.7, 0.75, 24); return g2; }), plastic('#25282d'), knob, 0, 0.37, 0);
    mesh(geo('knobmark', () => new THREE.BoxGeometry(0.07, 0.03, 0.42)), MAT.white(), knob, 0, 0.76, -0.3);
    for (const q of pinsOf(T)) lead(g, V(q.x * 0.35, 0.3, -0.4 + (q.y < 0 ? -0.6 : 0.6)), q, { bend: 0.25, r: 0.07 });
    it.update = () => { const pos = p.props.pos != null ? p.props.pos : 0.5; knob.rotation.y = (0.5 - pos) * Math.PI * 1.5; };
  };
  B.trimmer = (p, g, T, it) => {
    rbox(1.5, 0.55, 1.5, 0.08, plastic('#2c63b8'), g, 0, 0.45, 0);
    const rot = new THREE.Group(); rot.position.set(0, 0.78, 0); g.add(rot);
    mesh(cyl(0.5, 0.5, 0.18, 24), MAT.white(), rot);
    mesh(geo('slot', () => new THREE.BoxGeometry(0.75, 0.06, 0.12)), std('#888', 0.5), rot, 0, 0.1, 0);
    for (const q of pinsOf(T)) lead(g, V(q.x * 0.3, 0.2, q.y * 0.3), q, { bend: 0.2, r: 0.06 });
    it.update = () => { const pos = p.props.pos != null ? p.props.pos : 0.5; rot.rotation.y = (0.5 - pos) * Math.PI * 1.5; };
  };
  B.ldr = (p, g, T) => {
    const t = texc('ldr', () => canvasTex(256, 256, (c, w) => {
      c.fillStyle = '#d7d1c4'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill();
      c.fillStyle = '#b6512b'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.4, 0, 7); c.fill();
      c.strokeStyle = '#e8d9a8'; c.lineWidth = 9; c.beginPath(); let y = w * 0.22; c.moveTo(w * 0.24, y);
      for (let i = 0; i < 6; i++) { c.lineTo(w * (i % 2 ? 0.24 : 0.76), y); y += w * 0.11; c.lineTo(w * (i % 2 ? 0.24 : 0.76), y); }
      c.stroke();
    }));
    mesh(cyl(0.6, 0.6, 0.26, 32), [plastic('#d7d1c4'), matc('ldrTop', () => new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.2, clearcoat: 1 })), plastic('#d7d1c4')], g, 0, 1.0, 0);
    const [a, b] = pinsOf(T); lead(g, V(-0.25, 0.87, 0), a, { bend: 0.35 }); lead(g, V(0.25, 0.87, 0), b, { bend: 0.35 });
  };
  B.thermistor = (p, g, T) => {
    const bead = mesh(sph(0.38, 24), plastic('#24456f'), g, 0, 1.0, 0); bead.scale.set(1, 1.2, 0.75);
    const [a, b] = pinsOf(T); lead(g, V(-0.14, 0.62, 0), a, { bend: 0.35 }); lead(g, V(0.14, 0.62, 0), b, { bend: 0.35 });
  };
  B.touch = (p, g, T, it) => { device(p, g, T, { h: 0.16, color: '#1c6b44', radius: 0.05, inset: 0.05 }, it); };
  // semiconductors
  const to92 = () => geo('to92', () => {
    const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.absarc(0, 0, 0.5, 0, Math.PI, false);
    const g2 = new THREE.ExtrudeGeometry(s, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 24 });
    g2.rotateX(-Math.PI / 2); return g2;   // flat face toward +z, standing up
  });
  function transistor(p, g, T, label) {
    const body = mesh(to92(), MAT.chip(), g, 0, 0.95, 0.2);
    void body;
    const face = mesh(own(new THREE.PlaneGeometry(0.85, 0.75)), matc('to92lbl|' + label, () => new THREE.MeshStandardMaterial({ map: labelTex([label], '#18191c', '#9ba1a8', 256, 160), roughness: 0.6 })), g, 0, 1.45, 0.205 + 0.04);
    face.castShadow = false;
    const pins = pinsOf(T).slice().sort((a, b) => (a.x + a.y * 0.1) - (b.x + b.y * 0.1));
    const xs = [-0.32, 0, 0.32];
    pins.forEach((q, i) => lead(g, V(xs[i], 0.95, 0), q, { bend: 0.4 + i * 0.06, r: 0.055 }));
  }
  B.npn = (p, g, T) => transistor(p, g, T, 'BC547');
  B.pnp = (p, g, T) => transistor(p, g, T, 'BC557');
  B.darlington = (p, g, T) => transistor(p, g, T, 'MPSA13');
  B.nmos = (p, g, T) => transistor(p, g, T, '2N7000');
  B.pmos = (p, g, T) => transistor(p, g, T, 'BS250');
  B.hall = (p, g, T, it) => {
    const b = rbox(1.2, 1.1, 0.4, 0.05, MAT.chip(), g, 0, 1.25, 0.3); void b;
    mesh(own(new THREE.PlaneGeometry(1.0, 0.7)), matc('hallLbl', () => new THREE.MeshStandardMaterial({ map: labelTex(['A3144'], '#18191c', '#9ba1a8', 256, 160), roughness: 0.6 })), g, 0, 1.3, 0.51).castShadow = false;
    pinsOf(T).forEach((q, i) => lead(g, V(-0.35 + i * 0.35, 0.7, 0.3), q, { bend: 0.35, r: 0.05 }));
    const mag = new THREE.Group(); g.add(mag); mag.position.set(0, 1.3, -1.1);
    rbox(1.0, 0.45, 0.6, 0.06, plastic('#d8392f'), mag, -0.5, 0, 0); rbox(1.0, 0.45, 0.6, 0.06, plastic('#2f5fd8'), mag, 0.5, 0, 0);
    it.update = () => { mag.visible = !!p.props.magnet; };
  };
  B.bridge = (p, g, T) => {
    rbox(1.8, 0.7, 1.8, 0.12, MAT.chip(), g, 0, 0.85, 0);
    mesh(own(new THREE.PlaneGeometry(1.4, 1.4)), matc('brLbl', () => new THREE.MeshStandardMaterial({ map: labelTex(['~  +', '−  ~'], '#18191c', '#b6bcc3', 256, 256), roughness: 0.6 })), g, 0, 1.21, 0).rotation.x = -Math.PI / 2;
    for (const q of pinsOf(T)) lead(g, V(Math.sign(q.x) * 0.5, 0.5, Math.sign(q.y) * 0.5), q, { bend: 0.3, r: 0.06 });
  };
  B.regulator = (p, g, T) => {
    const v = p.props.vout; const lbl = v === 3.3 ? 'LD1117' : '78' + String(v).padStart(2, '0');
    rbox(1.6, 1.5, 0.5, 0.05, MAT.chip(), g, 0, 1.55, 0.2);
    const tabShape = new THREE.Shape(); tabShape.moveTo(-0.8, 0); tabShape.lineTo(0.8, 0); tabShape.lineTo(0.8, 1.0); tabShape.lineTo(-0.8, 1.0); tabShape.lineTo(-0.8, 0);
    const hole = new THREE.Path(); hole.absarc(0, 0.55, 0.2, 0, Math.PI * 2, true); tabShape.holes.push(hole);
    const tab = mesh(geo('tab', () => new THREE.ExtrudeGeometry(tabShape, { depth: 0.08, bevelEnabled: false, curveSegments: 20 })), MAT.alu(), g, 0, 2.28, -0.1);
    void tab;
    mesh(own(new THREE.PlaneGeometry(1.4, 0.9)), matc('reg|' + lbl, () => new THREE.MeshStandardMaterial({ map: labelTex([lbl], '#18191c', '#aab0b7', 256, 160), roughness: 0.6 })), g, 0, 1.6, 0.455).castShadow = false;
    const order = ['IN', 'GND', 'OUT'];
    order.forEach((n, i) => lead(g, V(-0.5 + i * 0.5, 0.8, 0.2), pinN(T, n), { bend: 0.45, r: 0.07 }));
  };
  // outputs
  B.buzzer = (p, g, T, it) => {
    const body = new THREE.Group(); g.add(body);
    mesh(cyl(0.95, 0.95, 0.85, 40), plastic('#1c1e22'), body, 0, 0.95, 0);
    mesh(cyl(0.2, 0.2, 0.02, 20), std('#000', 1), body, 0, 1.385, 0).castShadow = false;
    const plus = mesh(own(new THREE.PlaneGeometry(0.4, 0.4)), matc('plusLbl', () => new THREE.MeshBasicMaterial({ map: labelTex(['+'], '#1c1e22', '#e9e9e9', 64, 64) })), body, -0.55, 1.381, 0); plus.rotation.x = -Math.PI / 2;
    const [a, b] = pinsOf(T); lead(g, V(-0.35, 0.53, 0), a, { bend: 0.35 }); lead(g, V(0.35, 0.53, 0), b, { bend: 0.35 });
    it.update = (r) => { const on = r && r.on; body.position.y = on ? (Math.random() - 0.5) * 0.03 : 0; };
  };
  B.speaker = (p, g, T) => {
    mesh(cyl(0.7, 0.7, 0.5, 32), std('#3a3c40', 0.4, 0.8), g, 0, 0.3, 0);
    const cone = geo('cone', () => new THREE.LatheGeometry([new THREE.Vector2(0.3, 0), new THREE.Vector2(0.7, 0.2), new THREE.Vector2(1.2, 0.55), new THREE.Vector2(1.35, 0.6)], 40));
    mesh(cone, matc('coneM', () => new THREE.MeshStandardMaterial({ color: 0x2b2b2d, roughness: 0.9, side: THREE.DoubleSide })), g, 0, 0.55, 0);
    const rim = mesh(geo('rim', () => new THREE.TorusGeometry(1.38, 0.08, 8, 48)), MAT.alu(), g, 0, 1.16, 0); rim.rotation.x = Math.PI / 2;
    mesh(sph(0.3, 20), std('#1d1d1f', 0.5), g, 0, 0.6, 0).scale.y = 0.5;
    const [a, b] = pinsOf(T); lead(g, V(-1.2, 1.1, 0), a, { bend: 0.6 }); lead(g, V(1.2, 1.1, 0), b, { bend: 0.6 });
  };
  B.motor = (p, g, T, it) => {
    const can = mesh(cyl(0.85, 0.85, 2.0, 32), MAT.alu(), g, 0, 0.95, 0.3); can.rotation.x = Math.PI / 2;
    const cap = mesh(cyl(0.8, 0.8, 0.35, 32), plastic('#ece8de'), g, 0, 0.95, 1.45); cap.rotation.x = Math.PI / 2;
    const sh = mesh(cyl(0.06, 0.06, 0.8, 10), MAT.chrome(), g, 0, 0.95, -1.05); sh.rotation.x = Math.PI / 2;
    const prop = new THREE.Group(); prop.position.set(0, 0.95, -1.4); g.add(prop);
    mesh(cyl(0.16, 0.16, 0.2, 16), plastic('#e0442f'), prop).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const bl = mesh(geo('blade', () => { const g2 = new THREE.BoxGeometry(0.28, 1.0, 0.05); g2.translate(0, 0.58, 0); return g2; }), plastic('#e0442f'), prop); bl.rotation.z = i * Math.PI * 2 / 3; bl.rotation.y = 0.35; }
    const [a, b] = pinsOf(T);
    for (const [q, s] of [[a, -1], [b, 1]]) { mesh(geo('mtab', () => new THREE.BoxGeometry(0.16, 0.3, 0.04)), MAT.tin(), g, s * 0.4, 0.95, 1.65); lead(g, V(s * 0.4, 0.8, 1.66), q, { bend: 0.3, r: 0.07, mat: plastic(s < 0 ? '#1d1f23' : '#d8332b') }); }
    it.update = (r) => { prop.rotation.z = -((r && r.ang) || 0) * 6; };
  };
  B.relay = (p, g, T, it) => {
    const top = labelTex(['RELAY', '5V DC'], '#2860b4', '#e9eef7', 256, 200);
    const geom = own(new RoundedBoxGeometry(4.2, 2.2, 3.4, 3, 0.12));
    mesh(geom, [plastic('#2860b4'), plastic('#2860b4'), matc('relTop', () => new THREE.MeshPhysicalMaterial({ map: forTop(top.clone()), roughness: 0.35, clearcoat: 0.6 })), plastic('#2860b4'), plastic('#2860b4'), plastic('#2860b4')], g, 0, 1.45, 0);
    const ledm = own(new THREE.MeshStandardMaterial({ color: 0x5a1010, emissive: new THREE.Color('#ff3020'), emissiveIntensity: 0 }));
    mesh(sph(0.16, 16), ledm, g, 1.5, 2.55, 1.2);
    for (const q of pinsOf(T)) lead(g, V(Math.sign(q.x) * 1.6, 0.4, q.y * 0.6), q, { bend: 0.3, r: 0.07 });
    it.update = (r) => { ledm.emissiveIntensity = r && r.on ? 3 : 0; };
  };
  B.material = (p, g, T) => {
    const M = { copper: () => std('#c77a4a', 0.3, 1), aluminium: () => std('#c9ced4', 0.35, 1), steel: () => std('#8d939a', 0.4, 1), graphite: () => std('#3a3c40', 0.7, 0.2),
      salt: () => matc('salt', () => new THREE.MeshPhysicalMaterial({ color: 0xf4f6f8, roughness: 0.6, transparent: true, opacity: 0.92 })), water: () => matc('water', () => new THREE.MeshPhysicalMaterial({ color: 0x5aa8e8, roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1 })),
      skin: () => std('#e0a98a', 0.7), wood: () => std('#a4703f', 0.8), plastic: () => plastic('#3a7bd5'), glass: () => MAT.glass() };
    const mt = p.props.mat;
    if (mt !== 'air') { const bar = rbox(3.0, 0.55, 0.9, 0.1, (M[mt] || M.copper)(), g, 0, 0.42, 0); if (mt === 'glass') bar.castShadow = false; }
    for (const s of [-1, 1]) { rbox(0.5, 0.55, 0.6, 0.05, plastic(s < 0 ? '#1d1f23' : '#d8332b'), g, s * 1.65, 0.6, 0); mesh(geo('jaw', () => new THREE.BoxGeometry(0.6, 0.08, 0.5)), MAT.tin(), g, s * 1.45, 0.75, 0); }
    for (const q of pinsOf(T)) lead(g, V(q.x * 0.85, 0.35, 0), q, { horizontal: true, r: 0.08 });
  };
  // chips on little breakout boards with pin labels
  const CHIP = { opamp: ['LM358', 8], comparator: ['LM393', 8], timer555: ['NE555', 8], dff: ['74HC74', 14], counter: ['74HC93', 14], decoder7: ['CD4511', 16],
    and: ['74HC08', 14], or: ['74HC32', 14], nand: ['74HC00', 14], nor: ['74HC02', 14], xor: ['74HC86', 14], xnor: ['74HC266', 14], not: ['74HC04', 14], buffer: ['74HC125', 14], clock: ['OSC', 0] };
  function breakout(p, g, T, it) {
    const [label, npins] = CHIP[p.type];
    const b = T.box, pad = 0.55;
    const x0 = b[0] - pad, z0 = b[1] - pad, w = b[2] + pad * 2, d = b[3] + pad * 2;
    const pcbY = 0.7, pcbH = 0.16;
    const chipLen = npins ? Math.min(w - 1.6, 0.5 * (npins / 2) + 0.5) : 1.4, chipW = 1.3;
    const cx = x0 + w / 2, cz = z0 + d / 2;
    const tex = own(canvasTex(Math.ceil(w * PPU), Math.ceil(d * PPU), (c, W, H) => {
      const s = PPU; c.fillStyle = '#1f6a47'; c.fillRect(0, 0, W, H);
      const X = x => (x - x0) * s, Z = z => (z - z0) * s;
      // chip pads
      const cpins = [];
      for (let i = 0; i < npins / 2; i++) { const xx = cx - chipLen / 2 + 0.35 + i * (chipLen - 0.7) / Math.max(1, npins / 2 - 1); cpins.push([xx, cz + chipW / 2 + 0.1]); cpins.push([xx, cz - chipW / 2 - 0.1]); }
      const used = new Set();
      c.strokeStyle = '#2f8d5f'; c.lineWidth = s * 0.16; c.lineCap = 'round'; c.lineJoin = 'round';
      for (const q of pinsOf(T)) {
        let best = -1, bd = 1e9; cpins.forEach((cp, i) => { if (used.has(i)) return; const dd = Math.abs(cp[0] - q.x) + Math.abs(cp[1] - q.y); if (dd < bd) { bd = dd; best = i; } });
        if (best >= 0) { used.add(best); const cp = cpins[best]; c.beginPath(); c.moveTo(X(q.x), Z(q.y)); c.lineTo(X(q.x), Z(cp[1] + Math.sign(cp[1] - cz) * 0.6)); c.lineTo(X(cp[0]), Z(cp[1] + Math.sign(cp[1] - cz) * 0.6)); c.lineTo(X(cp[0]), Z(cp[1])); c.stroke(); }
      }
      c.fillStyle = '#d9b45a'; for (const cp of cpins) c.fillRect(X(cp[0]) - s * 0.12, Z(cp[1]) - s * 0.25, s * 0.24, s * 0.5);
      for (const q of pinsOf(T)) { c.beginPath(); c.arc(X(q.x), Z(q.y), s * 0.34, 0, 7); c.fill(); }
      c.fillStyle = '#f2f2ee'; c.font = font(Math.round(s * 0.42)); c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const q of pinsOf(T)) {
        let lx = q.x, lz = q.y; const ox = q.x <= b[0] + 0.01 ? 1 : q.x >= b[0] + b[2] - 0.01 ? -1 : 0, oz = q.y <= b[1] + 0.01 ? 1 : q.y >= b[1] + b[3] - 0.01 ? -1 : 0;
        lx += ox * 0.75 * (q.n.length > 2 ? 1.25 : 1); lz += oz * 0.7; if (!ox && !oz) lz -= 0.7;
        c.fillText(q.n, X(lx), Z(lz));
      }
      c.strokeStyle = '#f2f2ee'; c.lineWidth = 2; c.strokeRect(X(cx - chipLen / 2) - 4, Z(cz - chipW / 2) - 4, chipLen * s + 8, chipW * s + 8);
    }));
    const pcbTop = own(new THREE.MeshPhysicalMaterial({ map: forTop(tex), roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }));
    const pcb = own(new RoundedBoxGeometry(w, pcbH, d, 2, 0.06));
    mesh(pcb, [plastic('#1a5c3d'), plastic('#1a5c3d'), pcbTop, plastic('#1a5c3d'), plastic('#1a5c3d'), plastic('#1a5c3d')], g, cx, pcbY, cz);
    // header pins under the board
    for (const q of pinsOf(T)) {
      mesh(geo('hdr', () => new THREE.BoxGeometry(0.42, 0.4, 0.42)), plastic('#151618'), g, q.x, pcbY - 0.28, q.y);
      mesh(geo('hpin', () => new THREE.BoxGeometry(0.11, 1.0, 0.11)), MAT.gold(), g, q.x, pcbY - 0.3, q.y).castShadow = false;
      mesh(cyl(0.2, 0.2, 0.06, 16), MAT.gold(), g, q.x, pcbY + pcbH / 2 + 0.02, q.y).castShadow = false;
    }
    const topY = pcbY + pcbH / 2;
    if (npins) {
      const body = rbox(chipLen, 0.42, chipW, 0.05, MAT.chip(), g, cx, topY + 0.32, cz); void body;
      mesh(own(new THREE.PlaneGeometry(chipLen * 0.9, chipW * 0.75)), matc('chip|' + label, () => new THREE.MeshStandardMaterial({ map: labelTex([label], '#18191c', '#a5abb2', 384, 128), roughness: 0.65 })), g, cx, topY + 0.535, cz).rotation.x = -Math.PI / 2;
      mesh(cyl(0.09, 0.09, 0.02, 12), std('#0c0c0d', 0.9), g, cx - chipLen / 2 + 0.22, topY + 0.54, cz + chipW / 2 - 0.22).castShadow = false;
      for (let i = 0; i < npins / 2; i++) for (const s of [-1, 1]) {
        const xx = cx - chipLen / 2 + 0.35 + i * (chipLen - 0.7) / Math.max(1, npins / 2 - 1);
        mesh(geo('dippin', () => new THREE.BoxGeometry(0.16, 0.42, 0.1)), MAT.tin(), g, xx, topY + 0.15, cz + s * (chipW / 2 + 0.05)).castShadow = false;
      }
    } else {
      // clock module: a crystal oscillator can
      rbox(1.5, 0.5, 1.0, 0.25, MAT.chrome(), g, cx, topY + 0.25, cz);
    }
    // a small status LED for single-output modules
    const out = pinsOf(T).findIndex(q => q.n === 'Y' || q.n === 'OUT' || q.n === 'out' || q.n === 'Q');
    if (out >= 0) {
      const lm = own(new THREE.MeshStandardMaterial({ color: 0x1d3a20, emissive: new THREE.Color('#3cff6a'), emissiveIntensity: 0, roughness: 0.3 }));
      mesh(geo('smdled', () => new THREE.BoxGeometry(0.3, 0.14, 0.2)), lm, g, x0 + w - 0.45, topY + 0.07, z0 + 0.4);
      it.update = (r) => {
        let hi = false; if (r && r.on !== undefined && p.type === 'clock') hi = !!r.on;
        else if (r && r.v && r.v[out] !== undefined) hi = r.v[out] > ((p.props.vl || 5) / 2);
        lm.emissiveIntensity = hi ? 2.5 : 0;
      };
    }
  }
  for (const k of Object.keys(CHIP)) B[k] = breakout;
  // instruments and panels: cases with the live drawing on top
  const DEV = {
    dcsupply: { h: 1.4, color: '#2b2f36' }, acsource: { h: 0.9 }, siggen: { h: 1.2 }, solar: { h: 0.2, color: '#c9ced4', radius: 0.05, inset: 0.02 },
    voltmeter: { h: 0.9 }, ammeter: { h: 0.9 }, multimeter: { h: 0.75, color: '#f2c230', radius: 0.3 }, scope: { h: 1.3, color: '#d9dde2', glow: 0.35 },
    logicprobe: { h: 0.6, glow: 0.5 }, seg7: { h: 0.6, color: '#1a1b1e', glow: 0.9, radius: 0.08 }
  };
  for (const k of Object.keys(DEV)) B[k] = (p, g, T, it) => device(p, g, T, DEV[k], it);
  // flat things printed on the mat: supply rails, ground, net labels, notes
  B.rail = B.ground = B.netlabel = (p, g, T, it) => device(p, g, T, { flat: true, h: 0.02, cutout: true, noPins: false }, it);
  B.note = (p, g, T, it) => device(p, g, T, { h: 0.06, color: '#f7e27a', radius: 0.02, inset: 0.0, noPins: true }, it);
  B.breadboard = (p, g, T, it) => device(p, g, T, { h: BB_H, color: '#f1efe8', radius: 0.15, inset: 0.0, noPins: true, rough: 0.6 }, it);

  /* ---------- scene ---------- */
  let group = null, items = [], picks = [], sig = '', bbRects = [];
  const disposeOwned = () => {
    for (const o of owned) { if (o.isTexture) o.dispose(); else if (o.dispose) o.dispose(); }
    owned = [];
  };
  const clearScene = () => { if (group) { scene.remove(group); group = null; } items = []; picks = []; disposeOwned(); };
  // breadboards raise the floor
  function groundAt(x, z) { for (const r of bbRects) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return BB_H; return 0; }
  function matTex(dark) {
    return texc('mat' + dark, () => canvasTex(512, 512, (c, w) => {
      c.fillStyle = dark ? '#173a31' : '#2c6555'; c.fillRect(0, 0, w, w);
      // subtle speckle
      for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`; c.fillRect(Math.random() * w, Math.random() * w, 2, 2); }
      const s = w / 10;
      for (let i = 0; i <= 10; i++) {
        c.strokeStyle = i % 5 === 0 ? (dark ? 'rgba(180,230,210,.32)' : 'rgba(200,240,225,.45)') : (dark ? 'rgba(180,230,210,.12)' : 'rgba(200,240,225,.18)');
        c.lineWidth = i % 5 === 0 ? 2.2 : 1.1;
        c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, w); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke();
      }
    }, true));
  }
  function wireColor(wire) {
    if (wire.color && SL.WIRE_COLORS[wire.color]) return SL.WIRE_COLORS[wire.color];
    return th().dark ? '#d9dde2' : '#30353c';
  }
  function buildWires(t) {
    const pinSet = new Set();
    for (const p of ed.circuit.parts) { const T = SL.PARTS[p.type]; if (!T || T.under) continue; const n = SL.pinsOf(p).length; for (let i = 0; i < n; i++) { const w = SL.pinWorld(p, i); pinSet.add(w[0] + ',' + w[1]); } }
    const ends = new Map();
    ed.circuit.wires.forEach(w => { for (const q of [w.pts[0], w.pts[w.pts.length - 1]]) { const k = q[0] + ',' + q[1]; ends.set(k, (ends.get(k) || 0) + 1); } });
    const onWire = (pt, self) => ed.circuit.wires.some(w => w !== self && w.pts.some((a, i) => {
      if (!i) return false; const b = w.pts[i - 1];
      if (a[0] === b[0] && a[0] === pt[0]) return pt[1] > Math.min(a[1], b[1]) && pt[1] < Math.max(a[1], b[1]);
      if (a[1] === b[1] && a[1] === pt[1]) return pt[0] > Math.min(a[0], b[0]) && pt[0] < Math.max(a[0], b[0]);
      return false;
    }));
    const R = 0.14;
    ed.circuit.wires.forEach((wire, wi) => {
      const pts = wire.pts; if (pts.length < 2) return;
      const col = wireColor(wire);
      const m = matc('wire|' + col, () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col), roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 0.3 }));
      // 2D route with rounded corners, then lift gently off the mat
      const p2 = pts.map(q => new THREE.Vector3(q[0], 0, q[1]));
      const flat = roundPath(p2, 0.7), L = flat.getLength();
      if (L < 0.05) return;
      const lift = 0.1 + (wi % 3) * 0.09, ramp = Math.min(0.9, L / 3);
      const n = Math.max(6, Math.ceil(L * 3)), out = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n, P = flat.getPointAt(u), s = u * L;
        const k = Math.min(1, s / ramp, (L - s) / ramp), e = k * k * (3 - 2 * k);
        out.push(V(P.x, groundAt(P.x, P.z) + 0.03 + (R + lift) * e, P.z));
      }
      out[0].y = groundAt(out[0].x, out[0].z) + 0.02; out[n].y = groundAt(out[n].x, out[n].z) + 0.02;
      const curve = new THREE.CatmullRomCurve3(out, false, 'centripetal');
      const g = own(new THREE.TubeGeometry(curve, Math.max(12, Math.ceil(L * 8)), R, 10, false));
      mesh(g, m, group);
      // metal tips and sleeves at the ends, solder blobs at junctions
      for (const q of [pts[0], pts[pts.length - 1]]) {
        const base = groundAt(q[0], q[1]);
        const key = q[0] + ',' + q[1];
        mesh(cyl(0.075, 0.075, 0.3, 10), MAT.tin(), group, q[0], base - 0.05, q[1]).castShadow = false;
        mesh(cyl(R * 1.18, R * 1.18, 0.12, 14), matc('sleeve|' + col, () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col).multiplyScalar(0.7), roughness: 0.5 })), group, q[0], base + 0.06, q[1]);
        if (!pinSet.has(key) && ((ends.get(key) || 0) >= 2 || onWire(q, wire))) mesh(sph(0.23, 16), MAT.tin(), group, q[0], base + 0.12, q[1]);
      }
    });
    void t;
  }
  function build() {
    clearScene();
    group = new THREE.Group(); scene.add(group);
    const t = th(), Bd = ed.bounds() || [-10, -8, 10, 8];
    bbRects = ed.circuit.parts.filter(p => p.type === 'breadboard').map(p => { const b = SL.partBoxWorld(p); return [b[0], b[1], b[2], b[3]]; });
    const cx = (Bd[0] + Bd[2]) / 2, cz = (Bd[1] + Bd[3]) / 2, w = Bd[2] - Bd[0] + 14, d = Bd[3] - Bd[1] + 14;
    // the cutting mat
    const mt = matTex(!!t.dark).clone(); mt.needsUpdate = true; own(mt); mt.repeat.set(w / 10, d / 10); mt.offset.set(((cx - w / 2) / 10) % 1, -((cz + d / 2) / 10) % 1);
    const matM = own(new THREE.MeshStandardMaterial({ map: mt, roughness: 0.92 }));
    const edge = plastic(t.dark ? '#10241f' : '#20493e');
    const mat = mesh(own(new RoundedBoxGeometry(w, 0.4, d, 2, 0.15)), [edge, edge, matM, edge, edge, edge], group, cx, -0.2, cz);
    mat.castShadow = false;
    buildWires(t);
    // parts
    let lights = 0;
    for (const p of ed.circuit.parts) {
      const T = SL.PARTS[p.type]; if (!T) continue;
      const holder = new THREE.Group();
      holder.position.set(p.x, T.under ? 0 : groundAt(p.x, p.y), p.y);
      holder.rotation.y = -(p.rot || 0) * Math.PI / 2;
      if (p.flip) holder.scale.x = -1;
      const it = { p };
      try { (B[p.type] || ((pp, g, TT, ii) => device(pp, g, TT, { h: 0.5 }, ii)))(p, holder, T, it); }
      catch (e) { console.warn('3D part', p.type, e); }
      if (it.glow && lights < MAX_LIGHTS) {
        lights++;
        const L = new THREE.PointLight(new THREE.Color(it.glow.color), 0, 9, 1.8);
        L.position.set(0, it.glow.y, it.glow.z || 0); holder.add(L); it.glow.L.light = L;
      }
      holder.traverse(o => { if (o.isMesh) { o.userData.part = p; picks.push(o); } });
      group.add(holder);
      if (ed.opts.labels && !T.under && p.name && p.type !== 'note') {
        const box = new THREE.Box3().setFromObject(holder);
        const txt = p.name + (T.label && T.label(p) ? '  ' + T.label(p) : '');
        const tx = own(canvasTex(512, 96, (c, W, H) => {
          c.font = font(46); const tw = Math.min(W - 10, c.measureText(txt).width + 36);
          c.fillStyle = t.dark ? 'rgba(20,24,30,.82)' : 'rgba(255,255,255,.88)';
          const x0 = (W - tw) / 2; c.beginPath(); c.roundRect ? c.roundRect(x0, 14, tw, 68, 34) : c.rect(x0, 14, tw, 68); c.fill();
          c.fillStyle = t.dark ? '#e8ecf1' : '#1d232b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W / 2, 50, W - 40);
        }));
        const sp = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, sizeAttenuation: false })));
        sp.position.set((box.min.x + box.max.x) / 2, box.max.y + 0.4, box.min.z); sp.scale.set(0.135, 0.0253, 1); sp.renderOrder = 10;
        group.add(sp);
      }
      items.push(it);
    }
    sig = signature();
  }
  const SHAPE_KEYS = ['r', 'color', 'cells', 'mat', 'vout', 'text', 'c'];
  function signature() {
    return ed.circuit.parts.map(p => p.id + p.x + ',' + p.y + p.rot + p.flip + p.type + p.name + SHAPE_KEYS.map(k => p.props[k]).join(':')).join() + '|' +
      ed.circuit.wires.map(w => w.pts.join(';') + w.color).join('|') + '|' + (ed.opts.labels ? 1 : 0);
  }
  function frameView() {
    const Bd = ed.bounds() || [-10, -8, 10, 8];
    const cx = (Bd[0] + Bd[2]) / 2, cz = (Bd[1] + Bd[3]) / 2, size = Math.max(Bd[2] - Bd[0], Bd[3] - Bd[1], 12);
    controls.target.set(cx, 0.5, cz);
    camera.position.set(cx + size * 0.12, size * 0.82, cz + size * 0.95);
    sun.position.set(cx - size * 0.55, size * 1.5, cz + size * 0.35); sun.target.position.set(cx, 0, cz);
    const s = sun.shadow.camera, e = size * 0.85 + 6; s.left = -e; s.right = e; s.top = e; s.bottom = -e; s.near = 0.5; s.far = size * 5 + 20; s.updateProjectionMatrix();
    controls.minDistance = 4; controls.maxDistance = size * 4 + 40;
    controls.update();
  }
  function bg() {
    const t = th(); const c = new THREE.Color(t.bg || '#f1eee6');
    scene.background = c; scene.fog = new THREE.Fog(c, 60, 260);
    hemi.intensity = t.dark ? 0.25 : 0.35;
    scene.environmentIntensity = t.dark ? 0.55 : 0.8;   // ignored by older three, harmless
  }
  bg(); build(); frameView();

  // tap a switch or hold a button in 3D
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let downAt = null, held = null;
  const pick = e => {
    const r = renderer.domElement.getBoundingClientRect();
    v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(v2, camera);
    const hit = ray.intersectObjects(picks, false).find(h => h.object.userData.part && !SL.PARTS[h.object.userData.part.type].under) || null;
    return hit && hit.object.userData.part;
  };
  renderer.domElement.addEventListener('pointerdown', e => {
    downAt = [e.clientX, e.clientY];
    const p = pick(e); const T = p && SL.PARTS[p.type];
    if (T && T.hold) { T.hold.down(p); held = p; controls.enabled = false; ed.emit('interact', p); }
  });
  const up = e => {
    if (held) { ed.release(held); held = null; controls.enabled = true; return; }
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
    const p = pick(e); const T = p && SL.PARTS[p.type];
    if (T && T.tap) { T.tap(p); ed.needDraw = true; ed.emit('interact', p); ed.emit('change', 'interact'); }
  };
  renderer.domElement.addEventListener('pointerup', up);
  renderer.domElement.addEventListener('pointercancel', () => { if (held) { ed.release(held); held = null; controls.enabled = true; } });
  renderer.domElement.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || held) return; const p = pick(e), T = p && SL.PARTS[p.type]; renderer.domElement.style.cursor = T && (T.tap || T.hold) ? 'pointer' : ''; });

  let raf = 0, last = 0, alive = true;
  const ro = new ResizeObserver(() => { const r = host.getBoundingClientRect(); renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false); renderer.domElement.style.width = r.width + 'px'; renderer.domElement.style.height = r.height + 'px'; camera.aspect = r.width / Math.max(1, r.height); camera.updateProjectionMatrix(); });
  ro.observe(host);
  function loop(now) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (signature() !== sig) build();
    // printed screens follow the simulation a few times a second
    if (now - last > 200) {
      last = now; let n = 0;
      for (const it of items) if (it.decal && n++ < 60) { drawPart(it.p, it.decal.cv, it.decal.T, it.decal.scale); it.decal.tex.needsUpdate = true; }
    }
    for (const it of items) if (it.update) it.update(it.p.rt || null);
    controls.update();
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(loop);
  SL.on3dTheme = () => { bg(); sig = ''; };
  return {
    destroy() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); clearScene();
      for (const g of gCache.values()) g.dispose(); for (const m of mCache.values()) m.dispose(); for (const t of tCache.values()) t.dispose();
      envTex.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove(); if (SL.on3dTheme) SL.on3dTheme = null;
    },
    refit: frameView
  };
}
