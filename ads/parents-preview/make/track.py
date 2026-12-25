import json,numpy as np,soundfile as sf
t=json.load(open('data/timing.json')); tr=np.zeros(int((t['total']+.5)*24000),'float32')
for l in t['lines']:
    a,_=sf.read(f"voice/lines/{l['id']}.wav",dtype='float32'); i=int(l['start']*24000); tr[i:i+len(a)]+=a
sf.write('voice/track.wav',tr,24000); print('track',round(len(tr)/24000,1),'peak',round(float(np.abs(tr).max()),2))
