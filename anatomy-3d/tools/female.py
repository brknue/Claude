"""Female version of the Anatomy 3D body.

BodyParts3D (and Z-Anatomy, which is built on it) only model a male body, and no openly licensed
female anatomy meshes exist, so the female body is derived here:

1. Male reproductive organs are removed; the genital skin is flattened and refilled as a smooth vulva region.
2. Female reproductive organs, mammary glands and their vessels are modelled (marching cubes / tubes),
   placed between bladder, rectum and pelvis.
3. The whole body is warped to female proportions with a thin-plate spline fitted to bone landmarks:
   wider, lower pelvis, legs angled in from the wider hips, narrower shoulders and rib cage,
   slightly smaller skull, about 6 % shorter overall.
4. The skin gets breasts, nipples and areolae, wider hips, rounder buttocks and a narrower waist.
All coordinates are millimetres in the BodyParts3D frame: x = left(+)/right(-), y = back(+)/front(-), z = up.
"""
import copy
import numpy as np
import trimesh
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
from skimage import measure

MALE_ONLY = {'Prostate', 'Testis', 'Epididymis', 'Deferent duct', 'Seminal vesicle', 'Penis', 'Urethra'}
PINK = [0.86, 0.55, 0.52]


# ---------------------------------------------------------------- small helpers
def sdf_mesh(f, lo, hi, step=1.2, target=None, decimate=None):
    lo = np.asarray(lo, float); hi = np.asarray(hi, float)
    xs = np.arange(lo[0], hi[0] + step, step); ys = np.arange(lo[1], hi[1] + step, step); zs = np.arange(lo[2], hi[2] + step, step)
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')
    vol = f(X, Y, Z)
    v, faces, _, _ = measure.marching_cubes(vol, 0.0, spacing=(step, step, step))
    v = v + lo
    # outward winding (positive enclosed volume)
    if trimesh.Trimesh(v, faces, process=False).volume < 0: faces = faces[:, ::-1]
    if target and decimate and len(faces) > target: v, faces = decimate(v, faces, target)
    return np.asarray(v, float), np.asarray(faces, np.int64)


def ell(X, Y, Z, c, r, R=None):
    dx, dy, dz = X - c[0], Y - c[1], Z - c[2]
    if R is not None:
        dx, dy, dz = (R[0][0] * dx + R[0][1] * dy + R[0][2] * dz, R[1][0] * dx + R[1][1] * dy + R[1][2] * dz, R[2][0] * dx + R[2][1] * dy + R[2][2] * dz)
    k0 = np.sqrt((dx / r[0]) ** 2 + (dy / r[1]) ** 2 + (dz / r[2]) ** 2)
    k1 = np.sqrt((dx / r[0] ** 2) ** 2 + (dy / r[1] ** 2) ** 2 + (dz / r[2] ** 2) ** 2) + 1e-9
    return k0 * (k0 - 1) / k1


def cap(X, Y, Z, a, b, ra, rb):
    a = np.asarray(a, float); b = np.asarray(b, float); ba = b - a
    px, py, pz = X - a[0], Y - a[1], Z - a[2]
    h = np.clip((px * ba[0] + py * ba[1] + pz * ba[2]) / (ba @ ba), 0, 1)
    qx, qy, qz = px - ba[0] * h, py - ba[1] * h, pz - ba[2] * h
    return np.sqrt(qx * qx + qy * qy + qz * qz) - (ra + (rb - ra) * h)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def basis(u, up=(0, 0, 1)):
    u = np.asarray(u, float); u /= np.linalg.norm(u)
    v = np.asarray(up, float) - u * (np.dot(up, u)); v /= np.linalg.norm(v); w = np.cross(u, v)
    return np.array([u, v, w])


def neighbors(nv, f):
    e = np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]
    e = np.r_[e, e[:, ::-1]]
    import scipy.sparse as sp
    A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(nv, nv)).tocsr()
    A.data[:] = 1.0
    return A


def vnormals(v, f):
    """Vertex normals that are shared across seams: the skin is made of many separate patches whose
    border vertices coincide, and per-patch normals would push neighbouring borders apart."""
    m = trimesh.Trimesh(v, f, process=False)
    fn = m.face_normals * m.area_faces[:, None]
    grp = np.round(v / 0.4).astype(np.int64)
    _, inv = np.unique(grp, axis=0, return_inverse=True); inv = inv.ravel()
    acc = np.zeros((inv.max() + 1, 3))
    for k in range(3): np.add.at(acc, inv[f[:, k]], fn)
    n = acc[inv]; return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)


# ---------------------------------------------------------------- 1. genital skin -> smooth vulva region (male frame)
def wsmooth(v, f, wt, iters=20, lam=0.5, mu=-0.53):
    """Taubin smoothing on the welded mesh (patch seams move together), weighted per vertex."""
    grp = np.round(v / 0.4).astype(np.int64)
    _, inv = np.unique(grp, axis=0, return_inverse=True); inv = inv.ravel(); G = inv.max() + 1
    cnt = np.bincount(inv, minlength=G).astype(float)
    gv = np.zeros((G, 3)); np.add.at(gv, inv, v); gv /= cnt[:, None]
    gw = np.zeros(G); np.add.at(gw, inv, wt); gw /= cnt
    A = neighbors(G, inv[f]); deg = np.asarray(A.sum(1)).ravel() + 1e-9
    g0 = gv.copy()
    for _ in range(iters):
        for k in (lam, mu): gv = gv + (k * gw)[:, None] * ((A @ gv) / deg[:, None] - gv)
    return v + (gv - g0)[inv]


