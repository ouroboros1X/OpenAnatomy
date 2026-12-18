# Human Atlas

Human Atlas is a free, open-source 3D anatomy workspace. Explore two adult reference models, search for named structures, adjust system visibility, use reversible dissection, and keep private study records on your device.

**Release status:** 0.1.0 limited-preview candidate. The browser and Linux builds are prepared for owner review. Medical content remains draft. See the [release decision](docs/FINAL_RELEASE_READINESS_REPORT.md) and [educational scope](docs/EDUCATIONAL_USE_DISCLAIMER.md).

## Run locally

Use Node 22.13+ and a full Git checkout containing the pinned female asset history.

```sh
npm ci --ignore-scripts
npm run dev
```

Open [the local viewer](http://127.0.0.1:3016/). Choose **Quick start** from the reference panel or command palette. For anatomy packs or a personal backup, open **Settings → Storage → Offline library and storage** in the production build. See the [user guide](docs/USER_GUIDE.md).

## Verify and package

```sh
npm run check
npm run build
npm run test:phase2
npm run test:phase3
npm run test:medical
npm run test:education
npm run test:offline
npm run test:phase8
```

The [staging guide](docs/STAGING_ENVIRONMENT_GUIDE.md) and [release guide](docs/RELEASE_ENGINEERING_GUIDE.md) explain how to build the separate site, browser app and Linux artifacts. Review the [coverage](docs/ANATOMICAL_COVERAGE_REPORT.md), [source asset licenses](public/ATTRIBUTION.md), and [software notices](docs/THIRD_PARTY_NOTICES.md).

## Contribute

Read [contribution guidelines](CONTRIBUTING.md), [governance](GOVERNANCE.md), [support](SUPPORT.md) and [security reporting](SECURITY.md). For qualified content review, see the [medical contributor guide](docs/MEDICAL_CONTRIBUTOR_GUIDE.md). Application code is [MIT licensed](LICENSE).
