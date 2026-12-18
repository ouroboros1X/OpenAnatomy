# Education engine architecture

`app/education.ts` owns static exploratory course/question records, validation, score calculation, bounded version-1 study records, and flashcard interval updates. `app/education-panel.tsx` is the integrated Study dialog. It uses `StudioDialog` from the existing shell and launches the existing Phase 5 lesson library. State is stored locally in one 2 MB-bounded localStorage key. The current learner loop is Learn → Practice → Flashcards/Notes → personal Progress.

Implemented: two draft single-choice questions, visible answer feedback, transparent unpenalized scoring, user-created flashcards and notes, due-card review, personal-only aggregates and JSON backup/restore. Not implemented: remote sync, profiles, adaptive testing, full curriculum, teacher roles, secure exams, AI, 3D assessment, spotters, viva, planner, or offline pack management.
