# Course content schema

Types are in `app/education.ts`: `Course` has stable `id`, title, subject, description, level, `curriculumStatus`, and lessons. A lesson has ID, title, description, objectives, optional Phase 5 module ID, reference IDs, review state (`draft`, `in-review`, `approved`, `rejected`) and difficulty tags. Current source is the typed starter array in `curriculum`; it is not an authoring interface. Content is English-only. No course package loader exists.
