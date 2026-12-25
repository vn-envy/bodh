import sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
m=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2)
def load(f):
    a,sr=sf.read(f,dtype='float32')
    if a.ndim>1: a=a.mean(1)
    from math import gcd
    g=gcd(sr,16000); return resample_poly(a,16000//g,sr//g).astype('float32')
if __name__=='__main__':
    for f in sys.argv[1:]:
        s,_=m.transcribe(load(f),beam_size=5); s=list(s); print(f.split('/')[-1], '|', ' '.join(x.text.strip() for x in s), '| conf', round(sum(x.avg_logprob for x in s)/max(1,len(s)),2), flush=True)
