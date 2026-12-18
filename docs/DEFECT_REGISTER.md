# Defect register

- Fixed. Idle renderer callback loop consumed CPU with no changed frame.
- Fixed. Linked camera projection derived the wrong target source, and camera propagation depended on idle polling.
- Fixed. Comparison Retry now chooses a manifest refetch when the manifest has failed.
- Fixed. Study no longer silently drops older records at a cap, replaces an unreadable record through normal edits, or announces successful clearing on failure.
- Fixed. Settled flashcard intervals and repetitions stay within persistence limits.
- Fixed. Production medical metadata is bounded, and the development server serves the same data.
- Fixed. Browser assistant tools require a preference toggle.
- Open release risks. Signed update chain, broader platform testing and human medical review. See [formal gates](PRODUCTION_READINESS_REPORT.md).
