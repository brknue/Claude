"""Rebuild the skin as one smooth, closed surface.

The BodyParts3D skin is about 1,600 overlapping patches. Up close their edges show as seams, shards and
flickering. Here the patches are turned into a voxel shell, closed (dilate, flood the outside, erode) and
traced again with marching cubes, which gives one watertight surface that follows the outermost patch.
"""
import numpy as np
import trimesh
from scipy import ndimage
from skimage.measure import marching_cubes


def _rasterize(v, f, step, org, h, shape):
    """Voxels touched by the triangles (sampled with spacing <= step), with the mean outward face normal
    of each. Returns (sorted linear voxel keys, normals)."""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    fn = np.cross(b - a, c - a); fn /= np.linalg.norm(fn, axis=1)[:, None] + 1e-12
    L = np.max([np.linalg.norm(b - a, axis=1), np.linalg.norm(c - b, axis=1), np.linalg.norm(a - c, axis=1)], axis=0)
    n = np.maximum(1, np.ceil(L / step)).astype(int)
    K, N = [], []
    for k in np.unique(n):
        idx = np.where(n == k)[0]
        i, j = np.meshgrid(np.arange(k + 1), np.arange(k + 1), indexing='ij'); m = i + j <= k
        u = (i[m] / k)[None, :, None].astype(np.float32); w = (j[m] / k)[None, :, None].astype(np.float32)
        per = max(1, 2_000_000 // u.shape[1])
        for s0 in range(0, len(idx), per):
            t = idx[s0:s0 + per]
            P = a[t][:, None].astype(np.float32) + (b[t] - a[t])[:, None].astype(np.float32) * u + (c[t] - a[t])[:, None].astype(np.float32) * w
            q = np.round((P.reshape(-1, 3) - org) / h).astype(np.int64)
            key = (q[:, 0] * shape[1] + q[:, 1]) * shape[2] + q[:, 2]
            nn = np.repeat(fn[t], u.shape[1], axis=0)
            uk, inv = np.unique(key, return_inverse=True); acc = np.zeros((len(uk), 3)); np.add.at(acc, inv.ravel(), nn)
            K.append(uk); N.append(acc)
    K = np.concatenate(K); N = np.vstack(N)
    uk, inv = np.unique(K, return_inverse=True); acc = np.zeros((len(uk), 3)); np.add.at(acc, inv.ravel(), N)
    acc /= np.linalg.norm(acc, axis=1)[:, None] + 1e-12
    return uk, acc.astype(np.float32)


def _visibility(B):
    """For each voxel, in how many of the 26 grid directions a straight line reaches it from outside the
    grid without crossing an occupied voxel of B."""
    vis = np.zeros(B.shape, np.uint8)
    dirs = [(i, j, k) for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1) if (i, j, k) != (0, 0, 0)]
    for dvec in dirs:
        ax = int(np.argmax(np.abs(dvec)))            # march along the first non-zero axis
        for c in range(3):
            if dvec[c] != 0: ax = c; break
        sgn = dvec[ax]; o = [c for c in range(3) if c != ax]
        Bm = np.moveaxis(B, ax, 0); Vm = np.moveaxis(vis, ax, 0)
        n = Bm.shape[0]; rng = range(n) if sgn > 0 else range(n - 1, -1, -1)
        blocked = np.zeros(Bm.shape[1:], bool); sh = (dvec[o[0]] * sgn, dvec[o[1]] * sgn)
        for t in rng:
            if sh != (0, 0):
                nb = np.zeros_like(blocked)            # shift: the line moves sideways by sh each step
                a0 = slice(max(sh[0], 0), blocked.shape[0] + min(sh[0], 0)); b0 = slice(max(-sh[0], 0), blocked.shape[0] + min(-sh[0], 0))
                a1 = slice(max(sh[1], 0), blocked.shape[1] + min(sh[1], 0)); b1 = slice(max(-sh[1], 0), blocked.shape[1] + min(-sh[1], 0))
                nb[a0, a1] = blocked[b0, b1]; blocked = nb
            blocked |= Bm[t]
            Vm[t] += ~blocked
    return vis


