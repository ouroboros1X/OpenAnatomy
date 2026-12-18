# Asset pipeline

## Reproduce the shipped models

Use a full Git checkout, Node 22.13+ and the lockfile. Run `npm ci --ignore-scripts`, `npm run prepare:atlas` and `npm run test:phase2`. Dev and npm build scripts prepare the assets automatically. The female source is pinned to upstream commit `e6743fa18065e2469dfea58f478d7857464d2545`. When hosting Git history is unavailable to Node, optionally make the immutable inputs available locally:

```sh
mkdir -p .atlas-source/female
git archive e6743fa18065e2469dfea58f478d7857464d2545 public/models/atlas-female.json \
  public/models/female-{0,1,2,3,4,5,6,7,8,9}.bin | tar -x -C .atlas-source/female
```

A shallow checkout without the HRA asset inputs produces a male-only catalog and a warning. Changed hashes fail the build. A production build copies the manifest, reachable model files and credits, and excludes the legacy source tree. Keep original files separate from the generated, ignored `public/atlas-assets` directory.

## Import a licensed local model

[Blender importer](../scripts/import-blender.py) supports OBJ, FBX, STL, PLY, glTF, GLB and BLEND. Run Blender 4.5 LTS in background/factory mode with auto-execution disabled. Only import source bundles whose contents and rights have been reviewed. For third-party input, use an isolated process with the approved assets mounted and network disabled. Preserve supporting materials alongside the untouched source file.

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 1 \
  --python scripts/import-blender.py -- --input sample.glb --mapping mapping.json \
  --output /tmp/atlas-import
ATLAS_EXTRA_SOURCE=/tmp/atlas-import npm run build
```

The mapping supplies `source` provenance, `inputSha256`, `metersPerUnit`, optional rotation `axes` and `offsetMeters`, an `objects` map from exact Blender object names to source IDs/names/systems, and explicit `concepts` with member IDs. Set axes after inspecting Blender's imported frame. For assets with sidecars, archive and verify the entire source set before import. The importer pins the primary source file and does not recursively hash sidecars. Only explicitly mapped mesh objects are packed. Invalid mesh repairs, malformed points, singular transforms, bad indices, unresolved member IDs and duplicate primary IDs are surfaced. Negative world transforms flip winding. The importer converts positions, recalculates transform-corrected vertex normals and records base material metadata. The viewer uses curated procedural colors.

`prepare-assets.mjs` computes bounds and exact-geometry fingerprints, reports rather than removes duplicates, creates coarse height-band and system bundles, and publishes SHA-256-addressed raw and gzip representations. The legacy source and optimized variants remain separate. BodyParts3D's historical upstream metadata join is still unavailable.

## Optional geometry experiment

`node scripts/generate-lod.mjs public/models/atlas.json /tmp/atlas-lod-candidate` produces a staged index-only candidate. It locks boundaries, requires sizeable geometry, excludes sensitive systems, and bounds the meshoptimizer error at 0.5 mm in stage units. The recorded upstream-male experiment reduced 86 meshes and 92,502 triangles. It retains vertices and original IDs, so triangle savings do not translate directly to download savings. The app currently loads the unchanged geometry. Review the candidate against landmarks and silhouettes before enabling it. [LOD evidence](evidence/candidate-lod.json)

Texture mapping is outside the packed renderer schema. Textured source material is preserved externally. The current models carry no image maps. KTX2 testing should use licensed textured fixtures. Draco and meshopt transport encoding were evaluated as candidates conceptually. Gzip already reproduces the exact checked-in surfaces and has browser-native decoding. Device profiling and format comparisons remain open.
