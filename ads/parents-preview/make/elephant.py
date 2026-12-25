"""Bodh the elephant as smooth clay: soft shapes melted together, then turned into a mesh with true normals."""
import numpy as np, json, base64
from skimage.measure import marching_cubes
V=np.array
def ln(p): return np.sqrt((p**2).sum(-1))
def ell(p,c,r): q=(p-V(c))/V(r); k0=ln(q); k1=ln(q/V(r)); return k0*(k0-1)/np.maximum(k1,1e-6)
def cone(p,a,b,ra,rb):
    a,b=V(a,float),V(b,float); d=b-a; h=np.clip(((p-a)@d)/(d@d),0,1); return ln(p-a-h[...,None]*d)-(ra+(rb-ra)*h)
def su(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def ss(a,b,k): return -su(-a,b,k)
def flat(d2,z,t,r): x=np.maximum(d2+r,0); y=np.maximum(np.abs(z)-t+r,0); return np.sqrt(x*x+y*y)+np.minimum(np.maximum(d2+r,np.abs(z)-t+r),0)-r
def foot(p,x,z,top,r,rf):
    d=cone(p,(x*.92,top,z*.9),(x,.42,z),r,r*.93); d=su(d,ell(p,(x,.3,z+.05),(rf,.36,rf*1.06)),.22); return ss(d,p[...,1]-0.0+0,.0001) if False else np.maximum(d,-p[...,1]+.0)
def body(p):
    d=ell(p,(0,1.72,-.18),(1.12,1.18,1.12)); d=su(d,ell(p,(0,2.3,.1),(.78,.7,.72)),.35)
    for s in(-1,1): d=su(d,foot(p,s*.72,-.78,1.4,.5,.52),.22)
    d=su(d,cone(p,(0,1.75,-1.2),(.0,1.2,-1.75),.12,.07),.12); d=su(d,ell(p,(0,1.05,-1.83),(.13,.22,.13)),.08); return d
def head(p):
    d=ell(p,(0,0,0),(1.16,1.1,1.02)); 
    for s in(-1,1): d=su(d,ell(p,(s*.42,-.48,.52),(.5,.42,.46)),.3)
    d=su(d,ell(p,(0,-.12,.86),(.42,.42,.42)),.35); return su(d,ell(p,(0,-.72,.35),(.55,.35,.5)),.25)
def leg(p):  # shoulder at the origin, foot hanging down
    d=cone(p,(0,0,0),(0,-1.18,.02),.47,.42); return np.maximum(su(d,ell(p,(0,-1.32,.06),(.5,.36,.53)),.2),-(p[...,1]+1.62))
def ear2(p,g):
    q=p[...,:2]; f=lambda c,r:(lambda u:ln(u)*(ln(u)-1)/np.maximum(ln(u/V(r)),1e-6))((q-V(c))/V(r))
    return su(f((.62,.18),(.78,.86)),f((.42,-.52),(.5,.62)),.35)+g
def bend(p): q=p.copy(); q[...,2]=p[...,2]-.16*(p[...,0]-.1)**2+.06; return q
def ear(p): q=bend(p); return flat(ear2(q,0),q[...,2],.13,.12)
def earin(p): q=bend(p); return flat(ear2(q,.17),q[...,2]-.115,.05,.045)
PARTS=dict(body=(body,(-1.5,-.05,-2.2),(1.5,3.3,1.3),.048),head=(head,(-1.45,-1.35,-1.25),(1.45,1.35,1.6),.045),leg=(leg,(-.65,-1.7,-.65),(.65,.6,.8),.04),ear=(ear,(-.4,-1.4,-.4),(1.7,1.3,.7),.036),earin=(earin,(-.3,-1.3,-.3),(1.6,1.2,.7),.034))
out={}
for n,(f,lo,hi,h) in PARTS.items():
    ax=[np.arange(l,u+h,h) for l,u in zip(lo,hi)]; g=np.stack(np.meshgrid(*ax,indexing='ij'),-1); v,t,_,_=marching_cubes(f(g),0,spacing=(h,h,h)); v=v+V(lo)
    e=.012; nr=np.stack([f(v+V(o)*e)-f(v-V(o)*e) for o in np.eye(3)],-1); nr/=np.maximum(ln(nr)[...,None],1e-9)
    b=lambda a,ty:base64.b64encode(a.astype(ty).tobytes()).decode(); out[n]=dict(p=b(v,'<f4'),n=b(nr,'<f4'),i=b(t,'<u4')); print(n,len(v),len(t))
json.dump(out,open('data/elephant.json','w'))
