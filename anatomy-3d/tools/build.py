"""Build anatomy-3d/data/body*.bin.gz from BodyParts3D meshes.

Sources
  v4 meshes (CC BY 4.0) as simplified in brknue/learning: bones, muscles, organs, heart, brain
  v3 meshes (CC BY-SA 2.1 JP) from github.com/Kevin-Mattheus-Moerman/BodyParts3D: skin, hair, lungs,
     eyes, vessels, cartilage, discs, ligaments, optic nerves — warped onto the v4 skeleton with a
     thin-plate spline fitted to 606 bone landmarks (mean bone fit error about 1 mm)
  routed tubes (this script): spinal cord, spinal nerves, limb nerves and vessels, intercostal and vagus nerves
"""
import sys, os, gzip, struct
sys.path.insert(0, os.path.dirname(__file__))
from lib import *
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data') + '/'
os.makedirs(OUT, exist_ok=True)
W = warp_fn()
PARTS = []  # dict(name, full, sys, g, sub, side, color, v (N,3 mm), f (M,3))

def add(name, sys_, g, v, f, color, sub='', side='', full=None, lite=None):
    PARTS.append(dict(name=name, full=full or name, sys=sys_, g=g, sub=sub, side=side, color=[round(c, 3) for c in color], v=np.asarray(v, float), f=np.asarray(f, np.int64), lite=lite))

def sideof(full):
    fl = full.lower()
    return 'R' if fl.startswith('right') else 'L' if fl.startswith('left') else ''

def components(v, f):
    n = len(v); e = np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]
    k, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)
    return k, lab

def submesh(v, f, mask_faces):
    ff = f[mask_faces]; used = np.unique(ff); remap = -np.ones(len(v), np.int64); remap[used] = np.arange(len(used))
    return v[used], remap[ff]

def v3(i, target=None):
    v, f = load_stl(i); v = W(v)
    if target: v, f = decimate(v, f, target)
    return v, f

# ---------------------------------------------------------------- v4 atlases
BONE_G = {'Head': 'Skull', 'Spine': 'Spine', 'Torso': 'Rib cage', 'Pelvis': 'Pelvis', 'Arm': 'Arm bones', 'Hand': 'Hand bones', 'Leg': 'Leg bones', 'Foot': 'Foot bones'}
bones = load_atlas('bones'); BONES = {p['full']: v for p, v, f in bones}
for p, v, f in bones:
    add(p['name'], 'bones', BONE_G[p['group']], v, f, p['color'], sub=p['group'], side=p.get('side', '') or sideof(p['full']), full=p['full'])

MUS_G = {'Head & neck': 'Head & neck muscles', 'Chest & back': 'Chest & back muscles', 'Shoulder & arm': 'Shoulder & arm muscles', 'Hand': 'Hand muscles', 'Abdomen & pelvis': 'Abdomen & pelvis muscles', 'Hip & thigh': 'Hip & thigh muscles', 'Lower leg': 'Lower leg muscles', 'Foot': 'Foot muscles'}
for p, v, f in load_atlas('muscles'):
    if p['name'] == 'External oblique': continue  # v4 mesh is full of holes; the v3 mesh replaces it
    if p['name'] == 'Posterior intercostal arteries':
        add(p['name'], 'vessels', 'Arteries', v, f, [0.78, 0.12, 0.12], side=p.get('side', ''), full=p['full']); continue
    sysm = 'muscles'
    add(p['name'], sysm, MUS_G[p['group']], v, f, p['color'], sub=p['group'], side=p.get('side', '') or sideof(p['full']), full=p['full'])

ORG_G = {'Liver': 'Liver & gallbladder', 'Gallbladder': 'Liver & gallbladder', 'Stomach': 'Stomach', 'Esophagus': 'Stomach',
         'Duodenum': 'Intestines', 'Jejunum': 'Intestines', 'Ileum': 'Intestines', 'Cecum': 'Intestines', 'Appendix': 'Intestines',
         'Ascending colon': 'Intestines', 'Transverse colon': 'Intestines', 'Descending colon': 'Intestines', 'Rectum': 'Intestines',
         'Pancreas': 'Pancreas & spleen', 'Spleen': 'Pancreas & spleen', 'Tongue': 'Mouth & throat', 'Sublingual gland': 'Mouth & throat',
         'Submandibular gland': 'Mouth & throat', 'Epiglottis': 'Mouth & throat', 'Thyroid cartilage': 'Mouth & throat', 'Cricoid cartilage': 'Mouth & throat',
         'Trachea': 'Lungs & airways', 'Main bronchi': 'Lungs & airways', 'Kidney': 'Kidneys & bladder', 'Ureter': 'Kidneys & bladder',
         'Urinary bladder': 'Kidneys & bladder', 'Urethra': 'Kidneys & bladder', 'Adrenal gland': 'Kidneys & bladder', 'Thymus': 'Glands',
         'Prostate': 'Reproductive organs', 'Testis': 'Reproductive organs', 'Epididymis': 'Reproductive organs', 'Deferent duct': 'Reproductive organs', 'Penis': 'Reproductive organs'}
for p, v, f in load_atlas('organs'):
    if p['name'] in ('Heart', 'Diaphragm', 'Pineal gland', 'Pituitary gland'): continue
    g = ORG_G.get(p['name'], p['group'])
    syso = 'cartilage' if p['name'] in ('Thyroid cartilage', 'Cricoid cartilage', 'Epiglottis') else 'organs'
    add(p['name'], syso, g, v, f, p['color'], sub=p['group'], side=p.get('side', '') or sideof(p['full']), full=p['full'])

for p, v, f in load_atlas('heart'):
    sysh = 'vessels' if p['group'] in ('Great vessels', 'Coronary vessels') else 'organs'
    add(p['name'], sysh, 'Heart', v, f, p['color'], sub=p['group'], side=p.get('side', '') or sideof(p['full']), full=p['full'])

for p, v, f in load_atlas('brain'):
    add(p['name'], 'nerves', 'Brain', v, f, p['color'], sub=p['group'], side=p.get('side', '') or sideof(p['full']), full=p['full'])

# ---------------------------------------------------------------- v3 additions (warped)
print('skin…')
sv, sf = v3('FMA7163')
k, lab = components(sv, sf); big = np.argmax(np.bincount(lab[sf[:, 0]]))
sv, sf = submesh(sv, sf, lab[sf[:, 0]] == big)
INNER_PTS = np.vstack([p['v'] for p in PARTS if p['sys'] in ('bones', 'muscles', 'organs')])
INNER_KD = cKDTree(INNER_PTS[::2])
_tri = sv[sf]; _c = _tri.mean(1); _n = np.cross(_tri[:, 1] - _tri[:, 0], _tri[:, 2] - _tri[:, 0]); _n /= np.linalg.norm(_n, axis=1)[:, None] + 1e-12
_flip = INNER_KD.query(_c + _n * 3)[0] < INNER_KD.query(_c - _n * 3)[0]
_n[_flip] *= -1; sf = sf.copy(); sf[_flip] = sf[_flip][:, ::-1]   # every face now points away from the organs
_mesh = trimesh.Trimesh(sv, sf, process=False)
_hits = np.zeros(len(sf), int)
for a0 in range(0, len(sf), 200000):
    o = _c[a0:a0 + 200000] + _n[a0:a0 + 200000] * 0.2
    _, ray_idx = _mesh.ray.intersects_id(o, _n[a0:a0 + 200000], multiple_hits=True, return_locations=False)
    _hits[a0:a0 + 200000] += np.bincount(ray_idx, minlength=len(o))
