"""Music and sounds for the film, made from plain waves, so nothing is borrowed. Every sound sits on a cue from the pictures."""
import json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve
SR=44100; rng=np.random.default_rng(7); T=json.load(open('data/timing.json')); CUES=json.load(open('data/cues.json')); L={l['id']:l for l in T['lines']}; END=T['total']; n=int((END+.6)*SR)
mus=np.zeros((n,2)); fx=np.zeros((n,2))
def put(bus,at,x,g=1,pan=0):
    i=int(at*SR); 
    if i<0: x=x[-i:]; i=0
    x=x[:max(0,n-i)]; bus[i:i+len(x),0]+=x*g*np.cos((pan+1)*np.pi/4)*1.2; bus[i:i+len(x),1]+=x*g*np.sin((pan+1)*np.pi/4)*1.2
def tt(d): return np.arange(int(d*SR))/SR
def band(x,lo,hi): return sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),x)
def low(x,f): return sosfilt(butter(2,f,'low',fs=SR,output='sos'),x)
def fade(x,a=.004,r=.02): a=int(a*SR); r=int(r*SR); x=x.copy(); x[:a]*=np.linspace(0,1,a); x[-r:]*=np.linspace(1,0,r); return x
hz=lambda m:440*2**((m-69)/12)
def kalimba(m,d=1.6): t=tt(d); f=hz(m); return fade((np.sin(2*np.pi*f*t)*np.exp(-t*3.2)+.32*np.sin(2*np.pi*f*2.0*t)*np.exp(-t*6)+.16*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*24)+.05*np.sin(2*np.pi*f*8.9*t)*np.exp(-t*50)))
def bass(m,d=.5): t=tt(d); f=hz(m); return fade((np.sin(2*np.pi*f*t)+.35*np.sin(4*np.pi*f*t)*np.exp(-t*6)+.12*np.sin(6*np.pi*f*t)*np.exp(-t*12))*np.exp(-t*3.0)*np.minimum(1,t*200))
def pad(ms,d,bright=900): 
    t=tt(d); x=sum(np.sin(2*np.pi*hz(m)*(1+dt)*t+p)+.4*np.sin(4*np.pi*hz(m)*(1-dt)*t+p) for m in ms for dt,p in((.0016,0),(-.0019,1.7))); e=np.minimum(1,t/.5)*np.minimum(1,(d-t)/.6); return low(x,bright)*e/len(ms)/2
def flute(m,d,m0=None): 
    t=tt(d); f=hz(m)*np.ones_like(t); 
    if m0 is not None: f=hz(m)+(hz(m0)-hz(m))*np.exp(-t*22)
    v=1+.006*np.sin(2*np.pi*5.2*t)*np.minimum(1,t*2.5); ph=2*np.pi*np.cumsum(f*v)/SR; e=np.minimum(1,t/.07)*np.minimum(1,(d-t)/.12); return (np.sin(ph)+.22*np.sin(2*ph)+.07*np.sin(3*ph)+band(rng.normal(size=len(t)),1500,5000)*.10)*e
