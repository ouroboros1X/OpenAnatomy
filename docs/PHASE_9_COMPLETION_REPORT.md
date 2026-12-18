# Phase 9 local release preparation

**LIMITED PREVIEW** is the release recommendation. The functional project site, browser app and Linux packages were staged and tested on loopback. No public deployment, GitHub Release, doctor-led pilot, signed production artifact or DNS change was made.

The browser application adds a four-step Quick start guide accessible in the reference panel and command palette. The independent, script-free project site has 17 verified routes, exact model coverage, draft module status, separate genuine download links, support information and a versioned correction notice register. The Linux Debian and portable packages are under `outputs/phase9/downloads/`. The manifest cites the exact candidate source and server file inventory.

## Evidence and deliverables

- [Authoritative release acceptance](FINAL_RELEASE_READINESS_REPORT.md) · [Release checklist](RELEASE_CHECKLIST.md) · [Smoke tests](PRODUCTION_SMOKE_TEST_RESULTS.md)
- [Production architecture](PRODUCTION_DEPLOYMENT_ARCHITECTURE.md) · [Hosting choices](HOSTING_PROVIDER_EVALUATION.md) · [Cost model](INFRASTRUCTURE_COST_MODEL.md) · [CDN](CDN_AND_ASSET_DELIVERY.md)
- [Staging](STAGING_ENVIRONMENT_GUIDE.md) · [Deployment](PRODUCTION_DEPLOYMENT_GUIDE.md) · [Release engineering](RELEASE_ENGINEERING_GUIDE.md) · [Artifact manifest](RELEASE_ARTIFACT_MANIFEST.json) · [SBOM](SOFTWARE_BILL_OF_MATERIALS.json)
- [Site screenshot](evidence/phase9/project-site.png) · [Downloads on phone](evidence/phase9/phone-downloads.png) · [Quick start in the viewer](evidence/phase9/viewer-quick-start.png) · [Linux desktop](evidence/phase9/linux-desktop.png)
- [Medical beta plan](MEDICAL_BETA_TESTING_GUIDE.md) · [Contributor guide](MEDICAL_CONTRIBUTOR_GUIDE.md) · [Medical governance](MEDICAL_CONTENT_GOVERNANCE.md) · [Correction policy](MEDICAL_CORRECTION_POLICY.md)
- [Recovery](DISASTER_RECOVERY_GUIDE.md) · [Maintenance](LONG_TERM_MAINTENANCE_PLAN.md) · [Privacy](PRIVACY_POLICY.md) · [Draft terms](TERMS_DRAFT.md)

The existing Phase 8 worktree was preserved in `phase-9-baseline`. The implementation snapshot is `phase-9-candidate-source`, with the test evidence and reviewed documentation in `phase-9-worktree-checkpoint`.

External hosting, stable publication, signing credentials, reviewer consent, contact ownership, real-device tests and cross-region evidence remain gated. The staged work is suitable for review within the defined local scope.