_out = _hits % 2 == 0
k2, lab2 = components(sv, sf[_out]); big2 = np.argmax(np.bincount(lab2[sf[_out][:, 0]]))
keep = np.zeros(len(sf), bool); keep[np.where(_out)[0][lab2[sf[_out][:, 0]] == big2]] = True
print('outer skin faces', keep.sum(), 'of', len(sf))
sv, sf = submesh(sv, sf, keep)
_m = trimesh.Trimesh(sv, sf, process=True); trimesh.repair.fix_winding(_m); sv, sf = np.asarray(_m.vertices), np.asarray(_m.faces)
_fn = np.asarray(_m.face_normals); _fc = np.asarray(_m.triangles_center)
_agree = INNER_KD.query(_fc + _fn * 3)[0] > INNER_KD.query(_fc - _fn * 3)[0]
print('outer skin winding agreement', _agree.mean().round(3))
if _agree.mean() < 0.5: sf = sf[:, ::-1]
SKIN_KD = cKDTree(sv)
skin_full = decimate(sv, sf, 120000); skin_lite = decimate(sv, sf, 50000)
add('Skin', 'skin', 'Skin', skin_full[0], skin_full[1], [0.87, 0.67, 0.56], lite=skin_lite)
hv, hf = v3('FMA70751', 14000); add('Hair', 'skin', 'Skin', hv, hf, [0.24, 0.17, 0.12])
bv, bf_ = v3('FMA71098'); add('Eyebrows', 'skin', 'Skin', bv, bf_, [0.24, 0.17, 0.12])

for i, name, side in [('FMA7333', 'Upper lobe of lung', 'R'), ('FMA7383', 'Middle lobe of lung', 'R'), ('FMA7337', 'Lower lobe of lung', 'R'), ('FMA7370', 'Upper lobe of lung', 'L'), ('FMA7371', 'Lower lobe of lung', 'L')]:
    v, f = v3(i, 7000); add(name, 'organs', 'Lungs & airways', v, f, [0.88, 0.6, 0.6], sub='Lungs', side=side, full=('Right ' if side == 'R' else 'Left ') + name.lower())

v, f = v3('FMA12513'); k, lab = components(v, f)
for c in range(k):
    m = lab[f[:, 0]] == c
    if m.sum() < 500: continue
    ev, ef = submesh(v, f, m); ev, ef = decimate(ev, ef, 2500); side = 'R' if ev[:, 0].mean() < 0 else 'L'
    add('Eyeball', 'organs', 'Eyes', ev, ef, [0.95, 0.94, 0.9], side=side, full=('Right' if side == 'R' else 'Left') + ' eyeball')
for i, name, side in [('FMA50875', 'Optic nerve', 'R'), ('FMA50878', 'Optic nerve', 'L'), ('FMA62382', 'Optic tract', 'R'), ('FMA67936', 'Optic tract', 'L')]:
    v, f = v3(i, 1500); add(name, 'nerves', 'Eyes', v, f, [0.95, 0.82, 0.3], side=side, full=('Right ' if side == 'R' else 'Left ') + name.lower())

DISCS = ['FMA25058', 'FMA13896', 'FMA13897', 'FMA13898', 'FMA13899', 'FMA13900', 'FMA10458', 'FMA13495', 'FMA13500', 'FMA13501', 'FMA13502', 'FMA13503', 'FMA13504', 'FMA13505', 'FMA13506', 'FMA13507', 'FMA13508', 'FMA13509', 'FMA16033', 'FMA16034', 'FMA16035', 'FMA16036', 'FMA16037']
DLAB = dict(zip(DISCS, ['C2–C3', 'C3–C4', 'C4–C5', 'C5–C6', 'C6–C7', 'C7–T1', 'T1–T2', 'T2–T3', 'T3–T4', 'T4–T5', 'T5–T6', 'T6–T7', 'T7–T8', 'T8–T9', 'T9–T10', 'T10–T11', 'T11–T12', 'T12–L1', 'L1–L2', 'L2–L3', 'L3–L4', 'L4–L5', 'L5–S1']))
for i in DISCS:
    v, f = v3(i, 500); add('Intervertebral disc', 'cartilage', 'Spine', v, f, [0.62, 0.8, 0.88], sub='Discs', full='Intervertebral disc ' + DLAB[i])
COST = [('FMA7875', 'R'), ('FMA7886', 'R'), ('FMA7913', 'R'), ('FMA7976', 'R'), ('FMA8070', 'R'), ('FMA8194', 'R'), ('FMA8248', 'R'), ('BP28', 'R'), ('FMA8005', 'L'), ('FMA8031', 'L'), ('FMA8058', 'L'), ('FMA8167', 'L'), ('FMA8112', 'L'), ('FMA8221', 'L'), ('FMA8275', 'L'), ('BP24', 'L')]
for i, s in COST:
    v, f = v3(i, 700); add('Costal cartilage', 'cartilage', 'Rib cage', v, f, [0.62, 0.8, 0.88], side=s)
for i, name, s in [('FMA21964', 'Inguinal ligament', 'R'), ('FMA21965', 'Inguinal ligament', 'L'), ('FMA44249', 'Long plantar ligament', 'R'), ('FMA44250', 'Long plantar ligament', 'L'), ('FMA11336', 'Linea alba', '')]:
    v, f = v3(i, 600); add(name, 'cartilage', 'Tendons & ligaments', v, f, [0.9, 0.88, 0.8], side=s)

ART = [('FMA3932nsn', 'Brachiocephalic artery', ''), ('FMA3941', 'Common carotid artery', 'R'), ('FMA4058', 'Common carotid artery', 'L'), ('FMA3953', 'Subclavian artery', 'R'), ('FMA4694', 'Subclavian artery', 'L'),
       ('FMA14765', 'Common iliac artery', 'R'), ('FMA14766', 'Common iliac artery', 'L'), ('FMA18806', 'External iliac artery', 'R'), ('FMA18807', 'External iliac artery', 'L'), ('FMA18809', 'Internal iliac artery', 'R'), ('FMA18810', 'Internal iliac artery', 'L'),
       ('FMA14752', 'Renal artery', 'R'), ('FMA14753', 'Renal artery', 'L'), ('FMA50737', 'Celiac trunk', ''), ('FMA14768', 'Left gastric artery', ''), ('FMA14771', 'Common hepatic artery', ''), ('FMA14773', 'Splenic artery', ''), ('FMA14749', 'Superior mesenteric artery', ''), ('FMA14750', 'Inferior mesenteric artery', '')]
VEIN = [('FMA4751', 'Brachiocephalic vein', 'R'), ('FMA4761', 'Brachiocephalic vein', 'L'), ('FMA4754', 'Internal jugular vein', 'R'), ('FMA4762', 'Internal jugular vein', 'L'), ('FMA4755', 'Subclavian vein', 'R'), ('FMA4763', 'Subclavian vein', 'L'),
        ('FMA21387', 'Common iliac vein', 'R'), ('FMA21388', 'Common iliac vein', 'L'), ('FMA18885', 'External iliac vein', 'R'), ('FMA18886', 'External iliac vein', 'L'), ('FMA18887', 'Internal iliac vein', 'R'), ('FMA18888', 'Internal iliac vein', 'L'),
        ('FMA14335', 'Renal vein', 'R'), ('FMA14336', 'Renal vein', 'L'), ('FMA14332', 'Superior mesenteric vein', ''), ('FMA14331', 'Splenic vein', '')]
ENDS = {}
for i, name, s in ART:
    v, f = v3(i, 1800); add(name, 'vessels', 'Arteries', v, f, [0.78, 0.1, 0.12], side=s, full=(('Right ' if s == 'R' else 'Left ' if s == 'L' else '') + name).strip()); ENDS[(name, s)] = v
for i, name, s in VEIN:
    v, f = v3(i, 1800); add(name, 'vessels', 'Veins', v, f, [0.2, 0.32, 0.72], side=s, full=(('Right ' if s == 'R' else 'Left ' if s == 'L' else '') + name).strip()); ENDS[(name, s)] = v

# ---------------------------------------------------------------- routed tubes
def catmull(P, n):
    P = np.asarray(P, float); P = np.r_[[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]
    d = np.maximum(np.linalg.norm(np.diff(P, axis=0), axis=1), 1e-6) ** 0.5; t = np.r_[0, np.cumsum(d)]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1:i + 3]; t0, t1, t2, t3 = t[i - 1:i + 3]
        for s in np.linspace(t1, t2, n, endpoint=False):
            A1 = (t1 - s) / (t1 - t0) * p0 + (s - t0) / (t1 - t0) * p1; A2 = (t2 - s) / (t2 - t1) * p1 + (s - t1) / (t2 - t1) * p2; A3 = (t3 - s) / (t3 - t2) * p2 + (s - t2) / (t3 - t2) * p3
            B1 = (t2 - s) / (t2 - t0) * A1 + (s - t0) / (t2 - t0) * A2; B2 = (t3 - s) / (t3 - t1) * A2 + (s - t1) / (t3 - t1) * A3
            out.append((t2 - s) / (t2 - t1) * B1 + (s - t1) / (t2 - t1) * B2)
    out.append(P[-2]); return np.array(out)

