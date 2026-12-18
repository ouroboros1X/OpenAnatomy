# Educational package format

The current backup is a JSON serialization of study schema version 1: `{schema, attempts, flashcards, notes, bookmarks}`. It is not a content/course package. Import is capped at 2 MB and passes through runtime validation. Export is an ordinary user-controlled JSON download. There is no signature, encryption, checksum, package manifest, migrations beyond schema 1, embedded asset support, or teacher distribution.
