# Offline learning architecture

No offline pack workflow was added or tested. The static app shell may be available depending on hosting/browser cache, but lesson catalogue fetch, atlas assets and application routes have no Phase 6 offline guarantee. Local notes and cards remain in browser storage, but that alone is not an offline mode.

## Phase 7 implementation

The production service worker now includes the study app, draft physiology catalogue, local citations and learning source attribution in its shell. Saved study records remain in the original Phase 6 local storage key. The Chrome test reopens the atlas with the origin stopped and verifies lesson playback and practice. Full anatomical tools require the matching geometry pack. External medical links still require their publishers. [Capabilities](OFFLINE_CAPABILITY_MATRIX.md) · [Verification](OFFLINE_TEST_RESULTS.md)