def tube(P, r0, r1=None, rad=8, per=6):
    r1 = r0 if r1 is None else r1
    C = catmull(P, per); n = len(C); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
    a = np.array([0, 0, 1.0]) if abs(T[0, 2]) < 0.9 else np.array([1.0, 0, 0]); N = np.cross(T[0], a); N /= np.linalg.norm(N)
    V = []; F = []
    for i in range(n):
        if i: N = N - T[i] * (N @ T[i]); N /= np.linalg.norm(N) + 1e-9
        Bn = np.cross(T[i], N); r = r0 + (r1 - r0) * i / (n - 1)
        for j in range(rad):
            ang = 2 * np.pi * j / rad; V.append(C[i] + r * (np.cos(ang) * N + np.sin(ang) * Bn))
    for i in range(n - 1):
        for j in range(rad):
            a_, b_ = i * rad + j, i * rad + (j + 1) % rad; c_, d_ = a_ + rad, b_ + rad; F += [[a_, c_, b_], [b_, c_, d_]]
    for e, base in ((0, 0), (1, (n - 1) * rad)):
        V.append(C[-1 if e else 0]); ci = len(V) - 1
        for j in range(rad): F.append([ci, base + (j + 1) % rad, base + j] if not e else [ci, base + j, base + (j + 1) % rad])
    return np.array(V), np.array(F)

def mergem(ms):
    V = []; F = []; o = 0
    for v, f in ms: V.append(v); F.append(f + o); o += len(v)
    return np.vstack(V), np.vstack(F)

def mirror(v, f):
    v = v.copy(); v[:, 0] *= -1; return v, f[:, ::-1]

def frame(name):
    v = BONES[name]; X = v - v.mean(0); w, Vv = np.linalg.eigh(X.T @ X); a = Vv[:, -1]; pr = X @ a
    p0 = v[pr <= np.quantile(pr, .02)].mean(0); p1 = v[pr >= np.quantile(pr, .98)].mean(0)
    if p0[2] < p1[2]: p0, p1 = p1, p0
    ax = (p1 - p0) / np.linalg.norm(p1 - p0); fr = np.array([0, -1.0, 0]); fr = fr - ax * (fr @ ax); fr /= np.linalg.norm(fr)
    lat = np.array([-1.0, 0, 0]); lat = lat - ax * (lat @ ax) - fr * (lat @ fr); lat /= np.linalg.norm(lat)
    return p0, p1, fr, lat
FR = {}
def Pt(name, t, front=0, lat=0, up=0):
    if name not in FR: FR[name] = frame(name)
    p0, p1, fr, la = FR[name]; return p0 + (p1 - p0) * t + fr * front + la * lat + np.array([0, 0, up])

def surf(P, d, inset=5.5, cap=30):
    """Point just under the outer skin along direction d (first hit, capped)."""
    d = np.asarray(d, float); d /= np.linalg.norm(d)
    for r in np.arange(0, cap + 1, 1.0):
        if SKIN_KD.query(P + d * r)[0] < 2.2: return P + d * max(0, r - inset)
    return P + d * (cap * 0.5)

def lowest(v, k=40): return v[np.argsort(v[:, 2])[:k]].mean(0)
def highest(v, k=40): return v[np.argsort(-v[:, 2])[:k]].mean(0)

def canal(name):
    v = BONES[name]; c = v.mean(0); sl = v[np.abs(v[:, 2] - c[2]) < 4][:, :2]
    if len(sl) < 30: sl = v[np.abs(v[:, 2] - c[2]) < 8][:, :2]
    kd = cKDTree(sl); best = None
    for x in np.arange(c[0] - 8, c[0] + 8.1, 1.0):
        for y in np.arange(c[1] - 5, c[1] + 40, 1.0):
            dd, _ = kd.query([x, y]);
            rel = sl - [x, y]; q = [(rel[:, 0] > 0) & (np.abs(rel[:, 1]) < np.abs(rel[:, 0]) + 5), (rel[:, 0] < 0) & (np.abs(rel[:, 1]) < -rel[:, 0] + 5), rel[:, 1] > 0, rel[:, 1] < 0]
            if not all((np.linalg.norm(rel[m], axis=1) < 25).any() for m in q): continue
            if best is None or dd > best[0]: best = (dd, x, y)
    return np.array([best[1], best[2], c[2]]) if best else np.array([c[0], c[1] + 15, c[2]])

