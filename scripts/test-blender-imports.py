"""Create a synthetic local tetrahedron in each supported format and import it."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

FORMATS = ('obj', 'fbx', 'stl', 'ply', 'gltf', 'glb', 'blend')
SCRIPT = Path(__file__).resolve()
COMMON = ['--background', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1']


def stage(directory, mode, extension=''):
    import bpy

    if mode == 'generate':
        bpy.ops.wm.read_factory_settings(use_empty=True)
        mesh = bpy.data.meshes.new('FixtureMesh')
        mesh.from_pydata([(0, 0, 0), (.05, 0, 0), (0, .06, 0), (0, 0, .07)], [],
                         [(0, 2, 1), (0, 1, 3), (1, 2, 3), (2, 0, 3)])
        mesh.update()
        obj = bpy.data.objects.new('Fixture', mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        exporters = {
            'obj': bpy.ops.wm.obj_export, 'fbx': bpy.ops.export_scene.fbx,
            'stl': bpy.ops.wm.stl_export, 'ply': bpy.ops.wm.ply_export,
            'gltf': lambda **opts: bpy.ops.export_scene.gltf(export_format='GLTF_SEPARATE', **opts),
            'glb': lambda **opts: bpy.ops.export_scene.gltf(export_format='GLB', **opts),
            'blend': bpy.ops.wm.save_as_mainfile,
        }
        for ext, export in exporters.items():
            export(filepath=str(directory / f'Fixture.{ext}'))
        return

    from runpy import run_path
    funcs = run_path(str(SCRIPT.with_name('import-blender.py')))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    asset = directory / f'Fixture.{extension}'
    funcs['IMPORTERS']['.'+extension](str(asset))
    objects = [o.name for o in bpy.context.scene.objects if o.type == 'MESH']
    assert len(objects) == 1, objects
    name = objects[0]
    model = {'id': 'fixture', 'title': 'Fixture', 'version': '1', 'source':'Synthetic test',
             'url': 'https://example.org/test', 'license': 'CC0-1.0',
             'attribution': 'Human Atlas test', 'limitations':'Synthetic mesh for regression testing'}
    record = {'id':'original-1','conceptId':'test-concept','name':'Fixture','system':'skeletal'}
    mapping = {'source': model, 'metersPerUnit': 1, 'inputSha256': hashlib.sha256(asset.read_bytes()).hexdigest(),
               'objects':{name:record}, 'concepts':[{'id':'test-concept','name':'Fixture','elements':['original-1']}]}
    (directory / f'{extension}.json').write_text(json.dumps(mapping))


def run(blender):
    def run_python(script, *arguments):
        result = subprocess.run([blender, *COMMON, '--python', script, '--', *map(str, arguments)],
                                check=False, capture_output=True, text=True)
        if result.returncode:
            raise RuntimeError(result.stdout + result.stderr)

    with TemporaryDirectory(prefix='atlas-import-tests-') as work:
        directory = Path(work)
        run_python(SCRIPT, 'generate', directory)
        for ext in FORMATS:
            run_python(SCRIPT, 'discover', directory, ext)
            output = directory / ('processed-' + ext)
            run_python(SCRIPT.with_name('import-blender.py'), '--input', directory / f'Fixture.{ext}',
                       '--mapping', directory / f'{ext}.json', '--output', output)
            atlas = json.loads((output / 'atlas.json').read_text())
            assert len(atlas['parts']) == 1 and atlas['parts'][0]['id'] == 'original-1'
            assert atlas['triangles'] == 4 and atlas['concepts'][0]['elements'] == ['original-1']
            assert max(abs(x) for bound in atlas['parts'][0]['bounds'] for x in bound) < .2
            print(ext.upper() + ': import, units, geometry, concept mapping and IDs passed', flush=True)
        mapping = directory / 'obj.json'
        data = json.loads(mapping.read_text())
        data['inputSha256'] = '0' * 64
        mapping.write_text(json.dumps(data))
        try:
            run_python(SCRIPT.with_name('import-blender.py'), '--input', directory / 'Fixture.obj',
                       '--mapping', mapping, '--output', directory / 'invalid')
        except RuntimeError as error:
            assert 'Source SHA-256 mismatch' in str(error)
        else:
            raise AssertionError('Incorrect source digest accepted')
        print('Invalid source SHA-256 rejected')


if '--' in sys.argv:
    mode, work, *args = sys.argv[sys.argv.index('--') + 1:]
    stage(Path(work), mode, *args)
else:
    run(sys.argv[1])
