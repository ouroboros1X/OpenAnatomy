# OpenAnatomy rescue closeout

**NO-GO for stable public release.** A local production candidate is available for internal inspection. The existing working files were preserved through the Phase 9 checkpoint and the rescue changes remain in the Human Atlas checkout.

The original browser run loaded anatomy and scored the available practice set. It also reproduced lost practice answers, an unrecoverable import path for corrupt study data, layered modal focus, disconnected lesson navigation, incompatible tools, right-button selection and dissection recovery failures. The rescue repaired these boundaries in the existing implementation. Browser acceptance evidence and source locations are in the [defect register](DEFECT_REGISTER.md).

- [Architecture](ACTUAL_APPLICATION_ARCHITECTURE.md) · [Feature acceptance and control census](FUNCTIONAL_INVENTORY.json)
- [Quiz lifecycle and storage](QUIZ_ENGINE_RESCUE_REPORT.md) · [Viewer and tool behavior](TOOL_FUNCTIONALITY_REPORT.md)
- [End-to-end evidence](END_TO_END_TEST_REPORT.md) · [Build validation](PRODUCTION_BUILD_VALIDATION.md)
- [Performance](PERFORMANCE_BEFORE_AFTER.md) · [Memory](MEMORY_LEAK_REPORT.md) · [Offline](OFFLINE_VALIDATION_REPORT.md)
- [Medical and licensing limits](MEDICAL_CONTENT_LIMITATIONS.md) · [Remaining release blockers](REMAINING_BLOCKERS.md)

The register tracks 14 findings (8 high and 6 medium). Ten pass paired reproducers, the default-theme score and ruler checks pass, and the candidate passes the distance and canceled-drawing paths. Hover scheduling still needs a dedicated frame-level assertion. The inventory records 29 feature groups with explicit verification states and an action-by-action index of the brief's 60-step scenario. Console evidence reports the expected WebGL error during its controlled failure test, with zero unhandled exceptions in the targeted candidate run.

The exact staged app is available at [the local rescue preview](http://127.0.0.1:41997/). Offline restart loaded both models and retained the saved score. Linux WebKit started and drew bundled geometry from the extracted package. Frame pacing varied during all-anatomy orbit and remains a gate.

The work prioritizes repaired browser behavior and repeatable regression cases. Exhaustive per-control certification, the single uninterrupted acceptance journey, prolonged resource profiling, clinical review and cross-platform verification remain incomplete.