def vulva_sdf(X, Y, Z):
    """Mons pubis and labia majora as one smooth solid (male frame, mm). Its edges sink into the
    thighs, the groin and the lower belly, so it closes the gap left by the removed male genitals."""
    mons = ell(X, Y, Z, (0, -122, 797), (46, 42, 36))
    lab = cap(X, Y, Z, (0, -100, 778), (0, -62, 700), 17, 14)
    groin = ell(X, Y, Z, (0, -58, 742), (46, 30, 56))
    thighs = np.minimum(ell(X, Y, Z, (30, -88, 732), (16, 30, 44)), ell(X, Y, Z, (-30, -88, 732), (16, 30, 44)))
    d = smin(smin(smin(mons, lab, 34), groin, 14), thighs, 12)
    # pudendal cleft between the labia majora: a narrow groove in the outer few millimetres
    slot = np.abs(X) / 1.8 - 1 + np.maximum(0, (Z - 766) / 5) + np.maximum(0, (706 - Z) / 5)
    cleft = np.maximum(slot, -(d + 6.5))
    return np.maximum(d, -cleft)


def fill_genitals(v, f, male_parts, decimate=None, target=None):
    """Remove the penis and scrotum skin and close the gap with a sculpted vulva solid (see vulva_sdf).
    The BodyParts3D skin is itself made of overlapping patches, so the new piece simply overlaps the
    skin around it; leftovers of the old surface end up hidden inside it."""
    G = np.vstack([p['v'] for p in male_parts if p['name'] in ('Penis', 'Testis', 'Epididymis')])
    d, _ = cKDTree(G).query(v)
    # the penis and scrotum sit between |x| < 26 mm; the groin and thigh skin beside them stays
    mid = np.abs(v[:, 0]) < 26
    gone = mid & (v[:, 2] < 805) & ((d < 20) | ((v[:, 1] < -125) & (v[:, 2] > 650) & (d < 40)))
    # loose skin patches around the genitals (the skin is many small patches): drop them, the solid covers the spot
    from scipy.sparse.csgraph import connected_components
    _, lab = connected_components(neighbors(len(v), f)); big = np.bincount(lab).argmax()
    cen = v[f].mean(1); dc, _ = cKDTree(G).query(cen)
    f = f[~gone[f].any(1) & ~((lab[f[:, 0]] != big) & (dc < 45) & (cen[:, 2] < 805) & (np.abs(cen[:, 0]) < 26))]
    pv, pf = sdf_mesh(vulva_sdf, (-62, -175, 650), (62, -10, 830), 1.0)
    if target and decimate and len(pf) > target: pv, pf = decimate(pv, pf, target)
    return np.r_[v, pv], np.r_[f, pf + len(v)]


