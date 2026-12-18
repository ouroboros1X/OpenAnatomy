# Phase 2 performance benchmarks

## Method

Chrome 158 used production static files on loopback, with fresh profiles and browser cache disabled, 1280 × 800 CSS px and DPR 1. The host has a 12-core/16-thread Intel i5-1240P, about 7 GiB RAM, Intel Iris Xe graphics and a 4 GiB RTX 2050. Phase 1 and Phase 2 use the same core draw-probe method. First geometry is the first substantial indexed draw submission. Ready is the first readiness poll after the model loading indicator clears. Request sizes combine main-page Resource Timing and worker timings. PSS includes Chrome child processes, CPU is percentage of one logical core, and NVIDIA samples represent the whole GPU. The drawn-frame rate is a submission approximation.

## Verified comparison

- **Cold default on RTX 2050.** Phase 1 transferred **33.48 MB** and reached ready in **3.11–3.19 s**. Phase 2 transferred **5.35 MB**, including **4.74 MB** of geometry across five worker requests, and reached ready in **1.21–1.33 s**. The transfer reduction was **84%**. Starting from Skeleton accounts for most of it.
- **Full anatomy on RTX 2050.** Phase 2 sustained **59.88–59.98 FPS** at **16.7 ms p95**. Typical frame submissions changed from **77 to 54 draws** with the same **2,350,150 submitted triangles**. Full-view CPU changed from **71–75%** to **65–67% of one logical CPU** in these repetitions. End-of-window browser PSS was **881–896 MiB**, versus **866–868 MiB** in Phase 1. Device-wide VRAM used ranged **221–256 MiB** with **38% median sampled utilization**. Explicitly requesting All brings the cumulative encoded body size to about **34.07 MB** including the benchmark's catalog lookup.
- **Skeleton on RTX 2050.** Submissions changed from **77 draws and 2,350,150 triangles** to **11 draws and 339,576 triangles**. The new view measured **59.82–60.00 FPS** and **16.7 ms p95**. Idle submitted no draw frames and consumed **9–10% of one logical CPU**, with **0% sampled device GPU utilization**.
- **Iris Xe Low mode.** One run reached ready in **1.63 s**. Skeleton orbit drew **60.30 FPS** at **16.8 ms p95**. Full anatomy drew **28.22 FPS** at **66.6 ms p95**, below the 30 FPS/33.3 ms engineering target. Iris Xe device memory utilization was unavailable from this harness. Browser PSS after full-body orbit was **749 MiB**.
- **Interaction and cleanup probes.** RTX search results appeared **20–30 ms** after input and the female detail panel appeared **8–18 ms** after result selection. This selection measure excludes deferred geometry completion. The next-draw camera proxy varied **10–257 ms** and includes a 250 ms polling interval, so it cannot validate the input-to-display target. The male→female→male workflow ended around **719–720 MiB** of browser PSS, compared with **637–643 MiB** on initial idle. The point traces show disposal and caching behavior across one sequence. They cannot exclude sustained leaks.

[RTX evidence](evidence/browser-rtx2050.jsonl) · [Integrated GPU evidence](evidence/browser-iris-xe.jsonl)

The Phase 1 default is the full model. Phase 2 starts with Skeleton and loads other systems on demand. The initial-load improvement measures the effect of changed startup scope and delivery. The full-model run is the comparison for unchanged anatomy. The Phase 2 Skeleton preset intentionally submits fewer triangles. Byte sizes are decimal MB and memory measurements are binary MiB.

## Targets

On representative hardware, aim for 60 drawn FPS and approximately 16.7 ms p95. For low-powered devices, target at least 30 FPS and 33.3 ms frame time at a reduced pixel ratio. Aim for a cold initial cohort under 6 MB over the current static build, loopback readiness under 3 s, local search result presentation under 100 ms, next draw after interaction under 100 ms with a precise in-page probe, and a low-duty-cycle idle scene. Hardware GPU memory, WAN readiness and supported-phone budgets should be set from device baselines.

## Reproduce

```sh
npm run build
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4174 --strictPort
ATLAS_RUNS=2 ATLAS_MOBILE=1 ATLAS_GL=hardware ATLAS_NVIDIA=1 \
  __NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia \
  node scripts/browser-benchmark.mjs
```

