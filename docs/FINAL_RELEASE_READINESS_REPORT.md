# Final project acceptance report

## Decision — LIMITED PREVIEW

Recommend **LIMITED PREVIEW** on the verified Chrome/Linux paths for a restricted education audience after owner authorization. The local candidate is ready for owner inspection. General public launch and stable v1.0 have unmet gates. No public infrastructure or clinical pilot was created.

## Candidate and results

- **Version and identity.** Human Atlas 0.1.0, source commit `0ffcb7784e476ee03d90cdbbe64e24eda151048e` tagged `phase-9-candidate-source`. The local worktree checkpoint retains the documentation and validation evidence. The OpenAnatomy name conflicts with an existing anatomy project. Human Atlas is the existing working name. Trademark, domain and broader name clearance remain outside this preliminary search. [Existing Open Anatomy Project](https://www.openanatomy.org/).
- **Architecture.** Static project site, separate root viewer origin with existing offline worker, and a separate artifact origin. The site fetches no 3D assets. The viewer tree is 159,203,093 bytes, with 186 files including host configuration and a largest file of 2,997,480 bytes. Large binaries are separate. [Inventory and artifact manifest](RELEASE_ARTIFACT_MANIFEST.json)
- **Verified functionality.** Chrome anatomy, offline packages, draft lesson and practice controls, notes and backup restore, fresh quick-start, and checked downloads. Phase 8 hardware regression evidence includes comparison, measurements, clipping and reversible dissection. [Candidate smoke tests](PRODUCTION_SMOKE_TEST_RESULTS.md)
- **Scope and review.** 2,234 male and 888 female reference meshes. Female musculoskeletal coverage is partial. Two draft physiology lessons and two draft practice questions. No verified clinical reviewer decisions, formal exams, pathology models, native mobile builds, or AI tutor.
- **Performance.** Prior matched Phase 8 recorded 60.06 FPS and 16.7 ms p95 in full orbit on RTX 2050 and 59.87 FPS on Iris Xe Low. The Phase 9 loopback Chrome offline restart reached ready in about 0.70 s in one run. These results are local and comparison conditions differ. [Hardware report](PERFORMANCE_OPTIMIZATION_REPORT.md) · [Phase 9 offline run](evidence/phase9/offline/browser.json)
- **Security and licensing.** Lock audit in Phase 8 reported zero known advisories at the time. Phase 9 checked CSP headers, SHA-256 delivery and detached signature verification using a temporary key. Native packages are unsigned. Code is MIT. The published reference models and site capture retain credited CC BY 4.0 source adaptations. [Security](../SECURITY.md) · [Asset licenses](ASSET_LICENSE_MANIFEST.md) · [SBOM](SOFTWARE_BILL_OF_MATERIALS.json)
- **Distribution.** Checksummed Debian and portable xz files are staged at roughly 58 MB each. Linux WebKitGTK startup was verified by extracting the Debian package. Chrome PWA installability passed. OS installation/uninstallation and native Windows, macOS, iOS and Android remain unverified.
- **Costs.** A static site and app with independent large file storage fit current evaluated size limits on selected providers. About 17.9 MB per user under the scenario assumptions. Capacity, real-world traffic and funding are owner decisions. [Cost model](INFRASTRUCTURE_COST_MODEL.md)

## Unmet gates

Owner authorization for the release channel and private reviewer/support intake, independent medical review and a genuine pilot, trusted signing and update policy, broader real-device and accessibility coverage, and verified production TLS/CDN/rollback. Confirm licensing terms for any new assets and the selected host before distribution. Keep restricted local preview artifacts separate from a stable release. [Approval checklist](RELEASE_CHECKLIST.md)
