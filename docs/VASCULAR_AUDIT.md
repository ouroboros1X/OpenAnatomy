# Vascular source and geometry review

Search **Head and neck vessels** on the male model or **Reference blood vessels** on the female model and choose **Isolate structure**. The male group includes selected upstream trunks. Hide or show the arterial and venous layers to compare them. The pregnancy layer is separate.

## What was checked

- [Male inventory](evidence/vascular/male.csv) covers 695 arterial and 458 venous mesh records. [Female inventory](evidence/vascular/female.csv) covers 53 arterial, 57 venous and four pregnancy vascular records. Counts refer to mesh records, not unique anatomical vessels. Some meshes contain disconnected components. Three male arterial pairs are exact duplicates retained for their distinct source IDs.
- The original 1,043 male vascular records were reconstructed from [BodyParts3D 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html), which itself uses a reduced polygon set. All 110 HRA female vascular objects and four placental/umbilical objects were reconstructed from their published meshes. All 1,157 packaged records matched the corresponding reference vertex sets within 0.001 mm after axis and unit conversion and HRA vertical translation of 794.760928 mm. This measures numerical reproduction, not anatomical accuracy. The audit checks the maximum of bidirectional nearest vertex distances, index validity and connected components. It cannot establish patency, flow, branching order or clinical correctness.
- The original male common carotid meshes stop below 1,453 mm and the internal carotid meshes begin above 1,512 mm. The [regional adaptation](evidence/vascular/registration.csv) adds 110 Z-Anatomy meshes including bilateral carotid, jugular, vertebral, facial and intracranial structures. Of these, 100 reproduce source vertex sets within 0.001 mm. Ten are locally registered adaptations. Eight extensions are trimmed to overlap existing source segments by about 2 mm in height and tapered to the existing section over 23 mm. The vertebral origins and external jugular terminations use subclavian cross sections. These are overlapping surfaces, not a watertight lumen. The closest sampled vertices at the eight original extension boundaries are under 0.33 mm apart. Registration moves some samples by several millimeters. No independent imaging or clinician review was available.
- The female HRA blood vasculature release contained no additional mesh IDs beyond the original 110. Restoring full source detail does not supply missing female neck and limb trees. The male meshes were not copied onto the female reference.

## Unresolved paths

The nearest other same-layer mesh is a screening metric, not a parent assignment. A 5 mm review threshold flagged the left renal posterior segmental artery, left coronary circumflex branch, two right marginal vein records and inferior sagittal sinus in the male assembly. The female flags were both uterine arteries, the right uterine vein and anterior cardiac vein. Some vessels terminate in organs or the heart and need not touch a second vessel in that layer. The separately checked sigmoid sinus and internal jugular meshes have a minimum sampled vertex separation of 6.819 mm bilaterally. No invented connector was inserted. Cross-model offsets, intersections with adjacent structures and variant anatomy require specialist review. Do not use for procedures or patient-specific decisions.

## Reproduction

The normal build uses the locked geometry in data/vascular. npm run build and npm run test:phase2, test:phase3, test:phase8, test:offline and check passed. The offline test compares package paths to the generated manifests rather than obsolete fixed bundle counts. Full reference packages total 85,438,737 compressed bytes. These are optional downloads. The build warns about large JS chunks.

[Male screenshot](evidence/vascular/release-male-isolated.png) · [Female screenshot](evidence/vascular/release-female-isolated.png) · [Chrome isolation checks](evidence/vascular/release.json) · [Model switch](evidence/vascular/roundtrip.json). The early neck.json run used a posterior camera assertion on an anterior capture. The release run checks the anterior direction explicitly.

Use the [attribution list](../public/ATTRIBUTION.md) for licenses. Place the official BodyParts3D isa_BP3D_4.0_obj_99.zip and the [HRA female](https://cdn.humanatlas.io/digital-objects/ref-organ/blood-vasculature-female/v1.3/assets/3d-vh-f-blood-vasculature.glb) and [placenta](https://cdn.humanatlas.io/digital-objects/ref-organ/placenta-full-term-female/v1.1/assets/3d-vh-f-placenta-full-term.glb) files named female.glb and placenta.glb in REF. Use Startup.blend from the pinned [Z-Anatomy archive](https://github.com/Z-Anatomy/Models-of-human-anatomy/blob/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97/Z-Anatomy.zip) with archive SHA-256 e029688545627bd0214b269e1063143abb580aad72b2c2445d6d8a9a0d9da736. Tested with Blender 4.5.16, NumPy 2.5.5, SciPy 1.18.1, trimesh 5.2.5, networkx and shapely. Run from the repository root.

```sh
python scripts/restore-vessels.py REF
blender -b --factory-startup --disable-autoexec REF/Startup.blend -P scripts/export-vessels.py -- REF/raw.json
python scripts/register-vessels.py REF/raw.json
npm run build
python scripts/audit-vessels.py REF docs/evidence/vascular
python scripts/check-neck.py REF/raw.json
ATLAS_CAMERA_CASE=vascular ATLAS_EVIDENCE=docs/evidence/vascular ATLAS_CAMERA_OUTPUT=release node scripts/browser-camera.mjs http://127.0.0.1:42011/
```
