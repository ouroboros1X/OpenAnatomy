"""Run from repository root with numpy, scipy, trimesh and the two official source files."""

import sys, json, hashlib, zipfile, io, csv
from pathlib import Path
import numpy as np
import trimesh
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

root = Path(sys.argv[1])
out = Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
base = Path("public/atlas-assets")
hra = trimesh.load(root / "female.glb", process=False)
placenta = trimesh.load(root / "placenta.glb", process=False)
bp = zipfile.ZipFile(root / "isa_BP3D_4.0_obj_99.zip")
files = {Path(f).stem: f for f in bp.namelist() if f.endswith(".obj")}


def ref(k, p):
    if k == "male" and p in files:
        lines = bp.read(files[p]).splitlines()
        a = np.array([l.split()[1:4] for l in lines if l.startswith(b"v ")], float)
        return a[:, [0, 2, 1]] * [1, 1, -1] + [0, 78.1112, -100]
    scene = placenta if p in placenta.graph.nodes_geometry else hra
    if k == "female" and p in scene.graph.nodes_geometry:
        t, g = scene.graph[p]
        return scene.geometry[g].copy().apply_transform(t).vertices * 1000 + [
            0,
            shift,
            0,
        ]


for m in json.loads((base / "catalog.json").read_text())["models"]:
    k = m["id"]
    if k not in ["female", "male"]:
        continue
    atlas = json.loads(Path("public" + m["manifest"]).read_text())
    chunks = [Path("public" + c["url"]).read_bytes() for c in atlas["chunks"]]
    if k == "female":
        offsets = []
        for p in atlas["parts"]:
            if p["id"] in hra.graph.nodes_geometry:
                t, g = hra.graph[p["id"]]
                offsets.extend(
                    (
                        np.array(p["bounds"])
                        - hra.geometry[g].copy().apply_transform(t).bounds
                    )[:, 1]
                    * 1000
                )
        shift = np.median(offsets)
        print("HRA vertical registration mm", shift)
    rows = []
    for system in ["arterial", "venous", "pregnancy"]:
        parts = [
            p
            for p in atlas["parts"]
            if p["system"] == system
            and (
                system != "pregnancy"
                or any(w in p["name"].lower() for w in ["artery", "vein", "vessels"])
            )
        ]
        meshes = []
        for p in parts:
            data = chunks[p["chunk"]]
            v = (
                np.frombuffer(data, "<f4", p["vertexCount"] * 3, p["positions"])
                .reshape(-1, 3)
                .astype(float)
                * 1000
            )
            f = np.frombuffer(data, "<u4", p["indexCount"], p["indices"]).reshape(-1, 3)
            assert np.isfinite(v).all() and f.max() < len(v)
            edges = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
            n = connected_components(
                coo_matrix((np.ones(len(edges)), edges.T), shape=(len(v), len(v))),
                directed=False,
                return_labels=False,
            )
            meshes.append((v, cKDTree(v), n))
        boxes = np.array([p["bounds"] for p in parts]) * 1000
        for i, (v, tree, n) in enumerate(meshes):
            p = parts[i]
            r = ref(k, p["id"])
            lo, hi = np.array(p["bounds"]) * 1000
            distances = np.linalg.norm(
                np.maximum(0, np.maximum(boxes[:, 0] - hi, lo - boxes[:, 1])), axis=1
            )
            other = [(distances[j], j) for j in range(len(parts)) if i != j]
            best = float("inf")
            near = ""
            for lower, j in sorted(other):
                if lower > best:
                    break
                w, t, _ = meshes[j]
                d = (
                    tree.query(w, distance_upper_bound=best)
                    if len(w) < len(v)
                    else t.query(v, distance_upper_bound=best)
                )[0].min()
                if d < best:
                    best = d
                    near = parts[j]["id"]
            diff = (
                ""
                if r is None
                else round(
                    float(max(tree.query(r)[0].max(), cKDTree(r).query(v)[0].max())), 4
                )
            )
            if diff != "":
                assert diff < 0.001, (p["id"], diff)
            rows.append(
                [
                    system,
                    p["id"],
                    p["name"],
                    len(v),
                    n,
                    near,
                    round(float(best), 3),
                    diff,
                ]
            )
    with (out / (k + ".csv")).open("w") as file:
        c = csv.writer(file, lineterminator="\n")
        c.writerow(
            [
                "system",
                "id",
                "label",
                "vertices",
                "index_components",
                "nearest_other_mesh_in_layer",
                "vertex_gap_mm",
                "source_bidirectional_max_vertex_mm",
            ]
        )
        c.writerows(rows)
    print(
        k,
        len(rows),
        "source matched",
        sum(r[-1] != "" for r in rows),
        "nearest >5mm",
        sum(r[-2] > 5 for r in rows),
    )
