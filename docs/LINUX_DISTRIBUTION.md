# Linux distribution

The Linux app uses GTK 3 and WebKitGTK 4.1, with a private WebKit browser profile and a read-only loopback asset origin. Ubuntu 26.04.1 on x86_64 and Wayland was used for the rendering smoke run. Debian packaging and a portable xz archive were generated. The Debian package declares system runtime dependencies and provides an application menu entry. Its architecture-independent payload still requires compatible system runtimes for the host architecture. Actual install/uninstall, X11, Fedora, Arch, Flatpak, AppImage, RPM and ARM64 were not tested.
