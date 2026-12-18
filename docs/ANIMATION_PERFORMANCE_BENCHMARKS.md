# Animation performance benchmarks

Animation controls update only while a lesson is open. The playhead advances from elapsed requestAnimationFrame time, not by incrementing a fixed frame count. Tab-resume deltas are capped at 100 ms. Reduced-motion preference removes the schematic flow stroke animation and displays a static summary.

This phase measured the existing WebGL viewer in Phase 4 and reran type, content and production build checks. It did not establish a measured timeline CPU or memory benchmark on a representative phone. The lesson player renders a lightweight SVG and text. Dual-canvas sustained performance and long-session memory tests remain open.