# ---------------------------------------------------------------- 2. female organs (male frame)
def female_organs(H, rect_c):
    dec = H['decimate']; tube = H['tube']; mergem = H['mergem']
    out = []
    def add(name, sys_, g, v, f, color, sub='Reproductive', side='', full=None):
        out.append(dict(name=name, full=full or name, sys=sys_, g=g, sub=sub, side=side, color=color, v=np.asarray(v, float), f=np.asarray(f, np.int64), lite=None))
    C = np.array([0.0, -62.0, 800.0])          # cervix (external os region)
    F = np.array([0.0, -100.0, 868.0])         # fundus of uterus (anteverted, resting on the bladder)
    ax = (F - C) / np.linalg.norm(F - C); Bu = basis(ax, (0, 1, 0))
    L = np.linalg.norm(F - C)
    # uterus body + fundus (pear), separate cervix
    def uterus(X, Y, Z):
        d = ell(X, Y, Z, C + ax * L * 0.62, [L * 0.42, 26, 17], Bu[[0, 2, 1]] if False else Bu)
        d = smin(d, cap(X, Y, Z, C + ax * 22, C + ax * L * 0.55, 13, 22), 10)
        return np.maximum(d, -(np.einsum('i,i...->...', ax, np.stack([X - C[0], Y - C[1], Z - C[2]])) - 20))
    blo = np.minimum(C, F) - 50; bhi = np.maximum(C, F) + 50
    v, fc = sdf_mesh(uterus, blo, bhi, 1.3, 5000, dec)
    add('Uterus', 'organs', 'Reproductive organs', v, fc, [0.78, 0.42, 0.42], full='Uterus (body and fundus)')
    def cervix(X, Y, Z):
        d = cap(X, Y, Z, C - ax * 6, C + ax * 24, 12.5, 13.5)
        return d
    v, fc = sdf_mesh(cervix, C - 30, C + 40, 1.0, 1800, dec)
    add('Cervix of uterus', 'organs', 'Reproductive organs', v, fc, [0.84, 0.52, 0.52])
    # vagina: flattened tube from cervix to vestibule
    V0 = np.array([0.0, -100.0, 732.0])
    pts = [C - ax * 4, C + (V0 - C) * 0.35 + np.array([0, 4, 0]), C + (V0 - C) * 0.7 + np.array([0, 2, 0]), V0]
    v, fc = tube(pts, 12.0, 9.5, rad=20, per=8)
    # flatten front-back (H-shaped canal): squeeze along the local front-back axis
    vc = v.copy(); mid = np.array([0, 0, 0.0])
    t = (V0 - C) / np.linalg.norm(V0 - C); fb = np.cross(t, [1.0, 0, 0]); fb /= np.linalg.norm(fb)
    proj = np.array([np.interp(np.dot(p - C, t), [0, np.linalg.norm(V0 - C)], [0, 1]) for p in vc])
    cen = C[None, :] + proj[:, None] * (V0 - C)[None, :]
    off = vc - cen; k = off @ fb
    vc = vc - fb[None, :] * (k * 0.55)[:, None]
    add('Vagina', 'organs', 'Reproductive organs', vc, fc, [0.86, 0.56, 0.56])
    # ovaries, uterine tubes, fimbriae, ligaments (left, then mirrored)
    def side(sgn):
        s = 'L' if sgn > 0 else 'R'; pre = 'Left ' if sgn > 0 else 'Right '
        ov = np.array([sgn * 54.0, -66.0, 842.0])
        Ro = basis([0.25 * sgn, 0.3, 1.0], (1, 0, 0))
        v, fc = sdf_mesh(lambda X, Y, Z: ell(X, Y, Z, ov, [17, 9, 11], Ro), ov - 22, ov + 22, 0.9, 1400, dec)
        add('Ovary', 'organs', 'Reproductive organs', v, fc, [0.93, 0.80, 0.72], side=s, full=pre + 'ovary')
        horn = F + Bu[2] * 0 + np.array([sgn * 24.0, 4.0, -6.0])
        tp = [horn, horn + [sgn * 22, 6, 10], [sgn * 58, -82, ov[2] + 20], [sgn * 74, -66, ov[2] + 10], [sgn * 68, -54, ov[2] - 4]]
        v, fc = tube(tp, 2.2, 4.8, rad=12, per=10)
        add('Uterine tube', 'organs', 'Reproductive organs', v, fc, [0.85, 0.55, 0.52], side=s, full=pre + 'uterine (fallopian) tube')
        end = np.array(tp[-1], float); fms = []
        for k in range(9):
            a = 2 * np.pi * k / 9; d = np.array([np.cos(a) * 0.8, 0.6, np.sin(a) * 0.8]); d /= np.linalg.norm(d)
            fms.append(tube([end, end + d * 6 + [0, 0, -2], end + d * 11 + [0, 3, -5]], 1.2, 0.6, rad=6, per=4))
        v, fc = mergem(fms)
        add('Fimbriae of uterine tube', 'organs', 'Reproductive organs', v, fc, [0.88, 0.58, 0.55], side=s, full='Fimbriae of ' + pre.lower() + 'uterine tube')
        v, fc = tube([ov + [-sgn * 14, -4, -2], horn + [0, 2, -14]], 2.4, 2.4, rad=8, per=6)
        add('Ovarian ligament', 'cartilage', 'Reproductive organs', v, fc, [0.92, 0.88, 0.8], side=s, full=pre + 'ovarian ligament')
        v, fc = tube([horn + [0, -4, -4], horn + [sgn * 30, -28, -4], [sgn * 62, -122, 852], [sgn * 34, -150, 812]], 2.0, 2.0, rad=8, per=8)
        add('Round ligament of uterus', 'cartilage', 'Reproductive organs', v, fc, [0.92, 0.88, 0.8], side=s, full=pre + 'round ligament of uterus')
        # vestibular bulb, labia, crus of clitoris
        bulb = np.array([sgn * 13.0, -126.0, 748.0])
        v, fc = sdf_mesh(lambda X, Y, Z: ell(X, Y, Z, bulb, [5, 9, 16], basis([0, 0.35, 1.0], (1, 0, 0))), bulb - 20, bulb + 20, 0.8, 900, dec)
        add('Vestibular bulb', 'organs', 'Reproductive organs', v, fc, [0.72, 0.38, 0.42], sub='External genitalia', side=s, full=pre + 'vestibular bulb')
        v, fc = tube([np.array([0, -146.0, 770.0]), [sgn * 18, -128, 764], [sgn * 34, -108, 752], [sgn * 42, -92, 742]], 3.4, 2.2, rad=10, per=8)
        add('Crus of clitoris', 'organs', 'Reproductive organs', v, fc, [0.72, 0.38, 0.42], sub='External genitalia', side=s, full=pre + 'crus of clitoris')
        lm = np.array([sgn * 13.0, -146.0, 752.0])
        v, fc = sdf_mesh(lambda X, Y, Z: ell(X, Y, Z, lm, [6, 9, 22], basis([0, 0.55, 1.0], (1, 0, 0))), lm - 30, lm + 30, 0.9, 1400, dec)
        add('Labium majus', 'organs', 'Reproductive organs', v, fc, [0.86, 0.62, 0.56], sub='External genitalia', side=s, full=pre + 'labium majus')
        ln = np.array([sgn * 6.0, -142.0, 748.0])
        v, fc = sdf_mesh(lambda X, Y, Z: ell(X, Y, Z, ln, [2.2, 9, 17], basis([0, 0.5, 1.0], (1, 0, 0))), ln - 22, ln + 22, 0.6, 900, dec)
        add('Labium minus', 'organs', 'Reproductive organs', v, fc, [0.80, 0.46, 0.48], sub='External genitalia', side=s, full=pre + 'labium minus')
    side(1); side(-1)
    # clitoris (glans + body)
    v, fc = tube([np.array([0, -158.0, 760.0]), [0, -152, 768], [0, -144, 772]], 3.0, 3.8, rad=12, per=6)
    g = trimesh.creation.icosphere(2, 3.4); gv = np.asarray(g.vertices) + [0, -159.0, 758.0]
    v, fc = mergem([(v, fc), (gv, np.asarray(g.faces))])
    add('Clitoris', 'organs', 'Reproductive organs', v, fc, [0.78, 0.42, 0.46], sub='External genitalia')
    # the external parts were placed against the old skin line; the vulva surface sits about 35 mm further back
    for p in out:
        if p['sub'] == 'External genitalia': p['v'] = p['v'] + [0, 35.0, -8.0]
    # female urethra (short)
    v, fc = tube([[0, -96.0, 792.0], [0, -102, 770], [0, -106, 752], [0, -108, 741]], 3.2, 2.6, rad=10, per=6)
    add('Urethra', 'organs', 'Kidneys & bladder', v, fc, [0.85, 0.7, 0.55], sub='Urinary', full='Female urethra')
    return out, F, C


