#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
test -f dist/sw.js || { echo "Run npm run build first."; exit 1; }
export SOURCE_DATE_EPOCH="${SOURCE_DATE_EPOCH:-$(git log -1 --format=%ct)}"
version=$(node -p 'require("./package.json").version')
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT
output_dir="${ATLAS_OUTPUT_DIR:-outputs}"
root="$stage/deb"
app="$root/usr/lib/human-atlas"
mkdir -p "$root"/{DEBIAN,usr/bin,usr/share/applications,usr/share/doc/human-atlas,usr/share/pixmaps} "$app/web" "$output_dir"
install -m 755 desktop/human-atlas.py "$app/human-atlas.py"
cp -a dist/. "$app/web/"
find "$app/web/atlas-assets" -maxdepth 1 -type f -name '*.bin' -delete
cp LICENSE public/ATTRIBUTION.md dist/THIRD_PARTY_LICENSES.md "$root/usr/share/doc/human-atlas/"
cp LICENSE public/ATTRIBUTION.md "$app/"
install -m 644 public/atlas-192.png "$root/usr/share/pixmaps/human-atlas.png"
cat > "$root/usr/bin/human-atlas" <<'LAUNCHER'
#!/bin/sh
exec /usr/bin/python3 /usr/lib/human-atlas/human-atlas.py "$@"
LAUNCHER
chmod 755 "$root/usr/bin/human-atlas"
cat > "$root/usr/share/applications/human-atlas.desktop" <<'DESKTOP'
[Desktop Entry]
Type=Application
Name=Human Atlas
Exec=human-atlas
Icon=human-atlas
Terminal=false
Categories=Education;Science;MedicalSoftware;
DESKTOP
installed_size=$(du -sk "$root/usr" | cut -f1)
cat > "$root/DEBIAN/control" <<CONTROL
Package: human-atlas
Version: $version
Architecture: all
Installed-Size: $installed_size
Maintainer: OpenAnatomy project <https://github.com/ouroboros1X/OpenAnatomy>
Depends: python3 (>= 3.9), python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1
Section: education
Priority: optional
Description: Offline educational 3D human anatomy atlas
 Contains the Human Atlas desktop window, web assets and reference anatomy.
CONTROL
dpkg-deb --root-owner-group -Zxz -z1 --build "$root" "$output_dir/human-atlas_${version}_all.deb"
mv -- "$app" "$stage/human-atlas"
tar --sort=name --mtime="@${SOURCE_DATE_EPOCH}" --owner=0 --group=0 --numeric-owner -C "$stage" -cf - human-atlas | xz -T2 -1 > "$output_dir/human-atlas-${version}-linux-portable.tar.xz"
sha256sum "$output_dir/human-atlas_${version}_all.deb" "$output_dir/human-atlas-${version}-linux-portable.tar.xz" > "$output_dir/SHA256SUMS"
