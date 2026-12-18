# Native security model

The GTK window uses a system WebKit process and has no JavaScript-to-Python bridge. The host binds only to 127.0.0.1 and serves a frozen allowlist of resolved installed files. It rejects unexpected HTTP hosts, cross-site fetches and requests outside the static inventory. It has no write API or directory listing. The response restricts scripts, workers and connections to the local origin. The view denies browser permission requests and sends explicit external HTTPS links to the system browser. User-visible file chooser handles saves. Personal data lives in the user profile, outside the served directory.

Local processes with profile access remain inside the operating system's trust boundary. Dedicate the loopback port to this app. Native signing, a generic updater, and cross-platform sandbox evaluations remain open.