ORD = ['Atlas', 'Axis', 'Third cervical vertebra', 'Fourth cervical vertebra', 'Fifth cervical vertebra', 'Sixth cervical vertebra', 'Seventh cervical vertebra'] + \
      [f'{o} thoracic vertebra' for o in ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth']] + \
      [f'{o} lumbar vertebra' for o in ['First', 'Second', 'Third', 'Fourth', 'Fifth']]
names = list(BONES)
def findv(n):
    for k in names:
        if k.lower() == n.lower() or (n in ('Atlas', 'Axis') and k.lower().startswith(n.lower())): return k
    return None
VERTS = [findv(n) for n in ORD]
print('vertebrae found', sum(1 for x in VERTS if x), VERTS[:2])
CAN = [canal(n) for n in VERTS if n]
NERVE = [0.96, 0.8, 0.28]; ARTC = [0.78, 0.1, 0.12]; VEINC = [0.2, 0.32, 0.72]
med = [p for p, v, f in load_atlas('brain') if p['name'] == 'Medulla oblongata']
brainparts = {p['name']: v for p, v, f in load_atlas('brain')}
top = lowest(brainparts['Medulla oblongata'], 30)
cord_pts = [top] + [c for c in CAN if c[2] > CAN[19][2] - 5][:20]
v, f = tube(cord_pts, 5.0, 4.0, rad=12, per=6); add('Spinal cord', 'nerves', 'Spine', v, f, NERVE, sub='Spinal cord')
L1 = CAN[19]; sac = BONES['Sacrum']; sc = sac.mean(0)
ce = []
for dx in (-3, -1.5, 0, 1.5, 3):
    pts = [L1 + [dx * .3, 0, 0]] + [c + [dx, 0, 0] for c in CAN[20:]] + [sc + [dx * 3, -2, 20], sc + [dx * 6, 8, -40]]
    ce.append(tube(pts, 1.1, rad=5, per=4))
v, f = mergem(ce); add('Cauda equina', 'nerves', 'Spine', v, f, NERVE, sub='Spinal cord')

# spinal nerves (right side, then mirrored)
sn = []
for c in CAN[2:]:
    sn.append(tube([c, c + [-14, -4, -4], c + [-28, -10, -10]], 1.5, 1.2, rad=6, per=3))
v, f = mergem(sn); add('Spinal nerves', 'nerves', 'Spine', v, f, NERVE, sub='Spinal cord', side='R'); add('Spinal nerves', 'nerves', 'Spine', *mirror(v, f), NERVE, sub='Spinal cord', side='L')

H, R_, U, F_, T_, Fi = 'Right humerus', 'Right radius', 'Right ulna', 'Right femur', 'Right tibia', 'Right fibula'
def both(name, sys_, g, pts_list, r0, r1, color, sub=''):
    ms = [tube(p, r0, r1, rad=8, per=8) for p in pts_list] if isinstance(pts_list[0], list) else [tube(pts_list, r0, r1, rad=8, per=8)]
    v, f = mergem(ms)
    add(name, sys_, g, v, f, color, sub=sub, side='R', full='Right ' + name[0].lower() + name[1:])
    mv, mf = mirror(v, f); add(name, sys_, g, mv, mf, color, sub=sub, side='L', full='Left ' + name[0].lower() + name[1:])

ax = Pt(H, .05, 6, -34)
roots = [CAN[i] + [-12, -2, 0] for i in (4, 5, 6, 7)]
plex = [[r, (r + ax) / 2 + [0, -14, 6], ax] for r in roots]
both('Brachial plexus', 'nerves', 'Nerves of the arm', plex, 3.0, 2.6, NERVE, 'Arm')
both('Median nerve', 'nerves', 'Nerves of the arm', [ax, Pt(H, .15, 6, -24), Pt(H, .5, 8, -18), Pt(H, .85, 14, -12), Pt(H, .98, 18, -4), (Pt(R_, .15, 10, 0) + Pt(U, .15, 10, 0)) / 2, (Pt(R_, .55, 9, 0) + Pt(U, .55, 9, 0)) / 2, (Pt(R_, .97, 8, 0) + Pt(U, .97, 8, 0)) / 2, (Pt(R_, 1.12, 9, 0) + Pt(U, 1.12, 9, 0)) / 2], 2.3, 1.8, NERVE, 'Arm')
both('Ulnar nerve', 'nerves', 'Nerves of the arm', [ax, Pt(H, .15, 0, -26), Pt(H, .5, -6, -20), Pt(H, .92, -10, -24), Pt(U, .08, 2, -6), Pt(U, .5, 8, -5), Pt(U, .97, 8, -5), Pt(U, 1.12, 9, 2)], 2.1, 1.6, NERVE, 'Arm')
both('Radial nerve', 'nerves', 'Nerves of the arm', [ax, Pt(H, .12, -6, -22), Pt(H, .32, -16, -4), Pt(H, .55, -10, 13), Pt(H, .8, 6, 15), Pt(H, .96, 13, 10), Pt(R_, .15, 8, 8), Pt(R_, .6, 4, 9), Pt(R_, .97, 1, 9)], 2.1, 1.5, NERVE, 'Arm')
fem_n0 = CAN[21] + [-34, -12, 0]
both('Femoral nerve', 'nerves', 'Nerves of the leg', [[fem_n0, Pt(F_, -.08, 40, -18), Pt(F_, .06, 42, -30), Pt(F_, .22, 36, -16)], [Pt(F_, .06, 42, -30), Pt(F_, .3, 30, -34)], [Pt(F_, .06, 42, -30), Pt(F_, .28, 38, -2)]], 2.6, 2.0, NERVE, 'Leg')
sci0 = sc + [-38, 4, -18]
knee = Pt(F_, .86, -28, -2)
both('Sciatic nerve', 'nerves', 'Nerves of the leg', [sci0, Pt(F_, .02, -42, -26), Pt(F_, .3, -30, -12), Pt(F_, .6, -28, -8), knee], 4.6, 4.0, NERVE, 'Leg')
both('Tibial nerve', 'nerves', 'Nerves of the leg', [knee, Pt(T_, .05, -32, -2), Pt(T_, .4, -28, -6), Pt(T_, .8, -22, -12), Pt(T_, .98, -14, -24), Pt(T_, 1.1, -4, -22)], 2.9, 2.0, NERVE, 'Leg')
both('Common fibular nerve', 'nerves', 'Nerves of the leg', [knee, Pt(F_, .97, -24, 18), Pt(Fi, .06, -10, 8), Pt(Fi, .15, 6, 8)], 2.5, 2.2, NERVE, 'Leg')
# intercostal nerves along the lower border of ribs 3–11
ic = []
ords = ['third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh']
for o in ords:
    v = BONES.get(f'Right {o} rib')
    if v is None: continue
    cy = v[:, 1].mean() - 30; ang = np.arctan2(v[:, 0], v[:, 1] - cy)
    pts = []
    for a0 in np.linspace(ang.min(), ang.max(), 18):
        m = np.abs(ang - a0) < (ang.max() - ang.min()) / 30
        if m.sum() < 6: continue
        sub = v[m]; low = sub[sub[:, 2] <= np.quantile(sub[:, 2], .3)].mean(0); pts.append(low + [0, 0, -2.5])
    if len(pts) > 3:
        pts = sorted(pts, key=lambda p: -p[1]); ic.append(tube(pts, 1.1, rad=5, per=4))
v, f = mergem(ic); add('Intercostal nerves', 'nerves', 'Nerves of the trunk', v, f, NERVE, side='R', full='Right intercostal nerves'); add('Intercostal nerves', 'nerves', 'Nerves of the trunk', *mirror(v, f), NERVE, side='L', full='Left intercostal nerves')
org = {p['name']: v for p, v, f in load_atlas('organs')}
eso = org['Esophagus']; zs = np.linspace(eso[:, 2].max() - 5, eso[:, 2].min() + 10, 8)
vag = [brainparts['Medulla oblongata'].mean(0) + [-12, 0, -10]] + [eso[np.abs(eso[:, 2] - z) < 6].mean(0) + [-11, 2, 0] for z in zs]
both('Vagus nerve', 'nerves', 'Nerves of the trunk', vag, 1.6, 1.4, NERVE)

# limb vessels
ext = ENDS[('External iliac artery', 'R')]; fa0 = lowest(ext, 30)
both('Axillary & brachial artery', 'vessels', 'Arteries', [highest(ENDS[('Subclavian artery', 'R')], 1) * 0 + lowest(ENDS[('Subclavian artery', 'R')], 1) if False else ax + [0, -4, 4], Pt(H, .15, 8, -22), Pt(H, .5, 9, -16), Pt(H, .85, 14, -10), Pt(H, .98, 18, -2)], 2.8, 2.4, ARTC, 'Arm')
both('Radial artery', 'vessels', 'Arteries', [Pt(H, .98, 18, -2), Pt(R_, .1, 11, 1), Pt(R_, .5, 9, 5), Pt(R_, .96, 7, 5), Pt(R_, 1.1, 8, 0)], 1.8, 1.5, ARTC, 'Arm')
both('Ulnar artery', 'vessels', 'Arteries', [Pt(H, .98, 18, -2), Pt(U, .15, 13, 0), Pt(U, .5, 10, -2), Pt(U, .96, 9, -2), Pt(U, 1.1, 9, 4)], 1.8, 1.5, ARTC, 'Arm')
both('Femoral artery', 'vessels', 'Arteries', [fa0, Pt(F_, .06, 40, -40), Pt(F_, .25, 30, -28), Pt(F_, .55, 10, -26), Pt(F_, .72, -12, -14), Pt(F_, .9, -28, -2)], 3.8, 3.2, ARTC, 'Leg')
both('Popliteal artery', 'vessels', 'Arteries', [Pt(F_, .9, -28, -2), Pt(F_, 1.0, -30, -2), Pt(T_, .08, -28, -2)], 3.2, 3.0, ARTC, 'Leg')
both('Posterior tibial artery', 'vessels', 'Arteries', [Pt(T_, .08, -28, -2), Pt(T_, .3, -24, -8), Pt(T_, .7, -18, -14), Pt(T_, .97, -10, -22), Pt(T_, 1.12, 2, -16)], 2.2, 1.6, ARTC, 'Leg')
both('Anterior tibial artery', 'vessels', 'Arteries', [Pt(T_, .1, -26, -2), Pt(T_, .2, 8, 10), Pt(T_, .6, 16, 8), Pt(T_, 1.0, 22, 0)], 2.0, 1.6, ARTC, 'Leg')
both('Fibular artery', 'vessels', 'Arteries', [Pt(T_, .3, -24, -8), Pt(Fi, .45, -10, -6), Pt(Fi, .8, -8, -6), Pt(Fi, .98, -8, -8)], 1.6, 1.3, ARTC, 'Leg')
evv = ENDS[('External iliac vein', 'R')]; fv0 = lowest(evv, 30)
both('Femoral vein', 'vessels', 'Veins', [fv0, Pt(F_, .06, 38, -48), Pt(F_, .25, 28, -34), Pt(F_, .55, 8, -30), Pt(F_, .72, -14, -18), Pt(F_, .9, -32, -6), Pt(T_, .1, -32, -6), Pt(T_, .5, -24, -10), Pt(T_, .97, -12, -26)], 4.2, 2.4, VEINC, 'Leg')
FT = frame(F_); TT = frame(T_)
med_ = lambda fr_: -fr_[3]
sap = [Pt(T_, 1.0, 14, -16), Pt(T_, .85, 6, -20), surf(Pt(T_, .7, 0, 0), med_(TT)), surf(Pt(T_, .35, 0, 0), med_(TT) - TT[2] * .2), surf(Pt(F_, .95, 0, 0), med_(FT) - FT[2] * .3),
       surf(Pt(F_, .6, 0, 0), med_(FT) + FT[2] * .2), surf(Pt(F_, .3, 0, 0), med_(FT) + FT[2] * .6), Pt(F_, .08, 36, -46)]
both('Great saphenous vein', 'vessels', 'Veins', sap, 2.3, 2.6, VEINC, 'Leg')
HT = frame(H); RT = frame(R_); UT = frame(U)
ceph = [surf(Pt(R_, .97, 0, 0), RT[3] + RT[2] * .4), surf(Pt(R_, .6, 0, 0), RT[3] + RT[2] * .7), surf(Pt(R_, .15, 0, 0), RT[2] + RT[3] * .4), surf(Pt(H, .8, 0, 0), HT[2] + HT[3] * .5), surf(Pt(H, .4, 0, 0), HT[2] + HT[3] * .6), surf(Pt(H, .12, 0, 0), HT[2] + HT[3] * .3), Pt(H, .02, 18, -30)]
both('Cephalic vein', 'vessels', 'Veins', ceph, 2.0, 2.2, VEINC, 'Arm')
bas = [surf(Pt(U, .97, 0, 0), -UT[3] + UT[2] * .4), surf(Pt(U, .6, 0, 0), -UT[3] + UT[2] * .6), surf(Pt(U, .15, 0, 0), UT[2] - UT[3] * .6), surf(Pt(H, .8, 0, 0), -HT[3] + HT[2] * .2), Pt(H, .55, 4, -18), Pt(H, .15, 4, -26)]
both('Basilic vein', 'vessels', 'Veins', bas, 2.0, 2.4, VEINC, 'Arm')


# ---------------------------------------------------------------- more v3 meshes
PL = {}
for line in open(os.environ.get('BP3D_REPO', './bp3d') + '/assets/BodyParts3D_data/parts_list_e.txt'):
    a = line.rstrip('\n').split('\t')
    if len(a) == 2: PL[a[0]] = a[1].strip()
import re
MUSC = [0.72, 0.26, 0.24]
FACE_EXP = ['frontalis', 'occipitalis', 'temporoparietalis', 'orbicularis oculi', 'corrugator supercilii', 'levator labii superioris alaeque nasi', 'levator labii superioris', 'zygomaticus major', 'zygomaticus minor', 'depressor labii inferioris', 'levator anguli oris', 'mentalis', 'depressor anguli oris', 'buccinator', 'risorius', 'nasalis', 'depressor septi nasi', 'procerus', 'orbicularis oris']
CHEW = ['masseter', 'temporalis', 'medial pterygoid', 'lateral pterygoid']
def nice(x): return x[0].upper() + x[1:]
def strip_side(x): return re.sub(r'\b(right|left) ', '', x)
for i in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'extra_ids.txt')).read().split():
    full = PL[i].replace(', nsn', '').replace(' secondary', ''); fl = full.lower(); side = 'R' if re.search(r'\bright\b', fl) else 'L' if re.search(r'\bleft\b', fl) else ''
    base = strip_side(fl).replace('set of ', ''); m = re.match(r'^(.*?) (part|head|belly) of (.*)$', base)
    core = m.group(3) if m else base
    sysx, g, sub, col, tgt = 'muscles', None, '', MUSC, 1400
    if 'tooth' in fl:
        sysx, g, col, tgt = 'bones', 'Teeth', [0.96, 0.94, 0.88], 500
        sub = 'Upper teeth' if 'upper' in fl else 'Lower teeth'
        core = nice(re.sub(r'(upper|lower) ', '', base).replace(' tooth', '')); full = nice(fl.replace(' tooth', ''))
    elif 'gingiva' in fl: sysx, g, col, core = 'organs', 'Mouth & throat', [0.86, 0.5, 0.52], 'Gums'
    elif 'labial part of mouth' in fl: sysx, g, col, core, full = 'skin', 'Skin', [0.82, 0.5, 0.48], 'Lips', 'Lips'
    elif 'pubic hair' in fl: sysx, g, col, core, full = 'skin', 'Skin', [0.24, 0.17, 0.12], 'Pubic hair', 'Pubic hair'
    elif 'nasal cartilage' in fl: sysx, g, sub, col, core, full = 'cartilage', 'Tendons & ligaments', 'Cartilage', [0.62, 0.8, 0.88], 'Nasal cartilages', 'Nasal cartilages'
    elif 'calcaneal tendon' in fl: sysx, g, sub, col, core = 'cartilage', 'Tendons & ligaments', 'Tendons', [0.93, 0.9, 0.82], 'Achilles tendon'; full = ('Right' if side == 'R' else 'Left') + ' Achilles tendon (calcaneal tendon)'
    elif 'intermediate tendon' in fl: sysx, g, sub, col, core = 'cartilage', 'Tendons & ligaments', 'Tendons', [0.93, 0.9, 0.82], 'Intermediate tendon of digastric'; full = ('Right' if side == 'R' else 'Left') + ' intermediate tendon of digastric'
    elif any(k in fl for k in ('iliotibial', 'retinaculum', 'interosseous membrane', 'aponeurosis', 'tendinous arch')):
        sysx, g, sub, col = 'cartilage', 'Tendons & ligaments', 'Fascia & membranes', [0.9, 0.88, 0.8]
        core = {'iliotibial tract': 'Iliotibial tract', 'flexor retinaculum of wrist': 'Flexor retinaculum', 'interosseous membrane of forearm': 'Interosseous membrane of forearm', 'interosseous membrane of leg': 'Interosseous membrane of leg', 'aponeurosis of epicranius': 'Epicranial aponeurosis', 'tendinous arch of levator ani': 'Tendinous arch of levator ani'}.get(base, nice(base))
    elif 'taenia' in fl: sysx, g, sub, col, core = 'organs', 'Intestines', 'Digestive', [0.8, 0.55, 0.48], 'Taenia coli'
    elif 'pancreatic duct' in fl: sysx, g, col, core = 'organs', 'Pancreas & spleen', [0.85, 0.75, 0.45], 'Pancreatic duct'
    elif 'seminal vesicle' in fl: sysx, g, sub, col, core = 'organs', 'Reproductive organs', 'Reproductive', [0.85, 0.7, 0.6], 'Seminal vesicle'
    elif 'sesamoid' in fl: sysx, g, sub, col, core = 'bones', 'Foot bones', 'Foot', [0.9, 0.85, 0.74], 'Sesamoid bones of foot'
    elif i.startswith('BP4') or i.startswith('BP5') or any(k in fl for k in ('gyrus', 'gyri', 'choroid', 'septum pellucidum', 'lamina terminalis', 'interpeduncular', 'geniculate', 'stria', 'brachium of')):
        sysx, g, col, tgt = 'nerves', 'Brain', [0.86, 0.66, 0.64], 1500
        sub = 'Cerebral cortex' if ('gyr' in fl or 'precuneus' in fl) else 'Ventricles' if 'choroid' in fl else 'Deep structures'
        core = {'superior parietal lobule precuneus': 'Precuneus', 'orbital gyri straight gyrus': 'Straight gyrus', 'choroid plexus of cerebral hemisphere': 'Choroid plexus'}.get(base, nice(core))
        if core == 'Precuneus': full = ('Right' if side == 'R' else 'Left') + ' precuneus'
    else:
        if any(core.startswith(k) for k in CHEW): g, sub = 'Face muscles', 'Chewing'
        elif any(core.startswith(k) for k in FACE_EXP): g, sub = 'Face muscles', 'Facial expression'
        elif core in ('sternothyroid', 'longus colli'): g, sub = 'Head & neck muscles', 'Head & neck'
        elif core in ('latissimus dorsi', 'multifidus', 'spinalis cervicis'): g, sub = 'Chest & back muscles', 'Chest & back'
        elif core in ('extensor digitorum brevis', 'dorsal interossei of foot'): g, sub = 'Foot muscles', 'Foot'
        else: g, sub = 'Abdomen & pelvis muscles', 'Abdomen & pelvis'
        core = nice(core); full = nice(fl)
        if core == 'Longus colli': core = 'Part of longus colli'
    v, f = v3(i, tgt); add(core if isinstance(core, str) else nice(core), sysx, g, v, f, col, sub=sub, side=side, full=nice(full))

