# Phase 9 candidate smoke tests

Rerun on 2026-12-11 using Ubuntu x86_64 and Chrome 158. The three staged origins were bound to 127.0.0.1 only.

- HTTP and artifact pass. 17 project website routes returned HTML with noindex and the intended CSP. All 185 HTTP-served app files matched the staged inventory. Gzip geometry had the expected bytes and MIME type. Unknown geometry returned 404. Both Linux download links resolved with matching content lengths. The 186th inventory entry is the host-only header configuration.
- Browser pass. Chrome rendered the site and phone downloads, then opened the app on the separate origin. WebGL canvas, service-worker control, PWA install eligibility and all four quick-start steps passed. OS launcher installation remains unverified.
- Offline pass. A separate run stopped its HTTP origin and restarted Chrome. Both reference models, draft lessons and practice, a saved note, graphics context restoration, backup restore, feedback export and the waiting service-worker update passed.
- Integrity pass. Both Linux SHA-256 checks passed. An ephemeral Ed25519 key signed the manifest during the smoke test, and the verifier rejected changed bytes. The distributed local candidate manifest is unsigned.
- Native pass. The actual Debian package was extracted and reached WebGL 2 with five geometry requests. The compressed and raw fallback hashes matched.
- TypeScript, production build and all available Phase 2–8 deterministic validators passed. The initial asset passes the 305 kB gzip budget. Vite still reports a large main chunk.
- The first site phone assertion incorrectly demanded that document width equal browser inner width even with a scrollbar. The rerun used a no-overflow condition and passed.

Hosted HTTPS/TLS, CDN behavior, real installs on other platforms, cross-region performance and a hosted rollback still need an authorised environment. The local staging validator has no network exposure beyond loopback.

[Local smoke record](evidence/phase9/smoke.json) · [Offline proof](evidence/phase9/offline/browser.json) · [Linux proof](evidence/phase9/linux-desktop.json)
