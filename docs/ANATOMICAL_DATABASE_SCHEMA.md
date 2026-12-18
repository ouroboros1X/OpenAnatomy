# Anatomical database schema

A static, versioned catalog indexes independent anatomical packs. Each release manifest records source, ID, license, attribution, scope, geometry part records and concept membership. No external service or schema dependency is required at runtime.

## Identity and geometry

- `model.id` identifies an independent collection and is included in namespaced mesh and concept IDs. Demographic context belongs to the model. No mesh ID or coordinate is assumed compatible across models.
- The part keeps the dataset's exact asset ID and concept pointer, preferred source label, display system, spatial band, optional material metadata, byte offsets, vertex/index counts and staged AABB. Mesh offsets are independent from identity. Coordinates use float32 meters, Y-up, quantized signed-short normals and uint32 indices.
- Source concept records have identifiers and explicit mesh members. The schema supports Latin labels, synonyms, laterality, typed relations, descriptive text, limitations and medical review. Parent and child semantics come from sourced relation records. Containment of meshes by a catalog concept is a separate explicit membership relation.
- Source FMA or UBERON pointers survive repacking. HRA historical hierarchy concept IDs are node/compound IDs independent of the source ontology pointer. A cross-model synonym, laterality or parent edge requires a sourced mapping. Preserve taxonomy version and exact license before bulk importing terms. [HRA knowledge graph and crosswalk](https://www.nature.com/articles/s41597-025-05183-6) · [UBERON entry](https://obofoundry.org/ontology/uberon.html)

## Coverage and review

Part systems reflect the checked-in upstream display groupings. Arteries, veins and heart cover cardiovascular visual layers. Ligament and joint categories are supported identifiers, but the current male source curated group uses connective for many such meshes. Height bands are bounding-box-derived delivery buckets and may cross anatomical boundaries. Optional unknown fields remain absent. The application defaults the displayed review status to pending medical review. Geometric verification and medical status are independent.