# ---------------------------------------------------------------- more nerves
SK = lambda n: BONES[n]
def ext_pt(v, d, q=.97):
    d = np.asarray(d, float); pr = v @ d; return v[pr >= np.quantile(pr, q)].mean(0)
pons = brainparts['Pons'].mean(0); medulla = brainparts['Medulla oblongata'].mean(0)
tb = SK('Right temporal bone'); zy = SK('Right zygomatic bone'); mx = SK('Right maxilla'); mand = SK('Mandible'); mandR = mand[mand[:, 0] < 0]
stylo = lowest(tb[tb[:, 1] > np.median(tb[:, 1])], 30) + [6, -8, 4]
parotid = ext_pt(mandR, [-0.3, 0.4, 1.0]) + [-10, -6, -12]
both('Facial nerve', 'nerves', 'Cranial nerves', [[stylo, parotid, ext_pt(zy, [-.6, -.2, 1]) + [-4, 2, 22]], [parotid, ext_pt(zy, [-.7, -.6, 0]) + [-5, 0, 0]], [parotid, ext_pt(mx, [-.6, -.8, -.2]) + [-6, -4, -4]], [parotid, ext_pt(mandR, [-.4, -.8, -.6]) + [-5, -3, 0]], [parotid, ext_pt(mandR, [-.3, .3, -1]) + [-4, 4, -28]]], 1.4, 1.1, NERVE)
tg = pons + [-24, -14, 4]
fr = SK('Frontal bone'); frR = fr[fr[:, 0] < -15]
both('Trigeminal nerve', 'nerves', 'Cranial nerves', [[tg, tg + [-6, -30, 14], ext_pt(frR, [0, -1, -.35]) + [0, -4, 8]], [tg, tg + [-6, -32, -6], ext_pt(mx, [-.2, -1, .3]) + [0, -3, 0]], [tg, tg + [-10, -10, -30], ext_pt(mandR, [-.3, -1, -.2]) + [-2, -3, 2]]], 1.8, 1.0, NERVE)
both('Hypoglossal nerve', 'nerves', 'Cranial nerves', [medulla + [-10, -4, -6], medulla + [-22, -14, -30], ext_pt(mandR, [0, .2, -1]) + [10, -10, 2], ext_pt(mandR, [.6, -.6, -.4]) + [8, 6, 10]], 1.4, 1.2, NERVE)
c = CAN
both('Accessory nerve', 'nerves', 'Cranial nerves', [medulla + [-12, 0, -12], c[1] + [-34, 10, 0], c[3] + [-48, 18, 0], c[6] + [-66, 30, -6]], 1.3, 1.1, NERVE)
heartv = np.vstack([v for p, v, f in load_atlas('heart')]); hmin = heartv[:, 0].min(); hmax = heartv[:, 0].max(); hz = heartv[:, 2]
phrR = [c[3] + [-16, -16, 0], c[5] + [-30, -30, 0], c[7] + [-36, -44, -10], np.array([hmin - 6, np.median(heartv[:, 1]), np.quantile(hz, .8)]), np.array([hmin - 10, np.median(heartv[:, 1]), hz.min() - 6])]
both('Phrenic nerve', 'nerves', 'Nerves of the trunk', phrR, 1.4, 1.2, NERVE)
symp = [cc + [-17, -26, 0] for cc in c[1:]]
both('Sympathetic trunk', 'nerves', 'Nerves of the trunk', symp, 1.5, 1.3, NERVE)
both('Cervical plexus', 'nerves', 'Nerves of the trunk', [[c[k] + [-12, -2, 0], c[k] + [-36, 6, -4], c[k] + [-52, -10, -8 - 6 * j]] for j, k in enumerate((1, 2, 3))], 1.3, 1.0, NERVE)
sacf = SK('Sacrum'); sfront = sacf[sacf[:, 1] < np.quantile(sacf[:, 1], .3)]
both('Sacral plexus', 'nerves', 'Nerves of the leg', [[np.r_[-14 - 3 * j, 0, 0] + sfront[np.argmin(np.abs(sfront[:, 2] - z0))] * [0, 1, 1] + [0, -4, 0], sci0] for j, z0 in enumerate(np.linspace(sfront[:, 2].max() - 10, sfront[:, 2].min() + 20, 4))], 2.4, 2.4, NERVE, 'Leg')
both('Musculocutaneous nerve', 'nerves', 'Nerves of the arm', [ax, Pt(H, .2, 16, -6), Pt(H, .6, 20, 4), Pt(H, .95, 16, 12), Pt(R_, .3, 6, 10), Pt(R_, .7, 4, 12)], 1.8, 1.3, NERVE, 'Arm')
both('Axillary nerve', 'nerves', 'Nerves of the arm', [ax, Pt(H, .1, -12, -8), Pt(H, .14, -12, 12), Pt(H, .17, 4, 20)], 1.8, 1.5, NERVE, 'Arm')
hipR = SK('Right hip bone'); obt = hipR[np.argsort(np.abs(hipR[:, 2] - (hipR[:, 2].min() + 40)) + np.abs(hipR[:, 0] + 45) * .5)[:40]].mean(0)
both('Obturator nerve', 'nerves', 'Nerves of the leg', [CAN[21] + [-24, -6, 0], np.array([-48, obt[1] - 4, obt[2] + 50]), obt + [0, -8, 0], Pt(F_, .15, 8, -55), Pt(F_, .4, 0, -45)], 1.9, 1.5, NERVE, 'Leg')
asis = ext_pt(hipR, [-.3, -1, .6])
both('Lateral femoral cutaneous nerve', 'nerves', 'Nerves of the leg', [CAN[20] + [-28, -8, 0], asis + [10, 6, -10], asis + [-2, -4, -30], Pt(F_, .3, 20, 36), Pt(F_, .6, 14, 38)], 1.3, 1.1, NERVE, 'Leg')
both('Saphenous nerve', 'nerves', 'Nerves of the leg', [Pt(F_, .06, 42, -30), Pt(F_, .4, 18, -30), Pt(F_, .75, -6, -26), Pt(F_, .97, -10, -36), Pt(T_, .3, 2, -30), Pt(T_, .7, 4, -26), Pt(T_, .98, 10, -24)], 1.3, 1.1, NERVE, 'Leg')
both('Sural nerve', 'nerves', 'Nerves of the leg', [Pt(T_, .05, -34, 2), Pt(T_, .45, -46, 10), Pt(Fi, .85, -20, 6), Pt(Fi, .99, -16, 4), Pt(Fi, 1.1, -6, 10)], 1.3, 1.1, NERVE, 'Leg')
MT1, MT5 = 'Right first metatarsal bone', 'Right fifth metatarsal bone'
fibhead = Pt(Fi, .15, 6, 8)
both('Superficial fibular nerve', 'nerves', 'Nerves of the leg', [fibhead, Pt(Fi, .5, 12, 10), Pt(T_, .85, 24, 22), Pt(T_, 1.02, 32, 18), Pt(MT1, .5, 0, -18, 12)], 1.4, 1.1, NERVE, 'Leg')
both('Deep fibular nerve', 'nerves', 'Nerves of the leg', [fibhead, Pt(T_, .4, 18, 12), Pt(T_, .8, 20, 6), Pt(T_, 1.0, 24, 2), Pt(MT1, .45, 0, 10, 8)], 1.4, 1.1, NERVE, 'Leg')
mal = Pt(T_, 1.1, -4, -22)
both('Medial plantar nerve', 'nerves', 'Nerves of the leg', [mal, Pt(MT1, 0, 0, 2, -12), Pt(MT1, .8, 0, 2, -10)], 1.4, 1.1, NERVE, 'Leg')
both('Lateral plantar nerve', 'nerves', 'Nerves of the leg', [mal, Pt('Right calcaneus', .5, 0, 0, -6) + [0, 0, 0], Pt(MT5, .2, 0, 0, -10), Pt(MT5, .8, 0, 0, -8)], 1.3, 1.0, NERVE, 'Leg')
isch = lowest(hipR, 30)
both('Pudendal nerve', 'nerves', 'Nerves of the leg', [sci0, isch + [14, 6, 30], isch + [18, -14, 6], np.array([-6, isch[1] - 30, isch[2] + 4])], 1.5, 1.2, NERVE, 'Leg')
# split the fibular nerve label: common part only to the fibular neck
for p in PARTS:
    if p['name'] == 'Common fibular nerve': pass

