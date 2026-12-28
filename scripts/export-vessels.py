import bpy, json
from mathutils import Vector

result = {}
for o in bpy.context.scene.objects:
    if o.type != "CURVE" and not o.name.startswith("Cavernous sinus."):
        continue
    if max((o.matrix_world @ Vector(v)).z for v in o.bound_box) < 1.4:
        continue
    if not any(
        t in o.name.lower()
        for t in [
            "arter",
            "vein",
            "jugular",
            "sinus",
            "venous",
            "carotid",
            "lingual",
            "thyroid",
            "trunk",
            "temporal",
            "plexus",
            "meningeal",
            "palatine",
            "facial",
            "pharyngeal",
            "maxillary",
        ]
    ):
        continue
    m = o.to_mesh()
    if not m.vertices:
        continue
    m.calc_loop_triangles()
    result[o.name] = dict(
        v=[[p.x, p.z, -p.y] for p in (o.matrix_world @ v.co for v in m.vertices)],
        f=[list(t.vertices) for t in m.loop_triangles],
        collection=[c.name for c in o.users_collection],
        paths=[
            [[*o.matrix_world @ v.co, v.radius] for v in s.bezier_points]
            for s in getattr(o.data, "splines", [])
        ],
    )
    o.to_mesh_clear()
json.dump(result, open(__import__("sys").argv[-1], "w"))
