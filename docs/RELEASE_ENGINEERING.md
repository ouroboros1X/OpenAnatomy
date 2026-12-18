# Release engineering

Use the checked-in npm lockfile, verified asset preparation, production build and offline validators. `npm run build:linux` creates a Debian package, a portable archive and a SHA-256 manifest. A GitHub Actions workflow is staged for pull requests and manual Linux build dispatch. Its commands passed locally. No hosted workflow run, signing key, or release publication was performed. Publish only after checking the exact output build and all third-party notices. Node/npm and Debian packaging versions influence byte reproducibility. Set SOURCE_DATE_EPOCH and pin the Linux image before comparing installer bytes across CI and local builds.

The available test platform was Ubuntu x86_64 with Chromium and WebKitGTK. Windows/macOS installers and Android/iOS builds need their own build workers, signing, and actual runtime tests.

## Phase 8 packaging and audit metadata

`ATLAS_OUTPUT_DIR=outputs/phase8 npm run build:linux` creates isolated candidate artifacts. Produce the npm CycloneDX graph using `npm sbom --sbom-format=cyclonedx | node scripts/sbom.mjs`. To include observed Linux packages, pass a dpkg-query TSV with binary package, version and architecture fields as the optional script argument. Host components are marked separately from the npm build and production graph. The audit report's SBOM includes five directly observed Linux dependencies. It is not an inventory of every operating system library.