def pubic_layer(skv, skf, A2, B2, C2, st, zmin=-1e9):
    """A thin, slightly uneven layer of pubic hair draped over the skin inside the triangle A2 B2 C2 ((x, z) in mm, seen from the front)."""
    skm = trimesh.Trimesh(skv, skf, process=False)
    xs_ = np.arange(min(A2[0], C2[0]) - st, max(B2[0], C2[0]) + st, st)
    zs_ = np.arange(C2[1] - st, max(A2[1], B2[1]) + st, st)
    GX, GZ = np.meshgrid(xs_, zs_)
    g = np.c_[GX.ravel(), GZ.ravel()]
    # inside the triangle (barycentric), with a ragged edge
    T = np.array([B2 - A2, C2 - A2]).T; uvw = np.linalg.solve(T, (g - A2).T).T
    rng = np.random.default_rng(7); jag = rng.uniform(-0.035, 0.035, len(g)) + 0.03 * np.sin(g[:, 0] * 0.9) * np.sin(g[:, 1] * 0.7)
    ins = (uvw[:, 0] > -0.02 + jag) & (uvw[:, 1] > -0.02 + jag) & (uvw.sum(1) < 1.02 + jag) & (g[:, 1] > zmin + 3 * jag / 0.035)
    org = np.c_[g[:, 0], np.full(len(g), -400.0), g[:, 1]]
    loc, ir, tr = skm.ray.intersects_location(org, np.tile([0, 1.0, 0], (len(g), 1)), multiple_hits=True)
    o_ = np.lexsort((loc[:, 1], ir)); loc, ir, tr = loc[o_], ir[o_], tr[o_]
    first = np.r_[True, ir[1:] != ir[:-1]]; loc, ir, tr = loc[first], ir[first], tr[first]   # frontmost hit per ray
    hit = np.zeros(len(g), bool); hit[ir] = True
    P3 = np.zeros((len(g), 3)); P3[ir] = loc; fn = np.zeros((len(g), 3)); fn[ir] = skm.face_normals[tr]
    fn = np.where((fn[:, 1] > 0)[:, None], -fn, fn)
    P3 = P3 + fn * (1.2 + rng.uniform(0, 1.2, len(g)))[:, None]
    ok = (ins & hit).reshape(GX.shape); idx = np.arange(len(g)).reshape(GX.shape)
    q = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
    a0 = idx[:-1, :-1][q]; a1 = idx[:-1, 1:][q]; b0 = idx[1:, :-1][q]; b1 = idx[1:, 1:][q]
    hf = np.r_[np.c_[a0, a1, b1], np.c_[a0, b1, b0]]
    used = np.unique(hf); re = -np.ones(len(g), int); re[used] = np.arange(len(used))
    hv_, hf_ = P3[used], re[hf]
    mm = trimesh.Trimesh(hv_, hf_, process=False)
    if mm.face_normals[:, 1].mean() > 0: hf_ = hf_[:, ::-1]
    return hv_, hf_


def male_pubic(P):
    """Replace the BodyParts3D pubic tuft (a few big spiky leaves) with a draped layer like the female one."""
    skin = [p for p in P if p['name'] == 'Skin'][0]
    A2, B2, C2 = np.array([-62.0, 848]), np.array([62.0, 848]), np.array([0.0, 760])
    for p in P:
        if p['name'] == 'Pubic hair':
            p['v'], p['f'] = pubic_layer(skin['v'], skin['f'], A2, B2, C2, 1.0, 792); p['tri'] = (A2, B2, C2, 792)
            p['lite'] = pubic_layer(skin['lite'][0], skin['lite'][1], A2, B2, C2, 1.8, 792) if skin['lite'] is not None else None


