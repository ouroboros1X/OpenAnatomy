# Exploded view engine

The renderer stores explosion displacement per structure. Sources retain their original positions and indices. Existing packing and damping are retained, with controls for all visible geometry, the current selection, a display system, or a source group. Distance and direction can be changed independently. Assembled reset snaps to exactly zero after the transition threshold. Reduced-motion preferences skip the transition.

Individual selection uses displaced picking transforms. The packed layout uses bounds of the affected visible meshes. Measurement drawing and new surface measurements are withheld during displacement. A clean reassembly restores original display positions. Thin adjacent structures can overlap during intermediate displacements or user-selected directional shifts.
