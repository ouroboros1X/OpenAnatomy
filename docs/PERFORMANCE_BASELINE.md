# Reproducible Phase 8 baseline

Phase 8 preserved the worktree at `phase-8-baseline`. Local Ubuntu x86_64 host, Intel i5-1240P, 16 logical CPUs, about 6.7 GiB RAM, Chrome 158, RTX 2050 4 GiB. Measurements used loopback static hosting, fresh profiles, disabled HTTP cache, 1280×800 CSS pixels, DPR 1. These are single samples from the same browser harness.

Baseline readiness was 1.536 s. The default skeleton had zero GPU draws while idle, but the renderer called its frame callback 245 times over 4.05 s and used 8.14% of one logical CPU over the process tree. Full-model orbit was 58.98 FPS and 16.8 ms p95. Main bundle was 1,056,005 bytes before gzip. [Baseline record](evidence/phase8/before-rtx.jsonl)

## Proposed regression budgets

Under the same RTX 2050 harness, a settled four-second idle sample should have at most two callbacks and zero WebGL frames. Target full-body orbit at least 55 draw-submission FPS and p95 under 20 ms. Investigate idle process CPU above the former 8.14% baseline. Budget the main bundle at 305 kB gzip, near its previous 304.93 kB size. The skeleton geometry inventory must remain near its 4.74 MB verified payload unless content changes explain the difference. A replicated two-run increase over 15% in end-of-cycle PSS should trigger profiling. Startup/search acceptance needs multiple cold runs and fixture-specific latency budgets before making a CI gate. Treat these as measured-scope engineering thresholds pending a representative low-end matrix.
