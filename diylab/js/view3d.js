/* DIYLab — 3D view of a circuit. Loaded only when someone presses the 3D button.
 * Every part is drawn with its realistic picture on a raised card that casts a shadow, wires are tubes,
 * LEDs and bulbs light up the board. Drag to orbit, pinch or wheel to zoom, tap switches and buttons to use them.
 * It follows the 2D view it belongs to: same circuit, same simulation.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';

const DL = window.DL;
const U = DL.U;          // world pixels per grid unit; the 3D scene works in grid units
const K = 2;             // texture pixels per world pixel
const HEIGHT = { battery: 0.9, cell: 0.6, coincell: 0.25, psu: 0.9, acsrc: 0.8, siggen: 0.8, solar: 0.15, mcu: 0.3, timer555: 0.35, opamp: 0.35, comparator: 0.35, dff: 0.35, counter: 0.35, decoder: 0.35, reg7805: 0.5, relay: 0.7, motor: 0.9, servo: 0.8, bulb: 0.9, led: 0.6, rgbled: 0.6, buzzer: 0.6, resistor: 0.3, pot: 0.5, cap: 0.4, ecap: 0.7, inductor: 0.45, sevenseg: 0.4, voltmeter: 0.6, ammeter: 0.6, scope: 0.6, note: 0.03, ground: 0.05, rail: 0.05 };

export function create(host, v) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.style.display = 'block';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.47; controls.screenSpacePanning = true;
  controls.minDistance = 3; controls.maxDistance = 600;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8070, 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.7);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.radius = 3;
  scene.add(sun); scene.add(sun.target);

  let group = null, items = [], sig = '', idSig = '', bounds = null;
  const dark = () => !!(v.col && v.col.dark);
  function disposeAll() {
    if (!group) return;
    group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) for (const m of [].concat(o.material)) { if (m.map) m.map.dispose(); m.dispose(); }
    });
    scene.remove(group); group = null; items = [];
  }
  // the part's size and centre in its own (unrotated) frame, in world pixels
  function localBox(p) {
    const b = DL.partBox(p), r = ((p.rot || 0) % 4 + 4) % 4;
    const bw = b[2] - b[0], bh = b[3] - b[1], wx = (b[0] + b[2]) / 2 - p.x, wy = (b[1] + b[3]) / 2 - p.y;
    const c = [[wx, wy], [wy, -wx], [-wx, -wy], [-wy, wx]][r]; // rotate the world offset back by -rot
    return r % 2 ? { w: bh, h: bw, cx: c[0], cy: c[1] } : { w: bw, h: bh, cx: c[0], cy: c[1] };
  }
  function partCanvas(p, lb, cv) {
    const pad = U * 0.9, W = Math.ceil((lb.w + 2 * pad) * K), H = Math.ceil((lb.h + 2 * pad) * K);
    cv = cv || document.createElement('canvas');
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'); g.direction = 'ltr';
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(K, 0, 0, K, W / 2 - lb.cx * K, H / 2 - lb.cy * K);
    const col = v.col, live = v.running && v.sim.parts && v.sim.parts.length;
    const o = { schem: false, ink: col.ink, paper: col.paper, faint: col.faint, dark: col.dark, mono: false, t: v.sim.t || 0, rot: p.rot || 0 };
    try { DL.drawPart(g, p, live ? v.sim.st[p.id] : null, o); } catch (e) { /* a part that fails to draw stays blank */ }
    return { cv, w: W / K / U, h: H / K / U };
  }
  function nameSprite(text) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), fs = 44;
    g.font = '700 ' + fs + 'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
    const tw = Math.ceil(g.measureText(text).width) + 40; cv.width = tw; cv.height = fs + 26;
    g.font = '700 ' + fs + 'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
    g.fillStyle = dark() ? 'rgba(19,26,36,.92)' : 'rgba(255,255,255,.95)'; g.strokeStyle = '#0e9f8f'; g.lineWidth = 4;
    const r = cv.height / 2; g.beginPath(); g.moveTo(r, 2); g.lineTo(tw - r, 2); g.arc(tw - r, r, r - 2, -Math.PI / 2, Math.PI / 2); g.lineTo(r, cv.height - 2); g.arc(r, r, r - 2, Math.PI / 2, Math.PI * 1.5); g.fill(); g.stroke();
    g.fillStyle = dark() ? '#e8edf4' : '#17202c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, tw / 2, r + 1);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    s.scale.set(tw / cv.height * 0.9, 0.9, 1); s.renderOrder = 10;
    return s;
  }
  function calcBounds() {
    if (!v.c.parts.length) return [-10, -8, 10, 8];
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const p of v.c.parts) { const q = DL.partBox(p); b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); }
    return b.map(x => x / U);
  }
  function build() {
    disposeAll();
    group = new THREE.Group(); scene.add(group);
    const B = bounds = calcBounds(), d = dark();
    const cx = (B[0] + B[2]) / 2, cz = (B[1] + B[3]) / 2, w = B[2] - B[0] + 14, dd = B[3] - B[1] + 14;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, dd), new THREE.MeshStandardMaterial({ color: new THREE.Color(d ? '#18212d' : '#e9edf2'), roughness: 0.9 }));
    base.position.set(cx, -0.3, cz); base.receiveShadow = true; group.add(base);
    const grid = new THREE.GridHelper(Math.max(w, dd), Math.round(Math.max(w, dd)), d ? 0x2f3c4d : 0xc9d2de, d ? 0x232e3c : 0xdfe5ec);
    grid.position.set(cx, 0.005, cz); grid.material.transparent = true; grid.material.opacity = 0.7; group.add(grid);
    // wires as tubes that follow the 2D route
    for (const wire of v.c.wires) {
      const geo = v.wireGeo(wire); if (!geo) continue;
      const pts = [], P = geo.pts;
      for (let i = 0; i < P.length; i += 2) pts.push(new THREE.Vector3(P[i] / U, 0.14, P[i + 1] / U));
      if (pts.length < 2) continue;
      const path = new THREE.CurvePath();
      for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[i - 1]) > 1e-4) path.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
      if (!path.curves.length) continue;
      const col = DL.WIRE_COLORS[wire.color] || '#2f6fe0';
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(col), roughness: 0.45 });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(path, Math.min(200, path.curves.length * 2), 0.11, 8, false), mat);
      tube.castShadow = true; group.add(tube);
      for (const q of [pts[0], pts[pts.length - 1]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat); s.position.copy(q); group.add(s); }
    }
    // parts
    const legMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c8, metalness: 0.7, roughness: 0.3 });
    for (const p of v.c.parts) {
      const D = DL.parts[p.type]; if (!D) continue;
      if (p.type === 'node') { const s = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), legMat); s.position.set(p.x / U, 0.14, p.y / U); group.add(s); continue; }
      const lb = localBox(p), pc = partCanvas(p, lb);
      const tex = new THREE.CanvasTexture(pc.cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const h = HEIGHT[p.type] !== undefined ? HEIGHT[p.type] : 0.45;
      const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.5, roughness: 0.55, side: THREE.DoubleSide });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(pc.w, pc.h), mat);
      plane.castShadow = h > 0.1; plane.receiveShadow = h <= 0.1;
      const holder = new THREE.Group();
      holder.position.set(p.x / U, h, p.y / U);
      holder.rotation.y = -(p.rot || 0) * Math.PI / 2;
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(lb.cx / U, 0, lb.cy / U);
      holder.add(plane);
      if (h > 0.1) for (const pin of D.pins) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 6), legMat);
        leg.position.set(pin.x, -h / 2, pin.y); holder.add(leg);
      }
      let glow = null;
      if (p.type === 'led' || p.type === 'bulb' || p.type === 'rgbled') {
        const rgb = p.type === 'led' ? (DL.LED_COLORS[p.props.color] || DL.LED_COLORS.red).rgb : [255, 210, 122];
        const c = new THREE.Color(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
        glow = new THREE.PointLight(c, 0, 9, 1.6); glow.position.set(0, 0.9, 0); holder.add(glow);
        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false }));
        halo.position.set(0, 0.2, 0); holder.add(halo); glow.userData.halo = halo;
      }
      group.add(holder);
      if (p.name) { const s = nameSprite(p.name); s.position.set(p.x / U, h + 1.6, p.y / U - Math.max(lb.w, lb.h) / U / 2); group.add(s); }
      plane.userData.part = p;
      items.push({ p, tex, lb, glow, plane });
    }
    sig = signature();
  }
  function signature() {
    return v.c.parts.map(p => p.id + ':' + p.type + ':' + p.x + ',' + p.y + ',' + (p.rot || 0) + ':' + (p.name || '') + ':' + (p.type === 'note' ? p.props.text : '')).join('|') + '#' +
      v.c.wires.map(w => w.id + w.a.p + w.a.i + w.b.p + w.b.i + w.color + (w.via ? JSON.stringify(w.via) : '')).join('|') + '#' + dark();
  }
  function ids() { return v.c.parts.map(p => p.id + p.type).join(); }
  function frameView() {
    const B = bounds || calcBounds();
    const cx = (B[0] + B[2]) / 2, cz = (B[1] + B[3]) / 2, size = Math.max(B[2] - B[0], B[3] - B[1], 12);
    const r = host.getBoundingClientRect(), asp = r.width && r.height ? r.width / r.height : 1.6, k = asp < 1.4 ? 1.4 / asp : 1;
    controls.target.set(cx, 0, cz);
    camera.position.set(cx + size * 0.12, size * 1.05 * k, cz + size * 1.1 * k);
    sun.position.set(cx - size * 0.6, size * 1.4, cz + size * 0.5); sun.target.position.set(cx, 0, cz);
    const s = sun.shadow.camera; s.left = -size; s.right = size; s.top = size; s.bottom = -size; s.near = 0.5; s.far = size * 5; s.updateProjectionMatrix();
    controls.update();
  }
  function background() { scene.background = new THREE.Color(v.col ? v.col.bg : '#f3f5f8'); hemi.intensity = dark() ? 1.1 : 1.5; }
  function resize() {
    const r = host.getBoundingClientRect(); if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    renderer.domElement.style.width = r.width + 'px'; renderer.domElement.style.height = r.height + 'px';
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  }
  resize(); background(); build(); idSig = ids(); frameView();

  // tap a switch or press a button in 3D
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let downAt = null, held = null;
  function pick(e) {
    const r = renderer.domElement.getBoundingClientRect();
    v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(v2, camera);
    const hit = ray.intersectObjects(items.map(i => i.plane), false)[0];
    return hit && hit.object.userData.part;
  }
  function release() { if (!held) return; const st = v.sim.st[held.id]; if (st) { st.pressed = false; v.rebuild(true); } held = null; controls.enabled = true; }
  renderer.domElement.addEventListener('pointerdown', e => {
    downAt = [e.clientX, e.clientY];
    if (DL.sound) DL.sound.unlock();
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

  let raf = 0, last = 0, alive = true;
  const ro = new ResizeObserver(resize); ro.observe(host);
  function loop(now) {
    if (!alive) return;
    if (!host.isConnected) { api.destroy(); return; } // its page was removed
    raf = requestAnimationFrame(loop);
    if (!host.offsetParent) return; // page not shown: do nothing
    if (signature() !== sig) { build(); const n = ids(); if (n !== idSig) { idSig = n; frameView(); } }
    // redraw part pictures a few times a second so switches, meters and displays follow the simulation
    if (now - last > 200 && items.length <= 120) { last = now; for (const it of items) { partCanvas(it.p, it.lb, it.tex.image); it.tex.needsUpdate = true; } }
    const live = v.running && v.sim.parts && v.sim.parts.length;
    for (const it of items) if (it.glow) {
      const st = live ? v.sim.st[it.p.id] || {} : {};
      const k = st.burnt ? 0 : Math.min(1.4, it.p.type === 'bulb' ? st.glow || 0 : st.bright || 0);
      it.glow.intensity = k * 7; it.glow.userData.halo.material.opacity = k * 0.32;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  const api = {
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); disposeAll(); renderer.dispose(); renderer.domElement.remove(); },
    refit: frameView,
    // screen position of a part (used by tests)
    screenOf(id) { const p = v.byId(id); if (!p) return null; const q = new THREE.Vector3(p.x / U, HEIGHT[p.type] || 0.45, p.y / U).project(camera), r = renderer.domElement.getBoundingClientRect(); return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height]; },
    theme() { background(); sig = ''; }
  };
  raf = requestAnimationFrame(loop);
  return api;
}
