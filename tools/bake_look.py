"""Offline bake, run by hand: pip install embreex trimesh scipy opencv-python-headless
1) assets/ao.bin: one byte of soft shade per vertex, for every person and part, in the order of players.json.
2) calms the blotches in assets/skin*.jpg while keeping features, hair and edges. Run with --skins once only."""
import json,base64,sys,glob,numpy as np,trimesh,cv2
from scipy.spatial import cKDTree
A='assets/';D=json.load(open(A+'players.json'));B=base64.b64decode(json.load(open(A+'body.json'))['b64'])
arr=lambda t,a:np.frombuffer(B,t,a[1],a[0])
rng=np.random.default_rng(4);N=160
u=(np.arange(N)+.5)/N;ph=np.arange(N)*2.399963;r=np.sqrt(u);HEM=np.stack([r*np.cos(ph),r*np.sin(ph),np.sqrt(1-u)],1)
WITH={'body':['body','bare','calf','shorts','shoe'],'bare':['body','bare','calf','shorts'],'calf':['body','bare','calf','shorts','shoe'],'shirt':['body','shirt','shorts'],'shorts':['body','shirt','shorts'],'pants':['body','shirt','pants','shoe'],'sock':['body','sock','shoe'],'shoe':['body','sock','shoe'],'eye':['body'],'hair':['body','shirt']}
out=[]
for pi,p in enumerate(D['people']):
    P={k:arr(np.int16,p['pos'][k]).reshape(-1,3)*D['scale'] for k in D['parts']};NO={k:arr(np.int8,p['nor'][k]).reshape(-1,3)/127. for k in D['parts']};I={k:arr(np.uint16,v['idx']).reshape(-1,3) for k,v in D['parts'].items()}
    raw={}
    for k in D['parts']:
        V,F,o=[],[],0
        for q in WITH[k]:V.append(P[q]);F.append(I[q].astype(int)+o);o+=len(P[q])
        m=trimesh.Trimesh(np.concatenate(V),np.concatenate(F),process=False);ray=trimesh.ray.ray_pyembree.RayMeshIntersector(m)
        n=NO[k]/np.maximum(1e-6,np.linalg.norm(NO[k],axis=1,keepdims=True));a=np.where(np.abs(n[:,1:2])<.9,[[0,1,0]],[[1,0,0]]);t=np.cross(a,n);t/=np.maximum(1e-6,np.linalg.norm(t,axis=1,keepdims=True));b=np.cross(n,t)
        d=(HEM[None,:,0:1]*t[:,None]+HEM[None,:,1:2]*b[:,None]+HEM[None,:,2:]*n[:,None]).reshape(-1,3);s=np.repeat(P[k]+n*.035,N,0)
        loc,ri,_=ray.intersects_location(s,d,multiple_hits=False);occ=np.zeros(len(s));dist=np.linalg.norm(loc-s[ri],axis=1);occ[ri]=np.clip(1-dist/3.2,0,1)**.8
        ao=1-occ.reshape(-1,N).mean(1)
        raw[k]=(ao,n)
    # skin is three overlapping parts, so they are smoothed as one surface and meet without a line
    S=['body','bare','calf'];SP=np.concatenate([P[k] for k in S]);SA=np.concatenate([raw[k][0] for k in S]);SK=cKDTree(SP)
    for k in D['parts']:
        ao,n=raw[k];sk=k in S;K,Q,V=(SK,SA,SP) if sk else (cKDTree(P[k]),ao,P[k])
        dd,ii=K.query(P[k],16 if sk else 12);ao=Q[ii].mean(1)
        if sk:
            # cavity: hollows darker, bulges lighter, which brings out the muscles
            dd,ii=K.query(P[k],40);c=((V[ii].mean(1)-P[k])*n).sum(1)/np.maximum(.03,dd.mean(1));ao=ao*(1-np.clip(c*1.1,-.12,.3))
        out.append((np.clip(ao,0,1)*255).round().astype(np.uint8))
    print(pi,end=' ',flush=True)
np.concatenate(out).tofile(A+'ao.bin')
if '--skins' in sys.argv:
    for f in sorted(glob.glob(A+'skin*.jpg')):
        im=cv2.imread(f).astype(np.float32)/255;R=im.shape[0]//42;g=im.mean(2);bx=lambda x:cv2.blur(x,(R*2+1,R*2+1))
        mg=bx(g);v=bx(g*g)-mg*mg;o=np.zeros_like(im)
        # guided filter: flat areas with weak mottling become smooth, strong features stay
        for c in range(3):
            q=im[...,c];a=(bx(g*q)-mg*bx(q))/(v+.0032);b=bx(q)-a*mg;o[...,c]=bx(a)*g+bx(b)
        fine=im-cv2.GaussianBlur(im,(0,0),1.6);lum=o.mean(2,keepdims=True);dark=np.clip((.34-lum)/.1,0,1) if lum.mean()>.3 else np.clip((v[...,None]-.004)/.004,0,1)
        cv2.imwrite(f,np.clip((o+fine*.55)*(1-dark)+im*dark,0,1)*255,[cv2.IMWRITE_JPEG_QUALITY,90])
