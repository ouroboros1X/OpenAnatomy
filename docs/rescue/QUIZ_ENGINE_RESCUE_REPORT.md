# Quiz engine rescue report

The original app exposes one draft two-question single-choice practice set. The production baseline reached Study → Practice, selected an answer, submitted it and returned 1/2. A separate run lost a selected answer when Study closed and reopened.

The repaired practice record is optional within schema 1, so existing files remain readable. Answer choice, submitted state and history share the existing browser storage boundary. A distinct unsaved state allows scoring after storage rejection and exposes a retry without recording a second attempt. Explicit backup import validates the replacement and may recover an unreadable file after confirmation. The built-in question bank is checked for empty banks, malformed questions and duplicated IDs or options.

The supported acceptance journey is Study → Practice → select/change answers → Submit practice → read the score and question explanations → reopen the result → Try again. Both questions appear on one page. Changing tabs does not advance a question index. The harness tests a 1/2 result with one correct and one incorrect answer, persisted after reopen, a clean retake and exactly two stored answer rows.

The software ships draft source-backed questions. Formal examinations, other item types, randomized papers, time limits, and 3D/reverse identification are absent. They have no active controls to repair. No questions or medical approvals were added. See [content limitations](MEDICAL_CONTENT_LIMITATIONS.md).