Use `ATLAS_QUALITY=low` for a second cohort with the Low ratio. Real WAN conditions, high-DPR, long-session memory growth, true input-to-display latency, and broad device coverage are unverified.

## Phase 3 checkpoint and comparison

The freshly rerun Phase 2 checkpoint transferred 5,349,201 B, reached ready in 1.42 s, and measured 59.83 FPS at 16.7 ms p95 for all anatomy on RTX 2050. The full scene submitted 54 draw calls and 2,350,150 triangles. Skeleton submitted 11 calls and 339,576 triangles. [Before record](evidence/phase3/before-rtx.jsonl)

The final Phase 3 build transferred **5,365,940 B** at cold startup and reached ready in **1.37 s**. All anatomy measured **60.04 FPS**, **16.8 ms p95**, **54 draws**, and **2,350,150 submitted triangles**. Full-model orbit ended at **842 MiB** browser PSS and used **67.9% of one logical CPU**. The corresponding checkpoint was **881 MiB** and **69.8%**. Device memory sampled **239–251 MiB**. Skeleton measured **60.04 FPS**, **11 draws**, and **339,576 submitted triangles**. [After record](evidence/phase3/after-rtx.jsonl)

One before/after pair characterizes this fixture. The renderer uses the original detailed geometry, a conditional blended pass, and capped pixel ratio. The timing does not isolate the rendering overhead of each new tool. Multi-plane, annotation and comparison interactions were exercised independently of the matched benchmark. Simultaneous-view sustained FPS, low-tier hardware after Phase 3 and leak-free behavior under a long soak still need measurement.

## Phase 4 matched production run

Chrome 158 on Linux used the RTX 2050, a 1280×800 viewport at DPR 1 and a fresh profile with cache disabled. Both builds were served from loopback using Python’s static server. This server leaves the app bundles and manifest uncompressed. Geometry retains its distributed gzip encoding. This accounts for the larger absolute transfers compared with earlier Vite preview runs.

- **Startup.** The Phase 3 checkpoint transferred **7.589 MB** and reached ready in **1.25 s**. The final Phase 4 build transferred **7.656 MB** and reached ready in **2.55 s**. The observed difference includes JavaScript, CSS, media and timing variation. The default geometry cohort was the same size.
- **Full-model orbit.** **59.92 → 60.12 FPS** and **16.7 → 16.7 ms p95**. Both builds typically submitted **54 draw calls** and **2,350,150 triangles**. The matched samples measured **73.6 → 86.1% of one logical CPU**, **802.7 → 797.2 MiB browser PSS**, and **235–248 → 219–228 MiB** device-wide NVIDIA memory.
- **Skeleton and idle.** Skeleton orbit measured **60.06 → 60.03 FPS** at 11 draws per frame. Both idle windows submitted zero frames. Idle CPU was **8.9 → 9.4% of one logical CPU**.

A prior Phase 4 revision measured 60.10 FPS and a 2.46 s startup in a separate run before the final camera resize check. Startup and process resources show enough variability to warrant repeated controlled samples. The 500 kB Vite chunk warning remains. The measured frame rate is a WebGL draw-submission approximation. True input-to-display latency, WAN transfer, high-DPR mobile performance and sustained dual-view performance remain unverified.

[Phase 3 checkpoint](evidence/phase4/before-rtx.jsonl) · [Final Phase 4 benchmark](evidence/phase4/after-rtx.jsonl) · [Prior isolated run](evidence/phase4/after-rtx-isolated.jsonl)

To reproduce the matched server setup, build and serve the production output with `python3 -m http.server 4189 --bind 127.0.0.1 --directory dist`, then run the benchmark with the URL `http://127.0.0.1:4189/`. Use `ATLAS_PHASE3=1` for the inherited workflow and `ATLAS_PHASE4_ONLY=1` for the shell checks in a separate browser process.

## Phase 6 addendum

The Phase 6 education records add no new model geometry or media. Production build output after Phase 6: JavaScript 1,052.19 kB (303.41 kB gzip), CSS 238.81 kB (38.79 kB gzip); Vite reports the existing >500 kB chunk advisory. In a one-run headless Chrome smoke check, application readiness was about 1.8 seconds with ANGLE/SwiftShader software rendering. That result is not a hardware GPU measurement and cannot be generalized to user devices. The focused browser harness verifies education behavior rather than FPS. Existing matched GPU/CPU baselines above remain the Phase 4 viewer reference. No Phase 6 full-body stress run was made.