def taubin(v, f, iters=10, lam=0.5, mu=-0.53):
    n = len(v); e = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); e = np.vstack([e, e[:, ::-1]])
    import scipy.sparse as sp
    A = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)); A.data[:] = 1
    deg = np.asarray(A.sum(1)).ravel(); deg[deg == 0] = 1
    for _ in range(iters):
        for s in (lam, mu):
            v = v + s * (A @ v / deg[:, None] - v)
    return v


def remesh_skin(v, f, h=1.0, r=2.0, grow=3.0, minvis=5, ropen=2.0, blur=0.8, smooth=6, rbig=6.0, detail=None, rcontact=11.0, contact=None, log=print):
    """v, f: skin in mm. h: voxel size, r: slits narrower than 2r are closed.
    The outside is found by visibility: voxels reached by straight axis-aligned lines from at least three
    of 26 directions without crossing the skin (this ignores the leftover inner layers and does not leak through
    holes in the patchwork), then grown by `grow` mm into folds the lines cannot reach."""
    pad = r + 4 * h
    org = v.min(0) - pad; shape = np.ceil((v.max(0) + pad - org) / h).astype(int) + 1
    log('  remesh grid', shape.tolist(), round(np.prod(shape) / 1e6), 'M voxels')
    keys, _ = _rasterize(v, f, h * 0.45, org.astype(np.float32), h, shape)
    S = np.zeros(shape, bool); S.ravel()[keys] = True; del keys
    B = ndimage.binary_dilation(S)
    vis = _visibility(B)
    del B
    nz = shape[2]; core = 100; marg = int(np.ceil((max(r, rbig, rcontact) + grow + 2 * ropen) / h)) + 8; it = int(round(grow / h))
    Vs, Fs, off = [], [], 0
    for a in range(0, nz - 1, core):
        b = min(a + core, nz - 1)                     # cells a..b (points a..b inclusive)
        lo, hi = max(0, a - marg), min(nz, b + 1 + marg)
        d = ndimage.distance_transform_edt(~S[:, :, lo:hi], sampling=h).astype(np.float32)
        seen = vis[:, :, lo:hi] >= minvis
        def closed(rr):
            free = d > rr
            E = ndimage.binary_dilation(free & seen, iterations=it, mask=free); del free
            return (ndimage.distance_transform_edt(~E, sampling=h) - rr).astype(np.float32)
        phi = closed(r)
        if detail is not None and rbig > r:
            # a stronger closing fills the steps and pits between source patches; near the hands, feet and
            # skull (fingers, toes, ears, face) the fine closing is kept
            pb = closed(rbig); dif = np.nonzero(pb > phi)
            if len(dif[0]):
                X = np.stack(dif, 1).astype(np.float64) * h + org; X[:, 2] += lo * h
                w = np.clip((detail(X) - 25.0) / 20.0, 0, 1).astype(np.float32)
                phi[dif] += w * (pb[dif] - phi[dif])
            del pb, dif
        if contact is not None:
            # where an arm hangs against the trunk the two skins nearly touch and leave pockets: let them meet
            pc = closed(rcontact); dif = np.nonzero(pc > phi)
            if len(dif[0]):
                X = np.stack(dif, 1).astype(np.float64) * h + org; X[:, 2] += lo * h
                w = contact(X).astype(np.float32)
                phi[dif] += w * (pc[dif] - phi[dif])
            del pc, dif
        del d, seen
        if ropen > 0:   # opening of the solid: flaps and creases thinner than 2*ropen disappear
            core_ = phi > ropen
            phi = (ropen - ndimage.distance_transform_edt(~core_, sampling=h)).astype(np.float32); del core_
        phi = ndimage.gaussian_filter(phi, blur / h)
        sub = phi[:, :, a - lo:b - lo + 1]
        if sub.min() < 0 < sub.max():
            V, F, _, _ = marching_cubes(sub, 0.0, spacing=(h, h, h))
            V[:, 2] += a * h; Vs.append(V); Fs.append(F + off); off += len(V)
        del phi
    del S, vis
    V = np.vstack(Vs) + org; F = np.vstack(Fs).astype(np.int64)
    key = np.round(V / (h * 1e-3)).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); del key
    V = V[first]; F = inv.ravel()[F]; del inv
    F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    import scipy.sparse as sp
    from scipy.sparse.csgraph import connected_components
    n = len(V); A = sp.coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), shape=(n, n))
    _, lab = connected_components(A, directed=False)
    big = np.bincount(lab[F[:, 0]]).argmax(); F = F[lab[F[:, 0]] == big]
    used = np.unique(F); remap = np.full(n, -1); remap[used] = np.arange(len(used)); V = V[used]; F = remap[F]
    tri = V[F]; vol = np.einsum('ij,ij->i', tri[:, 0], np.cross(tri[:, 1], tri[:, 2])).sum()
    if vol < 0: F = F[:, ::-1]
    V = taubin(V, F, smooth)
    log('  remesh surface', len(V), 'verts', len(F), 'faces')
    return V, F


