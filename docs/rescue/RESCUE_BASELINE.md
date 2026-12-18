# Rescue baseline

Inspection began on 2026-12-12 in the existing Human Atlas checkout. Branch `main` pointed to `1c38bf35c254a891200d3cedecfd57abebe83d8d`. It contained 16 tracked modifications and 353 untracked files before rescue work. Tracked file contents and the hashes of all 353 untracked files matched the saved `phase-9-worktree-checkpoint` tree, `6782e2209bdbd7edf64316000f54ef6de9fc946e`. The baseline excludes ignored generated files and browser profiles. Rescue work uses that checkpoint for recovery without changing the user's branch or index.

Ubuntu 26.04.1 LTS, Node 24.22.0, and Chrome 158.0.8127.107 were available. The machine enumerates Intel Iris Xe and NVIDIA RTX 2050. New hardware evidence identifies Intel Iris Xe through ANGLE. Software evidence identifies SwiftShader. The installed dependency tree was reused. No dependency or lockfile changes were needed.

- Development ran on `127.0.0.1:3016` via `npm run dev`.
- The preserved Phase 9 app ran on `127.0.0.1:41992` with its existing release files.
- The rebuilt candidate ran on `127.0.0.1:41997` with release headers and a separate artifact directory.
- Browser runs used disposable profiles. Negative tests touched only fixtures and test-profile storage.

The preserved app loaded actual geometry and scored a submitted partial practice set 1/2. The targeted harness reproduced answer loss, stacked dialogs and lingering measurement mode. The software-rendered viewer regression failed to complete its distance measurement during the scripted probe sequence. Evidence is in the [baseline practice log](../evidence/rescue/before-practice.jsonl), [original browser interactions](../evidence/rescue/original-interactions.jsonl), and [original measurement diagnostic](../evidence/rescue/before-viewer.log).