# ---------------------------------------------------------------- more vessels
hv4 = {p['full']: v for p, v, f in load_atlas('heart')}
da = hv4.get('Descending thoracic aorta'); ivc4 = hv4.get('Inferior vena cava')
bif = (highest(ENDS[('Common iliac artery', 'R')], 20) + highest(ENDS[('Common iliac artery', 'L')], 20)) / 2
if da is not None:
    top = lowest(da, 30); pts = [top + [0, 0, 5]] + [top + (bif - top) * k for k in (.25, .5, .75)] + [bif + [0, 0, 6]]
    v, f = tube(pts, 9.5, 8.0, rad=14, per=6); add('Abdominal aorta', 'vessels', 'Arteries', v, f, ARTC)
vb = (highest(ENDS[('Common iliac vein', 'R')], 20) + highest(ENDS[('Common iliac vein', 'L')], 20)) / 2
if ivc4 is not None:
    ivt = lowest(ivc4, 30); pts = [vb + [0, 0, 6]] + [vb + (ivt - vb) * k + [-4 * np.sin(k * np.pi), 0, 0] for k in (.3, .6, .85)] + [ivt + [0, 0, 6]]
    v, f = tube(pts, 10, 11, rad=14, per=6); add('Inferior vena cava (abdominal)', 'vessels', 'Veins', v, f, VEINC)