DETAIL_BONES = ('phalan', 'metacarpal', 'metatarsal', 'carpal', 'scaphoid', 'lunate', 'triquetr', 'pisiform', 'trapez',
                'capitate', 'hamate', 'talus', 'calcaneus', 'navicular', 'cuboid', 'cuneiform', 'sesamoid',
                'frontal', 'parietal', 'temporal', 'occipital', 'sphenoid', 'ethmoid', 'nasal', 'maxilla', 'mandible',
                'zygomatic', 'lacrimal', 'palatine', 'vomer', 'concha')


def detail_from_parts(parts):
    """Distance (mm) to the nearest hand, foot or skull bone: where the skin keeps its fine detail."""
    from scipy.spatial import cKDTree
    pts = [p['v'][::3] for p in parts if p['sys'] == 'bones' and any(k in p['name'].lower() for k in DETAIL_BONES)]
    kd = cKDTree(np.vstack(pts))
    return lambda X: kd.query(X, workers=-1)[0]


def contact_from_parts(P):
    """Weight 0..1: 1 where both an arm bone and a trunk bone are close (an arm hanging against the body)."""
    from scipy.spatial import cKDTree
    def kd(keys):
        return cKDTree(np.vstack([p['v'][::3] for p in P if p['sys'] == 'bones' and any(k in p['name'].lower() for k in keys)]))
    arm = kd(('humerus', 'radius', 'ulna')); trunk = kd(('rib', 'hip bone', 'vertebra', 'sacrum', 'sternum', 'scapula'))
    def f(X):
        a = arm.query(X, workers=-1)[0]; t = trunk.query(X, workers=-1)[0]
        return np.clip((75 - a) / 20, 0, 1) * np.clip((105 - t) / 25, 0, 1)
    return f



