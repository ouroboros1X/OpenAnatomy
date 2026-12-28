import numpy as np, json, trimesh
import sys

raw = json.load(open(sys.argv[1]))
a = json.load(open("public/models/atlas.json"))


def male(p):
    d = open("public" + a["chunks"][p["chunk"]]["url"], "rb").read()
    return trimesh.Trimesh(
        np.frombuffer(d, "<f4", 3 * p["vertexCount"], p["positions"]).reshape(-1, 3)
        * 1000,
        np.frombuffer(d, "<u4", p["indexCount"], p["indices"]).reshape(-1, 3),
    )


def z(n):
    d = raw[n]
    return trimesh.Trimesh(np.array(d["v"]) * 1000, d["f"])


def section(m, y):
    s = m.section([0, 1, 0], [0, y, 0]).vertices
    return (s.min(0) + s.max(0)) / 2, np.ptp(s, axis=0)[[0, 2]]


from scipy.spatial import cKDTree
from pathlib import Path
import hashlib, re

out = Path("data/vascular")
blob = bytearray()
records = []


def add(array):
    while len(blob) % 4:
        blob.append(0)
    start = len(blob)
    blob.extend(array.tobytes())
    return start


def original(name):
    return next(p for p in a["parts"] if p["name"] == name)


def save(name, m, source, parent=None):
    m.remove_unreferenced_vertices()
    m.update_faces(m.nondegenerate_faces())
    m.remove_unreferenced_vertices()
    assert len(m.faces) > 0 and np.isfinite(m.vertices).all()
    key = "ZA-" + re.sub("[^a-z0-9]+", "-", name.lower()).strip("-")
    assert not any(p["id"] == key for p in records)
    record = dict(
        id=key,
        name=name,
        conceptId="ZA:" + key,
        system="venous" if re.search("vein|sinus", name, re.I) else "arterial",
        positions=add((m.vertices * 0.001).astype("<f4")),
        normals=add(np.rint(m.vertex_normals * 32767).astype("<i2")),
        indices=add(m.faces.astype("<u4")),
        vertexCount=len(m.vertices),
        indexCount=m.faces.size,
        sourceObject=source,
    )
    if parent:
        record["extendsMesh"] = parent["id"]
        gap = cKDTree(m.vertices).query(male(parent).vertices)[0].min()
        print(name, round(gap, 3))
        assert gap < 1.6
    records.append(record)


# Retain the BodyParts3D trunks. At their boundaries match opposing cross sections,
# tapering the correction to zero before the Z-Anatomy carotid bifurcation.
for side in ["Left", "Right"]:
    suffix = "." + side[0].lower()
    for kind in [
        "common carotid artery",
        "internal carotid artery",
        "internal jugular vein",
        "vertebral artery",
    ]:
        name = side + " " + kind
        parent = original(name)
        src = name if name in raw else kind.capitalize() + suffix
        b = male(parent)
        m = z(src)
        up = kind in ["common carotid artery", "internal jugular vein"]
        sign = 1 if up else -1
        y = b.bounds[int(up), 1] - sign * 2
        center, width = section(b, y)
        start, w = section(m, y)
        m = m.slice_plane([0, y, 0], [0, sign, 0])
        t = np.clip(1 - sign * (m.vertices[:, 1:2] - y) / 23, 0, 1)
        correction = center - start
        correction = correction + (m.vertices - start) * [
            width[0] / w[0] - 1,
            0,
            width[1] / w[1] - 1,
        ]
        m.vertices += correction * (t * t * (3 - 2 * t))
        if kind == "vertebral artery":
            trunk = male(original(side + " subclavian artery"))
            # Position the proximal opening inside the corresponding subclavian cross section.
            start = np.array(raw[src]["paths"][0][0][:3]) * 1000
            start = start[[0, 2, 1]] * [1, 1, -1]
            plane = trunk.section([1, 0, 0], [start[0], 0, 0])
            target = plane.bounds.mean(axis=0)
            assert np.linalg.norm(target - start) < 18
            t = np.clip(1 - (m.vertices[:, 1:2] - start[1]) / 29, 0, 1)
            m.vertices += (target - start) * (t * t * (3 - 2 * t))
        save(name + " (cervical segment)", m, src, parent)
    # Trim the external jugular at its entry to the subclavian.
    src = "External jugular vein" + suffix
    m = z(src)
    trunk = male(original(side + " subclavian vein"))
    y = 1425
    start, _ = section(m, y)
    target = trunk.section([1, 0, 0], [start[0], 0, 0]).bounds.mean(axis=0)
    assert np.linalg.norm(target - start) < 17
    m = m.slice_plane([0, y, 0], [0, 1, 0])
    t = np.clip(1 - (m.vertices[:, 1:2] - y) / 28, 0, 1)
    m.vertices += (target - start) * (t * t * (3 - 2 * t))
    save(side + " external jugular vein", m, src)
branches = """Ascending pharyngeal artery|Superior labial artery|Facial artery|Angular artery|Inferior labial artery|Submental artery|Occipital artery|Superficial temporal artery|Frontal branch of superficial temporal artery|Inferior alveolar artery|Mylohyoid branch of inferior alveolar artery|Mental branch of inferior alveolar artery|Middle meningeal artery|Accessory branch of middle meningeal artery|Posterior deep temporal artery|Posterior superior alveolar artery|Artery of pterygoid canal|Maxillary artery|Anterior deep temporal artery|External carotid artery|Buccal artery|Descending palatine artery|Infra-orbital artery|Greater palatine artery|Transverse facial artery""".split(
    "|"
)
for src, d in raw.items():
    if "5: Cardiovascular system" not in d["collection"]:
        continue
    name = re.sub(r"\.[lr]$", "", src)
    if name not in branches:
        if (
            not re.search("vein|sinus", name, re.I)
            or name
            in [
                "Internal jugular vein",
                "Vertebral vein",
                "External jugular vein",
                "Anterior jugular vein",
            ]
            or max(v[1] for v in d["v"]) < 1.45
        ):
            continue
    if name != src:
        name = ("Right " if src.endswith(".r") else "Left ") + name.lower()
    save(name, z(src), src)
(out / "neck.bin").write_bytes(blob)
(out / "neck.json").write_text(
    json.dumps(dict(sha256=hashlib.sha256(blob).hexdigest(), parts=records), indent=2)
    + "\n"
)
print(len(records), len(blob))
