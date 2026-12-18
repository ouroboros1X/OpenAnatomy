# Actual application architecture

`web/index.html` loads `web/main.tsx`. It registers browser offline support in production and mounts `app/page.tsx`. The app uses React state for Home, Library and Explore inside a single document. Native dialogs and Base UI Sheets manage secondary interactions. The separate Phase 9 project site has its own generated pages and deployment assets.

```mermaid
flowchart TD
    V["Vite web entry"] --> P["page.tsx · navigation and viewer state"]
    P --> C["Catalog → model manifest → structure index"]
    C --> G["Geometry worker · fetch, verify, decode"]
    G --> R["Three.js batches, pick meshes, state textures"]
    P --> R
    R --> P
    P --> T["Viewer tools, anatomy tree, workspace, settings"]
    T --> W["Local preferences and workspace JSON"]
    P --> E["Study, medical library and lesson player"]
    E --> S["Validated local learning record"]
    V --> O["Production service worker and asset packages"]
    N["Linux GTK/WebKit wrapper"] --> V
```

- `atlas-catalog.ts` limits and validates metadata. `local-search.ts`, `exploration.ts` and `guided.ts` operate on named concepts, members and source relationships. Renderable pieces have mesh IDs and chunk offsets.
- `geometry-stream.ts` prioritizes demanded chunks from `asset-demand.ts`. The worker verifies and decodes geometry. `scene.tsx` creates opaque and blended batches and separate pick meshes, updates visibility and appearance in data textures, and shares the camera with comparison through `camera-channel.ts`.
- `page.tsx` owns primary scene, tool coordination and workspace state. `dissection.ts` maintains reversible hidden IDs. `workspace-panel.tsx` handles workspace interaction and screen-space drawing. `workspace-data.ts` validates session JSON and computes distance/angle.
- `studio-shell.tsx`, `interface-panel.tsx`, `interface-settings.ts` and CSS own navigation, layout, theme, command palette and dialog behavior. Reusable controls live under `components/ui`. The rescue did not trace every unused component in that library.
- `education-panel.tsx` and `education.ts` implement single-choice practice, flashcards, notes and personal analytics. `medical-library.tsx` reads the bounded `data/medical-modules.json` catalogue and runs the documented schematic animations.
- `offline-packages.ts` validates package inventories and coordinates cache operations. `personal-backup.ts` validates learning and workspace records during personal backup and restore. The Linux wrapper serves bundled files through loopback and opens them in GTK WebKit. No remote app database, account service, or AI tutor is part of this execution path. `agent-tools.ts` is an opt-in browser capability for two local atlas actions.

See [inventory](FUNCTIONAL_INVENTORY.md) for what each path demonstrated.
