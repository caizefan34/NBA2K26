"""Bake a single side of the knee and shin for a dressed position model.
Usage: python scripts/legs.py path/to/makehuman/data. No external rig required at runtime.
"""
from collections import defaultdict
from pathlib import Path
import json
import sys
import struct
import numpy as np

root=Path(sys.argv[1])
groups=defaultdict(list)
base=[]
for line in (root/'3dobjs/base.obj').read_text().splitlines():
    if line.startswith('v '):base.append([float(s) for s in line.split()[1:]])
    if line.startswith('g '):key=line[2:].strip()
    if line.startswith('f '):groups[key].append([int(s.split('/')[0])-1 for s in line.split()[1:]])
v=np.array(base)
for name,value in [('african-male-young',.54),('caucasian-male-young',.46),('universal-male-young-maxmuscle-averageweight',.95)]:
    t=np.loadtxt(root/'targets/macrodetails'/(name+'.target'))
    v[t[:,0].astype(int)]+=value*t[:,1:4]
def joint(name):return v[np.unique(groups['joint-l-'+name])].mean(0)
marks=np.stack([joint(x) for x in ('upper-leg','knee','ankle')])
weights=np.zeros((len(v),2))
for k,pairs in json.loads((root/'rigs/default_weights.mhw').read_text())['weights'].items():
    if not k.endswith('.L') or 'leg' not in k:continue
    a=np.array(pairs)
    weights[a[:,0].astype(int),int(k.startswith('lowerleg'))]+=a[:,1]
ok=(weights.sum(1)>.13)&(v[:,1]<-.02)&(v[:,1]>-7.68)
faces=np.array(groups['body'])
faces=faces[ok[faces].all(axis=1)]
from skin_uv import save_uv
save_uv(root,faces,"src/legs-uv.bin")
ids=np.unique(faces)
weight=weights[ids]
weight=weight[:,1]/weight.sum(1)
def local(verts):return (verts-marks[0])*[.113,.102,.112]
with Path("src/legs.bin").open("wb") as f:
    f.write(struct.pack("<II",len(ids),len(faces)))
    f.write(local(marks).astype('<f4').tobytes())
    f.write(local(v[ids]).astype('<f4').tobytes())
    f.write(weight.astype('<f4').tobytes())
    f.write(np.searchsorted(ids,faces).astype('<u2').tobytes())
print(len(ids),len(faces),local(marks))
