"""Speaks every line, trims it, finds when each word starts, and lays the lines on one clock."""
import json, sys, re, numpy as np, soundfile as sf
sys.path.insert(0,'.')
import kokoro_onnx
V='bf_emma'; SP=1.04
# id, words to speak, silence after (seconds)
LINES=[
 ('hook1',"Remember this, from school?",.30),
 ('hook2',"Three, divided by a quarter.",.30),
 ('flip',"Flip it.",.28),
 ('mult',"Multiply.",.25),
 ('twelve',"Twelve.",.85),
 ('why',"But did anyone ever show you why?",.75),
 ('fall',"When children only memorise the trick, the next idea has nothing to stand on.",1.15),
 ('meet',"With Bode, they build it first.",.55),
 ('ask1',"Three bars. How many quarter pieces cover one?",.30),
 ('c1',"One.",-.60),('c2',"Two.",-.60),('c3',"Three.",-.60),('c4',"Four.",.45),
 ('ask3',"And all three?",.30),
 ('r1',"Four.",-.85),('r2',"Eight.",-.85),('r3',"Twelve.",.55),
 ('see',"So three divided by a quarter is twelve. No trick. They can see it.",.70),
 ('s1',"First, build it.",.40),('s2',"Then, see why it works.",.40),('s3',"And then, use it.",.45),
 ('lassi',"Three litres of lassi, quarter litre glasses. How many can you fill?",.95),
 ('path',"Sixteen small ideas, each one built from the ones before.",.65),
 ('phone',"Any phone can give your child the answer now.",.35),
 ('future',"The future belongs to children who know why.",.90),
 ('lang',"And a child who thinks in Hindi, or Telugu, needs building blocks in Hindi, or Telugu.",.40),
 ('lang2',"Bode works in English and Hindi today. We can bring it to Telugu, and more.",.75),
 ('cta1',"Our private preview starts on January seventh.",.30),
 ('cta2',"One hundred students. Completely free.",.45),
 ('mail',"Want your child in? Write to us.",.30),
 ('addr',"Founding team at. Krit. X. Labs. Dot com.",3.2),
]
def trim(a,sr,th=.006):
    i=np.where(np.abs(a)>th)[0]; return a[max(0,i[0]-int(.05*sr)):min(len(a),i[-1]+int(.10*sr))]
k=kokoro_onnx.Kokoro('voice/kokoro-v1.0.onnx','voice/voices-v1.0.bin')
from asr import m,load
clock=.5; out=[]; heard=[]
for id,text,gap in LINES:
    a,sr=k.create(text,voice=V,speed=.9 if gap<0 else .85 if id=='addr' else SP,lang='en-gb',trim=False); a=trim(a,sr); a=a/np.sqrt(np.mean(a[np.abs(a)>.02]**2))*.12
    f=f'voice/lines/{id}.wav'; sf.write(f,a,sr)
    s,_=m.transcribe(load(f),beam_size=5,word_timestamps=True); w=[(x.word.strip(),round(clock+x.start,3),round(clock+x.end,3)) for q in s for x in q.words]
    heard.append(id+': '+' '.join(x[0] for x in w))
    out.append(dict(id=id,text=text,start=round(clock,3),end=round(clock+len(a)/sr,3),words=w)); clock+=(len(a)/sr+gap) if gap>=0 else max(-gap,len(a)/sr+.02)
json.dump(dict(voice=V,total=round(clock,3),lines=out),open('data/timing.json','w'),indent=1)
