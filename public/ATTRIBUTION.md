# Anatomy data attribution

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html (updated 2025-02-27)
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/
- Source geometry: `isa_BP3D_4.0_obj_99.zip`, BodyParts3D 4.0.
- English names and relationships: IS-A and PART-OF concept, element, and inclusion tables from the same archive.
- Publication: Mitsuhashi et al. (2009), BodyParts3D: 3D structure database for anatomical concepts. https://doi.org/10.1093/nar/gkn613

Adaptations: axes and units converted from millimeters/Z-up to meters/Y-up; translated to rest at the stage; geometry simplified using meshoptimizer with 0.2% relative error limit per structure; normals quantized to signed 16-bit; packed into binary chunks; curated display system groupings and colors. The source contains 2,234 individual OBJ meshes; all remain represented. The combined hierarchy contains 3,432 named FMA concepts, which may reference multiple meshes. Original source identity is preserved in the manifest.

Source OBJ comments mention an older CC BY-SA 2.1 Japan license. The official current database license linked above supersedes that legacy text and explicitly permits redistribution and adaptation under CC BY 4.0.

BodyParts3D represents an adult male reference anatomy based on TARO MRI and anatomical illustration refinements. It is not a complete model of every possible human anatomical structure or variation. This interface is educational and is not a clinical tool.

## Human Reference Atlas female reference

The separate female model uses the previously prepared geometry from Human Atlas commit e6743fa18065e2469dfea58f478d7857464d2545. Female reference anatomy: Kristen Browne and Heidi Schlehlein, Human Reference Atlas / HuBMAP, *3D Reference Organ Set for Female v1.5* (2023). CC BY 4.0. Geometry adapted for this viewer.

- Source DOI: https://doi.org/10.48539/HBM352.BTSQ.586
- Dataset: https://lod.humanatlas.io/ref-organ/united-female/v1.5
- Original GLB: https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.5/assets/3d-vh-f-united.glb
- License: https://creativecommons.org/licenses/by/4.0/

Adaptations: translated native meter/Y-up coordinates onto the stage, coincident vertices welded and source normals averaged, geometry simplified with a 0.2% per-structure relative error bound, and normals quantized. Colors and display systems are curated for this interface. All 888 source meshes are represented, with 1,073 source nodes available as selectable individual or compound concepts.

This is a reference assembly with whole-body surface and selected organs, including female reproductive anatomy. Its skeleton and muscle coverage is partial. It is not a complete model of every human structure or a single-person scan. Eight placenta/umbilical structures are classified under Pregnancy reference and hidden by default.

Phase 2 repacks the male and female model arrays losslessly for system and height-band delivery. The original geometry coordinates, normals, indices and source identifiers remain available.

Phase 3 also derives a local relation index from the DBCLS [IS-A inclusion table](https://doi.org/10.18908/lsdba.nbdc00837-003) and [PART-OF inclusion table](https://doi.org/10.18908/lsdba.nbdc00837-004), retaining only resolvable endpoint IDs. Both tables are under the archive's CC BY 4.0 terms.

The home screen preview is a cropped WebP render of the BodyParts3D geometry in Human Atlas. The dataset credit and CC BY 4.0 terms above apply to this preview.

## Vascular detail update

The vascular layers restore published mesh detail without the additional viewer simplification described above. Original BodyParts3D source meshes remain CC BY 4.0. The combined male vascular adaptation including the additional Z-Anatomy geometry is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

- [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy/tree/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97), CC BY-SA 4.0. Human model based on BodyParts3D, The Database Center for Life Science, CC BY 4.0. Head and neck vessels extracted from Startup.blend, triangulated, converted to Y-up coordinates, trimmed and locally registered at selected junctions. No clinical validation or endorsement is implied.
- Kristen Browne and Heidi Schlehlein, [Human Reference Atlas Blood Vasculature, Female v1.3](https://doi.org/10.48539/HBM322.KKFC.394), CC BY 4.0.
- Heidi Schlehlein, [Human Reference Atlas Placenta, Full Term, Female v1.1](https://doi.org/10.48539/HBM593.ZRJH.644), CC BY 4.0. HRA vertices transformed to atlas coordinates and normals quantized. Placental anatomy remains in the pregnancy layer.

## Female whole-body study

This additional hybrid view uses the HRA female reference above, with the outer skin and musculoskeletal layers replaced or omitted. Selected BodyParts3D meshes (© The Database Center for Life Science, CC BY 4.0) were adapted for female proportions by Mahendra Beniwal in [Female Atlas](https://github.com/HiMahendraBeniwal/female-atlas/blob/b0a20fa3a009ca5f6bfa07b7479312e04c862af2/public/ATTRIBUTION.md). OpenAnatomy selected, relabeled, regrouped and repacked these meshes under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Reproduce the supplement with `node scripts/import-female-study.mjs /path/to/female-atlas/public/models` from that revision after preparing the male catalog, then rerun `npm run prepare:atlas`.

This is a composite of different bodies. The adapted skeleton, muscles, nerves and vessels are illustrative. Organ boundaries may intersect other layers, vessels may be disconnected and coverage is incomplete. The separate HRA organ reference retains its original frame. Neither view has undergone clinical validation.

## Inspector learning resources

The Inspector includes selected terminology and definitions adapted from the [Uberon anatomy ontology](https://obofoundry.org/ontology/uberon.html), Uberon contributors, release 2026-11-05, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Each displayed ontology definition links to its term. Adaptations include selection by label, filtering comparative material, removing inline citation markers and shortening long entries. Uberon spans multiple species. Label matches and the additional educational notes have not been individually reviewed by clinicians.

Further reading includes [OpenStax Anatomy and Physiology 2e](https://openstax.org/details/books/anatomy-and-physiology-2e), Douglas College Human Anatomy and Physiology I, University of Hawaiʻi Anatomy and Physiology and the following topic references. Chapter links give wider background. They do not constitute independent verification of an individual mesh, vessel route or lesson.

- [Cerebral circulation](https://www.ncbi.nlm.nih.gov/books/NBK532297/) and [thalamic nuclei](https://www.ncbi.nlm.nih.gov/books/NBK549908/)
- [Orbit](https://www.ncbi.nlm.nih.gov/books/NBK531490/) and [lung anatomy](https://www.ncbi.nlm.nih.gov/books/NBK470197/)
- [Female pelvis](https://www.ncbi.nlm.nih.gov/books/NBK538435/) and [breast ducts](https://pmc.ncbi.nlm.nih.gov/articles/PMC4716863/)
- [Foot joints](https://www.ncbi.nlm.nih.gov/books/NBK536941/) and [anterior leg](https://www.ncbi.nlm.nih.gov/books/NBK539725/)

B.D. Chaurasia references use PDF page numbers from the supplied copies of Upper Limb and Thorax and Handbook of General Anatomy (4th ed.). The index includes automated term occurrences, which can be captions or passing mentions. It contains no textbook excerpts. To reproduce the optional index after atlas preparation, run `python3 scripts/index-study.py uberon-basic.obo upper-limb.txt handbook.txt` with the pinned ontology and local page-separated text extracts, then `node scripts/test-study-guide.mjs`. The application uses the checked-in index offline.
