# Workspace architecture

The React page owns workspace state, selected dataset, settings, and Home/Library/Explore navigation. The primary renderer stays mounted during navigation to retain the current camera and streamed geometry. Its automatic rotation pauses while the viewport is hidden. Returning to Explore preserves visibility, annotations and dissection.

- **Layout presets**. Standard, Professional, Dissection, Study, Presentation, Comparison, Minimal and Touch choose panel and dock settings. Study enables selection labels. Comparison opens a second viewport. Presentation is transient and exposes the browser fullscreen control.
- **Custom layout**. The saved layout includes rail width, density, rail visibility, dock position, orientation and tool list. Users can independently reset the dock or restore Standard.
- **Scene persistence**. Existing Phase 3 workspace files contain model identity, camera, visibility, annotations and notes. Appearance layout remains in a distinct preferences record. The Home screen reads saved scenes and explicitly opened references. Bookmarks bind dataset IDs to source concept or piece IDs.
- **State boundaries**. Layout changes pass through settings state and leave geometry visibility and dissection history in their existing store. Presentation uses browser fullscreen where available. Illustration annotations and screenshot capture stay in the workspace sheet.

The left and right rails have keyboard-operable width ranges in Settings. The contextual inspector responds to the right rail setting and stays bounded on narrow screens. Direct drag resizing, multiple named custom layouts and user-controlled comparison split sizes remain open.