# ---------------------------------------------------------------- 3. female proportions (thin-plate spline from bone landmarks)
def female_warp(BONES):
    S, D = [], []
    def lm(v):
        c = v.mean(0); X = v - c; w, V = np.linalg.eigh(X.T @ X); a = V[:, -1]; pr = X @ a
        return np.array([c, v[pr <= np.quantile(pr, .02)].mean(0), v[pr >= np.quantile(pr, .98)].mean(0)])
    hipR = BONES['Right femur']; z_hip = hipR[:, 2].max() - 25; z_knee = hipR[:, 2].min() + 20
    pel_c = np.vstack([BONES['Right hip bone'], BONES['Left hip bone'], BONES['Sacrum']]).mean(0)
    sk = [k for k in BONES if k in ('Frontal bone', 'Occipital bone', 'Mandible') or k.endswith('parietal bone') or k.endswith('temporal bone')]
    sk_c = np.vstack([BONES[k] for k in sk]).mean(0)
    def rule(name, p):
        p = p.copy(); n = name.lower(); sx = np.sign(p[0]) if abs(p[0]) > 1 else 0
        if 'hip bone' in n or n in ('sacrum', 'coccyx'):
            p[0] *= 1.10; p[2] = pel_c[2] + (p[2] - pel_c[2]) * 0.93; p[1] = pel_c[1] + (p[1] - pel_c[1]) * 0.97
        elif any(k in n for k in ('femur', 'patella', 'tibia', 'fibula', 'talus', 'calcaneus', 'navicular', 'cuboid', 'cuneiform', 'metatarsal', 'toe', 'sesamoid')) or ('phalanx' in n and 'toe' in n):
            t = np.clip((p[2] - z_knee) / (z_hip - z_knee), 0, 1); side = np.sign(p[0])
            p[0] += side * 8.5 * t + side * 1.0 * (1 - t); p[2] -= 7.0 * t
        elif 'rib' in n or 'sternum' in n or 'costal' in n or n in ('xiphoid process', 'manubrium', 'body of sternum'):
            p[0] *= 0.95
        elif any(k in n for k in ('clavicle', 'scapula', 'humerus', 'radius', 'ulna', 'carpal', 'scaphoid', 'lunate', 'triquetral', 'pisiform', 'trapez', 'capitate', 'hamate', 'metacarpal', 'finger', 'thumb')):
            if 'clavicle' in n: p[0] *= 0.92
            else: p[0] -= np.sign(p[0]) * 14.0
        elif n in [k.lower() for k in sk] or any(k in n for k in ('nasal', 'maxilla', 'zygomatic', 'lacrimal', 'palatine', 'vomer', 'ethmoid', 'sphenoid', 'concha', 'hyoid')):
            p = sk_c + (p - sk_c) * 0.96
        return p
    for name, v in BONES.items():
        s = lm(v); S.append(s); D.append(np.array([rule(name, q) for q in s]))
    S = np.vstack(S); D = np.vstack(D)
    rb = RBFInterpolator(S, D - S, kernel='thin_plate_spline', smoothing=50.0)
    floor = min(v[:, 2].min() for v in BONES.values())
    def W(x):
        y = x + rb(x)
        y[:, 2] = floor + (y[:, 2] - floor) * 0.94; y[:, 0] *= 0.97; y[:, 1] *= 0.97
        return y
    return W


# ---------------------------------------------------------------- 4. skin shaping (female frame)
def bump(v, n, c, A, sig_up, sig_dn, power=2.4, dirf=None):
    u = v - c; r = np.linalg.norm(u, axis=1)
    # different reach above and below the centre, blended (a hard switch leaves a step on a fine mesh)
    sig = sig_dn + (sig_up - sig_dn) * np.clip(u[:, 2] / (0.6 * min(sig_up, sig_dn)) + 0.5, 0, 1)
    w = np.exp(-(r / sig) ** power)
    d = n if dirf is None else dirf(n)
    return d * (A * w)[:, None]


