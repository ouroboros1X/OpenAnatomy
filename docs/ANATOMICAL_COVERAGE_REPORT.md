# Anatomical coverage

## Adult male

The BodyParts3D reference includes 2,234 meshes and 3,432 concepts across 15 populated display systems. The strongest mesh counts are arterial 639, venous 404, muscular 402 and skeletal 296. Lymphatic has 3 and endocrine has 4. The same source shows uneven organ detail and contains no independent tissue-level library. The validator identified five pairs with exactly identical positions and indices. Both source identifiers remain usable pending review of whether any are semantically redundant.

## Adult female

The separate HRA organ assembly includes 888 meshes and 1,073 concepts across 14 populated display groups. It includes reproductive organs (38 meshes), urinary (87), skeletal (91), muscular (16), pregnancy reference (8), and no populated independent endocrine or connective layer. Nursing structures, vasculature and nervous tissue are represented at the source assembly's level of detail. This is partial musculoskeletal coverage and an assembly of sourced organs. Model selection keeps male and female meshes independent.

## Open coverage issues

Each mesh participates in at least one catalog concept in both preparations. Male primary concept identifiers match catalog IDs. HRA's 888 per-mesh ontology/source references are in a different identifier namespace than the historic catalog concepts. The names and coverage require terminology reconciliation and reviewer-approved laterality. The code retains those pointers alongside the explicit, working membership graph. Duplicate detection compares exact array content and does not determine whether source structures represent the same anatomy. Clinical completeness, absolute dimensions, bilateral symmetry, tiny nerves and vessels, and geometry across organs or positions require independent review.

## Phase 8 rerun

The reference inventory was rebuilt and validated against the pinned source and package locks. The male model contains 2,234 pieces in 46 chunks, and the female model contains 888 pieces in 33 chunks. Browser checks loaded both from their downloaded content after the origin shut down. The female atlas has a partial skeletal assembly with different system coverage from the male reference. Clinical completeness and label accuracy still require source- and structure-level medical review. [Anatomical validation](ANATOMICAL_VALIDATION_REPORT.md)

## Phase 9

The prepared coverage page derives mesh and concept totals and per-system coverage from the exact generated catalogue. Counts describe exported reference data, with no implication of complete adult anatomy or independent clinical validation.
