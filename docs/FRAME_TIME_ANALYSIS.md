# Frame-time analysis

The idle path had no WebGL draws before or after the change. Its work consisted of repeatedly checking scene state without a change. Eliminating continuous polling removed 245 callbacks in the four-second RTX sample. Full orbit had essentially unchanged p95 frame intervals. Search latency improved in the two observed samples from about 99 to 25 ms. The search code did not change, so this difference is timing variation or reduced contention, not proof of a faster search implementation.

Dissection and opacity still share batches. Section geometry and picking correctness take precedence over aggressive culling, and no geometry LOD was silently enabled.
