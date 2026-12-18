# Phase 2 test results

## Existing checks

- TypeScript, `scripts/validate-atlas.mjs` and `scripts/validate-interactions.mjs` passed before and after the implementation. The original asset validator still verifies 2,234 indexed meshes, 3,432 concept mappings and 2,288,268 triangles.
- The Vite production build and its Vercel alias passed. The JavaScript bundle size warning remains. The served development viewer and its tool controls were also checked in the in-app browser.

## New asset and state checks

- `npm run test:phase2` validates generated catalog and manifest paths, schema, buffer offsets, hashes, gzip equivalence, IDs, concept members, local search and typo fallback, prioritized and region-filtered demand, dissection undo/redo/reset, geometric clipping equations, and quality caps.
- Blender 4.5.3 LTS imported seven generated tetrahedra in OBJ, FBX, STL, PLY, GLTF, GLB and BLEND. Each produced four triangles and retained the source ID and concept. An incorrect SHA-256 was rejected. This is controlled adapter coverage. Third-party exporter variants, textured surgery scenes, parser fuzzing and real medical alignment are open. [Run output](evidence/blender-imports.txt)
- The candidate LOD preserved identifiers and avoided sensitive systems under its index-only reduction policy. The runtime uses the original mesh fidelity. [Run output](evidence/candidate-lod.json)

## Browser tests

Chrome checked progressive startup, the All and Skeleton presets, male femur search, isolation, named pointer picking, visibly changed rendering after clipping and orthographic actions, opacity actions, saved camera actions, dissection removal and undo/redo/save/restore, and female uterus search. The test switches back to the male pack and samples aggregate browser memory. Mobile emulation verifies dock placement and matching canvas sizes at 390 × 844, 320 × 568 and 844 × 390. [RTX 2050 results](evidence/browser-rtx2050.jsonl) · [Iris Xe results](evidence/browser-iris-xe.jsonl)

The initial network-failure injection targeted the page only and did not intercept the dedicated worker. The corrected browser check supplies a missing same-origin bundle to the worker, observes the error, disables the fault and verifies successful Retry and search. Early resource sums omitted worker traffic and sampled before complete All demand. Those calculations were superseded by worker timings and a wait for all requested bundle integrations.

The visual assertion compares screenshots after combined clipping, projection and opacity controls. It confirms a visible change and does not certify individual plane appearance or depth ordering. Memory after model switching is a point sample. Long sessions, actual touch devices, system browser matrix, transparent-overlap golden images, and accessibility user testing remain open.

## Phase 3 regression checks

The checkpoint build and prior checks passed again. The new `npm run test:phase3` suite covers source-group memberships, missing groups, sourced graph semantics, proximity queries, scoped loading, dissection state isolation, workspace schema and rejected inputs, distance and angle math, oblique normals and slab bounds.

The Phase 3 Chrome run verified anatomical navigation, group removal and restoration, scoped explosion and reassembly, oblique planes and grid display, annotation editing flow with undo/redo and drawing, workspace JSON export and import, mouse distance measurement, draft exploration, hinge animation, PNG generation and linked comparison. The matched performance run repeated inherited Chrome interactions and mobile viewport checks. [Interaction record](evidence/phase3/interactions.jsonl) · [Performance run](evidence/phase3/after-rtx.jsonl)

Earlier browser runs surfaced group navigation resetting to the selected member's system, an empty default session name, and canvas input sent before the workspace sheet closed. The group state and default name were fixed, and the test now waits for the sheet to close before surface picks. Image inspection also prompted screen-projected ruler lines and positioning the main view controls within the left pane. Angle mathematics passed deterministic tests. Real touch, a comprehensive cross-browser matrix, full visual golden comparisons and extended memory soaks remain open.

## Phase 5

`npm run test:medical` validates two medical module records, the empty-geometry provenance boundary, invalid module rejection, timeline duration limits, speed allowlist, seek, step, playback speed, pause-at-end and malformed definitions. The results are recorded in [Phase 5 completion](PHASE_5_COMPLETION_REPORT.md).

## Phase 6 verification (2026-12-10)

- `npm run check`: passed.
- `npm run test:phase2`: passed male/female atlas integrity, IDs/membership, search, visibility, dissection/history/clip and quality checks.
- `npm run test:phase3`: passed source groups/relationships, workspace validation, dissection isolation and measurement math checks.
- `npm run test:medical`: passed module schemas, empty geometry boundary and animation timeline checks.
- `npm run test:education`: passed question validation, scoring including unanswered items, interval rules and bounded local-data validation.
- `npm run build`: passed. Vite emitted a large JavaScript chunk advisory (1,052.19 kB minified, 303.41 kB gzip).
- Production Chrome Phase 5 fixture: passed; 2 modules, timeline controls/captions, atlas link and reduced-motion summary; zero JS exceptions.
- Production Chrome Phase 4 fixture: passed all seven responsive sizes, theme round-trip, library/bookmark, custom layout and retry; zero JS exceptions. A newly noticed phone selector/action overlap and header overflow were fixed.
- Full worktree checkpoint: tag `phase-6-worktree-checkpoint`, created without moving the branch or changing the normal index.
- Production Chrome Phase 6 fixture: passed Study launch, selection and scoring (1/2 with one answer, 1 correct, 1 unanswered), personal progress, flashcard creation/reveal/rating and note saving; zero JS exceptions and no failed requests.
- Production Chrome Phase 3 fixture: did not complete. It timed out waiting for the measurement task banner to disappear after simulated viewport picks, under SwiftShader. This remains unresolved; earlier Phase 3 evidence is preserved and its deterministic validator passes. It is not counted as a pass here.
- Browser screenshots: [Study](evidence/phase6-study.png), [practice feedback](evidence/phase6-practice-results.png), [flashcards](evidence/phase6-flashcards.png), [notes](evidence/phase6-notes.png).

