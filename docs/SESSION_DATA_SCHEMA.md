# Workspace format version 1

A workspace JSON file contains version, ID, name, model ID and exact manifest path. State includes visible systems, explicit scope/selection, isolate mode, camera preset, clipping settings, explosion, transparency and color overrides. The camera bookmark stores position, target, projection and zoom. Additional collections contain notes, bounded annotations and scene-unit measurements. Nonce, URLs and scripts are unnecessary for restore.

The app checks the file against the installed catalog before applying it. It rejects unsupported versions, external manifests, invalid vectors, unbounded records and duplicate annotation or measurement IDs. Matching a same-model manifest pins data meaning across versions. User presets reuse this schema with note and measurement collections cleared. The local list supports new, save, restore, duplicate, rename, delete, import and export.