smv = ENDS[('Superior mesenteric vein', '')]; liv = org['Liver']
pv0 = highest(smv, 20); pv1 = np.array([np.quantile(liv[:, 0], .35), np.median(liv[:, 1]), np.quantile(liv[:, 2], .25)])
v, f = tube([pv0, (pv0 + pv1) / 2 + [0, -6, 4], pv1], 6.5, 6.0, rad=12, per=8); add('Hepatic portal vein', 'vessels', 'Veins', v, f, [0.32, 0.3, 0.7])
subR = ENDS[('Subclavian artery', 'R')]
vert = [highest(subR[subR[:, 0] > np.quantile(subR[:, 0], .6)], 10) + [0, 0, 4]] + [CAN[k] + [-24, -10, 0] for k in (5, 4, 3, 2, 1)] + [CAN[0] + [-18, -6, 8], medulla + [-6, -14, -10]]
both('Vertebral artery', 'vessels', 'Arteries', vert, 1.9, 1.6, ARTC)
both('Deep femoral artery', 'vessels', 'Arteries', [Pt(F_, .1, 38, -38), Pt(F_, .2, 18, -26), Pt(F_, .45, -6, -18), Pt(F_, .7, -18, -10)], 2.6, 1.8, ARTC, 'Leg')
both('Dorsalis pedis artery', 'vessels', 'Arteries', [Pt(T_, 1.0, 22, 0), Pt(T_, 1.08, 30, -2), Pt(MT1, .2, 0, 12, 10), Pt(MT1, .5, 0, 10, 8)], 1.5, 1.2, ARTC, 'Leg')
MC = ['Right second metacarpal bone', 'Right third metacarpal bone', 'Right fourth metacarpal bone', 'Right fifth metacarpal bone']
if all(m in BONES for m in MC):
    arch = [Pt(U, 1.1, 9, 4), Pt(MC[3], .45, 9, 0), Pt(MC[2], .55, 10, 0), Pt(MC[1], .55, 10, 0), Pt(MC[0], .5, 10, 0), Pt(R_, 1.1, 8, 0)]
    both('Superficial palmar arch', 'vessels', 'Arteries', arch, 1.2, 1.2, ARTC, 'Arm')
both('Axillary & brachial veins', 'vessels', 'Veins', [ax + [0, -10, 8], Pt(H, .15, 6, -28), Pt(H, .5, 6, -21), Pt(H, .85, 12, -15), Pt(H, .98, 16, -7)], 2.6, 2.0, VEINC, 'Arm')
angle = ext_pt(mandR, [-.4, .5, -1])
ejv = [surf(angle + [0, 0, 6], [-1, 0, 0]), surf(c[3] + [-30, -20, 0], [-1, -0.4, 0]), surf(c[5] + [-50, -30, 0], [-1, -0.3, 0.2]), lowest(ENDS[('Subclavian vein', 'R')], 1) * 0 + highest(ENDS[('Subclavian vein', 'R')][ENDS[('Subclavian vein', 'R')][:, 0] < np.quantile(ENDS[('Subclavian vein', 'R')][:, 0], .3)], 10)]
both('External jugular vein', 'vessels', 'Veins', ejv, 2.0, 2.4, VEINC)
ssv = [surf(Pt(Fi, 1.04, -10, 6), -FT[2] * .3 + FT[3] * .5 + np.array([0, .6, 0])), surf(Pt(T_, .7, 0, 0), np.array([0, 1.0, 0]) - TT[2] * .2), surf(Pt(T_, .35, 0, 0), np.array([0, 1.0, 0])), Pt(T_, .02, -32, -4)]
both('Small saphenous vein', 'vessels', 'Veins', ssv, 2.0, 2.4, VEINC, 'Leg')
# ---------------------------------------------------------------- shrink-wrap the skin around everything inside it
DO_WRAP = False
SKIP_G = {'Eyes', 'Teeth', 'Skin'}; SKIP_N = {'Lips', 'Gums', 'Nasal cartilages', 'Hair', 'Eyebrows', 'Pubic hair'}
def wrap(v, f, iters=3):
    Q = []; MQ = []
    for p in PARTS:
        if p['g'] in SKIP_G or p['name'] in SKIP_N: continue
        q = p['v'][::2] if len(p['v']) > 200 else p['v']; Q.append(q); MQ.append(np.full(len(q), 3.0 if p['sys'] in ('bones', 'cartilage') else 4.6))
    Q = np.vstack(Q); MQ = np.concatenate(MQ)
    DIRS = np.array([[0, -1, 0.05], [0, 1, 0.05], [0.05, 0.02, -1.0]]); DIRS /= np.linalg.norm(DIRS, axis=1)[:, None]
    for it in range(iters):
        m = trimesh.Trimesh(v, f, process=False); vn = np.asarray(m.vertex_normals)
        votes = np.zeros(len(Q), int)
        for dvec in DIRS:
            _, ri = m.ray.intersects_id(Q, np.tile(dvec, (len(Q), 1)), multiple_hits=True, return_locations=False)
            votes += np.bincount(ri, minlength=len(Q)) % 2
        inside = votes >= 2
        dens = np.vstack([v, m.triangles_center]); kd = cKDTree(dens); dist = kd.query(Q)[0]
        viol = np.where(inside, MQ - dist, MQ + dist); bad = viol > 0.3
        kv = cKDTree(v); disp = np.zeros(len(v))
        for qq, vv in zip(Q[bad], viol[bad]):
            js = kv.query_ball_point(qq, max(14.0, vv * 2.2))
            if not js: continue
            dd = np.linalg.norm(v[js] - qq, axis=1); R = max(14.0, vv * 2.2); w = np.clip(1 - (dd / R) ** 2, 0, 1) ** 2
            disp[js] = np.maximum(disp[js], np.minimum(vv, 12.0) * w)
        print('wrap iter', it, 'outside pts', int((~inside).sum()), 'violating', int(bad.sum()), 'moved verts', int((disp > 0.05).sum()), 'max disp', round(disp.max(), 1))
        if bad.sum() < 50: break
        v = v + vn * disp[:, None]
    return v