These checks do not establish clinical validity, full browser compatibility, WCAG conformance or production security certification.

The focused production benchmark additionally observed cold Skeleton ready at 1.826 s, initial combined transfer about 5.39 MB, and full-view encoded body total about 34.11 MB in one cache-disabled run. It used SwiftShader; the orbit frame sample was too sparse for a meaningful FPS claim. Browser PSS ranged about 613 MiB idle to 918 MiB after full-body orbit. No GPU-memory value was available. See the Phase 6 section of [performance benchmarks](PERFORMANCE_BENCHMARKS.md).

## Phase 7 verification (2026-12-10)

- Passed TypeScript, the Vite production build, Phase 2/3 validators, medical and education validators, and the new package/backup validator. The main JavaScript bundle is 1,056.00 kB minified and 304.92 kB gzip. Vite reports the existing chunk-size advisory.
- Passed the Chrome Phase 4 viewer and responsive shell regression. The viewer workflow passed named selection, isolation, optical section/projection changes, dissection undo/redo, female switching and an induced geometry failure with Retry. [Responsive evidence](evidence/phase7/phase4-regression.jsonl) · [Viewer workflow](evidence/phase7/viewer-regression.jsonl)
- Passed the Chrome offline harness. It shuts down the origin and relaunches Chrome with the same profile. Verified both references, package interruption and integrity, prerequisite enforcement, removal/reimport, lessons, offline practice, flashcards and notes retained after restart, and actual personal backup export/restore. Verified WebGL context restoration and the staged worker update. Chrome confirmed installability. OS launch-entry creation was unavailable in headless automation. [Offline browser results](OFFLINE_TEST_RESULTS.md)
- Passed the Debian package creation and artifact checksums. The extracted native app ran with WebGL 2 and the raw-byte geometry fallback decoded to its original SHA-256. The portable payload matches the Debian app payload. [Native screenshot](evidence/phase7/linux-desktop.png)
- The first expanded offline run used an invalid assumption about female mesh-request count. A follow-up exposed a possible profile-flush race during abrupt test-browser shutdown. The fixture now checks known female geometry IDs and uses graceful browser shutdown. The corrected suite passed on the final build.
- The dedicated Phase 3 fixture passed on the RTX 2050. It exercised the distance measurement and workspace round trip that had timed out on software rendering in Phase 6. The deterministic measurement validator also passed. Native install/uninstall, mobile devices, screen-reader behavior and production signing remain unverified. [Phase 3 hardware fixture](evidence/phase7/phase3-rtx.jsonl)

## Phase 8 validation (2026-12-10)

- Passed TypeScript, Vite production build, Phase 2 assets, Phase 3 metadata/math, medical timeline, education, offline packages and Phase 8 safeguards. The existing large-chunk warning remains. The build's main JavaScript is 1,028.51 kB minified and 297.63 kB gzip.
- Passed Chrome hardware Phase 3 and 4 regressions. The setup checks geometry and the old measurement, comparison, workspace/export, navigation, layouts and themes. [Phase 3](evidence/phase8/phase3-rtx.jsonl) · [Phase 4](evidence/phase8/phase4-rtx.jsonl)
- Passed the final Chrome offline run. It stopped the origin and relaunched Chrome, then passed both reference models, lessons, practice, recovery, personal backup, and local review export. The observed restart network origin was loopback, and the final page reported no CSP violations or JavaScript exceptions. The first attempt after introducing lazy dialogs exposed a test selector that queried a missing dialog. The fixture now waits safely for that UI. [Chrome report](evidence/phase8/offline/browser.json)
- Passed the Linux app smoke test from the extracted Phase 8 Debian package. It reached WebGL 2 with five geometry requests. Native server and raw-byte fallback integrity checks passed. Both Linux artifacts match their checksums. [Desktop test](evidence/phase8/linux-desktop.json)
- npm reported zero known advisories for the observed dependency graph. Credential format scan reported zero matches within its scoped patterns. These are focused checks.
- The RTX model-switch soak completed 12 cycles in 140.66 seconds, with one canvas per sample, no recorded JS exception and no failed request. Longer memory and study sessions are open. [Soak evidence](evidence/phase8/soak-rtx.jsonl)
- On Iris Xe the hardware renderer and complete viewer benchmark also passed. The Low-mode run produced 59.87 FPS at 16.7 ms p95 in full orbit. [Integrated GPU evidence](evidence/phase8/iris-xe-low.jsonl)
- The 305 kB gzip production-entry budget passed. The settled desktop image matched the baseline byte for byte, and phone SSIM was 0.999933. [Visual regression](VISUAL_REGRESSION_REPORT.md)
