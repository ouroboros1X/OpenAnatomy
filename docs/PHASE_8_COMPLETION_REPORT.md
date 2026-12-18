# Phase 8 engineering audit

The changes remove continuous idle animation callbacks, load optional panels on demand, verify and bound metadata reads, protect local study data from silent overwrite/truncation, and make browser assistant hooks opt-in. Versioned review feedback can be exported from lessons and questions. Published educational content stays draft.

On the measured RTX 2050 run, idle callbacks went from 245 to zero over four seconds, and browser process CPU went from 8.14% to 2.47% of one logical CPU. Full-body orbit stayed near 60 FPS. A single run cannot settle long-duration memory behavior. The final offline Chrome suite passed after the origin shut down, and the rebuilt Linux app rendered WebGL 2 from the extracted Debian package.

## Verification and deliverables

- The baseline and final worktree are recorded with tags `phase-8-baseline` and `phase-8-worktree-checkpoint`.
- Linux artifacts are under `outputs/phase8/` with SHA-256 checksums. The release is unsigned. Existing Phase 7 artifacts have their original paths.
- [Evidence-backed release scorecard](PRODUCTION_READINESS_REPORT.md) · [Feature inventory](COMPLETE_FEATURE_INVENTORY.md) · [Baseline](PERFORMANCE_BASELINE.md) · [Optimization results](PERFORMANCE_OPTIMIZATION_REPORT.md) · [Test results](TEST_RESULTS.md) · [Visual regression](VISUAL_REGRESSION_REPORT.md)
- [Threat model](THREAT_MODEL.md) · [Security audit](SECURITY_AUDIT.md) · [CycloneDX SBOM](SOFTWARE_BILL_OF_MATERIALS.json) · [Offline verification](OFFLINE_VERIFICATION_REPORT.md)
- [Anatomy validation](ANATOMICAL_VALIDATION_REPORT.md) · [Medical content](MEDICAL_CONTENT_AUDIT.md) · [Review workflow](MEDICAL_REVIEW_WORKFLOW.md) · [Known limitations](KNOWN_LIMITATIONS.md)

## Release status

Phase 8 is partial against the full brief. General public production release is blocked on independent medical review, trusted release signing, broader device/accessibility coverage and sustained stability testing. Signed automatic updates, a full clinician approval service, and native Windows, macOS, Android and iOS distribution are outside the verified scope. The documents distinguish runtime checks from clinical decisions.
