# Phase 7 offline test results

The Chrome integration harness uses a disposable profile and a real HTTP server. It checks the installable manifest, pauses a throttled download, then rejects an intentionally corrupted response. Retry reuses verified chunks. With both male packages installed it rejects removal of the prerequisite. A downloaded anatomy package exports and imports through the application's file control.

The harness closes the browser, stops the HTTP server, confirms the origin is unreachable, then launches a new Chrome process with the same profile. The checks exercise the cached male viewer and search selection, the female model's mesh requests, both draft physiology lessons, practice scoring, saved notes, and restoring an exported personal backup from a file. The WebGL context restored after a deliberate loss. An update installs in the waiting state while the previous release remains in control. Native WebGL rendering was also exercised against the files extracted from the Debian artifact.

Installability checks passed in Chrome. The automation runtime lacks the desktop installation command, so creating an OS launch entry for the PWA remains unverified. OS network permissions were unchanged. The offline web test uses a genuinely stopped origin and an independent browser process.

[Chrome evidence](evidence/phase7/browser.json) · [Native smoke evidence](evidence/phase7/linux-desktop.json) · [Native server checks](evidence/phase7/linux-server.json) · [Downloads](evidence/phase7/downloads.png) · [Offline male](evidence/phase7/offline-anatomy.png) · [Offline female](evidence/phase7/offline-female.png) · [Offline notes](evidence/phase7/offline-notes.png)
