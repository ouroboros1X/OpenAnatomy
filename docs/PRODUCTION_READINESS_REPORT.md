# Formal release gates and scorecard

Method. Pass denotes a check run on the named scope with evidence. Partial denotes positive evidence with material coverage gaps. Blocked denotes a release gate lacking evidence or a required external approval.

- Viewer performance and stability. Pass for benchmarked RTX interactions and demand-rendering idle behavior. Partial for memory and sustained testing. [Performance](PERFORMANCE_OPTIMIZATION_REPORT.md) · [Memory](MEMORY_LEAK_REPORT.md)
- Offline and storage. Pass for targeted Chrome restart, import, download, recovery and backup paths. Partial for browser eviction, cross-window transactions and non-Chromium platform coverage. [Offline verification](OFFLINE_VERIFICATION_REPORT.md)
- Cybersecurity and privacy. Partial. No npm advisories in the observed audit, bounded import paths and no automatic data uploads. Native update signing and a deeper external review are open. [Security register](SECURITY_VULNERABILITY_REGISTER.md)
- Anatomy and education. Pass for engineering integrity and honest draft labels. Blocked for clinically reviewed publication. [Medical content](MEDICAL_CONTENT_AUDIT.md)
- Licenses. Pass for recorded current source notices and traceability. Additional clinical assets require item-level approval. [Notices](THIRD_PARTY_NOTICES.md)
- Accessibility and platforms. Partial. Responsive and keyboard tests cover part of Chromium and Linux. Screen reader and native mobile/desktop targets need actual environments. [Platform evidence](CROSS_PLATFORM_COMPATIBILITY.md)
- Test and release infrastructure. Partial. Local builds and staged CI are reproducible. Signed publication and cross-platform release pipelines are pending. [Tests](TEST_RESULTS.md)

General public production release remains blocked. An internal preview can be evaluated within the verified browser and Linux scope, with draft medical labels and stated risks.
