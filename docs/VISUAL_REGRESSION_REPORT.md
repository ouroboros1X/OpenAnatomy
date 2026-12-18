# Visual regression report

The preserved Phase 3 build and Phase 4 production build were served independently. Screenshots come from the Chrome remote-debugging capture API with the real WebGL scene loaded. No external screenshot asset was used as evidence. The Home preview itself comes from the default checkpoint render.

## Before and after

- Desktop 1280×800. [Phase 3](evidence/phase4/before-desktop.png) · [Phase 4](evidence/phase4/after-desktop.png)
- Phone 390×844. [Phase 3](evidence/phase4/before-phone.png) · [Phase 4](evidence/phase4/after-phone.png)
- Additional viewport captures. [Tablet](evidence/phase4/after-tablet.png) · [Small phone](evidence/phase4/after-small-phone.png) · [Landscape phone](evidence/phase4/after-landscape-phone.png)

![Phase 3 explorer at 1280 by 800](evidence/phase4/before-desktop.png)

![Phase 4 explorer at 1280 by 800](evidence/phase4/after-desktop.png)

## Screen coverage

- [Home](evidence/phase4/after-home.png) · [Library](evidence/phase4/after-library.png) · [Command palette](evidence/phase4/after-command.png) · [Settings](evidence/phase4/after-settings.png)
- [Selected structure](evidence/phase4/after-inspector.png) · [Navigation](evidence/phase4/phase3-navigation.png) · [Exploded thorax](evidence/phase4/phase3-exploded-thorax.png) · [Sectioned geometry](evidence/phase4/phase3-oblique-section.png)
- [Distance measurement](evidence/phase4/phase3-measurement.png) · [Comparison](evidence/phase4/phase3-comparison.png) · [Section controls](evidence/phase4/after-section.png)
- [Arctic Light](evidence/phase4/theme-arctic-light.png) · [High Contrast](evidence/phase4/theme-high-contrast.png) · [Graphite stage](evidence/phase4/after-graphite.png)
- [Throttled loading](evidence/phase4/after-loading.png) · [Injected catalogue failure](evidence/phase4/after-error.png)

The responsive assertions check layout extents, header containment and dock collisions in six sizes. A 320 px toolbar overflow and phone dock overlap were caught during review. The compact header and dock offsets were revised. Screenshot capture, draw submission and bounds checks are automated. During earlier runs the 320×568 to 844×390 emulated orientation change sometimes left the anatomy temporarily blank despite recorded draw submissions. In the final rerun geometry was visible after resize, after reapplying the same preset, and after switching to Front. The timing discrepancy remains open on physical devices. [After resize](evidence/phase4/after-landscape-resize.png) · [Same preset reapplied](evidence/phase4/after-landscape-refit.png) · [Front view](evidence/phase4/after-landscape-phone.png) Review of the recorded images is manual. Automated pixel-difference thresholds and a platform screenshot matrix remain open.

[Browser output](evidence/phase4/interface.jsonl)

## Phase 8 before and after

Fresh Chrome sessions opened the preserved baseline and final build directly at 1280×800 and 390×844 on RTX 2050. Captures waited for all five skeleton chunk timings. The desktop PNGs were byte-identical. The phone images had a structural similarity score of 0.999933 in FFmpeg. The images are evidence for the initial view at those two sizes. They do not cover every theme, clipping workflow or device.

Earlier captures taken immediately after resizing were incomplete on both builds. They are retained under the `before-*` filenames as transient screenshots and were excluded from the settled pixel comparison. The independent Phase 4 fixture passed the responsive layout checks. [Desktop baseline](evidence/phase8/visual-before/desktop.png) · [Desktop final](evidence/phase8/visual-after/desktop.png) · [Phone baseline](evidence/phase8/visual-before/phone.png) · [Phone final](evidence/phase8/visual-after/phone.png)
