# Functional regression report

## Existing checks

- Type check, atlas manifests and binary buffers, tap/drag behavior, Phase 2 asset and dissection tests, Phase 3 workspace and measurement tests, and the production build passed.
- The production browser run exercised named structure search, ray picking, two model variants, projection and clipping, dissection hide/undo/redo, and recovery from an injected geometry request failure.
- The extended workflow covered sourced group browsing, scoped explosion, oblique clipping, drawing and pin history, workspace save/restore and JSON round trip, scene-unit measurement, draft guide and movement controls, PNG export and linked comparison. [Production browser output](evidence/phase4/after-rtx.jsonl)

## Phase 4 workflows

- Home and library navigation, display mode switching, Ctrl+K with keyboard result selection, bookmark persistence and return to the bookmarked structure.
- Nine appearance themes plus System, custom workspace save and restore, viewport background and lighting settings, JSON theme export/import, bounds enforcement and unknown-field removal.
- Focus restoration after Settings and entry into a section fieldset. Containment and dock collision checks across desktop, tablet and phone emulation. Earlier visual checks surfaced an intermittent blank frame during an emulated orientation transition. The final rerun rendered the expected anatomy on resize and after changing the camera preset. Catalogue error recovery after clearing an injected failure. [Interface browser output](evidence/phase4/interface.jsonl)

To rerun, serve the production build on a loopback address, then use `ATLAS_PHASE3=1` for the full inherited workflow or `ATLAS_PHASE4_ONLY=1` for interface verification with `scripts/browser-benchmark.mjs`. Set `ATLAS_SCREENSHOTS` to an existing output directory to capture images. Fullscreen on projectors, real-device multitouch, browser back across shell views and cross-browser assistive-technology behavior remain outside the verified matrix.

## Phase 8 rerun

RTX Chrome passed the existing geometry and named selection workflow, and the separate Phase 3 interaction fixture. The latter includes group navigation, sections/explosion, annotations, workspace round trip, viewport measurement, animation, PNG export and comparison. The Phase 4 theme and layout fixture passed. The offline run verified cold restart with its origin stopped, both model packs and selected study flows. [Phase 3](evidence/phase8/phase3-rtx.jsonl) · [Phase 4](evidence/phase8/phase4-rtx.jsonl) · [Offline](evidence/phase8/offline/browser.json)
