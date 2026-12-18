# Design tokens

Runtime values are applied to the document root so portaled sheets and popovers read the same colors as the main shell. Defaults and ranges are in `app/interface-settings.ts`. The shell and legacy component mappings are in `app/interface.css`.

- **Surfaces and ink**. `--ha-bg`, `--ha-surface`, `--ha-raised`, `--ha-text`, `--ha-muted`, `--ha-bg-ink`, `--ha-raised-ink`.
- **Interaction**. `--ha-accent`, `--ha-secondary`, `--ha-accent-ink`, `--ha-link`, `--ha-focus`, `--ha-border`.
- **Shape and scaling**. `--ha-radius` is adjustable from 0–20 px, `--ha-font` from 85–135%, `--ha-density` from 85–120%, `--ha-rail-width` from 208–330 px, and `--ha-right-width` from 205–330 px. Components use responsive caps when space tightens.
- **Effects**. The opacity range is 75–100%, blur is 0–20 px and shadow intensity is 0–65%. The interface transition duration scales from 0–170 ms. Performance and High Contrast turn off backdrop blur and shadows. The OS motion preference takes precedence.
- **Viewport**. Stage presets control the clear color and platform. Studio, Clinical and Soft presets set hemisphere, key and rim intensities. Anatomy material colors and mesh geometry retain their existing sources.

[Theme architecture](THEME_ARCHITECTURE.md) · [Contrast checks](ACCESSIBILITY_REPORT.md)
