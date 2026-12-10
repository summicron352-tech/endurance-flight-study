"""Original low thruster rumble, distant metallic resonances and a docking release."""
import sys,wave,json
from pathlib import Path
import numpy as np
shots=json.loads((Path(__file__).parent/'timeline.json').read_text())
rate=48000
durations=np.array([b-a for _,a,b,_ in shots])*1001/24000
duration=sum(length for length,shot in zip(durations,shots) if shot[3]!="escape")
t=np.arange(round(duration*rate))/rate
rng=np.random.default_rng(1701)
def noise(hz):
    x=np.arange(0,duration+2,1/hz)
    return np.interp(t,x,rng.normal(0,1,len(x)))
env=np.minimum(1,t/2)*np.clip((duration-t)/3.5,0,1)
base=.11*np.sin(2*np.pi*34*t+.41*np.sin(t*.17))+.046*np.sin(2*np.pi*51*t)+.035*noise(52)
cloud=(.55+.38*np.sin(.11*t-.56))*(.02*np.sin(2*np.pi*102.2*t)+.017*np.sin(2*np.pi*138.38*t+.53*np.sin(t*.27)))
engine=np.zeros_like(t)
for start,length,shot in zip(np.cumsum(np.r_[0,durations[:-1]]),durations,shots):
 if shot[3] in ('ignite','engines','release','part','depart'):
    u=(t-start)/length
    swell=np.sin(np.pi*np.clip(u,0,1))**2
    engine+=swell*(.08*noise(100)+.035*noise(1900)+.045*np.sin(2*np.pi*(54*t+4*np.sin(t*1.8))))
 if shot[3]=='part':
    u=np.maximum(0,t-start-.35)
    engine+=(t>=start+.35)*np.exp(-u*5)*(.16*np.sin(u*2*np.pi*83)+.08*noise(920))
stereo=np.column_stack([base+cloud+engine+.019*noise(90) for _ in range(2)])
pcm=(np.tanh(stereo)*env[:,None]*32767).astype('<i2')
# A quiet tail after the existing rumble has decayed at the cut.
last=next((d for d,shot in zip(durations,shots) if shot[3]=="escape"),0)
u=np.arange(round(last*rate))/rate
def smooth(x):
    x=np.clip(x,0,1)
    return x*x*(3-2*x)
envelope=smooth(u/.95)*smooth((last-u)/3.1)*np.exp(-.11*u)
def tail_channel(offset):
    low=.042*np.sin(2*np.pi*36.7*u+.09*np.sin(.8*u))
    overtone=.013*np.sin(2*np.pi*55.05*u+offset)+.007*np.sin(2*np.pi*91.75*u+.3*offset)
    return envelope*(low+overtone)
tail=(np.column_stack([tail_channel(-.20),tail_channel(.20)])*32767).astype('<i2')
pcm=tail if '--ending' in sys.argv[2:] else np.concatenate((pcm,tail))
with wave.open(sys.argv[1],'wb') as out:
    out.setparams((2,2,rate,0,'NONE',''));out.writeframes(pcm.tobytes())
