# Comparison viewports

The comparison panel mounts a second streamed viewer only when requested. Users choose the second model and its system independently and can select or isolate anatomy there. In follow mode, the reference camera reads pose, target, projection and zoom from the primary viewer. Turning follow off restores independent controls. The two anatomies keep their original dataset frames and have no asserted anatomical co-registration.

Each viewport has a separate WebGL context, worker and cache. Demand is limited to the active system in the secondary view. Network cache reuse does not imply shared VRAM. Closing comparison disposes resources. Linked rotation and zoom use the same pose sync. Per-axis link toggles, split-view performance targets and shared GPU resources are pending.