def inflate(v, f, iters=2):
    tgt = [(p['v'], p['f']) for p in PARTS if p['sys'] in ('muscles', 'bones', 'cartilage', 'vessels', 'nerves', 'organs') and p['g'] not in SKIP_G and p['name'] not in SKIP_N]
    TV, TF = mergem(tgt); T = trimesh.Trimesh(TV, TF, process=False)
    for it in range(iters):
        m = trimesh.Trimesh(v, f, process=False); vn = np.asarray(m.vertex_normals)
        loc, ri, ti = T.ray.intersects_location(v - vn * 0.5, vn, multiple_hits=False)
        disp = np.zeros(len(v))
        if len(ri):
            dist = np.einsum('ij,ij->i', loc - v[ri], vn[ri]); exiting = np.einsum('ij,ij->i', T.face_normals[ti], vn[ri]) > 0.2
            ok = exiting & (dist > -0.5) & (dist < 25)
            np.maximum.at(disp, ri[ok], dist[ok] + 2.5)
        # smooth the displacement over the surface so the skin bulges instead of spiking
        nb = trimesh.Trimesh(v, f, process=False).vertex_neighbors
        for _ in range(6):
            disp = np.maximum(disp, np.array([disp[n].mean() * 0.85 if len(n) else 0 for n in nb]))
        print('inflate iter', it, 'verts pushed', int((disp > 0.1).sum()), 'max', round(disp.max(), 1))
        if disp.max() < 0.3: break
        v = v + vn * disp[:, None]
    return v
for p in (PARTS if DO_WRAP else []):
    if p['name'] == 'Skin':
        p['v'] = inflate(p['v'], p['f'])
        if p['lite'] is not None: p['lite'] = (inflate(p['lite'][0], p['lite'][1]), p['lite'][1])
for p in (PARTS if DO_WRAP else []):
    if p['name'] == 'Skin':
        p['v'] = wrap(p['v'], p['f'])
        if p['lite'] is not None: p['lite'] = (wrap(p['lite'][0], p['lite'][1], 3), p['lite'][1])

# ---------------------------------------------------------------- write
def to3(v): return np.c_[v[:, 0], v[:, 2], -v[:, 1]] / 1000.0
ORDN = {o: i + 1 for i, o in enumerate(['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'])}
def label(full):
    w = full.lower().split()
    for reg, ch in (('cervical', 'C'), ('thoracic', 'T'), ('lumbar', 'L')):
        if len(w) >= 3 and w[1] == reg and w[2] == 'vertebra' and w[0] in ORDN: return ch + str(ORDN[w[0]])
    if w and w[-1] == 'rib' and len(w) >= 2 and w[-2] in ORDN: return '#' + str(ORDN[w[-2]])
    return ''
# ---------------------------------------------------------------- baked ambient occlusion
def _hemi(n=14):
    # cosine-weighted directions around +Z (golden spiral)
    i = np.arange(n) + 0.5; r = np.sqrt(i / n); th = np.pi * (1 + 5 ** 0.5) * i
    return np.c_[r * np.cos(th), r * np.sin(th), np.sqrt(1 - r * r)]
HEMI = _hemi()
def bake_ao(meshes, R):
    """meshes: list of (v, f) in mm. Returns list of per-vertex AO in 0..1 (1 = open)."""
    V, F = mergem(meshes); M = trimesh.Trimesh(V, F, process=False)
    out = []
    for v, f in meshes:
        n = np.array(trimesh.Trimesh(v, f, process=False).vertex_normals, dtype=float)
        n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9
        a = np.where(np.abs(n[:, 2:3]) < 0.9, [[0, 0, 1.0]], [[1.0, 0, 0]]); t = np.cross(n, a); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; b = np.cross(n, t)
        best = np.zeros(len(v))
        for sgn in (1, -1):
            nn = n * sgn; occ = np.zeros(len(v))
            for d in HEMI:
                dirs = t * d[0] + b * d[1] + nn * d[2]
                org = v + nn * 0.35
                loc, ri, _ = M.ray.intersects_location(org, dirs, multiple_hits=False)
                if len(ri):
                    dist = np.linalg.norm(loc - org[ri], axis=1); w = np.clip(1 - dist / R, 0, 1)
                    np.add.at(occ, ri, w)
            best = np.maximum(best, 1 - occ / len(HEMI))
        out.append(best)
    return out
AO_R = {'skin': 70.0, 'muscles': 28.0, 'bones': 22.0, 'organs': 30.0, 'vessels': 18.0, 'nerves': 22.0, 'cartilage': 18.0}

def write(path, lite):
    allv = np.vstack([to3(p['v']) for p in PARTS]); lo = allv.min(0) - 1e-4; hi = allv.max(0) + 1e-4; sc = (hi - lo) / 65535
    MESH = []
    for p in PARTS:
        v, f = p['v'], p['f']
        if lite:
            if p['lite'] is not None: v, f = p['lite']
            elif len(f) > 240: v, f = decimate(v, f, max(120, int(len(f) * 0.45)))
        MESH.append((v, f))
    AO = [None] * len(PARTS)
    import time
    for sysn, R in AO_R.items():
        ids = [i for i, p in enumerate(PARTS) if p['sys'] == sysn]
        t0 = time.time(); res = bake_ao([MESH[i] for i in ids], R)
        for i, a in zip(ids, res): AO[i] = a
        print('  ao', sysn, len(ids), 'parts', round(time.time() - t0, 1), 's')
    # pieces added to an existing mesh (the female vulva on the skin) take the occlusion of the skin around
    # them, so they do not look brighter than the old surface they overlap
    for i, p in enumerate(PARTS):
        if p.get('ao_tail'):
            k = p['ao_tail'][1 if lite else 0]; v, f = MESH[i]
            ref = np.unique(f[(f < k).all(1)]); ref = ref[ref < k]
            if k and len(ref) and len(v) > k:
                _, j = cKDTree(v[ref]).query(v[k:], 16)
                AO[i] = np.r_[AO[i][:k], AO[i][ref][j].mean(1)]
    meta = []; blobs = []
    for p, (v, f), ao in zip(PARTS, MESH, AO):
        q = np.round((to3(v) - lo) / sc).clip(0, 65535).astype('<u2')
        big = len(v) > 65535
        idx = f.astype('<u4' if big else '<u2')
        a8 = np.round(np.clip(ao, 0, 1) * 255).astype('u1')
        b1 = q.tobytes(); b1 += b'\0' * ((-len(b1)) % 4); b2 = idx.tobytes(); b2 += b'\0' * ((-len(b2)) % 4); b3 = a8.tobytes(); b3 += b'\0' * ((-len(b3)) % 4)
        blobs += [b1, b2, b3]
        meta.append(dict(n=p['name'], fu=p['full'], s=p['sys'], g=p['g'], u=p['sub'], d=p['side'], c=p['color'], nv=len(v), nt=len(f), b=int(big), lb=label(p['full'])))
    head = json.dumps(dict(v=2, lo=lo.round(6).tolist(), hi=hi.round(6).tolist(), parts=meta), separators=(',', ':')).encode()
    head += b' ' * ((-len(head)) % 4)
    data = b'ANT2' + struct.pack('<I', len(head)) + head + b''.join(blobs)
    with gzip.open(path, 'wb', compresslevel=9) as fh: fh.write(data)
    print(path, len(PARTS), 'parts', sum(m['nt'] for m in meta), 'tris', round(len(data) / 1e6, 2), 'MB raw', round(os.path.getsize(path) / 1e6, 2), 'MB gz')
if os.environ.get('DUMP'):
    import pickle; pickle.dump(dict(PARTS=PARTS, BONES=BONES), open(os.environ['DUMP'], 'wb'))
# ---------------------------------------------------------------- one smooth, closed skin (see remesh.py)
import remesh, female, copy
_patch = {k: copy.deepcopy(p) for k, p in ((p['name'], p) for p in PARTS) if k in ('Skin', 'Pubic hair')}
if not os.environ.get('SKIP_MALE'):
    female.male_pubic(PARTS); remesh.finish_skin(PARTS, decimate)
    write(OUT + 'body.bin.gz', False)
    write(OUT + 'body-lite.bin.gz', True)
for i, p in enumerate(PARTS):          # the female body starts again from the patchwork skin
    if p['name'] in _patch: PARTS[i] = _patch[p['name']]
# ---------------------------------------------------------------- female version
import female
def female_skin(P):
    V, F = remesh.clean_skin(P); remesh.set_skin(P, V, F, decimate)
PARTS[:] = female.make_female(PARTS, BONES, dict(tube=tube, mergem=mergem, decimate=decimate, components=components, submesh=submesh, skin=female_skin))
remesh.lift_hair(PARTS)
write(OUT + 'body-f.bin.gz', False)
write(OUT + 'body-f-lite.bin.gz', True)
