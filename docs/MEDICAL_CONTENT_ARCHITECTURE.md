# Medical content architecture

The content catalog is JSON data and remains independent of rendering. A module records a stable ID, version, terminology, specialty, anatomical system and region, structure IDs, objectives, sourced explanation, asset geometry references, animation reference, related conditions, references, license, review status, limitations, audience and translations.

The first catalog contains two draft teaching modules, the cardiac cycle and breathing mechanics. Translation objects explicitly carry locale and review status. Medical review defaults to Draft. No module is labeled clinically validated. Asset references are currently required to be empty. Module validation rejects unknown geometry linkage until a source ID and licensing record are verified.

[Schema implementation](../app/medical-content.ts) · [Current catalog](../data/medical-modules.json)