def make_female(PARTS, BONES, H):
    P = [copy.copy(p) for p in PARTS if not (p['name'] in MALE_ONLY or p['sub'] == 'Reproductive' and p['name'] != 'Urethra')]
    P = [p for p in P if p['name'] not in MALE_ONLY]
    male_parts = [p for p in PARTS if p['name'] in ('Penis', 'Testis', 'Epididymis')]
    rect = [p for p in PARTS if p['name'] == 'Rectum']
    rect_c = rect[0]['v'].mean(0) if rect else np.array([0, -40.0, 822])
    # 1. genital skin
    for p in P:
        if p['name'] == 'Skin':
            nf = len(p['f'])
            p['ao_tail'] = (len(p['v']), len(p['lite'][0]) if p['lite'] is not None else 0)
            p['v'], p['f'] = fill_genitals(p['v'], p['f'], male_parts, H['decimate'], 40000)
            if p['lite'] is not None:
                p['lite'] = fill_genitals(p['lite'][0], p['lite'][1], male_parts, H['decimate'], 16000)
    # 2. female organs
    org, F, C = female_organs(H, rect_c)
    # push intestine loops and bladder top away from the uterus so they do not intersect it
    for p in P:
        if p['g'] in ('Intestines',) or p['name'] in ('Urinary bladder',):
            for key in ('v',):
                v = p[key]; c = (F + C) / 2; d = v - c; r = np.linalg.norm(d, axis=1) + 1e-6
                push = np.clip(58 - r, 0, None) * 0.75; p[key] = v + d / r[:, None] * push[:, None]
            if p['lite'] is not None:
                v = p['lite'][0]; c = (F + C) / 2; d = v - c; r = np.linalg.norm(d, axis=1) + 1e-6
                p['lite'] = (v + d / r[:, None] * (np.clip(58 - r, 0, None) * 0.75)[:, None], p['lite'][1])
    P += org
    # 3. warp everything to female proportions
    W = female_warp(BONES)
    for p in P:
        p['v'] = W(p['v'])
        if p['lite'] is not None: p['lite'] = (W(p['lite'][0]), p['lite'][1])
    # the skin becomes one closed surface before it is shaped (H['skin'], see remesh.py): on the source patchwork
    # only some of the overlapping patches would move, leaving hollow breasts that the remesh then removes
    if H.get('skin'): H['skin'](P)
    # 4. skin shape: breasts, nipples, hips, buttocks, waist, vulva contour
    skin = [p for p in P if p['name'] == 'Skin'][0]
    sv0 = skin['v']; m = (np.abs(sv0[:, 0]) > 60) & (np.abs(sv0[:, 0]) < 120) & (sv0[:, 2] > 1080) & (sv0[:, 2] < 1210)
    nipples = []
    for sgn in (1, -1):
        mm = m & (np.sign(sv0[:, 0]) == sgn); q = sv0[mm][np.argmin(sv0[mm][:, 1])]
        nipples.append(q + np.array([sgn * 12.0, 0, -14.0]))
    femR = W(BONES['Right femur']); troch_z = femR[:, 2].max() - 40
    ARMK = ('humerus', 'radius', 'ulna', 'carpal', 'scaphoid', 'lunate', 'triquetral', 'pisiform', 'trapez', 'capitate', 'hamate', 'metacarpal', 'finger', 'thumb')
    bpts, blab = [], []
    for k, bv in BONES.items():
        wv = W(bv[::4]); bpts.append(wv); blab.append(np.full(len(wv), any(a in k.lower() for a in ARMK)))
    BP = np.vstack(bpts); BLAB = np.concatenate(blab); AKD = cKDTree(BP[BLAB]); TKD = cKDTree(BP[~BLAB])
    def trunkw(v):
        # 1 on the trunk and legs, 0 on the arms, with a soft 4 cm transition (an on/off switch leaves seams
        # on the fine skin mesh, for example on the thighs around the hands)
        return np.clip((AKD.query(v, workers=-1)[0] - TKD.query(v, workers=-1)[0]) / 40.0 + 0.5, 0, 1)
    def soft_normals(v, f, iters=40):
        # normals blurred over a few cm: displacing along the exact normals of the fine skin mesh would tear it
        # at existing creases (the male pectoral edge, the sternum groove) into steps
        import scipy.sparse as sp
        n0 = vnormals(v, f); N = len(v); e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
        A = sp.csr_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(N, N))
        A.data[:] = 1; A = sp.diags(1.0 / np.asarray(A.sum(1)).ravel()) @ A
        n = n0
        for _ in range(iters): n = 0.5 * n + 0.5 * (A @ n)
        return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)
    def shape(v, f):
        trunk = trunkw(v)[:, None]
        n = soft_normals(v, f); d = np.zeros_like(v)
        for c in nipples:
            sgn = np.sign(c[0])
            ax = np.array([s * 0.18 for s in [sgn]] + [-1.0, -0.12]); ax /= np.linalg.norm(ax)
            front = np.clip((-n[:, 1] + 0.25) / 0.55, 0, 1)[:, None]
            dirv = n * 0.55 + ax * 0.45; dirv /= np.linalg.norm(dirv, axis=1)[:, None]
            u = v - c; r = np.linalg.norm(u, axis=1); sig = 70.0 + 22.0 * np.clip(u[:, 2] / 60.0 + 0.5, 0, 1)   # fuller above the nipple, without a step
            d += dirv * (44.0 * np.exp(-(r / sig) ** 2.4))[:, None] * front * trunk
        v = v + d
        # soften the male chest contours (pectoral edges) inside the breasts
        sw = np.zeros(len(v))
        for c in nipples: sw = np.maximum(sw, np.exp(-(np.linalg.norm((v - c) * [1.0, 1.0, 1.4], axis=1) / 135.0) ** 2))
        v = wsmooth(v, f, sw * trunk[:, 0], 140)   # many passes: the clean skin mesh is fine (about 3 mm edges)
        # the male pectoral's sharp lower edge runs across the whole chest: plain (shrinking) smoothing over that
        # band removes it, which the feature-keeping smoothing above does not
        import scipy.sparse as sp
        mid = np.mean(nipples, 0); N = len(v); e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
        A = sp.csr_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(N, N))
        A.data[:] = 1; A = sp.diags(1.0 / np.asarray(A.sum(1)).ravel()) @ A
        q = (v - (mid + [0, 0, -45.0])) / [190.0, 400.0, 75.0]
        bw = (np.exp(-(q ** 2).sum(1) ** 1.5) * trunk[:, 0] * (v[:, 1] < mid[1] + 60))[:, None] * 0.6
        for _ in range(60): v = v + (A @ v - v) * bw
        n = soft_normals(v, f, 15); d = np.zeros_like(v)
        tips = []
        for c in nipples:
            mm = (np.linalg.norm(v - c, axis=1) < 60) & (np.sign(v[:, 0]) == np.sign(c[0])); k = np.where(mm)[0][np.argmin(v[mm][:, 1])]; tip = v[k]; tips.append(tip)
            d += bump(v, n, tip, 5.5, 6.5, 6.5, 2.0)
        for sgn in (1, -1):
            hipc = np.array([sgn * (np.abs(femR[:, 0]).max() + 30), np.median(femR[:, 1]), troch_z])
            d += bump(v, n, hipc, 17.0, 120.0, 150.0, 2.0) * (np.sign(v[:, 0]) == sgn)[:, None] * trunk
            butt = np.array([sgn * 62.0, v[:, 1].max() - 20, troch_z + 30])
            d += bump(v, n, butt, 14.0, 70.0, 80.0, 2.0) * (np.sign(v[:, 0]) == sgn)[:, None] * trunk
            waist = np.array([sgn * 125.0, -70.0, troch_z + 210])
            d += bump(v, n, waist, -9.0, 75.0, 75.0, 2.0) * (np.sign(v[:, 0]) == sgn)[:, None] * trunk
            thigh = np.array([sgn * 40.0, -60.0, troch_z - 120])
            d += bump(v, n, thigh, 5.0, 90.0, 90.0, 2.0) * trunk
        return v + d, tips
    skin['v'], tips = shape(skin['v'], skin['f'])
    if skin['lite'] is not None:
        lv, _ = shape(skin['lite'][0], skin['lite'][1]); skin['lite'] = (lv, skin['lite'][1])
    # pubic hair: a thin, slightly uneven layer over a triangle on the mons (the male tuft does not fit the new shape)
    tri3 = W(np.array([[-48.0, -160, 832], [48.0, -160, 832], [0.0, -140, 770]]))
    A2, B2, C2 = tri3[:, [0, 2]]
    for p in P:
        if p['name'] == 'Pubic hair':
            p['v'], p['f'] = pubic_layer(skin['v'], skin['f'], A2, B2, C2, 1.0); p['tri'] = (A2, B2, C2, -1e9)
            p['lite'] = pubic_layer(skin['lite'][0], skin['lite'][1], A2, B2, C2, 1.8) if skin['lite'] is not None else None
    # nipple & areola: a disc draped onto the skin (its own mesh, so it stays round on the coarse phone mesh too)
    def areola(sv_, sf_, tip, off):
        m = trimesh.Trimesh(sv_, sf_, process=False)
        nrm = vnormals(sv_, sf_)[np.argmin(np.linalg.norm(sv_ - tip, axis=1))]
        Bb = basis(nrm, (0, 0, 1)); e1, e2 = Bb[1], Bb[2]
        NR, NA = 10, 36; rr = np.linspace(0, 17.0, NR + 1)[1:]; aa = np.linspace(0, 2 * np.pi, NA, endpoint=False)
        pts = [tip] + [tip + r * (np.cos(a) * e1 + np.sin(a) * e2) for r in rr for a in aa]
        pts = np.array(pts)
        loc, ir, tri = m.ray.intersects_location(pts + nrm * 30, np.tile(-nrm, (len(pts), 1)), multiple_hits=True)
        dd = ((pts[ir] + nrm * 30 - loc) ** 2).sum(1); o_ = np.lexsort((dd, ir)); loc, ir, tri = loc[o_], ir[o_], tri[o_]
        first = np.r_[True, ir[1:] != ir[:-1]]; loc, ir, tri = loc[first], ir[first], tri[first]
        cp = pts.copy(); fn = np.tile(nrm, (len(pts), 1)); cp[ir] = loc; fn[ir] = m.face_normals[tri]
        rad = np.r_[0, np.repeat(rr, NA)]
        dome = 3.0 * np.exp(-(rad / 4.2) ** 2)
        pv = cp + fn * (off + dome)[:, None]
        f = [[0, 1 + (j + 1) % NA, 1 + j] for j in range(NA)]
        for i in range(NR - 1):
            for j in range(NA):
                a0 = 1 + i * NA + j; a1 = 1 + i * NA + (j + 1) % NA; b0 = a0 + NA; b1 = a1 + NA
                f += [[a0, a1, b1], [a0, b1, b0]]
        f = np.array(f)
        mm = trimesh.Trimesh(pv, f, process=False)
        if (mm.face_normals * nrm).sum(1).mean() < 0: f = f[:, ::-1]
        return pv, f
    for tip in tips:
        sgn = np.sign(tip[0]); s = 'L' if sgn > 0 else 'R'
        pv, pf = areola(skin['v'], skin['f'], tip, 0.9)
        lite = None
        if skin['lite'] is not None:
            lv_, lf_ = skin['lite']; ltip = lv_[np.argmin(np.linalg.norm(lv_ - tip, axis=1))]
            lite = areola(lv_, lf_, ltip, 1.4)
        P.append(dict(name='Nipple & areola', full=('Left' if sgn > 0 else 'Right') + ' nipple and areola', sys='skin', g='Breasts', sub='Breasts', side=s,
                      color=[0.71, 0.45, 0.40], v=pv, f=pf, lite=lite))
    # mammary glands: radial lobes + lactiferous ducts under each breast
    dec = H['decimate']; tube = H['tube']; mergem = H['mergem']
    sv = skin['v']; sn = vnormals(sv, skin['f'])
    for tip in tips:
        sgn = np.sign(tip[0]); s = 'L' if sgn > 0 else 'R'; pre = 'Left ' if sgn > 0 else 'Right '
        nn = np.array([sgn * 0.18, -1.0, -0.12]); nn /= np.linalg.norm(nn)
        base = tip - nn * 40; Bb = basis(nn, (0, 0, 1)); e1, e2 = Bb[1], Bb[2]
        lobes = []
        for j in range(15):
            a = 2 * np.pi * j / 15 + 0.2; rr = 30 + 7 * np.sin(j * 1.7)
            dir_ = np.cos(a) * e1 + np.sin(a) * e2
            lobes.append((base + dir_ * rr - nn * 4, base + dir_ * 9 + nn * 16, a))
        def glands(X, Y, Z):
            d = 1e9
            for outer, inner, a in lobes:
                d = smin(d, cap(X, Y, Z, outer, inner, 6.0, 4.0), 3.5)
            return d
        lo_ = base - 48; hi_ = base + 48
        v, f = sdf_mesh(glands, lo_, hi_, 1.3, 6000, dec)
        P.append(dict(name='Mammary gland', full=pre + 'mammary gland', sys='organs', g='Breasts', sub='Breasts', side=s, color=[0.93, 0.80, 0.62], v=v, f=f, lite=None))
        ducts = []
        for outer, inner, a in lobes:
            ducts.append(tube([outer, inner, tip - nn * 6, tip - nn * 1.5], 1.2, 1.5, rad=6, per=5))
        v, f = mergem(ducts)
        P.append(dict(name='Lactiferous ducts', full=pre + 'lactiferous ducts', sys='organs', g='Breasts', sub='Breasts', side=s, color=[0.96, 0.88, 0.78], v=v, f=f, lite=None))
    # ovarian and uterine vessels (female frame)
    ART = [0.78, 0.1, 0.12]; VEIN = [0.2, 0.32, 0.72]
    def part(name):
        return [p for p in P if p['full'] == name]
    def lowest(v, k=30): return v[np.argsort(v[:, 2])[:k]].mean(0)
    aorta = part('Abdominal aorta'); ivc = part('Inferior vena cava (abdominal)')
    ovs = {p['side']: p['v'].mean(0) for p in P if p['name'] == 'Ovary'}
    uter = [p for p in P if p['name'] == 'Uterus'][0]['v']; cerv = [p for p in P if p['name'] == 'Cervix of uterus'][0]['v'].mean(0)
    iia = {p['side']: p['v'] for p in P if p['name'] == 'Internal iliac artery'}
    for s, oc in ovs.items():
        sgn = 1 if s == 'L' else -1; pre = 'Left ' if s == 'L' else 'Right '
        if aorta:
            av = aorta[0]['v']; top = av[np.argsort(-av[:, 2])[:40]].mean(0); src = top + (lowest(av) - top) * 0.35
            v, f = tube([src + [sgn * 8, -4, 0], src + [sgn * 40, -10, -60], oc + [sgn * 30, 8, 60], oc + [sgn * 8, 2, 8]], 1.6, 1.4, rad=8, per=10)
            P.append(dict(name='Ovarian artery', full=pre + 'ovarian artery', sys='vessels', g='Arteries', sub='Reproductive', side=s, color=ART, v=v, f=f, lite=None))
        if ivc:
            iv = ivc[0]['v']; src = iv[np.argsort(-iv[:, 2])[:40]].mean(0); src = src + (lowest(iv) - src) * 0.3
            v, f = tube([src + [sgn * 6, 0, 0], src + [sgn * 46, 2, -60], oc + [sgn * 36, 14, 58], oc + [sgn * 10, 6, 6]], 2.2, 2.0, rad=8, per=10)
            P.append(dict(name='Ovarian vein', full=pre + 'ovarian vein', sys='vessels', g='Veins', sub='Reproductive', side=s, color=VEIN, v=v, f=f, lite=None))
        if s in iia:
            st = lowest(iia[s], 20); side_u = uter[np.argmin(np.abs(uter[:, 0] - sgn * 30) + np.abs(uter[:, 2] - (cerv[2] + 30)) * 0.5)]
            v, f = tube([st, st + (cerv - st) * 0.5 + [0, -6, -10], cerv + [sgn * 16, 0, 8], side_u + [sgn * 3, 0, 6], side_u + [sgn * 2, -4, 30]], 1.6, 1.3, rad=8, per=10)
            P.append(dict(name='Uterine artery', full=pre + 'uterine artery', sys='vessels', g='Arteries', sub='Reproductive', side=s, color=ART, v=v, f=f, lite=None))
    # female hair: shoulder-length, built around the warped head
    sv = skin['v']; head = sv[sv[:, 2] > sv[:, 2].max() - 215]
    head = head[np.abs(head[:, 0]) < 110]
    hc = (head.min(0) + head.max(0)) / 2; hr = (head.max(0) - head.min(0)) / 2
    hc[2] = head[:, 2].max() - hr[2] * 0.9
    HKD = cKDTree(sv[sv[:, 2] > hc[2] - 260])
    def hair(X, Y, Z):
        sh = X.shape; p = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
        dist = HKD.query(p)[0].reshape(sh)
        cap_ = ell(X, Y, Z, hc + [0, 9, 12], [hr[0] + 10, hr[1] + 15, hr[2] * 0.62 + 19])
        back = ell(X, Y, Z, hc + [0, hr[1] * 0.55, -hr[2] * 0.95], [hr[0] + 6, 24, hr[2] * 1.05])
        sides = np.minimum(ell(X, Y, Z, hc + [hr[0] + 2, 14, -hr[2] * 0.55], [13, hr[1] * 0.62, hr[2] * 0.85]),
                           ell(X, Y, Z, hc + [-hr[0] - 2, 14, -hr[2] * 0.55], [13, hr[1] * 0.62, hr[2] * 0.85]))
        d = smin(smin(cap_, back, 18), sides, 14)
        face = ell(X, Y, Z, hc + [0, -hr[1] * 0.95, -hr[2] * 0.35], [hr[0] * 0.78, hr[1] * 0.7, hr[2] * 0.78])
        d = np.maximum(d, -face)
        d = np.maximum(d, 2.2 - dist)          # keep a thin gap above the scalp/face/neck skin
        ang = np.arctan2(X - hc[0], Y - hc[1]); d += 0.7 * np.sin(ang * 46 + (Z - hc[2]) * 0.04) * np.clip((hc[2] + hr[2] - Z) / 60, 0.2, 1)
        return d
    lo_ = hc - [hr[0] + 40, hr[1] + 40, hr[2] * 2.3 + 40]; hi_ = hc + [hr[0] + 40, hr[1] + 50, hr[2] * 1.3]
    hv, hf = sdf_mesh(hair, lo_, hi_, 1.6, 26000, H['decimate'])
    for p in P:
        if p['name'] == 'Hair':
            p['v'], p['f'], p['lite'] = hv, hf, None
    print('female parts', len(P))
    return P
