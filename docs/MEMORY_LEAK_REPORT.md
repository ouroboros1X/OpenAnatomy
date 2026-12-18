# Memory investigation

Geometry stream disposal removes visible meshes and GPU buffers, clears picking geometry and terminates the worker. Scene cleanup disposes materials, textures, controls and observers, unregisters camera/visibility callbacks and explicitly releases the context. Exploded detection and CPU picking still retain visible reference geometry by design.

RTX point samples showed 701,825 → 669,431 KiB idle browser PSS and 871,894 → 904,218 KiB after full-model orbit. Those values include browser children. Dedicated repeated model switching records PSS, heap, canvas count and failures. Heap snapshots, detached-node retainers, two-hour learning and complete 30-minute exploration remain separate release verification work.

## Repeated switching sample

The RTX soak ran 12 alternating male/female model cycles in 140.66 seconds. Each cycle rotated the model for about three seconds and paused for eight seconds before measuring. Browser PSS started at 659,361 KiB after the first female cycle, ranged from 453,566 to 751,597 KiB and ended at 751,597 KiB after the final male cycle. For the same male model, the first male sample was 715,594 KiB and the final male sample was 751,597 KiB, about 5% higher. JS heap samples ranged from 13.8 to 36.4 MB and finished at 15.8 MB. There was one attached viewport canvas at every sample, with no recorded JS exception or failed request. Orbit sample rates ranged from 59.61 to 60.54 FPS.

This is an extended switching probe of about two minutes, with functional verification and artifact packaging overlapping some cycles. Repeated heap measurements can show obvious trends but cannot identify retained-object paths. The time series did not rise monotonically. This does not establish a leak-free result or replace 30-minute exploration and two-hour study tests. [Soak evidence](evidence/phase8/soak-rtx.jsonl)
