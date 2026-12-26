"""Write per-face-corner UV coordinates for only the visible portions of our rigs."""
from pathlib import Path
import numpy as np

def save_uv(root, quads, output):
    uv = []
    faces = {}
    for line in (root / "3dobjs/base.obj").read_text(encoding="utf8").splitlines():
        if line.startswith("vt "):
            uv.append([float(v) for v in line.split()[1:3]])
        elif line.startswith("f "):
            parts = [part.split("/") for part in line.split()[1:]]
            faces[tuple(int(pair[0])-1 for pair in parts)] = [int(pair[1])-1 for pair in parts]
    data = np.array(uv)[[faces[tuple(idx)] for idx in quads]]
    assert data.shape == (len(quads),4,2)
    assert np.max(data)<=1.00001 and np.min(data)>=-.00001
    print(output, len(quads), "quads", data.min((0,1)), data.max((0,1)))
    Path(output).write_bytes(np.rint(np.clip(data,0,1)*65535).astype("<u2").tobytes())
