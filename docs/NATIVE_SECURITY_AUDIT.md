# Native security audit

Linux uses a GTK/WebKitGTK user profile and a static loopback host. The renderer has no IPC command API. Native review audited the host/path allowlist, browser permission denial, no directory listing, CSP, external HTTPS navigation and user-visible file saving. Installed compressed data and bounded raw fallback preserve original geometry digests. The native app does not serve personal profile files. Private profile access is governed by OS permissions.

No Windows/macOS/mobile bridge exists to audit. Where available, verify distro security advisories and signed native release infrastructure before distribution. [Native security model](NATIVE_SECURITY_MODEL.md)
