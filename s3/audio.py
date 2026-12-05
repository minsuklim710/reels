import json,sys,numpy as np
from scipy.signal import fftconvolve,butter,lfilter
from scipy.io import wavfile
d=json.load(open(sys.argv[1]));SR=48000;N=int(SR*d['frames']/d['fps']);y=np.zeros(N);rng=np.random.default_rng(9)
inR=lambda f:219.99<=f<=880.01
def add(sig,when):
    s0=int(round(when*SR))
    if s0>=N:return
    e=min(N,s0+len(sig));y[s0:e]+=sig[:e-s0]
def voice(f,gain,att,dec,when,glide=0,f1=0,gT=0):
    n=int((att+dec+0.05)*SR);t=np.arange(n)/SR
    if f1:fr=np.where(t<gT,f*(f1/f)**(t/gT),f1)
    elif glide:fr=np.where(t<0.02,f*glide*(1/glide)**(t/0.02),f)
    else:fr=np.full(n,f)
    env=np.where(t<att,gain*t/att,gain*np.exp(np.log(0.0001/gain)*(t-att)/dec));env[t>att+dec]=0
    add(np.sin(2*np.pi*np.cumsum(fr)/SR)*env,when)
bb,ba=butter(1,[1800/1.6/(SR/2),1800*1.6/(SR/2)],btype='band')
def pop(gain,when):
    n=int(0.03*SR);t=np.arange(n)/SR
    env=np.where(t<0.001,gain*t/0.001,gain*np.exp(np.log(0.0001/gain)*(t-0.001)/0.009));env[t>0.010]=0
    add(lfilter(bb,ba,rng.uniform(-1,1,n))*env*2.2,when)
def kalimba(f,t):
    pop(.14,t);voice(f,.27,.003,.42,t,.94 if inR(f*.94) else 0)
    if inR(f*2):voice(f*2,.05,.002,.14,t)
def marimba(f,t):
    pop(.17,t);voice(f,.34,.004,.65,t)
    if inR(f*2):voice(f*2,.08,.003,.3,t)
def tick(f,t):pop(.12,t);voice(f,.10,.001,.05,t)
def power(f,t):
    for i,g in enumerate([440,523.25,659.26,783.99,880]):pop(.1,t+i*.05);voice(g,.22,.003,.8,t+i*.05)
def nova(f,t):
    for g in [261.63,329.63,392,493.88,587.33,783.99]:voice(g,.16,.01,2.2,t)
    voice(110,.9,.005,.9,t,0,42,.6);pop(.3,t)
def win(f,t):
    for i,g in enumerate([392,493.88,587.33,783.99]):pop(.07,t+i*.06);voice(g,.16,.004,1.1,t+i*.06)
def clone(f,t):pop(.08,t);voice(f,.12,.002,.18,t,.9)
def lead(f,t):
    for i,g in enumerate([523.25,659.26,783.99]):pop(.08,t+i*.04);voice(g,.16,.003,.5,t+i*.04)
def win2(f,t):
    for i,g in enumerate([261.63,329.63,392,493.88,587.33]):
        pop(.08,t+i*.07);voice(g,.22,.004,1.4,t+i*.07)
        if inR(g*2):voice(g*2,.05,.003,.5,t+i*.07)
    for g in [220,261.63,329.63]:voice(g,.11,.3,2.0,t)
def kill(f,t):pop(.22,t);voice(f,.3,.002,.35,t,.9);voice(220,.2,.003,.5,t)
def elim(f,t):
    for i,g in enumerate([880,783.99,659.26,523.25,440,329.63]):pop(.1,t+i*.05);voice(g,.2,.003,.6,t+i*.05)
    for g in [220,329.63]:voice(g,.14,.05,1.6,t)
I=dict(kalimba=kalimba,marimba=marimba,clone=clone,lead=lead,win=win2,kill=kill,elim=elim)
for e in d['log']:I[e['name']](e['f'],e['t'])
b,a=butter(2,2200/(SR/2));y=lfilter(b,a,y)
L=int(2.4*SR);out=[]
for ch in range(2):
    ir=(rng.random(L)*2-1)*(1-np.arange(L)/L)**3.4
    wet=fftconvolve(y,ir)[:N];wet*=0.3*np.sqrt(np.mean(y**2))/max(1e-12,np.sqrt(np.mean(wet**2)))*1.6
    out.append(y+wet)
x=np.stack(out,1);x=np.tanh(x/np.percentile(np.abs(x),99.95)*0.9);x*=0.89/np.max(np.abs(x))
f=int(0.12*SR);x[-f:]*=np.linspace(1,0,f)[:,None]
wavfile.write(sys.argv[2],SR,(x*32767).astype(np.int16));print('audio %.2fs, %d triggers %d'%(N/SR,len(d['log']),sum(e['name']=='tick' for e in d['log'])))
