# Desktop framework evaluation

Tauri v2 would provide one Rust host and system webviews. Linux builds require WebKitGTK development libraries. The host had the runtime and GObject bindings, and pkg-config could not find either WebKitGTK 4.1 or GTK 3 development packages. Windows uses WebView2 and Apple targets use system WebKit, so WebGL and worker behavior still need separate hardware verification. [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/)

Electron supplies Chromium and can reduce engine variation across desktop systems. It adds a bundled runtime and a security update obligation. Its distribution and memory impact were not measured here. Any future wrapper should preserve renderer sandboxing and avoid a generic IPC bridge. [Electron security](https://www.electronjs.org/docs/latest/tutorial/security/)

Capacitor can host the same UI in Android and iOS native projects. Native toolchains and device testing remain prerequisites. PWA installation is a separate path available on supporting browsers. [Capacitor documentation](https://capacitorjs.com/docs) · [MDN installability](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)

For this Linux build, PyGObject and the installed WebKitGTK runtime made a native window testable without changing system packages. On the same host, the default skeleton reached readiness in about 2.7 s in the native smoke test and about 2 s in headless Chromium. This was a single representative scene with different measurement boundaries. No comparative Electron, Tauri or mobile run was conducted.
