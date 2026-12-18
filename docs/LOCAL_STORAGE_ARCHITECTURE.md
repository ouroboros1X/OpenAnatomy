# Local storage architecture

Cache Storage holds the app shell, versioned package receipts and immutable geometry responses. Verified chunks are usable by the geometry worker directly under the same local URL. Web Locks serialize browser package mutations. Browser quota estimates describe the origin. Web Storage keeps the existing Phase 6 study data, workspaces, saved camera/dissection states, bookmarks and theme. Desktop WebKit uses user-owned XDG data and cache directories. A portable launcher can select another data directory.

IndexedDB and OPFS were considered for durable transfers. Files are already bounded and independently verifiable, so Cache Storage supports whole-file checkpoints without moving personal state. Browser quota changes, private mode and eviction can interrupt downloads. The explicit persistence request is advisory. No IndexedDB or OPFS migration was introduced.
