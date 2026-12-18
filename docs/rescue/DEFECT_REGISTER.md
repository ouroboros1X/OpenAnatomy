# Defect register

The [machine-readable register](DEFECT_REGISTER.json) records reproduction steps, original and candidate outcomes, source locations and remaining limits per defect. The [original runs](../evidence/rescue/original-interactions.jsonl) and [candidate runs](../evidence/rescue/release-interactions.jsonl) use separate disposable browser profiles.

## Verified by paired browser interaction

- **R-01 · P1.** Practice answers and results now survive closing Study and reloading. Retaking clears the displayed attempt without duplicating history.
- **R-02 · P1.** Explicit backup import can restore an unreadable study record after confirmation.
- **R-03 · P2.** A write failure now reports the unsaved state. Retrying preserves the answer and saves it once.
- **R-04 · P1.** Study stays active through Ctrl+K. Once dismissed, the command palette remains available.
- **R-05 · P1.** Viewer settings cancel pending measurement. Escape still cancels a fresh measurement.
- **R-06 · P2.** The selected Breathing mechanics item opens its lesson directly and plays.
- **R-07 · P1.** Peel removes the previously omitted sensory layer and Undo restores it.
- **R-08 · P1.** Empty viewport recovery restores anatomy hidden by dissection.
- **R-09 · P2.** A right-click opens anatomy actions without changing selection.

## Rendering and input follow-up

- **R-10 · P1.** After workspace restore, distance measurement stalled in the original software-rendered test. The new measurement path immediately assembles geometry. See the [renderer report](RENDERER_REPAIR_REPORT.md) and [candidate viewer evidence](../evidence/rescue/extended-viewer.jsonl).
- **R-11 · P2.** Drawing cancellation now clears the unsaved stroke. The browser test asserts the saved stroke survives.
- **R-12 · P2.** Hover scheduling was repaired in source. Picker detection is exercised, and the full highlight draw still needs a standalone assertion.

- **R-13 · P1.** After an intentional WebGL startup failure, Retry recreated the viewer and restored geometry on the candidate. The original build stayed on the error.
- **R-14 · P2.** Practice now focuses its score when the result opens. The active tab and measured distance label passed the computed contrast check in the default theme. The ruler label measured 14.97:1.

The extended dissection run missed its postcondition after Escape. In the repeat the history assertion reached zero hidden structures, the sheet closed and the sensory layer count returned. [Repeated interaction](../evidence/rescue/acceptance-repeat.jsonl)