def inflate_pits(V, F, P, iters=150, proxy=30000, log=print):
    """Fill small pits left where the arms touch the trunk in the source scan: an outward-only smoothing, so
    vertices can only move out, never in. It runs on a coarser copy (about 8 mm edges) and is scale-limited
    (a few cm), so the armpits, the elbow crease and other real hollows keep their shape. Applied around the
    arms, the trunk beside them and the nape; the movement is carried back to the full mesh."""
    import scipy.sparse as sp
    from scipy.spatial import cKDTree
    import fast_simplification as fs
    cv, cf = fs.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - proxy / len(F))
    cv = cv.astype(np.float64); cf = cf.astype(np.int64)
    def kd(keys):
        return cKDTree(np.vstack([p['v'][::3] for p in P if p['sys'] == 'bones' and any(k in p['name'].lower() for k in keys)]))
    arm = kd(('humerus', 'radius', 'ulna')).query(cv, workers=-1)[0]
    det = detail_from_parts(P)(cv)
    spine = kd(('vertebra',)).query(cv, workers=-1)[0]
    zc = np.vstack([p['v'] for p in P if p['sys'] == 'bones' and 'clavicle' in p['name'].lower()])[:, 2].mean()
    w = np.clip((95 - arm) / 25, 0, 1)                                   # arms and the trunk beside them
    w = np.maximum(w, np.clip((70 - spine) / 20, 0, 1) * ((cv[:, 2] - zc > -260) & (cv[:, 2] - zc < 100)))   # nape and upper back
    w *= np.clip((det - 30) / 15, 0, 1)                                  # not the hands
    n = len(cv); e = np.vstack([cf[:, [0, 1]], cf[:, [1, 2]], cf[:, [2, 0]]])
    A = sp.csr_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n))
    A.data[:] = 1; deg = np.asarray(A.sum(1)).ravel()
    X = cv.copy()
    for i in range(iters):
        if i % 5 == 0: nr = _vnormals(X, cf)
        L = A @ X / deg[:, None] - X
        s = np.einsum('ij,ij->i', L, nr)
        X += nr * (np.maximum(s, 0) * w * 0.7)[:, None]
    D = X - cv
    dist, j = cKDTree(cv).query(V, k=6, workers=-1)
    wt = 1 / (dist + 1.0); wt /= wt.sum(1, keepdims=True)
    Dv = np.einsum('ik,ikj->ij', wt, D[j])
    # where the surface was lifted, the crater's fine shape is dropped too: those vertices go onto the coarse
    # (smooth) surface first, blended in by how far it moved
    bl = np.clip((np.linalg.norm(Dv, axis=1) - 1.0) / 3.0, 0, 1)
    m = bl > 0
    if m.any():
        cp = np.einsum('ik,ikj->ij', wt[m], cv[j[m]])       # the coarse surface near each vertex
        V = V.copy(); V[m] += (cp - V[m]) * bl[m, None]
    V = V + Dv
    if m.any():                                    # the coarse surface has 8 mm facets: relax them
        reg = m.copy(); n2 = len(V); e2 = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
        A2 = sp.csr_matrix((np.ones(len(e2) * 2), (np.r_[e2[:, 0], e2[:, 1]], np.r_[e2[:, 1], e2[:, 0]])), shape=(n2, n2))
        for _ in range(4): reg = reg | (A2 @ reg.astype(np.float32) > 0)
        Vt = taubin(V, F, 12); V[reg] = Vt[reg]
    d = np.linalg.norm(D, axis=1); log('  pits filled: %d proxy vertices moved > 1 mm, max %.1f mm' % ((d > 1).sum(), d.max()))
    return V

def finish_skin(P, decimate, full=300000, lite=100000, VF=None, relax=16, body_relax=90, log=print):
    """Replace the patchwork skin in the part list P with the remeshed surface (full and phone versions) and
    drape the pubic hair layer again onto the new surface."""
    sk = [p for p in P if p['name'] == 'Skin'][0]
    if VF is None:      # VF: an already remeshed surface (it takes about 20 minutes)
        V, F = remesh_skin(sk['v'], sk['f'], detail=detail_from_parts(P), contact=contact_from_parts(P), log=log)
    else:
        V, F = VF
    for _ in range(2):  # a second pass fills what the first one lifted but left
        V = inflate_pits(V, F, P, log=log)
    # irons out faint terraces under grazing light: 1 mm voxel steps everywhere, and the slice steps of the
    # source scan (about 1 cm apart) on the trunk and limbs; the hands, feet and face keep their detail
    V = taubin(V, F, relax)
    w = np.clip((detail_from_parts(P)(V) - 30.0) / 20.0, 0, 1)[:, None]
    V = V + (taubin(V, F, body_relax) - V) * w
    # simplifying leaves faint contour ridges on gently curved areas: a light relax afterwards removes them
    v1, f1 = decimate(V, F, full); v2, f2 = decimate(V, F, lite)
    sk['v'], sk['f'] = taubin(v1, f1, 8), f1; sk['lite'] = (taubin(v2, f2, 4), f2); sk.pop('ao_tail', None)
    import female
    for p in P:
        if p['name'] == 'Pubic hair' and p.get('tri') is not None:
            A2, B2, C2, zmin = p['tri']
            p['v'], p['f'] = female.pubic_layer(sk['v'], sk['f'], A2, B2, C2, 1.0, zmin)
            p['lite'] = female.pubic_layer(sk['lite'][0], sk['lite'][1], A2, B2, C2, 1.8, zmin)


