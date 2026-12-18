# Physiological animation engine

`AnimationTimeline` validates versioned definitions, tracks seconds independently of frame rate, and supports play, pause, stop, seek, frame step, loop and playback speed. The lesson interface offers 0.25×, 0.5×, 1×, 1.5× and 2×. A current cue controls the displayed caption and conceptual phase. Player state is owned by the lesson and survives React refreshes. Scene, theme and model switches do not mutate its playhead.

The two current lessons are didactic SVG schematics. They do not deform anatomical source meshes. The reduced-motion text path replaces flowing strokes. Stopping resets to zero; non-looping playback pauses at the end. The cardiac and breathing lesson timelines are looped.

[Timeline and validator](../app/medical-content.ts) · [Player](../app/medical-library.tsx)
