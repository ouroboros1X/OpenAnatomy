# Rendering benchmarks

RTX 2050 Chromium full anatomy. Baseline 58.98 FPS, 16.8 ms p95. Optimized sample 59.90 FPS, 16.7 ms p95. Typical full orbit still uses 54 draws and 2,350,150 submitted triangles. Skeleton orbit retains the existing 11-draw geometry pipeline. These frame counts are draw-submission proxies. The single sample does not isolate each anatomical system or validate display presentation latency.

Independent functional samples cover transparent projection/clipping, picking, dissection, dual viewports and model switching. The draft physiology lesson is an SVG/timeline workload. Disease comparisons cannot be benchmarked because no disease models ship. [Baseline run](evidence/phase8/before-rtx.jsonl) · [Optimized run](evidence/phase8/after-rtx.jsonl)

The final build reproduced the RTX result at 60.06 FPS and 16.7 ms p95. A separate Mesa Iris Xe run requested Low mode and measured 59.87 FPS and 16.7 ms p95 during full-body orbit. This confirms two hardware paths on one host. Other browsers and thermally constrained devices remain untested. [Final RTX run](evidence/phase8/final-rtx.jsonl) · [Integrated run](evidence/phase8/iris-xe-low.jsonl)
