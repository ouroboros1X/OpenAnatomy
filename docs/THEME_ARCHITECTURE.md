# Theme architecture

Obsidian, OLED Black, Arctic Light, Ocean Glass, Clinical White, Midnight Blue, Rose Quartz, Sepia Study and High Contrast share semantic color roles. System follows the OS light/dark setting. The Custom theme stores one named palette and its presentation settings.

`normalizeInterface` reads a constrained record of motion, presentation, panel and dock preferences. `applyInterface` converts it into CSS custom properties. System media-query listeners are released on cleanup. The same listener updates the renderer's reduced-motion preference. CSS transitions cover interface feedback. Stage color and light updates mark the existing renderer dirty.

The editor applies changes live. Accent colors, surfaces and numeric controls can be reset individually. A whole-theme reset preserves workspace layout. Theme export uses schema version 1 and includes appearance and stage fields only. Imports are size-limited, parsed as JSON, normalized and restricted to six-digit hex, known enum values and bounded numbers. Custom reading surfaces choose black or white ink. Accent ink and link colors use contrast checks.

Automatic currently uses the Balanced blur limit and follows the OS reduced-motion preference. An FPS or hardware budget detector is still open. Users can choose Performance or Premium explicitly. [Security audit](SECURITY_AUDIT.md)
