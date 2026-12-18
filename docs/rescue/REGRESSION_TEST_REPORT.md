# Regression test report

The rescue uses the existing repository scripts and Chrome DevTools transport. It adds true pointer and keyboard input, confirms controls were reachable at the click point, records exceptions and console diagnostics, and checks visible output, geometry or saved data after input. The baseline mode records failures without treating the test process as a release gate. Strict candidate mode exits nonzero on failed cases or unhandled exceptions.

- `ATLAS_GL=hardware ATLAS_RUNS=1 ATLAS_RESCUE=1 node scripts/browser-benchmark.mjs http://127.0.0.1:41997/` exercises practice lifecycle, storage failure and recovery, title-specific lessons, modal and pointer boundaries, dissection and browser rendering recovery.
- `ATLAS_RUNS=1 ATLAS_PHASE3_ONLY=1 node scripts/browser-benchmark.mjs http://127.0.0.1:41997/` exercises real canvas sampling, annotation, session exchange, screenshot and comparison under software rendering.
- `npm run check` and the existing Phase 2, Phase 3, medical, education, offline and Phase 8 suites pass. Education regression assertions add empty and duplicate bank validation, compatible legacy state, persisted drafts, submitted state and stale-write rejection.
- The offline harness now checks that a previously submitted result survived reload. It then retakes and submits an unanswered set, retaining the existing 0/2 assertion.

Some legacy scenarios use DOM activation to set up state. The new targeted cases verify button reachability and send real browser input for their key interactions. Storage rejection and WebGL initialization failure are deliberate test-profile fixtures.
