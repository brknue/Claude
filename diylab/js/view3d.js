/* DIYLab — 3D view of a circuit. Loaded only when someone presses the 3D button.
 * Every part is a real 3D model built in code (nothing is downloaded): resistors with their true colour bands,
 * LEDs with glowing domes, a bulb with a glowing filament, transistors in TO-92 and TO-220 cases, chips on small
 * breakout boards, batteries, cells, toggle switches whose lever flips, push buttons that go down, a pot knob that
 * turns, a motor with a spinning fan, a servo arm that moves, a 7-segment display, instruments with their live
 * screen on top and a full microcontroller board. Wires are jumper cables with plugs at both ends that lie on a
 * cutting mat and climb over parts in their way.
 * Drag to orbit, pinch or wheel to zoom, tap switches and hold buttons to use them.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';

const DL = window.DL;
const U = DL.U;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// what the device can take: 0 = phone, 1 = tablet, 2 = computer
const TIER = (() => {
  const cores = navigator.hardwareConcurrency || 4, coarse = matchMedia('(pointer: coarse)').matches, small = Math.min(screen.width, screen.height) < 600;
  if ((coarse && small) || cores <= 4) return 0;
  return coarse || cores <= 6 ? 1 : 2;
})();
const MAX_LIGHTS = [2, 4, 6][TIER];
const RAD = [8, 10, 12][TIER];
const LIVE_KEYS = { on: 1, up: 1, pos: 1, light: 1, T: 1, motion: 1, code: 1 }; // props shown by animation, not by rebuilding

export function create(host, v) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min([1.5, 1.75, 2][TIER], window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'none'; renderer.domElement.style.display = 'block';
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 5000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.48; controls.screenSpacePanning = true;
  controls.minDistance = 2.5; controls.maxDistance = 800;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x60584c, 0.4); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.3);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(TIER ? 2048 : 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 4;
  scene.add(sun); scene.add(sun.target);
  const pool = []; for (let i = 0; i < MAX_LIGHTS; i++) { const l = new THREE.PointLight(0xffffff, 0, 7, 1.7); scene.add(l); pool.push(l); }

  /* ---------- shared geometry, materials, textures ---------- */
  const gC = new Map(), mC = new Map(), tC = new Map(), own = [];
  const geo = (k, f) => { let g = gC.get(k); if (!g) gC.set(k, g = f()); return g; };
  const mat = (k, f) => { let m = mC.get(k); if (!m) mC.set(k, m = f()); return m; };
  const tex = (k, f) => { let t = tC.get(k); if (!t) tC.set(k, t = f()); return t; };
  const keep = g => { own.push(g); return g; };
  const phys = o => { if (!TIER) { o = Object.assign({}, o); delete o.clearcoat; delete o.clearcoatRoughness; } return new THREE.MeshPhysicalMaterial(o); };
  const plastic = (c, r = 0.45, cc = 0.3) => mat('pl|' + c + r + cc, () => phys({ color: new THREE.Color(c), roughness: r, clearcoat: cc, clearcoatRoughness: 0.4 }));
  const metal = (c, r = 0.28) => mat('mt|' + c + r, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(c), metalness: 1, roughness: r }));
  const M = {
    tin: () => metal('#aeb4bc', 0.32), gold: () => metal('#e0b64e', 0.25), copper: () => metal('#c8743e', 0.3), alu: () => metal('#c3c9d0', 0.38), steel: () => metal('#9aa1aa', 0.3),
    black: () => plastic('#1b1d21', 0.5, 0.2), dark: () => plastic('#2b2f36', 0.55, 0.1), white: () => plastic('#f1f1ee', 0.45, 0.3),
    glass: () => mat('glass', () => phys({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false })),
  };
  const cyl = (rt, rb, h, s = RAD) => geo('cy' + rt + ',' + rb + ',' + h + ',' + s, () => new THREE.CylinderGeometry(rt, rb, h, s));
  const sph = (r, s = 16) => geo('sp' + r + ',' + s, () => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0)));
  const rbox = (w, h, d, r) => geo('rb' + w + ',' + h + ',' + d + ',' + r, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)));
  const box = (w, h, d) => geo('bx' + w + ',' + h + ',' + d, () => new THREE.BoxGeometry(w, h, d));
  function mesh(g, m, parent, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; }
  function canvasTex(w, h, fn, k) {
    const draw = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.direction = 'ltr'; fn(g, w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    return k ? tex(k, draw) : keep(draw());
  }
  const FONT = 'system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif';
  function labelTex(lines, bg, fg, w = 256, h = 128) {
    return canvasTex(w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach((l, i) => { g.font = (i ? '600 ' : '800 ') + Math.round(h / (lines.length + 1.2) * (i ? 0.75 : 1)) + 'px ' + FONT; g.fillText(l, w / 2, h * (i + 1) / (lines.length + 1)); });
    }, 'lbl|' + lines.join('/') + bg + fg + w + h);
  }
  // a flat printed face lying on top of something (canvas top = −z)
  function topFace(parent, w, d, y, map, x = 0, z = 0, rough = 0.5) {
    const m = new THREE.Mesh(geo('pl' + w + ',' + d, () => new THREE.PlaneGeometry(w, d)), new THREE.MeshStandardMaterial({ map, roughness: rough, transparent: true, alphaTest: 0.02 }));
    own.push(m.material); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m;
  }
  function tube(pts, r, m, parent, smooth = true, seg) {
    const c = smooth ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : (() => { const p = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) p.add(new THREE.LineCurve3(pts[i - 1], pts[i])); return p; })();
    const g = keep(new THREE.TubeGeometry(c, seg || Math.max(8, Math.ceil(c.getLength() * 6)), r, Math.max(6, RAD - 2), false));
    return mesh(g, m, parent);
  }
  // a component leg from a point on the body, bending down into its pin hole on the mat
  function leg(parent, from, px, pz, r = 0.05, m = M.tin()) {
    const to = V(px, 0, pz), mid = V(px, from.y, pz);
    const c = new THREE.QuadraticBezierCurve3(from, V((from.x + 2 * mid.x) / 3, from.y, (from.z + 2 * mid.z) / 3), V(px, Math.min(from.y, 0.35), pz));
    const p = new THREE.CurvePath(); p.add(c); p.add(new THREE.LineCurve3(V(px, Math.min(from.y, 0.35), pz), to));
    mesh(keep(new THREE.TubeGeometry(p, 16, r, 6, false)), m, parent);
  }
  // halo sprite for things that light up
  const haloTex = () => tex('halo', () => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(cv); return t; });
  function halo(parent, color, y, s) {
    const m = new THREE.SpriteMaterial({ map: haloTex(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    own.push(m); const sp = new THREE.Sprite(m); sp.position.set(0, y, 0); sp.scale.setScalar(s); parent.add(sp); return sp;
  }
  // the part's 2D realistic drawing, used as the live screen/face of instruments
  function localBox(p) {
    const b = DL.partBox(p), r = ((p.rot || 0) % 4 + 4) % 4, bw = (b[2] - b[0]) / U, bh = (b[3] - b[1]) / U, wx = ((b[0] + b[2]) / 2 - p.x) / U, wy = ((b[1] + b[3]) / 2 - p.y) / U;
    const c = [[wx, wy], [wy, -wx], [-wx, -wy], [-wy, wx]][r];
    return r % 2 ? { w: bh, h: bw, cx: c[0], cy: c[1] } : { w: bw, h: bh, cx: c[0], cy: c[1] };
  }
  const PX = 40;
  function face2d(p, lb, cv) {
    const W = Math.ceil(lb.w * PX), H = Math.ceil(lb.h * PX);
    cv = cv || document.createElement('canvas'); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'); g.direction = 'ltr'; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    const k = PX / U; g.setTransform(k, 0, 0, k, W / 2 - lb.cx * PX, H / 2 - lb.cy * PX);
    const col = v.col, live = v.running && v.sim.parts && v.sim.parts.length;
    try { DL.drawPart(g, p, live ? v.sim.st[p.id] : null, { schem: false, ink: col.ink, paper: col.paper, faint: col.faint, dark: col.dark, mono: false, t: v.sim.t || 0, rot: p.rot || 0 }); } catch (e) { /* blank */ }
    return cv;
  }
  function liveFace(it, parent, lb, y, rough = 0.35) {
    const t = keep(new THREE.CanvasTexture(face2d(it.p, lb))); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    topFace(parent, lb.w, lb.h, y, t, lb.cx, lb.cy, rough);
    it.faces.push({ t, lb });
  }

  /* ---------- part models (local frame: x right, z = down the 2D board, y up; grid units) ---------- */
  const BANDS = ['#111111', '#7a3b12', '#d0231f', '#f07c12', '#f4d000', '#1e9d3a', '#1f5fd6', '#8a3fc4', '#8b8b8b', '#f4f4f4'];
  function bandColors(R) {
    R = Math.max(0.1, +R || 0); let e = Math.floor(Math.log10(R)) - 1, d = Math.round(R / Math.pow(10, e));
    if (d >= 100) { d = Math.round(d / 10); e++; }
    const mult = e >= 0 ? BANDS[e] || '#f4f4f4' : e === -1 ? '#c9a227' : '#c0c0c0';
    return [BANDS[Math.floor(d / 10)], BANDS[d % 10], mult, '#c9a227'];
  }
  const bodyY = 0.42;
  function axialLegs(g, half, y = bodyY) { leg(g, V(-half, y, 0), -2, 0); leg(g, V(half, y, 0), 2, 0); }
  function lathe(profile, seg = 24) { return keep(new THREE.LatheGeometry(profile.map(q => new THREE.Vector2(q[0], q[1])), seg)); }
  const along = o => { o.rotation.z = Math.PI / 2; return o; }; // lathe/cylinder axis y → x

  const B = {};
  B.resistor = (g, p) => {
    const prof = [[0, -1.05], [0.2, -1.05], [0.27, -0.95], [0.29, -0.78], [0.24, -0.55], [0.23, 0.55], [0.29, 0.78], [0.27, 0.95], [0.2, 1.05], [0, 1.05]];
    along(mesh(lathe(prof), plastic('#d9c7a1', 0.55, 0.25), g, 0, bodyY, 0));
    const cols = bandColors(p.props.R), xs = [-0.72, -0.42, -0.14, 0.62];
    cols.forEach((c, i) => along(mesh(cyl(i === 0 || i === 3 ? 0.293 : 0.243, i === 0 || i === 3 ? 0.293 : 0.243, 0.13, 20), i === 3 ? M.gold() : plastic(c, 0.5, 0.2), g, xs[i], bodyY, 0)));
    axialLegs(g, 1.05);
  };
  B.diode = B.zener = (g, p) => {
    const zen = p.type === 'zener';
    along(mesh(cyl(0.22, 0.22, 1.3, 20), zen ? phys({ color: '#d9762a', roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 }) : plastic('#1d1e22', 0.35, 0.6), g, 0, bodyY - 0.15, 0));
    along(mesh(cyl(0.225, 0.225, 0.16, 20), zen ? M.black() : plastic('#d8d8d8', 0.4, 0.3), g, 0.45, bodyY - 0.15, 0));
    axialLegs(g, 0.65, bodyY - 0.15);
  };
  B.inductor = (g) => {
    along(mesh(cyl(0.3, 0.3, 1.5, 20), plastic('#3a3d42', 0.7, 0), g, 0, bodyY + 0.1, 0));
    const pts = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2 * 11; pts.push(V(-0.62 + 1.24 * i / 160, bodyY + 0.1 + Math.sin(a) * 0.36, Math.cos(a) * 0.36)); }
    tube(pts, 0.05, M.copper(), g, false);
    along(mesh(cyl(0.42, 0.42, 0.1, 20), plastic('#3a3d42', 0.7, 0), g, -0.72, bodyY + 0.1, 0)); along(mesh(cyl(0.42, 0.42, 0.1, 20), plastic('#3a3d42', 0.7, 0), g, 0.72, bodyY + 0.1, 0));
    axialLegs(g, 0.78, bodyY + 0.1);
  };
  B.fuse = (g, p, it) => {
    along(mesh(cyl(0.27, 0.27, 1.3, 20), M.glass(), g, 0, bodyY, 0)).castShadow = false;
    along(mesh(cyl(0.3, 0.3, 0.38, 20), M.tin(), g, -0.84, bodyY, 0)); along(mesh(cyl(0.3, 0.3, 0.38, 20), M.tin(), g, 0.84, bodyY, 0));
    const a = along(mesh(cyl(0.025, 0.025, 0.6, 6), M.tin(), g, -0.33, bodyY, 0)), b = along(mesh(cyl(0.025, 0.025, 0.6, 6), M.tin(), g, 0.33, bodyY, 0));
    const soot = along(mesh(cyl(0.2, 0.2, 0.5, 12), plastic('#2a2622', 0.9, 0), g, 0, bodyY, 0)); soot.visible = false;
    axialLegs(g, 1.0);
    it.update = st => { const bl = !!st.blown; a.scale.y = b.scale.y = bl ? 0.55 : 1; soot.visible = bl; };
  };
  B.cap = (g) => {
    const d = mesh(cyl(0.55, 0.55, 0.24, 24), plastic('#d98a2b', 0.55, 0.4), g, 0, 0.95, 0); d.rotation.x = Math.PI / 2; d.scale.z = 1;
    const lab = topFace(g, 0.5, 0.25, 0, labelTex(['104'], '#d98a2b', '#5a3108', 128, 64)); lab.rotation.set(0, 0, 0); lab.position.set(0, 0.95, 0.125);
    leg(g, V(-0.25, 0.5, 0), -2, 0); leg(g, V(0.25, 0.5, 0), 2, 0);
  };
  B.ecap = (g) => {
    const side = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#1d3f8a'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9d3e6'; c.fillRect(w * 0.42, 0, w * 0.16, h); c.fillStyle = '#1d3f8a'; c.font = '800 26px ' + FONT; c.textAlign = 'center'; c.fillText('−', w * 0.5, h * 0.6); }, 'ecapside');
    const body = mesh(cyl(0.62, 0.62, 1.35, 28), new THREE.MeshPhysicalMaterial({ map: side, roughness: 0.35, clearcoat: TIER ? 0.6 : 0 }), g, 0, 0.82, 0); own.push(body.material);
    body.rotation.y = -Math.PI / 2; // stripe faces the − leg
    mesh(cyl(0.6, 0.6, 0.04, 28), M.alu(), g, 0, 1.51, 0);
    mesh(box(0.7, 0.012, 0.05), plastic('#8c939c', 0.5, 0), g, 0, 1.535, 0); mesh(box(0.05, 0.012, 0.7), plastic('#8c939c', 0.5, 0), g, 0, 1.535, 0);
    leg(g, V(-0.22, 0.16, 0), -2, 0); leg(g, V(0.22, 0.16, 0), 2, 0);
  };
  function ledModel(g, rgb, y0 = 0.3, white) {
    const prof = [[0, 0], [0.33, 0], [0.33, 0.1], [0.28, 0.12], [0.28, 0.62]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; prof.push([0.28 * Math.cos(a), 0.62 + 0.28 * Math.sin(a)]); }
    const c = new THREE.Color(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
    const m = phys({ color: white ? new THREE.Color('#f2f2f0') : c.clone().lerp(new THREE.Color('#ffffff'), 0.15), roughness: white ? 0.5 : 0.12, transparent: true, opacity: white ? 0.95 : 0.82, clearcoat: 1, emissive: c, emissiveIntensity: 0 });
    own.push(m); const d = mesh(lathe(prof, 28), m, g, 0, y0, 0);
    return { m, d, c };
  }
  B.led = (g, p, it) => {
    const col = DL.LED_COLORS[p.props.color] || DL.LED_COLORS.red, L = ledModel(g, col.rgb);
    leg(g, V(-0.1, 0.3, 0), -2, 0); leg(g, V(0.1, 0.3, 0), 2, 0);
    const h = halo(g, L.c, 0.85, 3.2);
    it.glow = { c: L.c, y: 1.0 };
    it.update = st => { const k = st.burnt ? 0 : Math.min(1.3, st.bright || 0); L.m.emissiveIntensity = k * 2.2; h.material.opacity = k * 0.55; it.glow.k = k; L.m.color.setRGB(st.burnt ? 0.25 : 1, st.burnt ? 0.22 : 1, st.burnt ? 0.2 : 1).multiply(L.c.clone().lerp(new THREE.Color('#fff'), 0.15)); };
  };
  B.rgbled = (g, p, it) => {
    const L = ledModel(g, [255, 255, 255], 0.3, true);
    [-3, -1, 1, 3].forEach((x, i) => leg(g, V(-0.15 + i * 0.1, 0.3, 0), x, 1));
    const h = halo(g, new THREE.Color('#fff'), 0.85, 3.2); it.glow = { c: new THREE.Color('#fff'), y: 1.0 };
    it.update = st => { const r = st.rgb || [0, 0, 0], k = Math.min(1.3, Math.max(r[0], r[1], r[2])); const c = new THREE.Color(r[0], r[1], r[2]); L.m.emissive.copy(c); L.m.emissiveIntensity = 2.2 * (k > 0 ? 1 : 0); h.material.color.copy(c); h.material.opacity = k * 0.55; it.glow.c = c; it.glow.k = k; };
  };
  B.bulb = (g, p, it) => {
    mesh(rbox(3.0, 0.42, 1.2, 0.1), M.black(), g, 0, 0.21, 0);
    for (const x of [-1.25, 1.25]) { mesh(cyl(0.2, 0.2, 0.12, 16), M.tin(), g, x, 0.48, 0); leg(g, V(x, 0.45, 0), x < 0 ? -2 : 2, 0, 0.05); }
    const prof = []; for (let i = 0; i <= 24; i++) prof.push([0.34 + 0.035 * Math.sin(i / 24 * Math.PI * 8), 0.42 + i / 24 * 0.5]);
    mesh(lathe(prof, 24), M.alu(), g); mesh(cyl(0.12, 0.2, 0.08, 12), M.black(), g, 0, 0.42, 0);
    const gl = mesh(sph(0.62, 28), M.glass(), g, 0, 1.45, 0); gl.castShadow = false; gl.scale.y = 1.12;
    const fm = new THREE.MeshStandardMaterial({ color: '#6a5a48', emissive: new THREE.Color('#ffb347'), emissiveIntensity: 0, roughness: 0.5 }); own.push(fm);
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(V(-0.22 + 0.44 * t, 1.5 + 0.05 * Math.sin(t * Math.PI * 12), 0.05 * Math.cos(t * Math.PI * 12))); }
    tube(pts, 0.016, fm, g, false).castShadow = false;
    for (const x of [-0.22, 0.22]) tube([V(x * 0.6, 0.95, 0), V(x, 1.5, 0)], 0.012, M.tin(), g, false);
    const h = halo(g, new THREE.Color('#ffd27a'), 1.45, 4.2); it.glow = { c: new THREE.Color('#ffcf73'), y: 1.5, big: 1 };
    it.update = st => { const k = Math.min(1.4, st.glow || 0); fm.emissiveIntensity = k * 6; h.material.opacity = k * 0.6; it.glow.k = k * 1.3; };
  };
  B.battery = (g) => {
    const wrap = canvasTex(512, 256, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#22252b'); gr.addColorStop(0.52, '#22252b'); gr.addColorStop(0.52, '#e6901e'); gr.addColorStop(1, '#c76d0e'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.font = '900 92px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('9V', w * 0.27, h * 0.5);
      c.fillStyle = '#2a1a05'; c.font = '700 34px ' + FONT; c.fillText('ALKALINE', w * 0.76, h * 0.5);
    }, 'bat9');
    const b = mesh(rbox(2.6, 1.0, 1.65, 0.14), new THREE.MeshStandardMaterial({ color: '#d4dae0', metalness: 0.2, roughness: 0.45 }), g, 0.2, 0.5, 0); own.push(b.material);
    topFace(g, 2.5, 1.55, 1.002, wrap, 0.2, 0, 0.35);
    // snap clip on the − end … wires to both pins
    mesh(rbox(0.3, 0.8, 1.2, 0.08), M.black(), g, -1.25, 0.45, 0);
    tube([V(-1.4, 0.45, -0.2), V(-1.75, 0.3, -0.25), V(-2, 0.05, 0)], 0.08, plastic('#d32626', 0.4, 0.4), g);
    tube([V(-1.4, 0.45, 0.25), V(-1.7, 0.25, 0.95), V(0.2, 0.12, 1.05), V(1.7, 0.12, 0.6), V(2, 0.05, 0)], 0.08, plastic('#1d1d1f', 0.4, 0.4), g);
  };
  B.cell = (g) => {
    const wrap = canvasTex(512, 128, (c, w, h) => { c.fillStyle = '#1b1c1f'; c.fillRect(0, 0, w, h); c.fillStyle = '#d98419'; c.fillRect(0, 0, w * 0.35, h); c.fillStyle = '#fff'; c.font = '800 54px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1.5 V', w * 0.64, h * 0.5); c.font = '700 40px ' + FONT; c.fillStyle = '#1b1c1f'; c.fillText('+', w * 0.12, h * 0.5); }, 'cellwrap');
    const body = mesh(cyl(0.52, 0.52, 2.5, 32), new THREE.MeshPhysicalMaterial({ map: wrap, roughness: 0.35, metalness: 0.2, clearcoat: TIER ? 0.6 : 0 }), g, 0, 0.55, 0); own.push(body.material);
    body.rotation.z = -Math.PI / 2; body.rotation.x = Math.PI / 2;
    mesh(cyl(0.18, 0.18, 0.12, 16), M.tin(), g, -1.3, 0.55, 0).rotation.z = Math.PI / 2;
    mesh(cyl(0.45, 0.45, 0.05, 24), M.tin(), g, 1.27, 0.55, 0).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const x = s * 1.4; mesh(box(0.08, 0.6, 0.42), M.steel(), g, x - s * 0.02 + (s < 0 ? -0.02 : 0), 0.3, 0); leg(g, V(x, 0.05, 0), 2 * s, 0, 0.04); }
  };
  B.coincell = (g) => {
    mesh(cyl(1.0, 1.0, 0.25, 32), M.black(), g, 0, 0.13, 0);
    const top = canvasTex(256, 256, (c, w) => { c.fillStyle = '#c9ced4'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill(); c.fillStyle = '#333'; c.font = '800 46px ' + FONT; c.textAlign = 'center'; c.fillText('CR2032', w / 2, w * 0.5); c.font = '800 54px ' + FONT; c.fillText('+', w / 2, w * 0.3); c.font = '600 32px ' + FONT; c.fillText('3V', w / 2, w * 0.72); }, 'coin');
    mesh(cyl(0.85, 0.85, 0.2, 32), M.tin(), g, 0, 0.35, 0); topFace(g, 1.7, 1.7, 0.452, top, 0, 0, 0.3);
    mesh(box(1.3, 0.06, 0.3), M.steel(), g, -0.3, 0.48, 0);
    leg(g, V(-0.9, 0.15, 0), -2, 0); leg(g, V(0.9, 0.15, 0), 2, 0);
  };
  function instrument(g, p, it, color, h = 0.9) {
    const lb = localBox(p);
    mesh(rbox(lb.w - 0.15, h, lb.h - 0.15, 0.22), plastic(color, 0.55, 0.15), g, lb.cx, h / 2, lb.cy);
    liveFace(it, g, { w: lb.w - 0.4, h: lb.h - 0.4, cx: lb.cx, cy: lb.cy }, h + 0.003);
    return lb;
  }
  function post(g, x, z, color, y0 = 0) {
    mesh(cyl(0.28, 0.32, 0.38, 16), plastic(color, 0.4, 0.4), g, x, y0 + 0.19, z);
    mesh(cyl(0.11, 0.11, 0.2, 10), M.gold(), g, x, y0 + 0.47, z);
    return y0 + 0.55;
  }
  B.psu = (g, p, it) => { instrument(g, p, it, '#3b4350', 1.1); it.sock = [post(g, -1, 2, '#c62828', 0), post(g, 1, 2, '#1d1d1f', 0)]; };
  B.acsrc = B.siggen = (g, p, it) => { instrument(g, p, it, '#3b4350', 0.8); it.sock = [post(g, -2, 0, '#c62828', 0), post(g, 2, 0, '#1d1d1f', 0)]; };
  B.voltmeter = B.ammeter = (g, p, it) => { instrument(g, p, it, '#f2b71b', 0.75); it.sock = [post(g, -1, 2, '#c62828', 0), post(g, 1, 2, '#1d1d1f', 0)]; };
  B.scope = (g, p, it) => { instrument(g, p, it, '#5a6270', 1.6); it.sock = [post(g, -3, 3, '#f2c21b', 0), post(g, -1, 3, '#1d1d1f', 0)]; };
  B.solar = (g, p) => {
    const lb = localBox(p), w = lb.w - 0.3, d = lb.h - 1.1;
    const cells = canvasTex(512, 320, (c, W, H) => { c.fillStyle = '#c9d0d8'; c.fillRect(0, 0, W, H); const nx = 6, ny = 4, gx = 6; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = gx + i * (W - gx) / nx, y = gx + j * (H - gx) / ny, cw = (W - gx) / nx - gx, ch = (H - gx) / ny - gx; const gr = c.createLinearGradient(x, y, x + cw, y + ch); gr.addColorStop(0, '#1f3f86'); gr.addColorStop(1, '#122a5e'); c.fillStyle = gr; c.fillRect(x, y, cw, ch); c.strokeStyle = 'rgba(200,215,240,.35)'; c.lineWidth = 1; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x, y + ch * k / 4); c.lineTo(x + cw, y + ch * k / 4); c.stroke(); } } }, 'solar');
    const pan = new THREE.Group(); pan.position.set(lb.cx, 0.55, lb.cy - 0.3); pan.rotation.x = -0.18; g.add(pan);
    mesh(rbox(w, 0.12, d, 0.04), M.alu(), pan);
    const f = new THREE.Mesh(geo('pl' + w + d, () => new THREE.PlaneGeometry(w - 0.12, d - 0.12)), new THREE.MeshPhysicalMaterial({ map: cells, roughness: 0.15, clearcoat: 1 })); own.push(f.material);
    f.rotation.x = -Math.PI / 2; f.position.y = 0.065; pan.add(f);
    mesh(box(0.25, 0.5, 0.25), M.alu(), g, lb.cx, 0.25, lb.cy - 0.3);
    tube([V(-0.3, 0.45, 0.6), V(-0.8, 0.3, 1.4), V(-1, 0.05, 2)], 0.07, plastic('#d32626', 0.4, 0.4), g); tube([V(0.3, 0.45, 0.6), V(0.8, 0.3, 1.4), V(1, 0.05, 2)], 0.07, plastic('#1d1d1f', 0.4, 0.4), g);
  };
  B.ground = (g) => { mesh(rbox(1.2, 0.3, 0.9, 0.08), plastic('#2f7d3a', 0.5, 0.2), g, 0, 0.15, 0.2); topFace(g, 1.1, 0.8, 0.302, labelTex(['GND'], '#2f7d3a', '#fff', 128, 96), 0, 0.2); post(g, 0, -1, '#1d1d1f'); };
  B.rail = (g, p) => { mesh(rbox(1.2, 0.3, 0.9, 0.08), plastic('#b3261e', 0.5, 0.2), g, 0, 0.15, -0.2); topFace(g, 1.1, 0.8, 0.302, labelTex(['+' + DL.fmt(+p.props.V, 'V').replace(/\s/g, '')], '#b3261e', '#fff', 128, 96), 0, -0.2); post(g, 0, 1, '#c62828'); };
  B.pot = (g, p, it) => {
    mesh(rbox(1.7, 0.5, 1.5, 0.06), plastic('#2a6fd1', 0.5, 0.2), g, 0, 0.3, 0);
    mesh(cyl(0.72, 0.72, 0.3, 28), M.steel(), g, 0, 0.7, 0);
    mesh(cyl(0.22, 0.22, 0.35, 16), M.tin(), g, 0, 1.0, 0);
    const knob = new THREE.Group(); knob.position.set(0, 1.15, 0); g.add(knob);
    mesh(cyl(0.5, 0.55, 0.55, 24), plastic('#1f2125', 0.45, 0.4), knob, 0, 0.27, 0);
    mesh(box(0.08, 0.02, 0.4), M.white(), knob, 0, 0.555, -0.22);
    leg(g, V(-0.55, 0.1, 0.55), -2, 0); leg(g, V(0.55, 0.1, 0.55), 2, 0); leg(g, V(0, 0.1, 0.6), 0, 2);
    it.update = () => { knob.rotation.y = -((+p.props.pos || 0) / 100 * 270 - 135) * Math.PI / 180; };
  };
  B.ldr = (g) => {
    const top = canvasTex(128, 128, (c, w) => { c.fillStyle = '#f1ede2'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#c4531e'; c.lineWidth = 7; c.beginPath(); for (let i = 0; i < 7; i++) { const y = 24 + i * 13; c.moveTo(i % 2 ? 30 : 98, y); c.lineTo(i % 2 ? 98 : 30, y); } c.stroke(); }, 'ldr');
    mesh(cyl(0.55, 0.55, 0.22, 28), M.white(), g, 0, 0.6, 0); topFace(g, 1.1, 1.1, 0.712, top, 0, 0, 0.1);
    leg(g, V(-0.25, 0.5, 0), -2, 0); leg(g, V(0.25, 0.5, 0), 2, 0);
  };
  B.ntc = (g) => { const b = mesh(sph(0.33, 20), plastic('#1c3b8a', 0.3, 0.8), g, 0, 0.75, 0); b.scale.set(1, 1.15, 0.75); leg(g, V(-0.12, 0.5, 0), -2, 0); leg(g, V(0.12, 0.5, 0), 2, 0); };
  function to92(g, text, pins, flip) {
    const m = mesh(keep(new THREE.CylinderGeometry(0.5, 0.5, 1.0, 24, 1, false, Math.PI / 2, Math.PI)), M.black(), g, 0, 0.95, 0);
    mesh(box(1.0, 1.0, 0.02), M.black(), g, 0, 0.95, 0);
    const lab = new THREE.Mesh(geo('pl0.9x0.6', () => new THREE.PlaneGeometry(0.9, 0.6)), new THREE.MeshStandardMaterial({ map: labelTex([text], '#1b1d21', '#d8dbe0', 192, 128), roughness: 0.5 })); own.push(lab.material);
    lab.position.set(0, 0.95, flip ? -0.012 : 0.012); if (flip) lab.rotation.y = Math.PI; g.add(lab);
    if (flip) m.rotation.y = Math.PI;
    pins.forEach((q, i) => leg(g, V((i - 1) * 0.3, 0.45, 0), q[0], q[1], 0.04));
  }
  const pinXY = (p, n) => DL.parts[p.type].pins.filter(q => q.n === n).map(q => [q.x, q.y])[0];
  B.npn = (g, p) => to92(g, 'BC547', [pinXY(p, 'E'), pinXY(p, 'B'), pinXY(p, 'C')]);
  B.pnp = (g, p) => to92(g, 'BC557', [pinXY(p, 'E'), pinXY(p, 'B'), pinXY(p, 'C')]);
  B.tempsensor = (g, p) => to92(g, 'LM35', [[-1, 2], [0, 2], [1, 2]]);
  function to220(g, text, pins) {
    mesh(rbox(1.1, 0.95, 0.45, 0.04), M.black(), g, 0, 0.95, 0.1);
    const tab = mesh(box(1.1, 0.75, 0.06), M.tin(), g, 0, 1.8, -0.1);
    mesh(cyl(0.16, 0.16, 0.08, 16), M.dark(), g, 0, 1.85, -0.1).rotation.x = Math.PI / 2; tab.castShadow = true;
    const lab = new THREE.Mesh(geo('pl1.0x0.5', () => new THREE.PlaneGeometry(1.0, 0.5)), new THREE.MeshStandardMaterial({ map: labelTex([text], '#1b1d21', '#d8dbe0', 192, 96), roughness: 0.5 })); own.push(lab.material);
    lab.position.set(0, 0.95, 0.327); g.add(lab);
    pins.forEach((q, i) => leg(g, V((i - 1) * 0.36, 0.5, 0.1), q[0], q[1], 0.05));
  }
  B.nmos = (g, p) => to220(g, 'IRLZ44N', [pinXY(p, 'G'), pinXY(p, 'D'), pinXY(p, 'S')]);
  B.pmos = (g, p) => to220(g, 'IRF9540', [pinXY(p, 'G'), pinXY(p, 'D'), pinXY(p, 'S')]);
  B.reg7805 = (g) => to220(g, 'L7805', [[-2, 0], [0, 2], [2, 0]]);
  B.buzzer = (g, p, it) => {
    mesh(cyl(1.0, 1.0, 0.85, 36), plastic('#16171a', 0.5, 0.3), g, 0, 0.45, 0);
    const top = canvasTex(256, 256, (c, w) => { c.fillStyle = '#16171a'; c.fillRect(0, 0, w, w); c.strokeStyle = '#2b2d31'; c.lineWidth = 6; c.beginPath(); c.arc(128, 128, 110, 0, 7); c.stroke(); c.fillStyle = '#050505'; c.beginPath(); c.arc(128, 128, 20, 0, 7); c.fill(); c.fillStyle = '#c9cdd2'; c.font = '800 46px ' + FONT; c.textAlign = 'center'; c.fillText('+', 52, 80); }, 'buzz');
    topFace(g, 2.0, 2.0, 0.875, top, 0, 0, 0.4).material.alphaTest = 0;
    leg(g, V(-0.4, 0.05, 0), -2, 0); leg(g, V(0.4, 0.05, 0), 2, 0);
    const rings = [0, 1, 2].map(() => { const m = new THREE.MeshBasicMaterial({ color: '#7fd4c9', transparent: true, opacity: 0, depthWrite: false }); own.push(m); const r = new THREE.Mesh(geo('tor', () => new THREE.TorusGeometry(1, 0.025, 6, 48)), m); r.rotation.x = Math.PI / 2; r.position.y = 0.95; g.add(r); return r; });
    it.update = (st, t) => rings.forEach((r, i) => { const u = (t * 1.3 + i / 3) % 1; r.scale.setScalar(1 + u * 1.6); r.material.opacity = st.on ? (1 - u) * 0.6 : 0; });
  };
  B.motor = (g, p, it) => {
    const can = new THREE.Group(); can.position.set(0, 0.95, 0.35); g.add(can);
    mesh(cyl(0.85, 0.85, 1.9, 32), M.alu(), can).rotation.x = Math.PI / 2;
    mesh(cyl(0.86, 0.86, 0.35, 32), M.white(), can, 0, 0, 0.95).rotation.x = Math.PI / 2;
    mesh(cyl(0.25, 0.25, 0.14, 16), M.steel(), can, 0, 0, -1.0).rotation.x = Math.PI / 2;
    mesh(cyl(0.05, 0.05, 0.6, 8), M.steel(), can, 0, 0, -1.3).rotation.x = Math.PI / 2;
    for (const x of [-0.45, 0.45]) { mesh(box(0.16, 0.25, 0.04), M.copper(), can, x, 0.2, 1.15); leg(g, V(x, 1.15, 1.5), x < 0 ? -2 : 2, 0, 0.04, M.copper()); }
    const fan = new THREE.Group(); fan.position.set(0, 0, -1.55); can.add(fan);
    mesh(cyl(0.18, 0.18, 0.2, 16), plastic('#d8322b', 0.45, 0.3), fan).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) { const b = mesh(rbox(0.32, 0.8, 0.05, 0.02), plastic('#d8322b', 0.45, 0.3), fan); b.position.set(Math.sin(i * 2.094) * 0.45, Math.cos(i * 2.094) * 0.45, 0); b.rotation.z = -i * 2.094; b.rotation.y = 0.35; }
    it.update = st => { fan.rotation.z = -(st.ang || 0) * Math.PI / 180; };
  };
  B.relay = (g) => {
    mesh(rbox(3.3, 1.9, 2.4, 0.08), plastic('#2a62c9', 0.4, 0.4), g, 0, 0.98, 0);
    topFace(g, 3.1, 2.2, 1.935, labelTex(['SRD-05VDC', '10A 250VAC', 'SONGLE-like'], '#2a62c9', '#e8eefc', 320, 224), 0, 0);
    DL.parts.relay.pins.forEach(q => leg(g, V(q.x * 0.4, 0.05, q.y * 0.4), q.x, q.y));
  };
  B.servo = (g, p, it) => {
    mesh(rbox(2.6, 1.6, 1.25, 0.06), plastic('#2b5fc7', 0.4, 0.4), g, 0.6, 0.8, 0);
    mesh(rbox(3.6, 0.12, 1.25, 0.04), plastic('#2b5fc7', 0.4, 0.4), g, 0.6, 1.15, 0);
    topFace(g, 2.5, 1.15, 1.602, labelTex(['SG90', '9g servo'], '#2b5fc7', '#e8eefc', 256, 128), 0.6, 0);
    mesh(cyl(0.45, 0.45, 0.25, 24), plastic('#2b5fc7', 0.4, 0.4), g, 1.3, 1.73, 0);
    mesh(cyl(0.16, 0.16, 0.2, 16), M.white(), g, 1.3, 1.92, 0);
    const horn = new THREE.Group(); horn.position.set(1.3, 2.03, 0); g.add(horn);
    mesh(rbox(0.32, 0.1, 1.6, 0.05), M.white(), horn, 0, 0, -0.55); mesh(cyl(0.22, 0.22, 0.12, 16), M.white(), horn);
    ['#5a3a22', '#c9302c', '#f08a1c'].forEach((c, i) => tube([V(-0.7, 0.4, -0.12 + i * 0.12), V(-1.8, 0.35, -0.12 + i * 0.12), V(-3.2, 0.2, i - 1), V(-4, 0.05, i - 1)], 0.06, plastic(c, 0.4, 0.4), g));
    it.update = st => { horn.rotation.y = ((st.a === undefined ? 90 : st.a) - 90) * Math.PI / 180; };
  };
  B.sevenseg = (g, p, it) => {
    mesh(rbox(2.6, 0.7, 3.6, 0.05), plastic('#1b1c1f', 0.6, 0.1), g, 0, 0.35, 0);
    const c0 = DL.LED_COLORS[p.props.color] ? DL.LED_COLORS[p.props.color].rgb : [255, 40, 40], col = new THREE.Color(c0[0] / 255, c0[1] / 255, c0[2] / 255);
    const S = { a: [0, -1.2, 1, 0], b: [0.55, -0.6, 1, 1], c: [0.55, 0.6, 1, 1], d: [0, 1.2, 1, 0], e: [-0.55, 0.6, 1, 1], f: [-0.55, -0.6, 1, 1], g: [0, 0, 1, 0] }, segs = {};
    for (const k in S) { const s = S[k], m = new THREE.MeshStandardMaterial({ color: '#3a3332', emissive: col, emissiveIntensity: 0, roughness: 0.4 }); own.push(m); const o = mesh(box(s[3] ? 0.16 : 0.95, 0.03, s[3] ? 0.95 : 0.16), m, g, s[0] - 0.08 * s[1] / 1.2, 0.71, s[1]); segs[k] = m; o.castShadow = false; }
    const dm = new THREE.MeshStandardMaterial({ color: '#3a3332', emissive: col, emissiveIntensity: 0 }); own.push(dm); segs.dp = dm; mesh(cyl(0.1, 0.1, 0.03, 12), dm, g, 0.85, 0.71, 1.3);
    DL.parts.sevenseg.pins.forEach(q => leg(g, V(q.x * 0.4, 0.05, q.y > 0 ? 1.6 : -1.6), q.x, q.y, 0.04));
    it.update = st => { const L = st.lit || {}; for (const k in segs) segs[k].emissiveIntensity = (L[k] || 0) * 2.6; };
  };
  // toggle switch with a metal lever
  function toggle(g, it, axis, getOn, pinList) {
    mesh(rbox(1.5, 0.75, 1.0, 0.08), M.black(), g, 0, 0.42, 0);
    mesh(cyl(0.32, 0.32, 0.25, 20), M.tin(), g, 0, 0.92, 0); mesh(cyl(0.4, 0.4, 0.08, 6), M.steel(), g, 0, 0.85, 0);
    const lev = new THREE.Group(); lev.position.set(0, 1.0, 0); g.add(lev);
    mesh(cyl(0.07, 0.11, 0.95, 12), M.tin(), lev, 0, 0.47, 0); mesh(sph(0.11, 12), M.tin(), lev, 0, 0.95, 0);
    pinList.forEach(q => leg(g, V(Math.sign(q[0]) * 0.55, 0.08, q[1] * 0.3), q[0], q[1]));
    let cur = getOn() ? 1 : -1;
    it.update = () => { const tgt = getOn() ? 1 : -1; cur += (tgt - cur) * 0.35; if (axis === 'z') lev.rotation.z = -cur * 0.45; else lev.rotation.x = -cur * 0.45; };
  }
  B.switch = (g, p, it) => toggle(g, it, 'z', () => !!p.props.on, [[-2, 0], [2, 0]]);
  B.spdt = (g, p, it) => toggle(g, it, 'x', () => !!p.props.up, [[-2, 0], [2, -1], [2, 1]]);
  B.button = (g, p, it) => {
    mesh(box(1.3, 0.45, 1.3), M.dark(), g, 0, 0.27, 0); mesh(box(1.3, 0.05, 1.3), M.steel(), g, 0, 0.52, 0);
    const cap = mesh(cyl(0.42, 0.45, 0.4, 24), plastic('#c8302a', 0.4, 0.5), g, 0, 0.7, 0);
    leg(g, V(-0.6, 0.1, -0.5), -2, 0); leg(g, V(0.6, 0.1, -0.5), 2, 0); leg(g, V(-0.6, 0.1, 0.5), -0.7, 0.8); leg(g, V(0.6, 0.1, 0.5), 0.7, 0.8);
    it.update = st => { cap.position.y += ((st.pressed ? 0.6 : 0.72) - cap.position.y) * 0.5; };
  };
  B.pir = (g, p, it) => {
    mesh(rbox(2.6, 0.12, 2.6, 0.04), plastic('#1f6b3a', 0.6, 0.1), g, 0, 0.5, 0);
    const d = mesh(keep(new THREE.IcosahedronGeometry(0.95, 2)), mat('pir', () => new THREE.MeshPhysicalMaterial({ color: '#f4f4f0', roughness: 0.55, flatShading: true, transmission: 0, clearcoat: 0.3 })), g, 0, 0.56, 0); d.scale.y = 0.8;
    mesh(box(2.6, 0.5, 2.6), M.black(), g, 0, 0.24, 0).scale.set(0.4, 1, 0.4);
    const lm = new THREE.MeshStandardMaterial({ color: '#550000', emissive: new THREE.Color('#ff2a2a'), emissiveIntensity: 0 }); own.push(lm); mesh(box(0.2, 0.08, 0.12), lm, g, 1.0, 0.6, -1.0);
    [-1, 0, 1].forEach(x => leg(g, V(x * 0.3, 0.45, 1.1), x, 2));
    it.update = () => { lm.emissiveIntensity = p.props.motion ? 3 : 0; };
  };
  /* chips: a DIP package on a small breakout board with a header pin at every connection */
  const CHIP = { opamp: 'LM358', comparator: 'LM393', timer555: 'NE555', and: '74HC08', or: '74HC32', not: '74HC04', nand: '74HC00', nor: '74HC02', xor: '74HC86', xnor: '74HC266', dff: '74HC74', counter: '74HC161', decoder: 'CD4511' };
  function breakout(g, p, it) {
    const d = DL.parts[p.type], w = Math.max(d.w, 2 * Math.max(...d.pins.map(q => Math.abs(q.x))) + 0.9) + 0.2, h = Math.max(d.h, 2 * Math.max(...d.pins.map(q => Math.abs(q.y))) + 0.9) + 0.2, nP = p.type === 'counter' || p.type === 'decoder' ? 8 : ['opamp', 'comparator', 'timer555'].includes(p.type) ? 4 : 7;
    const silk = canvasTex(Math.round(w * 64), Math.round(h * 64), (c, W, H) => {
      c.fillStyle = '#1d5c8f'; c.fillRect(0, 0, W, H); c.strokeStyle = '#4b8ed0'; c.lineWidth = 5;
      const cx = W / 2, cy = H / 2;
      d.pins.forEach(q => { const x = cx + q.x * 64, y = cy + q.y * 64; c.beginPath(); c.moveTo(x, y); c.lineTo(Math.abs(q.x) > Math.abs(q.y) * 1.2 ? cx + Math.sign(q.x) * 30 : x * 0.5 + cx * 0.5, Math.abs(q.x) > Math.abs(q.y) * 1.2 ? y * 0.6 + cy * 0.4 : cy + Math.sign(q.y) * 30); c.stroke(); });
      c.fillStyle = '#f4f6f8'; c.font = '700 22px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      d.pins.forEach(q => { const x = cx + q.x * 64, y = cy + q.y * 64, inx = Math.abs(q.x) * 1.2 >= Math.abs(q.y); c.fillText(q.n, inx ? x - Math.sign(q.x) * 44 : x, inx ? y : y - Math.sign(q.y) * 34); });
    }, 'silk|' + p.type);
    mesh(rbox(w, 0.12, h, 0.05), plastic('#1d5c8f', 0.6, 0.15), g, 0, 0.56, 0);
    topFace(g, w - 0.04, h - 0.04, 0.621, silk, 0, 0, 0.6);
    for (const [x, z] of [[-w / 2 + 0.3, -h / 2 + 0.3], [w / 2 - 0.3, -h / 2 + 0.3], [-w / 2 + 0.3, h / 2 - 0.3], [w / 2 - 0.3, h / 2 - 0.3]]) mesh(cyl(0.12, 0.12, 0.5, 8), M.alu(), g, x, 0.25, z);
    // chip
    const len = Math.min(w - 2.2, nP * 0.42 + 0.3), wid = Math.min(h - 1.6, 1.3);
    mesh(rbox(len, 0.38, wid, 0.05), plastic('#17181b', 0.55, 0.1), g, 0, 0.82, 0);
    topFace(g, len - 0.1, wid - 0.1, 1.012, labelTex([CHIP[p.type] || '', ''], '#17181b', '#c9cdd3', 320, 128), 0, 0, 0.6);
    mesh(cyl(0.07, 0.07, 0.02, 10), M.dark(), g, -len / 2 + 0.22, 1.012, wid / 2 - 0.22);
    for (let i = 0; i < nP; i++) for (const s of [-1, 1]) { const x = -len / 2 + 0.25 + i * (len - 0.5) / Math.max(1, nP - 1); mesh(box(0.1, 0.32, 0.06), M.tin(), g, x, 0.74, s * (wid / 2 + 0.06)); }
    // header pins
    it.sock = d.pins.map(q => { mesh(box(0.3, 0.3, 0.3), M.black(), g, q.x, 0.77, q.y); mesh(box(0.08, 0.9, 0.08), M.gold(), g, q.x, 0.9, q.y); return 1.35; });
  }
  for (const k in CHIP) B[k] = breakout;
  B.mcu = (g, p, it) => {
    const lb = localBox(p);
    mesh(rbox(lb.w + 0.4, 0.14, lb.h + 0.6, 0.08), plastic('#0d7c78', 0.6, 0.2), g, lb.cx, 0.57, lb.cy);
    liveFace(it, g, { w: lb.w + 0.3, h: lb.h + 0.5, cx: lb.cx, cy: lb.cy }, 0.642, 0.55);
    for (const [x, z] of [[-7.6, -4.6], [7.6, -4.6], [-7.6, 4.6], [7.6, 4.6]]) mesh(cyl(0.15, 0.15, 0.5, 8), M.alu(), g, x, 0.25, z);
    // female headers along both rows
    for (const s of [-1, 1]) { const xs = DL.parts.mcu.pins.filter(q => q.y === s * 5).map(q => q.x); const x0 = Math.min(...xs) - 0.5, x1 = Math.max(...xs) + 0.5; mesh(box(x1 - x0, 0.85, 0.85), M.black(), g, (x0 + x1) / 2, 1.07, s * 5); for (const x of xs) mesh(box(0.3, 0.02, 0.3), plastic('#050506', 0.9, 0), g, x, 1.5, s * 5); }
    mesh(rbox(1.8, 1.1, 1.6, 0.04), M.alu(), g, -7.4, 1.2, -2.5);
    mesh(rbox(1.5, 1.1, 1.2, 0.04), M.black(), g, -7.6, 1.2, 2.6);
    mesh(rbox(5.0, 0.5, 1.2, 0.04), plastic('#17181b', 0.55, 0.1), g, 2.2, 0.95, 0.2);
    topFace(g, 4.8, 1.0, 1.205, labelTex(['DIY-UNO', 'ATmega328P'], '#17181b', '#c9cdd3', 512, 112), 2.2, 0.2, 0.6);
    mesh(rbox(0.8, 0.3, 0.8, 0.05), M.steel(), g, -6.0, 0.8, -3.6); mesh(cyl(0.22, 0.22, 0.15, 12), plastic('#c8302a', 0.4, 0.4), g, -6.0, 1.0, -3.6);
    const l13 = new THREE.MeshStandardMaterial({ color: '#5a4a10', emissive: new THREE.Color('#ffd23a'), emissiveIntensity: 0 }); own.push(l13); mesh(box(0.3, 0.12, 0.18), l13, g, -6.0, 0.7, -3.9);
    const pw = new THREE.MeshStandardMaterial({ color: '#104a20', emissive: new THREE.Color('#3cff74'), emissiveIntensity: 0 }); own.push(pw); mesh(box(0.3, 0.12, 0.18), pw, g, -1.8, 0.7, 2.95);
    it.sock = DL.parts.mcu.pins.map(() => 1.5);
    it.update = st => { pw.emissiveIntensity = v.running ? 2.5 : 0; const q = st.pins && st.pins[13]; l13.emissiveIntensity = q && q.mode !== 'in' && q.val > 0 ? (q.val <= 1 ? 3 : q.val / 255 * 3) : 0; };
  };
  B.note = (g, p, it) => {
    const lb = localBox(p);
    mesh(box(lb.w, 0.04, lb.h), plastic('#f7e889', 0.8, 0), g, lb.cx, 0.02, lb.cy);
    liveFace(it, g, lb, 0.042, 0.8);
  };
  B.node = (g) => { const s = mesh(sph(0.2, 14), M.tin(), g, 0, 0.08, 0); s.scale.y = 0.6; };
  B.fallback = (g, p, it) => { const lb = localBox(p); mesh(rbox(lb.w - 0.4, 0.6, lb.h - 0.4, 0.1), plastic('#4a5260', 0.5, 0.2), g, lb.cx, 0.3, lb.cy); liveFace(it, g, { w: lb.w - 0.5, h: lb.h - 0.5, cx: lb.cx, cy: lb.cy }, 0.603); };

  /* ---------- mat, cables, build ---------- */
  let group = null, items = [], sig = '', idSig = '', bounds = null, holders = [];
  const dark = () => !!(v.col && v.col.dark);
  function matTex(d) {
    return canvasTex(512, 512, (c, w) => {
      c.fillStyle = d ? '#14211b' : '#2c624a'; c.fillRect(0, 0, w, w);
      c.strokeStyle = d ? 'rgba(160,220,190,.10)' : 'rgba(220,255,235,.17)'; c.lineWidth = 2;
      for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(i * 64, 0); c.lineTo(i * 64, w); c.stroke(); c.beginPath(); c.moveTo(0, i * 64); c.lineTo(w, i * 64); c.stroke(); }
      c.strokeStyle = d ? 'rgba(160,220,190,.04)' : 'rgba(220,255,235,.06)'; c.lineWidth = 1;
      for (let i = 0; i < 64; i++) { c.beginPath(); c.moveTo(i * 8, 0); c.lineTo(i * 8, w); c.stroke(); c.beginPath(); c.moveTo(0, i * 8); c.lineTo(w, i * 8); c.stroke(); }
    }, 'mat|' + d);
  }
  function calcBounds() {
    if (!v.c.parts.length) return [-10, -8, 10, 8];
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const p of v.c.parts) { const q = DL.partBox(p); b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); }
    return b.map(x => x / U);
  }
  const R = 0.12;
  function buildCables(solids, sockAt) {
    const laid = new Map(), cell = (x, z) => Math.floor(x) + ',' + Math.floor(z);
    for (const wire of v.c.wires) {
      const geoW = v.wireGeo(wire); if (!geoW) continue;
      const P0 = []; for (let i = 0; i < geoW.pts.length; i += 2) P0.push(V(geoW.pts[i] / U, 0, geoW.pts[i + 1] / U));
      if (P0.length < 2) continue;
      const flat = new THREE.CatmullRomCurve3(P0, false, 'centripetal'), L = flat.getLength(); if (L < 0.05) continue;
      const col = DL.WIRE_COLORS[wire.color] || '#2f6fe0';
      const m = plastic(col, 0.36, 0.6);
      const ka = wire.a.p + ':' + wire.a.i, kb = wire.b.p + ':' + wire.b.i, y0 = sockAt.get(ka) || 0, y1 = sockAt.get(kb) || 0;
      const n = Math.max(6, Math.ceil(L / 0.15)), pts = [], need = [];
      let bx0 = 1e9, bz0 = 1e9, bx1 = -1e9, bz1 = -1e9; for (const q of P0) { bx0 = Math.min(bx0, q.x); bx1 = Math.max(bx1, q.x); bz0 = Math.min(bz0, q.z); bz1 = Math.max(bz1, q.z); }
      const near = solids.filter(b => b[0] < bx1 + 1 && b[2] > bx0 - 1 && b[1] < bz1 + 1 && b[3] > bz0 - 1);
      for (let i = 0; i <= n; i++) {
        const u = i / n, q = flat.getPointAt(u), sd = u * L, fromEnd = Math.min(sd, L - sd);
        let h = R + 0.01;
        if (fromEnd > 0.45) {
          for (const b of near) if (!((b[5] === wire.a.p && sd < 1.6) || (b[5] === wire.b.p && L - sd < 1.6)) && q.x > b[0] - R && q.x < b[2] + R && q.z > b[1] - R && q.z < b[3] + R) h = Math.max(h, b[4] + R + 0.03);
          for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const l = laid.get((Math.floor(q.x) + dx) + ',' + (Math.floor(q.z) + dz)); if (l) for (const o of l) { const ex = o[0] - q.x, ez = o[1] - q.z; if (ex * ex + ez * ez < (2 * R + 0.04) ** 2) h = Math.max(h, o[2] + 2 * R + 0.02); } }
        }
        pts.push(q); need.push(h);
      }
      // the plug at each end: cable rises out of it, then sags to the mat with a gentle slope
      const plugTop = y => y + 0.62, hh = need.slice(); hh[0] = plugTop(y0) + 0.15; hh[n] = plugTop(y1) + 0.15;
      const ds = L / n, SL = 0.9;
      for (let i = 1; i <= n; i++) hh[i] = Math.max(hh[i], hh[i - 1] - SL * ds);
      for (let i = n - 1; i >= 0; i--) hh[i] = Math.max(hh[i], hh[i + 1] - SL * ds);
      // short jumpers keep a soft arch instead of dipping to the mat and back
      const k = Math.min(1, L / 5);
      for (let i = 1; i < n; i++) { const u = i / n; hh[i] = Math.max(hh[i], (hh[0] * (1 - u) + hh[n] * u) * (1 - k * 4 * u * (1 - u)) + (1 - k) * 0.4 * Math.min(L, 2) * 4 * u * (1 - u)); }
      for (let pass = 0; pass < 3; pass++) for (let i = 1; i < n; i++) hh[i] = Math.max(need[i], (hh[i - 1] + 2 * hh[i] + hh[i + 1]) / 4);
      const out = [V(pts[0].x, plugTop(y0) - 0.05, pts[0].z), V(pts[0].x, plugTop(y0) + 0.12, pts[0].z)];
      for (let i = 1; i < n; i++) { const sd = i / n * L; if (sd < 0.35 || L - sd < 0.35) continue; out.push(V(pts[i].x, hh[i], pts[i].z)); }
      out.push(V(pts[n].x, plugTop(y1) + 0.12, pts[n].z), V(pts[n].x, plugTop(y1) - 0.05, pts[n].z));
      const curve = new THREE.CatmullRomCurve3(out, false, 'catmullrom', 0.35);
      mesh(keep(new THREE.TubeGeometry(curve, Math.min(500, Math.ceil(curve.getLength() * [5, 7, 9][TIER]) + 12), R, RAD, false)), m, group);
      for (let i = 0; i <= n; i++) { const k = cell(pts[i].x, pts[i].z); let l = laid.get(k); if (!l) laid.set(k, l = []); l.push([pts[i].x, pts[i].z, hh[i]]); }
      // Dupont-style plug housings with a metal pin into the socket / leg
      const housing = mat('house|' + col, () => phys({ color: new THREE.Color(col).multiplyScalar(0.55).lerp(new THREE.Color('#111'), 0.4), roughness: 0.5, clearcoat: 0.2 }));
      [[pts[0], y0], [pts[n], y1]].forEach(([q, y]) => {
        mesh(rbox(0.3, 0.5, 0.3, 0.03), housing, group, q.x, y + 0.33, q.z);
        mesh(cyl(0.04, 0.04, 0.2, 8), M.tin(), group, q.x, y + 0.05, q.z).castShadow = false;
        mesh(cyl(R * 1.05, 0.13, 0.12, RAD), m, group, q.x, y + 0.62, q.z);
      });
    }
  }
  function build() {
    if (group) scene.remove(group);
    for (const o of own) if (o && o.dispose) o.dispose();
    own.length = 0; items = []; holders = [];
    group = new THREE.Group(); scene.add(group);
    const Bd = bounds = calcBounds(), d = dark();
    const cx = (Bd[0] + Bd[2]) / 2, cz = (Bd[1] + Bd[3]) / 2, w = Bd[2] - Bd[0] + 16, dd = Bd[3] - Bd[1] + 16;
    const mt = matTex(d).clone(); mt.wrapS = mt.wrapT = THREE.RepeatWrapping; mt.repeat.set(w / 8, dd / 8); mt.offset.set((cx - w / 2) / 8, (cz - dd / 2) / 8); mt.needsUpdate = true; own.push(mt);
    const matM = new THREE.MeshStandardMaterial({ map: mt, roughness: 0.92 }); own.push(matM);
    const mat0 = mesh(rbox(w, 0.3, dd, 0.12), matM, group, cx, -0.15, cz); mat0.castShadow = false;
    const sockAt = new Map(), solids = [];
    for (const p of v.c.parts) {
      const D = DL.parts[p.type]; if (!D) continue;
      const holder = new THREE.Group(); holder.position.set(p.x / U, 0, p.y / U); holder.rotation.y = -(p.rot || 0) * Math.PI / 2;
      const it = { p, faces: [], update: null, glow: null, sock: null, holder };
      try { (B[p.type] || B.fallback)(holder, p, it); } catch (e) { if (window.console) console.warn('3D', p.type, e); }
      holder.userData.part = p; group.add(holder); holders.push(holder); items.push(it);
      if (it.sock) it.sock.forEach((y, i) => sockAt.set(p.id + ':' + i, y));
      if (p.type !== 'node' && p.type !== 'note') {
        holder.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(holder);
        solids.push([bb.min.x + 0.15, bb.min.z + 0.15, bb.max.x - 0.15, bb.max.z - 0.15, bb.max.y, p.id]);
      }
      if (p.name) { const s = nameSprite(p.name); const bb = new THREE.Box3().setFromObject(holder); s.position.set((bb.min.x + bb.max.x) / 2, bb.max.y + 0.9, (bb.min.z + bb.max.z) / 2); group.add(s); }
    }
    buildCables(solids, sockAt);
    renderer.shadowMap.needsUpdate = true;
    sig = signature();
  }
  function nameSprite(text) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), fs = 44;
    g.font = '700 ' + fs + 'px ' + FONT; const tw = Math.ceil(g.measureText(text).width) + 40; cv.width = tw; cv.height = fs + 26;
    g.font = '700 ' + fs + 'px ' + FONT;
    g.fillStyle = dark() ? 'rgba(19,26,36,.92)' : 'rgba(255,255,255,.95)'; g.strokeStyle = '#0e9f8f'; g.lineWidth = 4;
    const r = cv.height / 2; g.beginPath(); g.moveTo(r, 2); g.lineTo(tw - r, 2); g.arc(tw - r, r, r - 2, -Math.PI / 2, Math.PI / 2); g.lineTo(r, cv.height - 2); g.arc(r, r, r - 2, Math.PI / 2, Math.PI * 1.5); g.fill(); g.stroke();
    g.fillStyle = dark() ? '#e8edf4' : '#17202c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, tw / 2, r + 1);
    const t = keep(new THREE.CanvasTexture(cv)); t.colorSpace = THREE.SRGBColorSpace;
    const m = keep(new THREE.SpriteMaterial({ map: t, depthTest: false })), s = new THREE.Sprite(m);
    s.scale.set(tw / cv.height * 0.8, 0.8, 1); s.renderOrder = 10; return s;
  }
  function signature() {
    return v.c.parts.map(p => { let pr = ''; for (const k in p.props) if (!LIVE_KEYS[k]) pr += k + '=' + p.props[k] + ';'; return p.id + ':' + p.type + ':' + p.x + ',' + p.y + ',' + (p.rot || 0) + ':' + (p.name || '') + ':' + pr; }).join('|') + '#' +
      v.c.wires.map(w => w.id + w.a.p + w.a.i + w.b.p + w.b.i + w.color + (w.via ? JSON.stringify(w.via) : '')).join('|') + '#' + dark();
  }
  const ids = () => v.c.parts.map(p => p.id + p.type).join();
  function frameView() {
    const Bd = bounds || calcBounds();
    const cx = (Bd[0] + Bd[2]) / 2, cz = (Bd[1] + Bd[3]) / 2, size = Math.max(Bd[2] - Bd[0], Bd[3] - Bd[1], 10);
    const r = host.getBoundingClientRect(), asp = r.width && r.height ? r.width / r.height : 1.6, k = asp < 1.4 ? 1.4 / asp : 1;
    controls.target.set(cx, 0.4, cz);
    camera.position.set(cx + size * 0.1, size * 0.85 * k, cz + size * 1.0 * k);
    sun.position.set(cx - size * 0.5, size * 1.5, cz + size * 0.35); sun.target.position.set(cx, 0, cz);
    const s = sun.shadow.camera, e = size * 0.9 + 6; s.left = -e; s.right = e; s.top = e; s.bottom = -e; s.near = 0.5; s.far = size * 5 + 20; s.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    controls.update();
  }
  function background() { scene.background = new THREE.Color(v.col ? v.col.bg : '#f3f5f8'); hemi.intensity = dark() ? 0.3 : 0.4; renderer.toneMappingExposure = dark() ? 0.9 : 1.0; }
  function resize() {
    const r = host.getBoundingClientRect(); if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false); renderer.domElement.style.width = r.width + 'px'; renderer.domElement.style.height = r.height + 'px';
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  }
  resize(); background(); build(); idSig = ids(); frameView();

  /* ---------- tapping switches and buttons ---------- */
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let downAt = null, held = null;
  function pick(e) {
    const r = renderer.domElement.getBoundingClientRect();
    v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(v2, camera);
    for (const hit of ray.intersectObjects(holders, true)) { let o = hit.object; while (o && !o.userData.part) o = o.parent; if (o) return o.userData.part; }
    return null;
  }
  function release() { if (!held) return; const st = v.sim.st[held.id]; if (st) { st.pressed = false; v.rebuild(true); } held = null; controls.enabled = true; }
  renderer.domElement.addEventListener('pointerdown', e => {
    downAt = [e.clientX, e.clientY]; if (DL.sound) DL.sound.unlock();
    const p = pick(e), D = p && DL.parts[p.type];
    if (D && D.interact === 'press' && v.running) { const st = v.sim.st[p.id]; if (st) { st.pressed = true; v.rebuild(true); held = p; controls.enabled = false; } }
  });
  renderer.domElement.addEventListener('pointerup', e => {
    if (held) { release(); return; }
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
    const p = pick(e), D = p && DL.parts[p.type];
    if (D && D.interact === 'toggle' && v.running) { const k = D.toggleKey || 'on'; v.setProp(p, k, !p.props[k]); v.emit('select'); }
  });
  renderer.domElement.addEventListener('pointercancel', release);
  renderer.domElement.addEventListener('pointerleave', release);

  /* ---------- loop ---------- */
  let raf = 0, lastFace = 0, lastShadow = 0, alive = true;
  const ro = new ResizeObserver(resize); ro.observe(host);
  const _wp = new THREE.Vector3();
  function loop(now) {
    if (!alive) return;
    if (!host.isConnected) { api.destroy(); return; }
    raf = requestAnimationFrame(loop);
    if (!host.offsetParent) return;
    if (signature() !== sig) { build(); const n = ids(); if (n !== idSig) { idSig = n; frameView(); } }
    const live = v.running && v.sim.parts && v.sim.parts.length, t = now / 1000;
    for (const it of items) if (it.update) { try { it.update(live ? v.sim.st[it.p.id] || {} : {}, t); } catch (e) { it.update = null; } }
    if (now - lastFace > 200) { lastFace = now; for (const it of items) for (const f of it.faces) { face2d(it.p, f.lb, f.t.image); f.t.needsUpdate = true; } }
    if (now - lastShadow > 250) { lastShadow = now; renderer.shadowMap.needsUpdate = true; }
    // the brightest lights get real point lights
    const glowing = items.filter(it => it.glow && it.glow.k > 0.05).sort((a, b) => b.glow.k - a.glow.k);
    pool.forEach((l, i) => { const it = glowing[i]; if (!it) { l.intensity = 0; return; } it.holder.localToWorld(_wp.set(0, it.glow.y, 0)); l.position.copy(_wp); l.color.copy(it.glow.c); l.intensity = it.glow.k * (it.glow.big ? 9 : 5); });
    controls.update();
    renderer.render(scene, camera);
  }
  const api = {
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); if (group) scene.remove(group); for (const o of own) if (o.dispose) o.dispose(); for (const g of gC.values()) g.dispose(); for (const m of mC.values()) m.dispose(); for (const t of tC.values()) t.dispose(); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove(); },
    refit: frameView,
    theme() { background(); sig = ''; },
    screenOf(id) { const p = v.byId(id); if (!p) return null; const q = V(p.x / U, 0.6, p.y / U).project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height]; }
  };
  raf = requestAnimationFrame(loop);
  return api;
}
