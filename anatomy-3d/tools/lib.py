import json,base64,array,numpy as np,trimesh,fast_simplification as fs
import os
L=os.environ.get('LEARNING_REPO','../learning')+'/'
STL=os.environ.get('BP3D_REPO','./bp3d')+'/assets/BodyParts3D_data/stl/'
def load_atlas(m):
    s=open(L+m+'/model.js').read();d=json.loads(s[s.index('{'):s.rindex('}')+1])
    buf=base64.b64decode(d['data']);off=0;lo=np.array(d['lo']);hi=np.array(d['hi']);sc=(hi-lo)/65535
    out=[]
    for p in d['parts']:
        pos=np.frombuffer(buf,np.uint16,p['nv']*3,off).reshape(-1,3)*sc+lo;off+=p['nv']*6;off=(off+3)&~3
        idx=np.frombuffer(buf,np.uint16,p['nt']*3,off).reshape(-1,3).astype(np.int64);off+=p['nt']*6;off=(off+3)&~3
        out.append((p,pos.astype(np.float64),idx))
    return out
def load_stl(i):
    m=trimesh.load(STL+i+'.stl',process=True)
    return np.asarray(m.vertices,np.float64),np.asarray(m.faces,np.int64)
def decimate(v,f,target):
    if len(f)<=target: return v,f
    r=1-target/len(f)
    v2,f2=fs.simplify(v.astype(np.float32),f.astype(np.int32),target_reduction=r)
    return v2.astype(np.float64),f2.astype(np.int64)
from scipy.interpolate import RBFInterpolator
def landmarks(v,axis=None):
    c=v.mean(0);X=v-c
    if axis is None:
        w,V=np.linalg.eigh(X.T@X);axis=V[:,::-1]
    pts=[c]
    for k in range(3):
        a=axis[:,k];pr=X@a;lo,hi=np.quantile(pr,[0.03,0.97])
        if hi-lo<15 and k>0: continue
        pts.append(v[pr<=lo].mean(0));pts.append(v[pr>=hi].mean(0))
    return np.array(pts),axis
_W=None
def warp_fn():
    global _W
    if _W is not None: return _W
    bm=dict((a,b) for a,b in json.load(open(__file__.rsplit('/',1)[0]+'/bonematch.json')))
    def lm(v,a):
        c=v.mean(0);pr=(v-c)@a;lo,hi=np.quantile(pr,[0.02,0.98]);return np.array([c,v[pr<=lo].mean(0),v[pr>=hi].mean(0)])
    S=[];D=[]
    for p,v,f in load_atlas('bones'):
        v3,_=load_stl(bm[p['full']]);X=v-v.mean(0);w,V=np.linalg.eigh(X.T@X);a=V[:,-1]
        S.append(lm(v3,a));D.append(lm(v,a))
    S=np.vstack(S);D=np.vstack(D)
    rb=RBFInterpolator(S,D-S,kernel='thin_plate_spline',smoothing=50.0)
    _W=lambda x: x+rb(x)
    return _W
