# Measurement validation

Distance and angle use ray-hit points on the currently assembled triangles. New points are rejected while the scene is exploded. Distance is the Euclidean gap in stage coordinates; angle uses the middle pick as vertex and reports degrees. Degenerate angles display as unavailable. Existing measurements are retained locally and hidden during explosion. The point sequence and result are visible after assembly.

The packed geometry is documented in meter-scaled stage coordinates, but this release has no independently calibrated end-to-end physical scale. It reports **scene units** for distances, with no millimeter or centimeter mode. The deterministic tests cover a 3–4–5 distance, a right angle and degenerate input. Measurement is educational and carries no diagnostic precision.
