# Medical validation

**Review status** · Imported and mechanically checked. Independent medical review is pending.

Automated checks cover source hashes, lengths, bounds, finite vertices, indices, duplicate byte-identical geometry, stable identifiers and membership. They do not grade anatomical accuracy. Reports show partial female musculoskeletal coverage, sparse male endocrine and lymphatic coverage, the five duplicate geometry pairs, and the historical mismatch between female source ontology pointers and group concept identifiers. Original atlases remain separately staged. Blending donor/reference geometries is outside the implementation.

## Review workflow

1. Pin model version and exact source evidence. Select structure and named mesh references per case.
2. Confirm orientation, laterality, scale, organ positions, intended level of detail and affected neighbor structures. Compare known small vessels, nerves and thin bone landmarks with the source model and reference material.
3. Review ontology labels, aliases and boundaries, marking uncertain or missing data explicitly. Reject erroneous mappings and avoid cross-model edge reuse without evidence.
4. Store reviewer identity or role, date, scope, evidence, limitations and disposition with the versioned entry. Supported states are imported, automatically validated, pending medical review, medically reviewed, known limitations and rejected. No production medical review approval UI or clinician sign-off exists.

Virtual dissection removes rendered structures from view. Sections clip external mesh surfaces and add no synthetic tissue. This educational build has no clinical decision, operative planning or diagnostic validation.

## Phase 3 review workflow

The source inspection panel identifies data availability and review status. It can export a local review issue with dataset version, release identifier, selected meshes, issue category and reviewer note. Nothing is transmitted. No independent clinical review was performed. The upper and lower limb, thoracic and abdominal, head and neck, brain, spine and pelvic guides are labeled drafts when supported in the active catalog. Joint animation is a schematic. A reviewer can use the exported issue to record evidence and disposition outside the viewer.

## Phase 5 content

The cardiac-cycle and breathing-mechanics captions are source-linked original summaries. Both modules and English translations remain Draft. No medical reviewer has approved them. The player graphics are original conceptual schematics, not patient data or atlas-derived cardiac valves, alveoli, fluid dynamics or deforming lungs. No pathology geometry, clinical values, treatment-effect model, diagnosis or clinical simulator was implemented. References and limitations appear in [Medical Reference Manifest](MEDICAL_REFERENCE_MANIFEST.md) and the module catalog.
