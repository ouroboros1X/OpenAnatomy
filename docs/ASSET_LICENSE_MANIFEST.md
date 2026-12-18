# Phase 2 asset license manifest

- **BodyParts3D 4.0**, DBCLS, CC BY 4.0. Shipped geometry and catalog are losslessly repacked from the credited upstream adaptation. Preserve identification and record the transformation, historical simplification, normal quantization, batching, and display grouping. [License notice](https://dbarchive.biosciencedbc.jp/update_histories/180)
- **HRA United Female v1.5**, Kristen Browne and Heidi Schlehlein, Human Reference Atlas/HuBMAP, CC BY 4.0. Revived from the original Human Atlas project's pinned historical adaptation. Preserve the stage transform, welded vertices, simplification and display categories in the credit. [Version DOI](https://doi.org/10.48539/HBM352.BTSQ.586) · [HRA reference terms](https://humanatlas.io/3d-reference-library)
- **Application and generated viewer artwork.** Original app code uses MIT. Three.js plus dependency CSS, icons and components retain upstream notices. No BioDigital source, models, textures or credentials are used. Synthetic test geometry is created locally during tests. See [project attribution](../public/ATTRIBUTION.md) and the [code license](../LICENSE).
- **Candidates held.** Z-Anatomy and AnatomyTOOL imports require item-level rights review. Preserve ShareAlike, attribution and source chain when accepting such assets. Do not label NC or unclear files as freely redistributable.

The release catalog lists provenance and review scope per model. The audited derivative source bytes are pinned in [the reference lock](../scripts/reference-lock.json). Content-addressed bundle names identify the packaged raw blocks. Attributions are served with the product and linked in its source dialog.

## Phase 4 preview and identity

`public/atlas-skeleton.webp` is a cropped and encoded screenshot of the app's BodyParts3D model. The source attribution, CC BY 4.0 terms and adaptations are recorded in [the public attribution file](../public/ATTRIBUTION.md). The geometric SVG favicon and matching interface mark were authored for this project. The typography stack uses system-installed fonts; the build distributes no font binaries.

## Phase 5 medical material

Phase 5 adds no third-party image, sound, model, animation or font assets. Cardiac and respiratory illustrations are authored SVG schematics embedded in the application. Prose links to NCBI Bookshelf, NHLBI and related sources. Linked references remain attributed links and are not redistributed in the application bundle.

## Phase 7 redistributable packs

The Linux package and portable archive reproduce the two pinned reference models with existing credits and limitations. Each portable anatomy pack includes the full attribution notice and its package's reference, license and review fields. The application exposes local asset and software license files. The Vite build emits software notices for its bundled dependencies. Phase 7 rasterizes the existing project mark into two install icons and distributes no additional fonts, AI model weights, pathological geometry, or externally hosted reference works.

The BodyParts3D source license was rechecked at the archive and the female v1.5 identity was cross-checked against the NIH 3D entry and the pinned reference. [BodyParts3D license](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) · [NIH 3D female reference set](https://3d.nih.gov/entries/20992)

## Phase 8 packaging

Source geometry, attributions and license notices are preserved through offline archives and desktop packages. Generated license notices, a CycloneDX SBOM and a separate upstream asset manifest record different scopes. The audit cross-checked the two teaching claims with public sources as citations only. Textbook diagrams and proprietary BioDigital material are absent from the release. [Third-party notices](THIRD_PARTY_NOTICES.md)

## Phase 9 delivery

The static site uses an actual atlas screenshot of the BodyParts3D skeleton. The image and all distribution trees retain the credited data adaptations. The site has no third-party fonts, tracking scripts or externally loaded model assets. Review any future mirrored sources at asset level before adding them to the delivery inventory.
