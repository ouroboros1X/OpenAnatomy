# Windows distribution

The Linux GTK host is platform-specific. No Windows installer was produced or tested. The shared web build can be hosted as a PWA subject to browser features. A native build needs a Windows runner, WebView2 and driver checks, verification on x64 and ARM64 as supported, signed EXE/MSI artifacts, DPI and file chooser testing, and an uninstallation test that covers retained local data. No signing certificate was provisioned.
