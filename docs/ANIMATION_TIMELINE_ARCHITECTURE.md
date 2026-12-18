# Animation timeline architecture

Schema version 1 allows a bounded duration, monotonic time-coded cues, chapter times and allowlisted caption, phase, flow and opacity targets. Target IDs are inert identifiers. Imported JSON is reconstructed and range checked. It cannot contain executable code. Export and authoring UI have not been implemented.

The lesson slider seeks directly. Stepping uses a 1/30 second interval. Browser animation scheduling supplies elapsed monotonic time, with per-frame elapsed capping to avoid large tab-resume jumps. Looping uses duration modulo. Narration, keyframe editing, synchronized 3D transforms and undo/redo in an authoring interface remain open.
