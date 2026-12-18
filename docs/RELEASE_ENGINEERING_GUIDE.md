# Release engineering guide

Use a full checkout containing the documented anatomy history. From the exact candidate source snapshot:

```sh
npm ci --ignore-scripts
npm run check
npm run build
ATLAS_OUTPUT_DIR=outputs/phase9/downloads npm run build:linux
ATLAS_PREVIEW_DATE=2026-12-11 ATLAS_SOURCE_COMMIT="$(git rev-parse phase-9-candidate-source)" node scripts/prepare-preview.mjs
node scripts/verify-preview.mjs outputs/phase9
```

Build each candidate into a fresh output root. The generated local app, site and download directories are separate. The Vite output is fully inventoried. The preview manifest records the exact source snapshot, app version, artifact filename, byte size, SHA-256, runtime requirements and signing status. The manual CI workflow prepares artifacts with read-only repository permission and no publish step.

An authorized steward can sign the exact manifest bytes offline using Ed25519. The built-in verification CLI accepts a detached signature and operator-supplied trusted public key. Publish the expected key fingerprint independently. Keys, signing eligibility and trusted channel identities come from the owner. The current artifacts remain unsigned. The browser still uses its release-origin service worker. The Linux app has no auto-updater.
