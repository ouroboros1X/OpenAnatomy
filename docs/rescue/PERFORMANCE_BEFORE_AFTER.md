# Performance before and after

Chrome headless used ANGLE on Intel Iris Xe at 1280×800. Each run used a disposable profile and loopback release headers. The first same-day pair gave 51.32 FPS on the original and 30.31 FPS on the candidate during all-anatomy orbit. An additional back-to-back pair varied in the other direction.

- **Startup.** First geometry drew at 2403 → 2293 ms. Observed ready time was 3007 → 2739 ms. DevTools observed 2,930,123 → 2,931,330 transferred bytes.
- **All-anatomy orbit.** 24.92 → 36.66 FPS, with 66.7 → 83.4 ms p95. Both builds submitted 54 typical draws and 2,350,150 triangles.
- **Skeleton orbit.** 57.82 → 60.06 FPS, with 16.8 → 16.7 ms p95.
- **Idle and memory.** Both had zero draw frames in four idle seconds. CPU was 1.98% → 2.47% of one logical core. Browser-tree PSS ended all-anatomy orbit at 737,915 → 743,008 KiB.
- **Search and selection.** The harness observed search from input to matching text at 89.1 → 21.3 ms and a separate indexed selection at 39.6 → 18.0 ms. These are browser-observed samples with automation overhead.
- **Production bytes.** The initial JS was 1,029,084 → 1,030,072 B uncompressed and 293,526 → 294,002 B with the same gzip settings. The staged app tree held 159,203,093 → 159,207,055 file bytes including both raw and compressed geometry.

The FPS difference reversed on repeat, while the paired p95 worsened. These samples do not establish a full-body improvement or rule out an intermittent regression. Geometry submission counts remained the same. A controlled repeated comparison with GPU load and temperature telemetry is still needed. Dedicated quiz/tool activation timing, physical mobile rendering, GPU memory and network-condition coverage were unmeasured.

[Paired original](../evidence/rescue/paired-before.jsonl) · [Paired candidate](../evidence/rescue/paired-after.jsonl) · [Machine-readable metrics](../evidence/rescue/performance-summary.json)
