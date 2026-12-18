"""Verify a Linux staging directory extracted from the Debian package."""
import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import threading
from urllib.request import urlopen

root = Path(sys.argv[1])
spec = importlib.util.spec_from_file_location("atlas_desktop", root / "human-atlas.py")
desktop = importlib.util.module_from_spec(spec)
spec.loader.exec_module(desktop)
assets = root / "web"
plan = json.loads((assets / "offline-packages.json").read_text())
compressed = next(iter(plan["files"].values()))
raw_path = compressed["path"].removesuffix(".gz")
assert not (assets / raw_path.lstrip("/")).exists(), "Linux bundle duplicated raw geometry"
server = desktop.asset_host(assets)
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
try:
    with urlopen(desktop.ORIGIN + "/") as page:
        assert b'name="human-atlas-desktop" content="linux"' in page.read()
        assert "connect-src 'self'" in page.headers["Content-Security-Policy"]
    with urlopen(desktop.ORIGIN + raw_path) as geometry:
        data = geometry.read()
        assert geometry.headers["Content-Type"] == "application/octet-stream"
        assert str(len(data)) == geometry.headers["Content-Length"]
        assert hashlib.sha256(data).hexdigest() == Path(raw_path).stem
    with urlopen(desktop.ORIGIN + compressed["path"]) as geometry:
        assert hashlib.sha256(geometry.read()).hexdigest() == compressed["sha256"]
    print(json.dumps({"desktopMarker": True, "contentSecurityPolicy": True,
                      "compressedGeometry": True, "rawFallbackIntegrity": True}))
finally:
    server.shutdown()
    server.server_close()
