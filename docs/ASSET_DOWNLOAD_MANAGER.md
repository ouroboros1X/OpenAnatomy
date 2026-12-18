# Asset download manager

Settings → Storage → Offline library and storage exposes a searchable catalogue with exact byte totals, package versions, attribution, prerequisite status, integrity verification, repair, removal and local import/export. Progress includes checked files already on disk and bytes currently received. Pause aborts the active request. Resume verifies and skips complete files, then restarts the interrupted file from byte zero. Verified files survive a closed tab. Clear incomplete downloads removes unreferenced files after confirmation.

Controls report network or integrity failures and support manual retry. A package receipt is written only after all required files pass verification. Per-file HTTP range resumption, automatic backoff, metered scheduling, transfer-speed display and network mirrors are unimplemented. Current chunk sizes make the maximum retry unit one geometry file.
