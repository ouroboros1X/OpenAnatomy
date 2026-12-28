"""Restore published triangles without the viewer's additional simplification."""

import json, hashlib, sys, zipfile
from pathlib import Path
import numpy as np, trimesh

root = Path(sys.argv[1])
out = Path("data/vascular")
for f, h in [
    (
        "isa_BP3D_4.0_obj_99.zip",
        "ac7d9ab0b3d75b4c75445f0f39e3782f309bbb321d2191f449773107ae504793",
    ),
    ("female.glb", "6bf794b4255c254d03afe254f765c93e7394e4397068268d4eaa3cde50ffdf60"),
    (
        "placenta.glb",
        "32381ebb2b2369e8e83c2b1e5f94cb1cafccf1e1e23439f80bada482ab9e57ef",
    ),
]:
    assert hashlib.sha256((root / f).read_bytes()).hexdigest() == h


def add(arr):
    while len(blob) % 4:
        blob.append(0)
    offset = len(blob)
    blob.extend(arr.tobytes())
    return offset


def pack(key, v, n, f):
    assert np.isfinite(v).all() and np.isfinite(n).all() and len(v) == len(n)
    assert f.min() >= 0 and f.max() < len(v) and f.shape[1] == 3
    records[key] = dict(
        positions=add(v.astype("<f4")),
        normals=add(np.rint(n * 32767).clip(-32767, 32767).astype("<i2")),
        indices=add(f.astype("<u4")),
        vertexCount=len(v),
        indexCount=f.size,
    )


def emit(k):
    (out / (k + ".bin")).write_bytes(blob)
    (out / (k + ".json")).write_text(
        json.dumps(
            dict(sha256=hashlib.sha256(blob).hexdigest(), parts=records), indent=2
        )
        + "\n"
    )
    print(k, len(records), len(blob))


blob = bytearray()
records = {}
for file in ["female.glb", "placenta.glb"]:
    s = trimesh.load(root / file, process=False)
    for key in sorted(s.graph.nodes_geometry):
        if file == "placenta.glb" and key not in [
            "VH_F_umbilical_artery_1",
            "VH_F_umbilical_artery_2",
            "VH_F_umbilical_vein",
            "VH_F_placenta_vessels",
        ]:
            continue
        t, g = s.graph[key]
        m = s.geometry[g].copy().apply_transform(t)
        pack(key, m.vertices + [0, 0.794760928, 0], m.vertex_normals, m.faces)
emit("female")
blob = bytearray()
records = {}
bp = zipfile.ZipFile(root / "isa_BP3D_4.0_obj_99.zip")
files = {Path(f).stem: f for f in bp.namelist() if f.endswith(".obj")}
for p in json.load(open("public/models/atlas.json"))["parts"]:
    if p["system"] not in ["arterial", "venous"]:
        continue
    key = p["id"]
    lines = bp.read(files[key]).splitlines()

    def vectors(prefix):
        return np.array([l.split()[1:4] for l in lines if l.startswith(prefix)], float)[
            :, [0, 2, 1]
        ] * [1, 1, -1]

    v = vectors(b"v ") * 0.001 + [0, 0.0781112, -0.1]
    f = np.array(
        [
            [int(i.split(b"/")[0]) - 1 for i in l.split()[1:]]
            for l in lines
            if l.startswith(b"f ")
        ]
    )
    pack(key, v, vectors(b"vn "), f)
emit("male")
