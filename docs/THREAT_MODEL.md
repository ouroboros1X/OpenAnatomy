# Threat model

Assets include geometry provenance, local workspaces/learning records, offline cache and publication-state integrity. Trust boundaries are the build inputs and lockfile, HTTPS/static release origin, worker input, user-selected files, browser storage/profile, native loopback host and optional browser assistant tools. External sources are outbound links selected by the user.

- Imported content. Use schema limits, fixed paths, bounded JSON reads, Web Crypto digests and release-bound package receipts. Arbitrary archive extraction and runtime execution are absent.
- Local state. Detect malformed study data and stale snapshots. Protect collection limits from silent truncation. The browser remains responsible for quota and eviction. A process with profile access can read plaintext records.
- Supply chain. Verify pinned anatomy input and metadata digests. Use the lockfile, license inventory and SBOM. Official release signatures and independently authenticated catalogues are open.
- Native bridge. Use a fixed loopback origin, static allowlist, permission denial and no native RPC. OS-level WebKit security updates remain necessary.
- Browser assistant. Register only through opt-in. Expose public reference identifiers and a visible selection action. Scope the tool lifecycle to the current model and preference.
- Medical integrity. Draft content stays draft. Versioned feedback requires qualified human verification before publication status advances.
