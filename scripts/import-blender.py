"""Prepare licensed local geometry for prepare-assets.mjs using Blender 4.5 LTS."""
import argparse
from array import array
from hashlib import file_digest
import json
import math
from pathlib import Path
import re
import sys

import bpy
from mathutils import Matrix, Vector

IMPORTERS = {
    '.obj': lambda path: bpy.ops.wm.obj_import(filepath=path),
    '.fbx': lambda path: bpy.ops.import_scene.fbx(filepath=path),
    '.stl': lambda path: bpy.ops.wm.stl_import(filepath=path),
    '.ply': lambda path: bpy.ops.wm.ply_import(filepath=path),
    '.gltf': lambda path: bpy.ops.import_scene.gltf(filepath=path),
    '.glb': lambda path: bpy.ops.import_scene.gltf(filepath=path),
    '.blend': lambda path: bpy.ops.wm.open_mainfile(filepath=path, load_ui=False, use_scripts=False),
}
ALLOWED_LICENSES = {'CC-BY-4.0', 'CC-BY-SA-4.0', 'CC0-1.0'}


def transform_from(mapping):
    axes = mapping.get('axes', [[1, 0, 0], [0, 0, 1], [0, -1, 0]])
    basis = Matrix(axes)
    if len(basis) != 3 or len(basis[0]) != 3:
        raise ValueError('Axis transform must have three dimensions')
    if abs(basis.determinant() - 1) > 1e-5:
        raise ValueError('Axis transform must be a right-handed rotation')
    gram = basis.transposed() @ basis
    if any(abs(gram[i][j] - int(i == j)) > 1e-5 for i in range(3) for j in range(3)):
        raise ValueError('Axis transform must be orthonormal')
    units = mapping['metersPerUnit']
    if not isinstance(units, (float, int)) or not math.isfinite(units) or not 0 < units <= 100:
        raise ValueError('Supply a finite positive metersPerUnit')
    offset = Vector(mapping.get('offsetMeters', [0, 0, 0]))
    if len(offset) != 3 or any(not math.isfinite(x) for x in offset):
        raise ValueError('Invalid stage offset')
    return basis, units, offset


def little_endian(values):
    if sys.byteorder != 'little':
        values.byteswap()
    return values.tobytes()


def geometry(obj, basis, units, offset):
    mesh = obj.data
    if mesh.validate(clean_customdata=False):
        raise ValueError(f'{obj.name}: Blender repaired invalid mesh data')
    if len(mesh.vertices) < 3 or len(mesh.vertices) > 850_000:
        raise ValueError(f'{obj.name}: unsupported vertex count')
    mesh.calc_loop_triangles()
    if not mesh.loop_triangles or len(mesh.loop_triangles) > 1_000_000:
        raise ValueError(f'{obj.name}: unsupported face count')
    transform = obj.matrix_world
    normals_matrix = (basis @ transform.to_3x3()).inverted().transposed()
    mirrored = transform.to_3x3().determinant() < 0
    positions, normals, indices = array('f'), array('h'), array('I')
    lower, upper = [math.inf] * 3, [-math.inf] * 3
    for vertex in mesh.vertices:
        point = basis @ (transform @ vertex.co) * units + offset
        normal = (normals_matrix @ vertex.normal).normalized()
        if any(not math.isfinite(x) or abs(x) > 100 for x in point):
            raise ValueError(f'{obj.name}: non-finite or out-of-range coordinates')
        for axis, value in enumerate(point):
            lower[axis], upper[axis] = min(value, lower[axis]), max(value, upper[axis])
        positions.extend(point)
        normals.extend(round(max(-1, min(1, x)) * 32767) for x in normal)
    for triangle in mesh.loop_triangles:
        a, b, c = triangle.vertices
        indices.extend((a, c, b) if mirrored else (a, b, c))
    materials = [
        {'name': material.name, 'color': list(material.diffuse_color)}
        for material in mesh.materials if material
    ]
    return positions, normals, indices, [lower, upper], materials


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--mapping', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    mapping = json.loads(args.mapping.read_text())
    source = mapping['source']
    if source['license'] not in ALLOWED_LICENSES or not source.get('attribution') or not source['url'].startswith('https://'):
        raise ValueError('Supply reviewed source terms, attribution and URL')
    if args.input.suffix.lower() not in IMPORTERS or args.input.stat().st_size > 1_000_000_000:
        raise ValueError('Unsupported or oversized input')
    with args.input.open('rb') as handle:
        actual_hash = file_digest(handle, 'sha256').hexdigest()
    if not re.fullmatch(r'[a-f0-9]{64}', mapping['inputSha256']) or actual_hash != mapping['inputSha256']:
        raise ValueError('Source SHA-256 mismatch')
    basis, units, offset = transform_from(mapping)
    if args.output.exists():
        raise FileExistsError('Use a new processed output directory')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    IMPORTERS[args.input.suffix.lower()](str(args.input.resolve()))
    bpy.context.view_layer.update()
    objects = {obj.name: obj for obj in bpy.context.scene.objects if obj.type == 'MESH'}
    part_ids = set()
    chunks, parts = [], []
    args.output.mkdir(parents=True)
    for name, entry in sorted(mapping['objects'].items()):
        if entry['id'] in part_ids or not entry['name'].strip():
            raise ValueError('Repeated source ID or missing name')
        part_ids.add(entry['id'])
        positions, normals, indices, bounds, materials = geometry(objects[name], basis, units, offset)
        data = bytearray()
        offsets = []
        for values in (positions, normals, indices):
            data.extend(bytes((-len(data)) % 4))
            offsets.append(len(data))
            data.extend(little_endian(values))
        if len(data) > 12_000_000:
            raise ValueError(f'{name}: mesh exceeds the viewer bundle limit')
        filename = f'import-{len(chunks)}.bin'
        (args.output / filename).write_bytes(data)
        chunks.append({'url': '/models/' + filename, 'bytes': len(data)})
        parts.append(dict(entry, chunk=len(chunks) - 1, positions=offsets[0], normals=offsets[1], indices=offsets[2],
                          vertexCount=len(positions) // 3, indexCount=len(indices), bounds=bounds, materials=materials))
    if not parts:
        raise ValueError('No source objects were mapped')
    concepts = mapping['concepts']
    if any(not all(mesh_id in part_ids for mesh_id in c['elements']) for c in concepts):
        raise ValueError('Concept points to an unknown source mesh')
    atlas = {'version': source['version'], 'parts': parts, 'chunks': chunks, 'concepts': concepts,
             'triangles': sum(p['indexCount'] // 3 for p in parts)}
    (args.output / 'atlas.json').write_text(json.dumps(atlas, sort_keys=True))
    (args.output / 'source.json').write_text(json.dumps(dict(source, originalSha256=actual_hash), sort_keys=True))
    print(json.dumps({'parts': len(parts), 'triangles': atlas['triangles'], 'unmappedObjects': sorted(set(objects) - set(mapping['objects']))}))


if __name__ == '__main__':
    main()
