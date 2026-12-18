# Remaining blockers

- A complete acceptance matrix across Chrome, Firefox, Safari, WebKitGTK, mobile browsers, physical touch input and low-memory hardware remains unverified.
- The prescribed interaction sequence includes every supported tool and input conflict. Individual angle measurement, physical trackpad gestures, fullscreen denial/recovery, every settings combination and scale accuracy lack dedicated end-to-end checks.
- A long-duration leak investigation and GPU memory snapshots, full repeated-interaction stress testing, screen-reader use, and independent visual comparison across platforms remain open.
- The educational engine supports formative multiple choice. No verified question bank or assets support formal examinations, 3D identification, or specialist pathology.
- No doctor-led content review, pathology geometry validation, release signing or external release approval was performed. Keep production publication on hold.

The [defect register](DEFECT_REGISTER.md) distinguishes specific verified repairs from confirmation still needed.

- Full-body frame pacing varied in both builds. The paired candidate had higher average FPS and worse p95, so the graphics performance gate remains open. One dissection run also missed the Undo postcondition, which passed when repeated with an explicit history assertion.
