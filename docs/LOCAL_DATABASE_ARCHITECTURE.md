# Local database architecture

Learning records use one versioned localStorage key with a 2 MB serialized-size cap and up to 3,000 items per collection. Input is validated on read/write. This is appropriate only for the small current prototype; localStorage is synchronous, profile-scoped, not encrypted, and can be cleared by the browser. IndexedDB, transactional writes, schema migration framework, multi-profile isolation, sync and conflict resolution are not implemented.
