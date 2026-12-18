# Backup and restore

Open Settings → Storage → Offline library and storage. A personal JSON backup includes existing learning records, notes, flashcards, workspace snapshots, model cameras, dissection state, bookmarks, history, themes and layouts when present. Downloaded geometry is exported separately as an anatomy package. Files remain on the device until the user shares them.

To encrypt a backup, choose a password of at least 12 characters. The Web Crypto APIs derive an AES-256-GCM key using PBKDF2-SHA256, 600,000 iterations, random 16-byte salt and 12-byte IV. The versioned wrapper fixes the algorithm and work factor. A lost password cannot be recovered. A plaintext backup exposes personal text to anyone who can open it. Its SHA-256 checksum detects accidental corruption.

Close other atlas windows before restoring. Select a backup and supply its password if encrypted. Preview categories, select which should replace their local counterparts and choose Restore selected data and reload. A write failure rolls back changes when the browser allows writes. Unselected categories remain as they were. Backup migration and conflict-aware merging are future work.
