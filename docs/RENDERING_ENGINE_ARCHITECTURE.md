# Phase 2 rendering architecture

## Runtime boundaries

- `atlas-catalog.ts` validates the local model catalog and bounded metadata before a model reaches the renderer. `local-search.ts` indexes text and faceted metadata independently.
- `asset-demand.ts` resolves selected, visible, removed and region-filtered meshes to requested bundle priorities. `geometry-stream.ts` owns three concurrent jobs, cancellation, retry and hidden-cache eviction. It evicts the oldest hidden inputs above a 24 MB raw-geometry budget, and disposes their merged and picking resources. This budget excludes actively shown geometry and transient worker/renderer copies.
- `geometry.worker.ts` downloads, bounds, inflates, and SHA-256 verifies bundles before transferring ownership of the array buffer. The main thread still creates Three.js geometry and merges attributes. The viewer can pick loaded pieces while other chunks arrive. Late cancelled jobs are ignored.
- `scene.tsx` retains the shader-driven per-mesh state and the Three.js WebGL renderer. Fully hidden batch objects are excluded from draws. Assembled batches can be frustum culled. Exploded geometry disables that culling because shader movement can exceed ordinary bounds. Double-sided picking uses original AABBs and indexed triangles, checks the active clipping half-spaces, and supports Shift multi-pick.
- `scene-options.ts` defines projection quality and geometric plane equations. The viewer provides perspective/orthographic projection, seven presets, sensitivity, focus, damped controls, local camera bookmarks, and reduced-motion-aware preset transitions. The UI communicates through local state and mutable refs. Camera frames do not call React setters.
- `dissection.ts` implements reversible non-destructive removals with a bounded undo/redo history. View controls add system/group selection, X-ray-style alpha, ghosted surroundings, independent color overrides, geometric section planes and selection labels. Restoring a model unloads the previous renderer, workers and resources.

## Chosen and deferred techniques

WebGL remains the verified baseline. Material textures and repeated geometry were sparse or absent, so atlases and instancing offered little fit for the unique anatomy meshes. CPU AABB rejection plus triangle picking preserves labels under batching. GPU ID picking, a per-mesh BVH, real occlusion queries and comparative WebGPU benchmarking remain open. Current transparent rendering uses Three's batch-level ordering and can misorder overlapping structures. True order-independent transparency, screen-space selection outlines, plane indicators and surface caps are deferred. The labels have anchored leader lines and screen crowding suppression. Depth occlusion is still heuristic and user-adjustable label sizing is absent.

The automatic pixel-ratio mode uses hysteresis during sustained auto-rotation. Low, Balanced, High and Ultra select explicit ratio caps. Geometry remains at the verified delivery fidelity.