### Phase 6 one-run smoke measurements

At 1280×800, cold headless Chrome loaded the default Skeleton view with cache disabled in 1.831 s (final UI smoke run; earlier full-body run: 1.795 s). Resource Timing recorded 652,884 transferred bytes for the page bundle, CSS, catalogue and manifest. Five compressed geometry requests transferred 4,738,123 bytes, so the initial combined payload was 5,391,007 bytes (~5.14 MiB). Explicit All view measured 34,112,434 encoded bytes in the harness. Renderer was ANGLE/SwiftShader software. One full-body software run recorded 613,001 KiB PSS idle and 917,608 KiB after orbit; CPU sample was 122% of one core idle and 1,382% orbit. Only 7 orbit and 11 skeleton frames were sampled in ~8 s windows (0.87 and 1.36 reported FPS), so those rates are too sparse for a useful graphics performance conclusion. NVIDIA/VRAM was not available in this software-renderer sample. These are one-run diagnostics, not a hardware acceptance benchmark; the matched multi-run Phase 2/4 hardware results above are the reference.

[Raw one-run Phase 6 performance sample](evidence/phase6-performance.jsonl)

## Phase 7 offline and Linux measurements

On Ubuntu 26.04.1 x86_64, Chrome 158/SwiftShader measured the Phase 6 starter ready in 1.91 s through the uncompressed local test host before edits. Phase 7's final browser smoke reached initial readiness in 1.70 s including a new Chrome process, then reached a ready cached viewer 4.82 s after navigation in the offline restart check. These clocks cover different steps and are not a speed comparison. Its throttled skeleton interruption, integrity rejection and recovery sequence ran for 1.06 s. The rest of the male reference downloaded from loopback in 0.52 s. These local server times are not network throughput forecasts.

From the extracted final Debian package, WebKitGTK 2.52 reported WebGL 2, five used geometry requests and 3.69 s to the skeleton-ready check. The installer is 58,141,656 bytes and declares 60,124 KiB after extraction. The 58,130,836-byte portable archive carries the same app payload. A prior build containing duplicate raw and gzip geometry produced a 106,346,752-byte Debian package. The compressed-only native packaging cut that artifact by about 45%, with a verified raw-data fallback.

The SwiftShader viewer regression recorded about 565,000 KiB of initial browser PSS and verified draw calls for the prior anatomy workflows. Software orbit timing collected only single drawn frames in the measured windows, so it is unsuitable for a useful frame-rate comparison. Browser transfer instrumentation omits some worker-controlled responses after the service worker takes control. Use package inventory for exact anatomy download sizes. Long-run power, mobile memory and comparative WebKit draw timing remain unmeasured.

[Phase 6 baseline](evidence/phase7/phase6-baseline.json) · [Offline browser timing](evidence/phase7/browser.json) · [Native timing](evidence/phase7/linux-desktop.json) · [Viewer sample](evidence/phase7/viewer-regression.jsonl)

### Phase 7 RTX 2050 spot check

A separate Chrome 158 run on actual NVIDIA hardware reached the default Skeleton view in 1.476 s. Full-model orbit submitted 482 frames over about 8.03 s (59.99 FPS, 16.7 ms p95), at 54 draws and 2,350,150 submitted triangles. During orbit the browser used 64.8% of one logical CPU, ended at 937,860 KiB of browser PSS, and NVIDIA device-wide VRAM use ranged from 237 to 266 MiB of 4,096 MiB. Skeleton orbit submitted 60.10 FPS at 16.7 ms p95. Femur search results appeared after 23.1 ms and the female selection panel after 22.9 ms in this run. This one hardware sample confirms viewer operation and broadly similar frame rate to earlier hardware measurements. Differences in cache, host and run count prevent a controlled resource-regression conclusion. [RTX 2050 evidence](evidence/phase7/rtx2050.jsonl)

## Phase 8

See [matched baseline](PERFORMANCE_BASELINE.md), [measured optimization](PERFORMANCE_OPTIMIZATION_REPORT.md), [frame intervals](FRAME_TIME_ANALYSIS.md), and [switching soak](MEMORY_LEAK_REPORT.md). The Phase 8 benchmark instrumented requestAnimationFrame callbacks in addition to draw submission, startup, CPU, browser PSS and sampled NVIDIA device counters.
