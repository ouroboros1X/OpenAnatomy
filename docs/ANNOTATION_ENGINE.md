# Annotation engine

Pins, labels and arrows reference a model-local mesh ID. Their anchors come from the loaded mesh bounds and move with the mesh in exploded views. They are reprojected while orbiting. Freehand drawing retains normalized screen coordinates and is not registered to 3D geometry. Notes and annotation text render as text, with bounded lengths and an explicit color picker.

Annotations support visibility, text edits, deletion and bounded undo and redo. Saved workspaces and JSON exports retain annotation records. PNG export includes visible annotations and measurements only when selected. Center anchors, screen crowding and depth occlusion are approximations. Patient identifiers should not appear in local notes or files.
