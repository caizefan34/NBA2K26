"""Bake only the covered neck/shoulder seam and visible arms of a generic uniformed athlete.
Uses the CC0 MakeHuman core data at sys.argv[1] and NumPy. See ASSETS.md.
"""
import json,struct,sys
from pathlib import Path
import numpy as np
from collections import defaultdict

root=Path(sys.argv[1])
groups=defaultdict(list)
base=[]
for line in (root/'3dobjs/base.obj').read_text().splitlines():
    if line.startswith('v '):base.append([float(s) for s in line.split()[1:]])
    if line.startswith('g '):key=line[2:].strip()
    if line.startswith('f '):groups[key].append([int(s.split('/')[0])-1 for s in line.split()[1:]])
v=np.array(base)
for name,value in [('african-male-young',.54),('caucasian-male-young',.46),('universal-male-young-maxmuscle-averageweight',.98)]:
    t=np.loadtxt(root/'targets/macrodetails'/(name+'.target'))
    v[t[:,0].astype(int)]+=value*t[:,1:4]
weights=np.zeros((len(v),4),dtype=np.float64)
for k,pairs in json.loads((root/'rigs/default_weights.mhw').read_text())['weights'].items():
    a=np.array(pairs)
    if not a.size:continue
    i=1 if k.startswith('upperarm') else 2 if k.startswith('lowerarm') else 3 if k.startswith(('wrist','finger','metacarpal')) else 0
    weights[a[:,0].astype(int),i]+=a[:,1]
arm=weights[:,1:].sum(1)
# The final row meets the head at the same animated ring on every profile.
from neck import face_mask
def joint(name):return v[np.unique(groups['joint-l-'+name])].mean(0)
shoulder=joint('shoulder')
origin=np.array([0,shoulder[1],shoulder[2]])
ok=(arm>.015) | (v[:,1]>=5.16)
v[:]=(v-origin)*[.1155,.111,.114]+[0,.514,.008]
q=np.array(groups['body'])
q=q[ok[q].all(axis=1)&~face_mask(v,q)]
from skin_uv import save_uv
save_uv(root,q,"src/arms-uv.bin")
ids=np.unique(q)
indices=np.searchsorted(ids,q)
landmarks=np.stack([joint(x) for x in ['shoulder','elbow','hand','finger-3-4']])
p=v[ids].copy()
# Only the inner part of the collar goes into the jersey. Never render a bare torso.
taper=np.clip((.538-p[:,1])/.12,0,1)*np.clip((.215-np.abs(p[:,0]))/.077,0,1)
p[:,2]*=1-taper*.33
p[:,0]*=1-.115*taper
w=weights[ids]
# Decay arm contributions before the shared edge.
j=np.clip((p[:,1]-.565)/.036,0,1)*np.clip((.184-np.abs(p[:,0]))/.055,0,1)
w*=1-j[:,None];w[:,0]+=j
w/=np.maximum(.001,w.sum(1,keepdims=True))
assert np.min(w.sum(1))>.99
with Path("src/arms.bin").open('wb') as f:
    f.write(struct.pack("<II",len(p),len(q)))
    for a in [landmarks,p,w]:f.write(a.astype('<f4').tobytes())
    f.write(indices.astype('<u2').tobytes())
print(len(p),len(q),landmarks)
