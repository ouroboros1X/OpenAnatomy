# Anatomical data validation

Rebuilt both models using pinned source checksums. The validation suite checked unique IDs, concept membership, buffer boundaries, search visibility and related structure data. The Phase 8 input validator also checks each manifest's digest when its filename embeds one, and requires nonempty, single-system geometry batches. The shipped 79 compressed geometry files match both their transport and decoded hashes. Sensitive medical claims are outside these engineering checks.

Male. BodyParts3D, 2,234 meshes, 46 chunks. Female. HRA v1.5, 888 meshes, 33 chunks. Distinct coverage is disclosed. The atlas represents adult reference anatomy with incomplete coverage and variation, with no authenticated clinical review. [Asset pipeline](ASSET_PIPELINE.md) · [Coverage](ANATOMICAL_COVERAGE_REPORT.md)
