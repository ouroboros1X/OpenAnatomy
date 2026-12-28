#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME}" "${BUNDLETOOL:?Set BUNDLETOOL to bundletool-all-1.18.3.jar}"
echo "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29  $BUNDLETOOL" | sha256sum -c -
tools="$ANDROID_HOME/build-tools/36.0.0"
platform="$ANDROID_HOME/platforms/android-36/android.jar"
keys="${ATLAS_KEYS:-$HOME/.local/share/openanatomy/upload}"
test -s "$keys/upload.p12" && test -s "$keys/password" || { echo 'Missing upload credentials' >&2; exit 1; }
test -s dist/index.html
out="$PWD/outputs/android"
mkdir -p "$out"
tmp=$(mktemp -d "$out/build.XXXXXXXX")
trap 'rm -r -- "$tmp"' EXIT
mkdir -p "$tmp"/{classes,res/drawable-nodpi,base/{dex,manifest,assets}}
cp dist/atlas-512.png "$tmp/res/drawable-nodpi/atlas.png"
"$tools/aapt2" compile --dir "$tmp/res" -o "$tmp/res.zip"
"$tools/aapt2" link --proto-format -I "$platform" --manifest android/AndroidManifest.xml -o "$tmp/base.apk" "$tmp/res.zip"
unzip -q "$tmp/base.apk" -d "$tmp/base"
mv "$tmp/base/AndroidManifest.xml" "$tmp/base/manifest/"
javac --release 17 -cp "$platform" -d "$tmp/classes" android/AtlasActivity.java
"$tools/d8" --min-api 28 --lib "$platform" --output "$tmp/base/dex" "$tmp"/classes/io/github/ouroboros1x/openanatomy/*.class
python3 - "$tmp/base/assets" <<'PY'
import json,sys,shutil
from pathlib import Path
dest=Path(sys.argv[1])
for source in Path('dist').rglob('*'):
    if source.is_file() and source.suffix!='.bin' and source.name!='sw.js':
        target=dest/source.relative_to('dist')
        target.parent.mkdir(exist_ok=True,parents=True)
        shutil.copyfile(source,target)
catalog=json.loads((dest/'atlas-assets/catalog.json').read_text())
assert {m['id'] for m in catalog['models']}=={'male','female-study','female'}
for model in catalog['models']:
    manifest=json.loads((dest/model['manifest'][1:]).read_text())
    for chunk in manifest['chunks']:
        assert (dest/chunk['gzip'][1:]).stat().st_size==chunk['gzipBytes']
PY
(cd "$tmp/base" && zip -qr -0 "$tmp/base.zip" .)
bundle() { java -Djava.io.tmpdir="$tmp" -jar "$BUNDLETOOL" "$@"; }
bundle build-bundle --modules="$tmp/base.zip" --output="$tmp/atlas.aab"
jarsigner -keystore "$keys/upload.p12" -storepass:file "$keys/password" "$tmp/atlas.aab" upload
jarsigner -verify "$tmp/atlas.aab" | grep 'jar verified'
bundle validate --bundle="$tmp/atlas.aab" >"$tmp/validation.txt"
bundle build-apks --bundle="$tmp/atlas.aab" --output="$tmp/app.apks" --mode=universal \
 --ks="$keys/upload.p12" --ks-key-alias=upload --ks-pass="file:$keys/password" --key-pass="file:$keys/password" --aapt2="$tools/aapt2"
unzip -p "$tmp/app.apks" universal.apk >"$tmp/atlas.apk"
"$tools/apksigner" verify --verbose "$tmp/atlas.apk"
"$tools/aapt2" dump badging "$tmp/atlas.apk" >"$tmp/badging.txt"
grep '^package:' "$tmp/badging.txt"
if grep -q '^uses-permission:' "$tmp/badging.txt"; then exit 1; fi
cp "$tmp"/{atlas.aab,atlas.apk,validation.txt,badging.txt} "$out/"
(cd "$out" && sha256sum atlas.aab atlas.apk >SHA256SUMS)
