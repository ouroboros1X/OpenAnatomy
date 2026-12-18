# UI freeze analysis

The reproduced Ctrl+K failure was a focus and overlay conflict. Both native dialogs stayed open and Escape initially addressed the top dialog. The predicate now enforces one modal for this shortcut. The browser regression verifies that Escape closes Study and that Ctrl+K still opens the command palette afterwards.

Measurement also continued to consume anatomy taps after opening Viewer tools. Entry points that replace a pointer workflow now clear it. Escape should cancel an active measurement or temporary drawing and give the canvas back to ordinary interaction. The annotation regression begins a drawing with an existing stroke on the surface, presses Escape while pressed and checks the original stroke survives.

There is no trace establishing an entire renderer-process or operating-system hang. Input loss, unavailable geometry, long tasks, and modal focus can feel similar in the interface. Do not conflate these. The [renderer report](RENDERER_REPAIR_REPORT.md) records measurement readiness and remaining input coverage.