def kick(): t=tt(.32); return fade(np.sin(2*np.pi*(52*t+38*(1-np.exp(-t*30))/30*2.2))*np.exp(-t*11))
def shaker(v=1): t=tt(.09); return band(rng.normal(size=len(t)),5200,11000)*np.exp(-t*46)*np.minimum(1,t*240)*v
def clap(): t=tt(.22); return band(rng.normal(size=len(t)),900,3400)*(np.exp(-t*26)+.6*np.exp(-np.abs(t-.012)*300)+.5*np.exp(-np.abs(t-.024)*300))
def tabla(m): t=tt(.4); f=hz(m)*(1+.16*np.exp(-t*24)); return fade(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*9)+.35*np.sin(2*np.pi*np.cumsum(f*2.02)/SR)*np.exp(-t*16))
# ---- music. D major, 104 beats a minute from the moment Bodh arrives
B=60/104; start=L['meet']['start']-.30; phone=L['phone']['start']-.28; turn=L['future']['start']-.22; lang=L['lang']['start']-.32; inv=L['cta1']['start']-.30; mail=L['mail']['start']
# the old way: a clock, a low string, a small sad tune
q=.625; k=0
while k*q<L['why']['start']-.1:
    t=k*q+.05; put(mus,t,kalimba([50,57,53,57][k%4]-0,.9),.16,-.2); put(mus,t,shaker(.5),.10,.3)
    if k%4==0: put(mus,t,bass([38,38,34,33][(k//4)%4],1.1),.30)
    k+=1
put(mus,L['why']['start']-.1,pad([38,45,50],L['fall']['start']-L['why']['start']+.4,500),.34)
put(mus,L['fall']['start']-.2,pad([34,41,50,53],3.2,560),.34); put(mus,L['fall']['start']+2.9,pad([33,40,49,52],1.9,520),.32)
CH=[([50,54,57,62],38),([47,54,59,62],35),([43,50,59,62],43),([45,52,57,61],45)]; ARP=[0,2,3,1,2,3,1,2]; bars=int(np.ceil((END-start)/(4*B)))
for b in range(bars):
    t0=start+b*4*B; ch,root=CH[b%4]; 
    for s in range(8):
        t=t0+s*B/2
        if t>END-2.4: break
        quiet=phone<=t<turn; soft=lang<=t<inv; hot=turn<=t<lang or t>=inv
        if quiet: 
            if s==0: put(mus,t,pad([m-12 for m in ch],2.3,420),.34)
            continue
        m=ch[ARP[s]]+12; put(mus,t+rng.normal()*.003,kalimba(m),(.19 if s%4 else .24)*(.8 if soft else 1),.35*np.sin(s*1.7))
        if hot and s%2==0: put(mus,t,kalimba(m+12,1.0),.07,-.4)
        if s in(0,3,6) or (hot and s==7): put(mus,t,bass(root if root<44 else root-12,.55),.34)
        if s in(0,4) and not soft: put(mus,t,kick(),.42)
        if soft and s in(0,3,5,6): put(mus,t,tabla([45,50,57,50][(0,3,5,6).index(s)]),.17,.15)
        put(mus,t,shaker(1 if s%2 else .6),.12,.4); 
        if s in(2,6) and not soft: put(mus,t,clap(),.10 if not hot else .15,-.15)
        if s==0: put(mus,t,pad(ch,4*B+.4,1100 if hot else 800),.16)
# flute answers in the gaps, and carries the language part
def tune(at,notes,g=.10):
    t=at; prev=None
    for m,d in notes: put(mus,t,flute(m,d*B*1.02,prev),g,.2); prev=m; t+=d*B
g=lambda t:start+np.ceil((t-start)/(B))*B
tune(g(start+.1),[(74,.5),(78,.5),(81,1),(78,.5),(76,.5)],.09); tune(g(L['see']['end']-.6),[(81,.5),(83,.5),(86,1)],.09); tune(g(turn+.3),[(74,.5),(76,.5),(78,.5),(81,1.5)],.10)
tune(g(lang+.2),[(74,1),(76,.5),(78,1.5),(81,1),(83,.5),(81,1.5),(78,1),(76,.5),(78,.5),(74,2)],.075); tune(g(L['lang2']['start']),[(69,.5),(74,1),(76,.5),(78,2),(76,.5),(74,.5),(71,1),(74,2)],.07); tune(g(inv+.1),[(81,.5),(83,.5),(86,1.5)],.09); tune(g(mail),[(78,.5),(81,.5),(83,1),(81,2)],.07)
for j,m in enumerate([50,57,62,66,69,74,78]): put(mus,END-2.35+j*.045,kalimba(m,2.4),.26,(j-3)/6)
put(mus,END-2.35,bass(38,2.2),.45); put(mus,END-2.35,pad([50,57,62,66],2.6,1200),.24)
# ---- sounds
def thud(h=0): t=tt(.42); return fade(np.sin(2*np.pi*(58*t+46*(1-np.exp(-t*34))/34*2))*np.exp(-t*12)+.5*band(rng.normal(size=len(t)),250,1500)*np.exp(-t*55))
def knock(m=76): t=tt(.2); f=hz(m); return fade(np.sin(2*np.pi*f*t)*np.exp(-t*34)+.6*np.sin(2*np.pi*f*2.71*t)*np.exp(-t*60)+.3*band(rng.normal(size=len(t)),1500,5000)*np.exp(-t*160))
def whoosh(d=.5): t=tt(d); x=rng.normal(size=len(t)); e=np.sin(np.pi*t/d)**2; return (band(x,350,1400)*e+band(x,1400,4200)*e**3*.8)
def popn(m=74): t=tt(.16); f=hz(m)*(1-.5*np.exp(-t*50)); return fade(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*22))
def pour(): t=tt(.42); x=np.zeros(len(t)); 
def bubbles(j):
    x=np.zeros(int(.5*SR))
    for i in range(9): p=popn(66+j*3+i*1.4); a=int((i*.042+rng.random()*.012)*SR); x[a:a+len(p)]+=p[:len(x)-a]*.5
    return x
count={}
for kind,at in CUES:
    c=count.get(kind,0); count[kind]=c+1; p=rng.uniform(-.25,.25)
    if kind=='thud': put(fx,at,thud(),.50,p)
    elif kind=='fall': put(fx,at,thud(),.62,p); put(fx,at,knock(52+c%4*3),.22,p)
    elif kind=='knock': put(fx,at,knock([74,76,78,81][c%4]+[0,2,4][min(2,c//4)]),.34,(c%4-1.5)/3); put(fx,at,thud(),.20)
    elif kind=='hop': put(fx,at,knock([62,64,66,69,71,74][c%6]),.18,p)
    elif kind=='pop': put(fx,at,popn([74,76,78,81,83][c%5]),.26,p)
    elif kind=='whoosh': put(fx,at-.12,whoosh(.55),.20,p)
    elif kind=='chime': put(fx,at,kalimba(81,1.4),.24,-.2); put(fx,at+.07,kalimba(86,1.6),.24,.2)
    elif kind=='step': put(fx,at,kalimba([50,52,54,57,59,62,64,66,69,71,74,76,78,81,83,86][c]+12,.8),.21,(c-7.5)/12)
    elif kind=='pour': put(fx,at,bubbles(c),.24,p)
    elif kind=='win': [put(fx,at+i*.06,kalimba(m,1.5),.24,(i-2)/4) for i,m in enumerate([74,78,81,86,90])]
    elif kind=='crowd': [put(fx,at+i*.05,popn([62,64,66,69,71,74,76,78,81,83][i%10]+(i//10)*5),.17,(i%5-2)/3) for i in range(20)]
# a small room around everything
def room(x,wet,d=1.1):
    t=tt(d); out=x.copy()
    for ch in(0,1): ir=low(np.random.default_rng(ch+3).normal(size=len(t)),4200)*np.exp(-t*6.5); ir[:int(.012*SR)]=0; ir/=np.sqrt((ir**2).sum()); out[:,ch]+=wet*fftconvolve(x[:,ch],ir)[:len(x)]
    return out
mus=room(mus,.22); fx=room(fx,.12)
v,sr=sf.read('voice/voice44.wav'); v=v[:n]; v=np.pad(v,(0,n-len(v))); env=np.abs(v); a=int(.03*SR); env=np.convolve(env,np.ones(a)/a,'same'); on=(env>.012).astype(float); w=int(.16*SR); on=np.convolve(on,np.ones(w)/w,'same').clip(0,1)
duck=1-.60*on; duckf=1-.40*on
mix=mus*duck[:,None]*.72+fx*duckf[:,None]*.72+np.stack([v,v],1)*1.0
rms=lambda x:20*np.log10(np.sqrt((x**2).mean())+1e-9); talk=on>.9; print('voice',round(rms(v[talk]),1),'dB, music under it',round(rms((mus*duck[:,None]*.72)[talk]),1),'dB, sounds',round(rms((fx*duckf[:,None]*.72)[talk]),1),'dB, peak',round(np.abs(mix).max(),2))
mix=np.tanh(mix*.9)/.9; mix[-int(.35*SR):]*=np.linspace(1,0,int(.35*SR))[:,None]; sf.write('data/mix.wav',mix.astype('float32'),SR)
for i in range(0,int(END),8): print(i,'s',round(rms(mus[i*SR:(i+8)*SR]),1),round(rms(fx[i*SR:(i+8)*SR]),1),end=' | ')
