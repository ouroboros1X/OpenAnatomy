# Low-resource operation

Existing graphics settings reduce pixel ratio and interface effects without reducing anatomy coverage. The new demand scheduler applies to all profiles and tabs. The original mobile/low mode rendering quality is preserved, and adaptive scaling applies during auto rotation. Transparent overlay cost and WebKit hardware behavior should receive matched-profile device testing.

The controlled Phase 8 GPU benchmark used the RTX 2050. The offline functional case ran under SwiftShader. Software rendering is useful for correctness and exposes severe contention, while it cannot substitute for a representative integrated GPU or phone. Historical Iris Xe results are linked for comparison. [Performance benchmarks](PERFORMANCE_BENCHMARKS.md)

## Integrated GPU run

One Phase 8 Chrome run used ANGLE on Mesa Intel Iris Xe (ADL GT2) with Low mode requested. Skeleton reached ready in 0.792 s. Full orbit submitted 59.87 FPS at 16.7 ms p95 and skeleton orbit submitted 60.09 FPS. Search appeared after 18.6 ms in this session, and the female detail panel appeared after 14.9 ms. The viewer fixture passed. No VRAM counter was available for the integrated GPU. Results depend on operating system, drivers and browser build. The older Iris Xe run used a different build and cannot support a direct improvement claim. [Iris Xe evidence](evidence/phase8/iris-xe-low.jsonl)
