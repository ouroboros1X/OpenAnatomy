# State management review

`page.tsx` owns view, selection, model, active sampling/drawing and dialog state. The scene receives state and uses refs for event callbacks from its WebGL lifecycle. Undoable visibility lives in the dissection reducer. Saved workspaces serialize validated camera, appearance, annotations and measurements. Comparison uses a separate scene and an opt-in camera subscription.

Study previously preserved only history. The optional practice record preserves draft and result phase. The single local write includes both completion and attempt history. The existing comparison with the last observed raw record rejects a stale writer. Local JS storage still offers no cross-tab transaction guarantee. Recoverable write failures preserve the current session in memory while Study remains open. A corrupted original can be exported. A chosen working backup can replace it after confirmation.

No store framework, background synchronization or backend was introduced. Workspace, bookmark and theme storage remain separate and retain their current formats. Full concurrent restore behavior and browser storage eviction remain platform-specific.
