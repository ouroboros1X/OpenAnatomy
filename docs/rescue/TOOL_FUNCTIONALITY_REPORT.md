# Tool functionality

- **Visibility and selection.** Production interaction tests exercise femur search and detail selection, isolation, removal and history. The rescue harness tests dissection against the sensory system, undo, empty viewport restoration and context-menu selection separation.
- **Camera and projection.** The benchmark uses body and skeleton auto-orbit and records submitted frames. Legacy viewer checks exercise a projection change, clipping scene changes, and linked comparison. No independent trackpad or physical touch-device verification is asserted.
- **Clipping and explosion.** The existing flow sets an explosion scope, reassembles, enables oblique clipping and grid display, and persists clipping in a workspace.
- **Measurements and annotations.** The viewer suite uses canvas input to build a distance measurement and checks the recorded unit label. Annotation checks create a pin, undo/redo it, draw a stroke, interrupt a second stroke and preserve the first. Angle and annotation geometry accuracy need distinct coverage.
- **Workspaces, movement and comparison.** The viewer suite restores and round-trips a workspace, applies a draft guide, starts and stops the movement viewer, saves a PNG, opens a comparison and links the camera. An abbreviated checklist alone cannot establish accessibility or repeated-use reliability for every control.

See [viewer evidence](../evidence/rescue/extended-viewer.jsonl) and [machine-readable inventory](FUNCTIONAL_INVENTORY.json).
