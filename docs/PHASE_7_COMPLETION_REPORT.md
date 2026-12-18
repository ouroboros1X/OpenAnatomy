# Phase 7 implementation and verification

Human Atlas now starts offline in Chrome after preparation, renders downloaded reference anatomy, runs the draft lessons and Study tools without the origin, and exports/restores personal data. The three anatomy packs use verifiable file boundaries, resume from the last complete file and retain their licenses. The Linux desktop app runs from a shared web build with both anatomical models bundled. It was launched from the extracted Debian package on Ubuntu and rendered the starter skeleton with WebKitGTK and WebGL 2. The RTX 2050 viewer sample reached 59.99 FPS in full-body orbit, and the existing hardware measurement and workspace fixture passed.

Open **Settings → Storage → Offline library and storage** to download a pack or manage personal backups. Chrome's application manifest passed installability checks. Installation into the OS launcher still needs manual verification. The package manager supports explicit repair and safe removal with dependency checks, and the app waits for windows to close before switching shell revisions.

## Local artifacts

- `outputs/human-atlas_0.1.0_all.deb` is 58,141,656 bytes. Its launcher and WebGL startup were verified from the extracted artifact.
- `outputs/human-atlas-0.1.0-linux-portable.tar.xz` is 58,130,836 bytes. It contains the same app payload and needs the same system libraries as the Debian package.
- `outputs/SHA256SUMS` covers both files. The artifacts are unsigned local builds.

[Native screenshot](evidence/phase7/linux-desktop.png) · [Offline browser tests](OFFLINE_TEST_RESULTS.md) · [Benchmark details](PERFORMANCE_BENCHMARKS.md)

## Definition of done

Phase 7 is partial against the full brief. The shipped platform paths are the browser PWA and a tested Linux desktop build. Windows/macOS and mobile native builds, release signing, native auto-update/rollback, per-byte range resume, encrypted crash reporting, optional sync and local AI remain outstanding. Package verification relies on the catalogue embedded in the trusted app release. The education content remains draft. The Phase 6 recovery point is preserved as `phase-7-baseline`, and this worktree is captured in `phase-7-worktree-checkpoint`. Disease modules without assets and full clinical examinations remain missing from the earlier phases.

## Design and release documents

- [Phase 6 verification](PHASE_6_VERIFICATION.md) · [Shared architecture](CROSS_PLATFORM_ARCHITECTURE.md) · [Framework evaluation](DESKTOP_FRAMEWORK_EVALUATION.md) · [Offline capabilities](OFFLINE_CAPABILITY_MATRIX.md) · [Network audit](NETWORK_DEPENDENCY_AUDIT.md)
- [PWA](PWA_ARCHITECTURE.md) · [Service worker](SERVICE_WORKER_ARCHITECTURE.md) · [Local storage](LOCAL_STORAGE_ARCHITECTURE.md) · [Package format](PACKAGE_FORMAT_SPECIFICATION.md) · [Dependencies](PACKAGE_DEPENDENCY_MANAGER.md) · [Download manager](ASSET_DOWNLOAD_MANAGER.md) · [Compression](ASSET_COMPRESSION_BENCHMARKS.md) · [Storage management](STORAGE_MANAGEMENT.md)
- [Migration](DATABASE_MIGRATION_GUIDE.md) · [Backups](BACKUP_AND_RESTORE.md) · [Desktop build](DESKTOP_BUILD_GUIDE.md) · [Windows](WINDOWS_DISTRIBUTION.md) · [macOS](MACOS_DISTRIBUTION.md) · [Linux](LINUX_DISTRIBUTION.md) · [Android](ANDROID_BUILD_GUIDE.md) · [iOS](IOS_DISTRIBUTION_LIMITATIONS.md)
- [Local AI](LOCAL_AI_INTEGRATION.md) · [Native security](NATIVE_SECURITY_MODEL.md) · [Updates](UPDATE_ARCHITECTURE.md) · [Releases](RELEASE_ENGINEERING.md) · [Self-hosting](SELF_HOSTING_GUIDE.md) · [Institutional deployment](INSTITUTIONAL_DEPLOYMENT.md)
- [Offline evidence](OFFLINE_TEST_RESULTS.md) · [Performance](PERFORMANCE_BENCHMARKS.md) · [Security audit](SECURITY_AUDIT.md) · [Accessibility](ACCESSIBILITY_REPORT.md) · [Licensing](ASSET_LICENSE_MANIFEST.md) · [Test results](TEST_RESULTS.md)
