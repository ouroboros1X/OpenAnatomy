# Renderer repair report

Geometry batches, depth sorting, clipping equations and compressed assets are preserved. The runtime uses CPU mesh raycasting for taps and hover. The same shader-plane equations constrain pick hits. Visibility uses anatomical systems, scopes, selection and the hidden-ID history before geometry demand and draw.

Changes in this rescue:

- Entering measurement assembles exploded geometry on the next draw instead of waiting through each animation increment before accepting hits.
- Hover invalidates the on-demand renderer when a target changes. Leaving the viewport removes the highlight.
- The tap detector ignores secondary-button presses. Blur, tab hiding, and lost pointer capture clear interrupted tap state. Measurement intercepts context-menu activation while reading points.
- Drawing cleans up the in-progress SVG stroke and capture when the tool is canceled.

See [viewer interactions](../evidence/rescue/extended-viewer.jsonl) and [targeted interactions](../evidence/rescue/release-interactions.jsonl). Actual clinical scale, pixel accuracy on every anatomical structure, and cross-browser selection at high pixel ratios are outside verified coverage.

The original WebGL initialization error offered Retry without a live renderer to restart. The candidate dispatches an initialization retry when the renderer is unavailable and retains the lighter geometry retry for resource errors. The test injects one startup failure and restores capability before pressing Retry. The deliberate Three.js error is captured separately from unhandled exceptions. [Original](../evidence/rescue/original-interactions.jsonl) · [Candidate](../evidence/rescue/release-interactions.jsonl)
