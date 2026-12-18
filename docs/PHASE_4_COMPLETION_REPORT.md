# Phase 4 implementation and verification

The working application now has a redesigned Explore workspace, a Home screen, a searchable library, source-linked inspection, a customizable tool dock, a global command palette and a settings dialog. The Phase 3 checkpoint is `phase-4-baseline` at `6af89b4`. Explore remains the default entry. The existing WebGL pipeline and anatomy datasets continue to back the experience.

## Implemented

- Original Human Atlas mark and theme tokens, nine named appearance themes, a System setting and one locally saved custom theme. The editor supports live changes, resets and bounded JSON import/export.
- A library with grid, list and compact density, source model coverage, region/system/side filters and result sorting. Home exposes a real atlas render, quick-start systems, saved scenes, bookmarks, recent structures and existing draft guides.
- Left systems rail, responsive source inspector, configurable task dock, command palette and context actions. Existing geometry controls, workspace persistence, educational tools and two-canvas comparison are available through the shell.
- Workspace presets and one custom layout. Study enables labels, and Presentation exposes browser fullscreen. Appearance and workspace layout persist separately from the anatomy scene.

## Evidence and outstanding work

The reports below distinguish the verified production browser workflows from the untested device and feature coverage. The Vite production bundle still triggers a size advisory. The implementation remains free and ad-free.

- Checkpoint and design. [Phase 3 verification](PHASE_3_VERIFICATION.md) · [UI audit](UI_UX_AUDIT.md) · [Design system](DESIGN_SYSTEM.md) · [Tokens](DESIGN_TOKENS.md) · [Theme architecture](THEME_ARCHITECTURE.md) · [Components](COMPONENT_LIBRARY.md)
- Workflows and evidence. [Workspaces](WORKSPACE_ARCHITECTURE.md) · [Responsive design](RESPONSIVE_DESIGN.md) · [Accessibility](ACCESSIBILITY_REPORT.md) · [Visual regression](VISUAL_REGRESSION_REPORT.md) · [Performance](PERFORMANCE_BENCHMARKS.md) · [Security](SECURITY_AUDIT.md) · [Functional regression](FUNCTIONAL_REGRESSION_REPORT.md)

The full Phase 4 definition of done remains open. An intermittent blank frame appeared during emulated phone rotation in earlier runs. The final capture shows the expected anatomy. Physical-device rotation remains unverified. Remaining work includes drag resizing on both rails, deeper hierarchy interactions, collection thumbnail coverage, downloadable offline packs, adaptive effects driven by runtime measurements, presentation pointer highlighting, and additional adjustable comparison layouts. Real-device and non-Chromium browser verification, assistive-technology testing, and comprehensive visual diffs remain open. Medical review and the existing limits of the female model and measurements are unchanged in this phase. [Medical validation](MEDICAL_VALIDATION_REPORT.md)
