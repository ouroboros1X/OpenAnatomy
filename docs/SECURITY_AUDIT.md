# Phase 2 security audit

## Dependencies and builds

Vite was updated to 8.4.2. Unused RSC/Vinext, Cloudflare, CLI and lint/format tooling dependencies and stale type declarations were removed. Installation with hooks disabled removed 423 installed entries in the observed update. The new registry scan returned zero flagged entries. This is a point-in-time advisory result for the resolved graph. Preserve the scan and repeat it with future lockfile changes. The registry signature run reported zero invalid or missing verifications. [npm scan](evidence/npm-audit.json) · [Signature scan](evidence/npm-signatures.json)

Vercel installs with npm lifecycle dependency scripts disabled, serves a self-only CSP and restricts three browser permissions. Inline styles remain temporarily allowed because the existing viewer uses computed layout. The build's dev command binds to loopback. Live hosting and actual Vercel response headers were not tested.

## Assets and browser boundaries

The build checks pinned reference digests. The viewer limits JSON allocations, restricts geometry to content-addressed local paths, rejects redirects, validates offsets and lengths, caps decompression, and verifies bytes in a worker before GPU upload. The service uses no accounts, analytics or remote runtime queries. Only explicit camera and dissection saves use local storage. UI strings render through React or textContent.

Blender importer execution is explicit and source-scoped. Use Blender without automatic Python execution and isolate file parsers for third-party sources. The supported extensions use Blender's native file readers. Upstream archives and optional texture/geometry sidecars need a separate whole-bundle check. Host filesystem isolation remains an operational requirement for raw imports. The supplied fixture suite exercises malformed-hash rejection, not the full parser attack surface. Rescan and harden with fuzzing and quotas before accepting third-party uploads.

## Offline preparation

Content-addressed geometry URLs permit long-lived HTTP caching. The active catalog remains replaceable. The worker checks raw digests on reuse. The in-session budget evicts hidden decoded bundles. A first-party package download can later use Cache Storage for bytes, IndexedDB for pack/catalog state, a service worker for offline navigation, and quota estimates before downloads. Explicit offline availability and systems download UI are deferred. Phase 2 performs no silent bulk disk prefetch.

## Phase 3 workspace and export review

Workspace import rebuilds a bounded typed object, checks registered model releases and clamps the supported coordinate ranges by rejection. It cannot nominate a remote geometry URL or execute instructions. Annotation and review text is rendered as text. Exported images draw the viewport, optional overlays, and a source credit. Session JSON includes explicit notes and annotations. There is no upload, telemetry or backend. The Phase 3 npm scan recorded zero advisories. [Phase 3 scan](evidence/phase3/npm-audit.json)

## Phase 4 interface review

Phase 4 adds no npm dependencies. The current pinned graph returned zero advisories in the registry query used for this run. That result is bounded by registry data and the date of the scan. [Phase 4 npm audit](evidence/phase4/npm-audit.json)

Settings and anatomy-history records are local to the origin. Theme files are capped at 16 KB and reconstructed from a fixed set of primitive fields. A URL-like value in a color field is replaced with a default, out-of-range blur is clamped, and unknown keys are dropped. Theme data never feeds markup or geometry paths. Browser coverage exercises export, import and normalization. [Interface evidence](evidence/phase4/interface.jsonl)

A saved scene can contain personal notes. The application provides browser-local persistence and explicitly initiated file export, with no patient record or upload workflow. The original static hosting policy and licensed asset pipeline remain in use. Hosted headers and independent penetration testing remain open.

## Phase 5 medical content

The JSON catalog and timeline definitions are size and schema bounded. Module asset geometry is restricted to an empty list until provenance is verified. References accept HTTPS URLs and render as links with `rel=noreferrer`. Explanations and captions render as React text. Playback targets are allowlisted strings and cannot execute imported code. There is no upload service, patient data or remote telemetry. Medical catalogs and browser bundles are static first-party assets. Content review is organizational and is not enforced by authentication.

## Phase 6 addendum (2026-12-10)

The education panel stores bounded study records under `human-atlas-learning-v1` in browser localStorage (2 MB maximum). Imported JSON is size-limited and passed through schema/field validation before use. React renders user strings as text. This is local browser storage, not encrypted storage: anyone with access to the browser profile can read it. There are no accounts, sync, teacher roles, remote AI calls or patient-data workflows. Users are told not to enter identifiable patient information. Backup files can contain notes and answers; users control their export. Clearing app data or browser storage removes unsynced records. The client question bundle includes answer keys, so this is not suitable for secure high-stakes assessment.

## Phase 7 desktop and offline boundaries

The archived package header and each geometry block must match the active release catalogue. Import feeds bounded data bytes into a cache with a fixed geometry path namespace. It cannot select an arbitrary destination or register code. Browser downloads use an atomic completeness marker and coordinate mutation with Web Locks. The public npm production audit returned zero known advisories for the installed dependency graph on 2026-12-10. This audit does not cover WebKitGTK or manual penetration testing. [Audit result](evidence/phase7/npm-audit.json)

The Linux renderer exposes no native command bridge and serves an allowlisted static directory on loopback. Backups with a password use authenticated encryption. Plaintext backups contain readable personal records and an accidental corruption checksum. Browser storage and desktop profiles remain accessible to users or processes with profile access. There is no telemetry or remote crash collection. Independently signed content catalogues and native installers are outstanding. [Native controls](NATIVE_SECURITY_MODEL.md)

## Phase 8

Audit scope includes the app and release source, lockfile, worker input, cache, local records, browser assistant and the Linux wrapper. The npm public advisory check found zero known advisories in the observed JS graph. Secret-pattern scanning found zero matches across scoped current sources and reachable commits for private-key markers, GitHub tokens, AWS access key IDs and live Stripe keys. The scanner reports counts only and does not cover every credential format.

Metadata reads now enforce byte limits and verify hash-bearing JSON filenames. Study edits reject unreadable records or changed snapshots, restore/clear actions ask for explicit confirmation, and ordinary creation cannot silently evict existing records. Controlled offline, package corruption and graphics context-loss cases were exercised against the local build. Signing and independent update trust are outstanding. [Threat model](THREAT_MODEL.md) · [Dependency audit](DEPENDENCY_AUDIT.md) · [Credential pattern evidence](evidence/phase8/secret-scan.json)
