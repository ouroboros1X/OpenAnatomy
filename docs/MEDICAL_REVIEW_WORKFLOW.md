# Medical review workflow

Current content stays Draft. The schema offers Draft, In review, Approved and Rejected states and reviewer metadata. Approval state is data, not proof of real-world review. There is no authenticated authoring or reviewer system and no reviewer is recorded.

Before publication, an independent qualified reviewer must examine the exact prose, objective wording, structure links, asset license, illustration and accessibility alternative. Record reviewer identity only with their consent, review date, cited source editions and a versioned decision. Rejected or stale content must not be presented as approved. The current UI visibly marks all lessons as pending review.

## Phase 8 local feedback and publication gate

Reviewers can submit versioned feedback from each lesson or scored question using **Record medical review feedback**. Select a recommendation and describe the affected claim. The export includes content ID/version, source reference IDs, date, optional identity and qualification, and an unverified-feedback marker. The existing structure inspector exports model version and selected IDs for geometry issues.

Assign a qualified reviewer by specialty and scope. The maintainer verifies consent and credentials outside the app, records the exact content revision and sources, handles corrections or withdrawal, and requires new review after meaningful content changes. A local recommendation never changes application approval state. The checked-in validation suite requires the current released lesson and question records to remain draft until a separately reviewed publication policy and evidence exist. [Medical content audit](MEDICAL_CONTENT_AUDIT.md)
