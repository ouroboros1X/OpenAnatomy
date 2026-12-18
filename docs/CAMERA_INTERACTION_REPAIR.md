# Camera and interaction repair

## Diagnosis

The viewer used Three.js 0.159.0 OrbitControls for orbit, pan, wheel and touch. Native `zoomToCursor` was available and disabled. Default wheel dolly used the orbit target. Anatomy picking already converted client coordinates relative to the canvas and then checked mesh bounds, ray intersections and section planes. Camera changes flowed through the scene's on-demand render loop.

Isolation already had a framing path. It applied fixed screen margins and an axis-aligned size heuristic, replaced the user's direction with a hard-coded anterior bias, and cleared the lens offset when returning to a generic body view. This caused inconsistent framing and lost the previous camera even when the application's layer visibility returned. The original browser fixture fit the selected foot bone inside the canvas, but changed the viewing direction by 31.80° and lost the original camera on exit. An actual metacarpal ray hit was displaced by 5.56 CSS pixels on one wheel step.

## Implementation

- The scene retains one OrbitControls instance per physical viewport. The canvas owns wheel and two-finger zoom. Wheel input is normalized, sensitivity-scaled and consumed by the existing animation loop. Each wheel burst reuses its resolved world point while the cursor stays in the same location. A changed location starts a new query.
- Pointer coordinates use the active canvas's CSS client rectangle, independently of pixel ratio and of a neighboring viewport. The zoom query uses each part's existing broad-phase box, excludes hidden and clipped hits, and falls back to the camera-facing plane through the orbit target on background.
- Perspective zoom scales the camera and target about the hit. Orthographic zoom changes the projection scale and compensates the camera and target at the same screen coordinate. Distance, zoom and near-plane bounds constrain zoom. Touch uses the initial two-finger midpoint as the world anchor and follows the moving midpoint when panning and pinching together. OrbitControls continues to handle orbit, pan and single-finger gestures.
- Framing unions the selected per-structure bounds, applying existing display offsets where appropriate. A fit-visible command uses the visible set. The renderer evaluates eight box corners in camera space and fits the applicable horizontal and vertical field of view or orthographic frustum. The clear area is measured from the actual canvas and visible panel rectangles. The target is the world-space center, and the projection offset centers the projected bounds in the usable area. No fit operation writes a mesh transform or source coordinate.
- Focus retains visibility. Isolate frames the selected bounds and keeps the current viewing direction unless the user requests an anatomical preset. The transition takes 340 ms under normal motion settings and applies immediately with reduced motion. Manual controls or Escape cancel pending motion. The initial isolation caches camera position, target, projection, scale and lens offset and retains the pre-isolation layers, scope and selection in viewer state. Exit restores those values. Explicit dissection changes remain in their own history.
- Restore and Reset camera are distinct in the Viewer tools and command palette. A saved workspace or camera can carry the optional normalized lens offset. Existing saved workspaces without it open with the central projection. The pre-isolation return view belongs to the current session. Loading an already-isolated workspace applies its saved camera; it has no prior visit to restore.
- Comparison viewports resolve their own pointer coordinates, bounds and clear rectangles. Following the main view is one-way. A disabled follower resumes its previous independent camera. No renderer is rebuilt for a focus or zoom.

## Changed paths

- `app/scene.tsx`, `app/camera-math.ts`, `app/camera-viewport.ts` and `app/scene-options.ts` implement anchor resolution, framing and integration.
- `app/page.tsx`, `app/viewer-controls.tsx` and `app/exploration-panel.tsx` route camera commands and restore the preceding isolation context.
- `app/anatomy.ts` and `app/workspace-data.ts` represent and validate viewport offsets.
- `scripts/test-camera.mjs`, `scripts/browser-camera.mjs`, `scripts/browser-phase3.mjs` and `scripts/validate-phase3.mjs` provide regression coverage.

## Verification method

The Chrome harness reads the real WebGL view and projection matrices and the uploaded per-part texture in a disposable profile. It raycasts against the checked-in source format to obtain a real surface point independently of the implementation. After actual wheel or touch input it projects that same point again. For isolation it projects all eight selected-bounds corners, measures the distance of the selection center to the camera ray, compares rendered part IDs and compares the geometry translations. Restoration compares the original and returned matrices and visibility sets. The early broad development run exposed harness timing races, which are preserved in the development trace; production evidence is recorded separately.

The camera math tests cover non-zero canvas origin, independent view dimensions, perspective and orthographic anchor invariance, background-plane fallback, zoom limits, rotated and asymmetrical framing, invalid bounds, and preservation of source bounds.

- [Baseline matrices and input trace](evidence/camera/before.json)
- [Baseline foot framing](evidence/camera/before-foot-isolated.png)
- [Phase 3 integration regression](evidence/camera/phase3-regression.jsonl)
- [Build](evidence/camera/build.log) and [automated validation](evidence/camera/validation.log)

## Measured results

The final local build at [port 42008](http://127.0.0.1:42008/) repeated the two original Chrome/Intel Iris Xe fixtures.

- A real left third metacarpal surface point moved **5.56 pixels before** and **0.00 pixels after** one forward wheel step. Both directions on the candidate traced 0.00 pixels of drift. The first changed GPU draw arrived 1.9 and 1.3 ms after the respective wheel events in this sample. These are local responsiveness observations with a warmed test fixture.
- Isolating the foot bone after posterior orbit changed the viewing direction by **31.80° before** and **0.051° after**. The projected bounds center matched the measured clear viewport center, the projected orbit center did not drift, and the part-state translation did not change. Restore returned all 296 previously visible pieces. Maximum view-matrix difference fell from 3.8336 to 0.0007 and projection-matrix difference from 0.0709 to 0.00.
- The separate orthographic run measured 0.00 pixels of hand-anchor drift in both directions, 24.07 pixels of deliberate isolated pan with 0.00° of rotation, and an exact matrix and visibility return within the probe resolution. Neither stationary projection submitted draws during its 240 ms observation. The stationary-ortho check catches a Three.js r159 event that reports an unchanged orthographic zoom as a change on every update.

[Perspective replay](evidence/camera/verified-quick.json) · [Orthographic replay](evidence/camera/verified-ortho.json) · [Actual isolated view](evidence/camera/verified-quick-foot-isolated.png) · [Restored view](evidence/camera/verified-quick-foot-restored.png)

All 162 staged anatomy asset and metadata files matched the rescue baseline byte-for-byte. The preceding staged candidate also passed the existing production viewer and interface suites and offline restart. Those runs preceded the final gesture damping and idle-event corrections. [Asset digest](evidence/camera/geometry-integrity.json) · [Viewer](evidence/camera/production-phase3.jsonl) · [Interface](evidence/camera/production-interface.jsonl) · [Offline](evidence/camera/offline/browser.json)

## Limits

The visibility and geometry measurements apply to the tested models and Chrome viewport layouts. Two-finger input is CDP-emulated; physical touchpads and mobile hardware remain unverified. The viewport fit uses conservative mesh bounds for partially clipped anatomy. Fully excluded parts are omitted where their bounds establish that they are clipped. This work did not evaluate long-run GPU performance, clinical suitability, or browser compatibility across other engines.
