"""Bake 12 original head profiles from CC0 MakeHuman mesh + morph targets.
Pass a local path to MakeHuman's makehuman/data directory as the only argument.
Only face/upper-neck triangles, expression offsets and eye landmarks are written. No external program
logic, photos, full body meshes, athletes' scans or authoring tools are bundled.
Requirements for rebuilding the optional asset: numpy, trimesh, scipy, embreex.
"""
import struct
import sys
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
import numpy as np
import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector

root=Path(sys.argv[1])
points=[]
groups=defaultdict(list)
for line in (root/"3dobjs/base.obj").read_text(encoding="utf8").splitlines():
    if line.startswith("v "):
        points.append([float(x) for x in line.split()[1:]])
    if line.startswith("g "):
        group=line[2:].strip()
    if line.startswith("f "):
        groups[group].append([int(x.split("/")[0])-1 for x in line.split()[1:]])
base=np.array(points)

@lru_cache(maxsize=None)
def target(name):
    data=np.loadtxt(root/"targets"/(name+".target"))
    out=np.zeros_like(base)
    out[data[:,0].astype(int)]=data[:,1:4]
    return out

def joint(p,key):
    return p[np.unique(groups["joint-"+key])].mean(0)

def profile(k):
    # Independent sculpt controls, unrelated to the identities in the GM table.
    cfg=[
        (.88,.04,'rectangular', .26, .18, .15, .07,-.10),
        (.49,.04,'diamond',    -.14, .16, .04, .12, .12),
        (.03,.29,'square',      .26,-.17,-.05, .10, .26),
        (.09,.85,'oval',       -.11, .05, .02,-.07,-.05),
        (.95,.01,'square',      .24, .26, .13, .01,-.06),
        (.31,.18,'round',       .14,-.16,-.09, .04, .14),
        (.75,.11,'oval',       -.12,-.11, .08, .09,-.03),
        (.02,.08,'rectangular', .30,-.09, .06, .23, .10),
        (.28,.66,'square',      .24, .18,-.06,-.14,-.10),
        (.53,.00,'rectangular', .16, .10,-.04, .18, .21),
        (.07,.88,'diamond',    -.10,-.02, .04,-.15,-.15),
        (.84,.10,'triangular',  .12,-.10, .10, .09,-.12),
    ][k]
    a,b,kind,jaw,nose,mouth,deep,cheeks=cfg
    p=base.copy()
    for factor,heritage in zip([a,b,1-a-b],["african","asian","caucasian"]):
        p+=factor*target("macrodetails/"+heritage+"-male-young")
    p+=.95*target("macrodetails/universal-male-young-maxmuscle-averageweight")
    p+=.33*target("head/head-"+kind)
    p+=.22*target("eyebrows/eyebrows-trans-down")
    p+=.15*target("eyebrows/eyebrows-angle-down")
    for lr in ["l","r"]:
        p+=.10*target("expression/units/caucasian/eyebrows-"+("left" if lr=="l" else "right")+"-down")
        p+=.25*target("cheek/"+lr+"-cheek-bones-incr")
        p+=.14*target("eyes/"+lr+"-eye-height2-decr")
    for key,amount in [("chin/chin-width",jaw),("chin/chin-bones",jaw+.17),("nose/nose-scale-horiz",nose),
                       ("mouth/mouth-scale-horiz",mouth),("nose/nose-scale-depth",deep),("head/head-fat",cheeks)]:
        p+=abs(amount)*target(key+("-incr" if amount>0 else "-decr"))
    eye=joint(p,'l-eye')
    p=p-np.array([0,eye[1],eye[2]-.84])
    p*=np.array([.111,.111,.108])
    return p
canonical=profile(0)
allq=np.array(groups["body"])
from neck import upper_reference,face_mask,PIVOT
reference=upper_reference(base,groups,target)
quads=allq[face_mask(reference,allq)]
from skin_uv import save_uv
save_uv(root,quads,"src/head-uv.bin")
indices=np.unique(quads)
q=np.searchsorted(indices,quads)
tris=q[:,[0,1,2,0,2,3]].reshape(-1,3)

def occlusion(coords):
    surface=trimesh.Trimesh(coords,tris,process=False)
    normal=surface.vertex_normals.copy()
    ray=RayMeshIntersector(surface)
    exposure=np.zeros(len(coords))
    denom=np.zeros(len(coords))
    for k in range(96):
        phi=k*2.3999632
        z=(k+.5)/48-1
        w=(1-z*z)**.5
        d=np.array([np.cos(phi)*w,np.sin(phi)*w,z])
        factor=normal@d
        use=factor>.015
        denom[use]+=factor[use]
        src=coords[use]+normal[use]*.00016
        dest=np.tile(d,(len(src),1))
        exposure[use]+=factor[use]*~ray.intersects_any(src,dest)
    return np.clip(exposure/(denom+1e-7),0,1)

def packed(coords):return np.round(coords*1e5).astype('<i2').tobytes()

# Relative displacements in metres, aligned with the unsplit face vertices.
# All expression units fade out before the shared neck ring.
def expression(key):
    return target("expression/units/caucasian/"+key)[indices]*np.array([.111,.111,.108])

def bilateral(key):
    return expression(key.format("left"))+expression(key.format("right"))

facial_mask=np.clip((canonical[indices,1]+.151)/.034,0,1)[:,None]
lid=bilateral("eye-{}-closure")
effort=.47*bilateral("eyebrows-{}-down")+.19*bilateral("eye-{}-slit")
effort+=.53*bilateral("nose-{}-dilatation")+.13*expression("mouth-compression")
release=.20*expression("mouth-open")+.11*bilateral("eyebrows-{}-extern-up")
cheer=.44*expression("mouth-corner-puller")+.15*bilateral("eyebrows-{}-up")
motion=np.stack([lid,effort,release,cheer],axis=0)*facial_mask
Path("src/expressions.bin").write_bytes(packed(motion))

with Path("src/sculpts.bin").open("wb") as f:
    f.write(struct.pack("<IIII",0x434c3237,12,len(indices),len(q)))
    f.write(q.astype("<u2").tobytes())
    for k in range(12):
        p=profile(k)
        eye=joint(p,"l-eye")
        local=p[indices].copy()
        # The collar sits in body space while the jaw follows its own pose.
        mix=np.clip((reference[indices,1]-.624)/.087,0,1)
        mix=np.maximum(mix,np.clip((reference[indices,2]-.082)/.032,0,1))
        mix=mix*mix*(3-2*mix)
        local=local*mix[:,None]+(reference[indices]-PIVOT)*(1-mix[:,None])
        shade=occlusion(local)
        f.write(packed(eye))
        f.write(packed(local))
        f.write(np.round(255*shade).astype("u1").tobytes())
        print(k,len(local),np.round(eye,4),round(shade.mean(),3))
