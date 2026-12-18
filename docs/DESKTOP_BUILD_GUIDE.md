# Desktop build guide

Run `npm run build` followed by `npm run build:linux` on Linux with Node 22.13+ and Debian packaging tools. The script stages the Vite output and builds a Debian package and an xz portable archive under `outputs/`. Neither command installs system packages. The Linux runtime needs Python 3, PyGObject, GTK 3 and the WebKitGTK 4.1 introspection bindings.

For a launch check without installing system-wide, extract the Debian package with `dpkg-deb -x` into a scratch directory and run `/usr/bin/python3 <directory>/usr/lib/human-atlas/human-atlas.py`. The optional `--data-dir` isolates a profile and `--verify <screenshot.png>` is a test hook that needs PyGObject Cairo bindings. In the extracted portable distribution run `/usr/bin/python3 human-atlas/human-atlas.py`. Press F11 to enter or exit full-screen, and Alt+Left to go back when a local credit page is opened.
