"""Compare the packaged adaptation with the exported Z-Anatomy mesh vertices."""

import json, sys, csv
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree

source = json.load(open(sys.argv[1]))
m = json.load(open("public/atlas-assets/catalog.json"))["models"][0]
atlas = json.load(open("public" + m["manifest"]))
buffers = [Path("public" + c["url"]).read_bytes() for c in atlas["chunks"]]


def points(p):
    return (
        np.frombuffer(buffers[p["chunk"]], "<f4", 3 * p["vertexCount"], p["positions"])
        .reshape(-1, 3)
        .astype(float)
        * 1000
    )


new = [p for p in atlas["parts"] if p["id"].startswith("ZA-")]
assert len(new) == 110
by_name = {p["name"]: p for p in atlas["parts"]}
with open("docs/evidence/vascular/registration.csv", "w") as file:
    w = csv.writer(file, lineterminator="\n")
    w.writerow(
        [
            "id",
            "source_object",
            "max_retained_vertex_to_source_vertex_mm",
            "parent",
            "closest_parent_vertices_mm",
        ]
    )
    for p in new:
        a = points(p)
        b = np.array(source[p["sourceObject"]]["v"]) * 1000
        distance = cKDTree(b).query(a)[0].max()
        parent = next(
            (q for q in atlas["parts"] if q["id"] == p.get("extendsMesh")), None
        )
        if "external jugular vein" in p["name"]:
            parent = by_name[p["name"].split()[0] + " subclavian vein"]
        if not parent:
            assert max(distance, cKDTree(a).query(b)[0].max()) < 0.001
        gap = (
            ""
            if not parent
            else round(float(cKDTree(points(parent)).query(a)[0].min()), 4)
        )
        if p.get("extendsMesh"):
            assert gap < 1
        w.writerow(
            [
                p["id"],
                p["sourceObject"],
                round(float(distance), 4),
                parent["id"] if parent else "",
                gap,
            ]
        )
for side in ["Left", "Right"]:
    for n1, n2 in [
        (
            "internal carotid artery (cervical segment)",
            "common carotid artery (cervical segment)",
        ),
        ("external carotid artery", "common carotid artery (cervical segment)"),
        ("vertebral artery (cervical segment)", "subclavian artery"),
        ("internal jugular vein (cervical segment)", "sigmoid sinus"),
    ]:
        a, b = [points(by_name[side + " " + n]) for n in [n1, n2]]
        print(side, n1, n2, round(float(cKDTree(a).query(b)[0].min()), 3))