def _vnormals(V, F):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    n = np.zeros_like(V)
    for k in range(3): np.add.at(n, F[:, k], fn)
    return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)


def fill_dents(V, F, P, iters=80, log=print):
    """The source skin has a few craters (holes in its patchwork that reach the inner layer). Find dents that are
    deeper than the surrounding surface after heavy smoothing, away from places where real hollows belong
    (midline: navel, spine, gluteal cleft; armpits; groin; hands, feet and head), and fill them."""
    from scipy.spatial import cKDTree
    import fast_simplification as fs
    cv, cf = fs.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - 30000 / len(F))
    cv = taubin(cv.astype(np.float64), cf.astype(np.int64), iters)
    cn = _vnormals(cv, cf)
    import trimesh as _t
    cm = _t.Trimesh(cv, cf, process=False); pts, fi = _t.sample.sample_surface_even(cm, 400000)
    j = cKDTree(pts).query(V, workers=-1)[1]
    dev = np.einsum('ij,ij->i', V - pts[j], cm.face_normals[fi[j]])
    Vs = V - cm.face_normals[fi[j]] * dev[:, None]          # the point on the smooth surface below each vertex
    def bones(keys):
        pts = [p['v'][::3] for p in P if p['sys'] == 'bones' and any(k in p['name'].lower() for k in keys)]
        return cKDTree(np.vstack(pts)) if pts else None
    kd_det = bones(DETAIL_BONES); kd_hum = bones(('humerus',)); kd_rib = bones(('rib', 'scapula', 'sternum', 'clavicle'))
    cand = np.where(dev < -1.2)[0]
    X = V[cand]
    ok = kd_det.query(X, workers=-1)[0] > 45
    ok &= ~((np.abs(X[:, 0]) < 32) & (X[:, 2] > 560))                               # midline
    ok &= ~((kd_hum.query(X, workers=-1)[0] < 65) & (kd_rib.query(X, workers=-1)[0] < 75))   # armpits
    zs = np.sort(np.vstack([p['v'] for p in P if p['sys'] == 'bones' and 'femur' in p['name'].lower()])[:, 2])
    zt = zs[-1] - 60                                                                    # about the hip joints
    ok &= ~((X[:, 2] < zt + 40) & (X[:, 2] > zt - 220) & (np.abs(X[:, 0]) < 85))        # groin and crotch
    sc = cand[ok][dev[cand[ok]] < -2.0]
    # only dents that face another part of the body closely: imprints of the arms on the torso and hips
    nv = _vnormals(V, F)
    hm = _t.Trimesh(cv, cf, process=False) if False else _t.Trimesh(*fs.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - 200000 / len(F)), process=False)
    loc, ri, _ = hm.ray.intersects_location(V[sc] + nv[sc] * 1.5, nv[sc], multiple_hits=False)
    close = np.zeros(len(sc), bool)
    if len(ri): close[ri[np.linalg.norm(loc - V[sc][ri], axis=1) < 30]] = True
    seed = np.zeros(len(V), bool); seed[sc[close]] = True
    # flatten each dent together with its raised rim: a region around the seeds (about 12 mm), blended at the edge
    import scipy.sparse as sp
    n = len(V); e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.vstack([e, e[:, ::-1]])
    A = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
    reg = seed.astype(np.float32)
    for _ in range(6): reg = np.maximum(reg, (A @ reg > 0).astype(np.float32))
    w = reg.copy()
    for _ in range(10): w = np.maximum(w, np.asarray(A @ w).ravel() / np.asarray(A.sum(1)).ravel() * 0.92)
    log('  dents flattened:', int(seed.sum()), 'seed vertices,', int((w > 0.5).sum()), 'vertices moved')
    V = V + (Vs - V) * w[:, None]
    m = w > 0.05                                   # relax the blended region a little
    Vt = taubin(V, F, 4); V[m] = Vt[m]
    return V

