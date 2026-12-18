# Source-code audit

`app/page.tsx` composes viewer, catalogue, workspaces and education. `app/scene.tsx` owns GPU state and picking, while worker/stream code owns chunk decoding and cache lifecycle. Atlas schema, search and exploration index remain separate from presentation. React panels handle user input. Study and workspace records have versioned validators. `web/` boots Vite and generates an allowlisted PWA. `desktop/` is a small Python GTK/WebKit host with no message bridge.

The main change replaces the renderer's continuous idle callback with invalidation on camera motion, scene changes, geometry arrival, resize, linked camera events and context restore. The audit also found silent study retention truncation, stale writes, inaccurate recovery messaging, an unbounded lesson response and a comparison retry that could not restart a bad manifest. The changes address these paths without changing source geometry or exposing a new backend.

`app/page.tsx` still has many responsibilities. Refactor one state boundary at a time, preserving current saved-workspace compatibility. The unused template chart component contains raw CSS insertion. It is outside the current entry graph and should receive a separate review if adopted.
