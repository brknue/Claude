/* Spark Lab — 3D view of a board. Loaded only when someone presses the 3D button.
 * Each part is drawn with its "real" picture on a raised card that casts a shadow; LEDs and bulbs glow; wires are tubes.
 * Drag to orbit, pinch or wheel to zoom, tap a switch or button to use it.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';

const SL = window.SL;
const PPU = 40; // texture pixels per grid unit
const HEIGHT = { breadboard: 0.05, resistor: 0.35, led: 0.6, battery9: 0.9, batpack: 0.7, cell: 0.6, timer555: 0.35, opamp: 0.35, comparator: 0.35, relay: 0.7, motor: 0.8, lamp: 0.8, buzzer: 0.6, speaker: 0.5 };

export function create(host, ed) {
  const th = () => SL.theme();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = 'none';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 5000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.47; controls.screenSpacePanning = true;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.radius = 3;
  scene.add(sun); scene.add(sun.target);

  let group = null, items = [], board = null, sig = '';
  const disposeAll = () => {
    if (!group) return;
    group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } } });
    scene.remove(group); group = null; items = [];
  };
  function partCanvas(p, tex) {
    const T = SL.PARTS[p.type], b = T.box || [-2, -1, 4, 2];
    const cv = tex ? tex.image : document.createElement('canvas');
    const W = Math.ceil(b[2] * PPU), H = Math.ceil(b[3] * PPU);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const c = cv.getContext('2d'); c.direction = 'ltr'; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    c.scale(PPU, PPU); c.translate(-b[0], -b[1]);
    const L = { real: true, th: th(), t: ed.t, rot: p.rot || 0, flip: !!p.flip, z: PPU };
    try { T.draw.call(T, c, p, p.rt, L); } catch (e) {}
    return cv;
  }
  function build() {
    disposeAll();
    group = new THREE.Group(); scene.add(group);
    const B = ed.bounds() || [-10, -8, 10, 8];
    const cx = (B[0] + B[2]) / 2, cz = (B[1] + B[3]) / 2, w = B[2] - B[0] + 12, d = B[3] - B[1] + 12;
    const t = th();
    // board
    const bg = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), new THREE.MeshStandardMaterial({ color: new THREE.Color(t.dark ? '#1d232b' : '#e9e3d6'), roughness: 0.9 }));
    bg.position.set(cx, -0.3, cz); bg.receiveShadow = true; group.add(bg); board = bg;
    // dots
    const dotGeo = new THREE.CircleGeometry(0.06, 6), dotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(t.grid) });
    const n = Math.ceil(w) * Math.ceil(d);
    if (n < 20000) {
      const inst = new THREE.InstancedMesh(dotGeo, dotMat, n); const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); let k = 0;
      for (let x = Math.ceil(B[0] - 6); x <= B[2] + 6; x++) for (let z = Math.ceil(B[1] - 6); z <= B[3] + 6; z++) { if (k >= n) break; m.compose(new THREE.Vector3(x, 0.002, z), q, new THREE.Vector3(1, 1, 1)); inst.setMatrixAt(k++, m); }
      inst.count = k; group.add(inst);
    }
    // wires
    for (const wire of ed.circuit.wires) {
      const col = wire.color && SL.WIRE_COLORS[wire.color] ? SL.WIRE_COLORS[wire.color] : (t.dark ? '#c4ccd6' : '#3a4048');
      const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(col), roughness: 0.45 });
      for (let i = 1; i < wire.pts.length; i++) {
        const a = wire.pts[i - 1], b2 = wire.pts[i], len = Math.hypot(b2[0] - a[0], b2[1] - a[1]); if (!len) continue;
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, len, 8), mat);
        cyl.position.set((a[0] + b2[0]) / 2, 0.12, (a[1] + b2[1]) / 2);
        cyl.rotation.z = Math.PI / 2; cyl.rotation.y = -Math.atan2(b2[1] - a[1], b2[0] - a[0]);
        cyl.castShadow = true; group.add(cyl);
      }
      for (const q of [wire.pts[0], wire.pts[wire.pts.length - 1]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat); s.position.set(q[0], 0.12, q[1]); group.add(s); }
    }
    // parts
    for (const p of ed.circuit.parts) {
      const T = SL.PARTS[p.type]; if (!T) continue;
      const b = T.box || [-2, -1, 4, 2];
      const tex = new THREE.CanvasTexture(partCanvas(p)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const h = T.under ? 0.03 : (HEIGHT[p.type] || 0.45);
      const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, roughness: 0.55, side: THREE.DoubleSide });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(b[2], b[3]), mat);
      plane.castShadow = !T.under; plane.receiveShadow = !!T.under;
      // the drawing is in the part's own frame: rotate and flip like the 2D board
      const holder = new THREE.Group();
      holder.position.set(p.x, h, p.y);
      holder.rotation.y = -(p.rot || 0) * Math.PI / 2;
      if (p.flip) holder.scale.x = -1;
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(b[0] + b[2] / 2, 0, b[1] + b[3] / 2);
      holder.add(plane);
      // little legs down to the board
      if (!T.under && h > 0.1) for (const pin of T.pins || []) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 6), new THREE.MeshStandardMaterial({ color: 0xb9c0c8, metalness: 0.7, roughness: 0.3 }));
        leg.position.set(pin.x, -h / 2, pin.y); holder.add(leg);
      }
      let glow = null;
      if (p.type === 'led' || p.type === 'lamp' || p.type === 'rgbled') {
        const c = p.type === 'led' ? (SL.LEDC[p.props.color] || SL.LEDC.red).body : '#ffd27a';
        glow = new THREE.PointLight(new THREE.Color(c), 0, 8, 1.6); glow.position.set(0, 0.8, 0); holder.add(glow);
        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(c), transparent: true, opacity: 0, depthWrite: false }));
        halo.position.set(0, 0.2, 0); holder.add(halo); glow.userData.halo = halo;
      }
      plane.userData.part = p;
      group.add(holder);
      items.push({ p, tex, glow, plane });
    }
    sig = signature();
  }
  function signature() { return ed.circuit.parts.map(p => p.id + p.x + ',' + p.y + p.rot + p.flip + p.type).join() + '|' + ed.circuit.wires.map(w => w.pts.join(';') + w.color).join('|'); }
  function frameView() {
    const B = ed.bounds() || [-10, -8, 10, 8];
    const cx = (B[0] + B[2]) / 2, cz = (B[1] + B[3]) / 2, size = Math.max(B[2] - B[0], B[3] - B[1], 12);
    controls.target.set(cx, 0, cz);
    camera.position.set(cx + size * 0.15, size * 0.95, cz + size * 1.05);
    sun.position.set(cx - size * 0.6, size * 1.4, cz + size * 0.5); sun.target.position.set(cx, 0, cz);
    const s = sun.shadow.camera; s.left = -size; s.right = size; s.top = size; s.bottom = -size; s.near = 0.5; s.far = size * 5; s.updateProjectionMatrix();
    controls.update();
  }
  function bg() { scene.background = new THREE.Color(th().bg || '#f1eee6'); }
  bg(); build(); frameView();

  // tap a switch or button in 3D
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let downAt = null, held = null;
  const pick = e => {
    const r = renderer.domElement.getBoundingClientRect();
    v2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(v2, camera);
    const hit = ray.intersectObjects(items.map(i => i.plane), false)[0];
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

  let raf = 0, last = 0, alive = true;
  const ro = new ResizeObserver(() => { const r = host.getBoundingClientRect(); renderer.setSize(Math.max(1, r.width), Math.max(1, r.height), false); renderer.domElement.style.width = r.width + 'px'; renderer.domElement.style.height = r.height + 'px'; camera.aspect = r.width / Math.max(1, r.height); camera.updateProjectionMatrix(); });
  ro.observe(host);
  function loop(now) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (signature() !== sig) build();
    // refresh pictures a few times a second so switches, meters and LEDs follow the simulation
    if (now - last > 220 && items.length <= 80) {
      last = now;
      for (const it of items) { partCanvas(it.p, it.tex); it.tex.needsUpdate = true; }
    }
    for (const it of items) if (it.glow) {
      const r = it.p.rt || {}, k = r.broken ? 0 : Math.min(1.4, r.b || (r.lit ? 1 : 0));
      it.glow.intensity = k * 6; it.glow.userData.halo.material.opacity = k * 0.35;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(loop);
  SL.on3dTheme = () => { bg(); sig = ''; };
  return {
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); disposeAll(); renderer.dispose(); renderer.domElement.remove(); if (SL.on3dTheme) SL.on3dTheme = null; },
    refit: frameView
  };
}
