#!/usr/bin/env python3
"""Linux Human Atlas window and loopback-only read-only asset host."""
import argparse
import gzip
import http.server
import json
import mimetypes
import os
import re
from pathlib import Path
import threading
import time
from urllib.parse import urlsplit

import gi
gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")
from gi.repository import Gio, GLib, Gtk, WebKit2

HOST = "127.0.0.1"
PORT = 41977
ORIGIN = f"http://{HOST}:{PORT}"
RAW_GEOMETRY = re.compile(r"/atlas-assets/[a-f0-9]{64}\.bin")
CSP = ("default-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; "
       "frame-ancestors 'none'; form-action 'none'")

def asset_host(directory):
    # The inventory is frozen at startup, and paths outside the installed tree are excluded.
    directory = directory.resolve(strict=True)
    files = {"/" + file.relative_to(directory).as_posix(): file for file in directory.rglob("*")
             if file.is_file() and not file.is_symlink() and file.resolve().is_relative_to(directory)}
    files["/"] = files["/index.html"]
    desktop_index = files["/"].read_bytes().replace(
        b"<head>", b'<head><meta name="human-atlas-desktop" content="linux">',1
    )

    class Assets(http.server.BaseHTTPRequestHandler):
        def do_HEAD(self):
            self.respond(False)

        def do_GET(self):
            self.respond(True)

        def respond(self, body):
            if self.headers.get("Host") != f"{HOST}:{PORT}":
                self.send_error(400)
                return
            if self.headers.get("Sec-Fetch-Site") == "cross-site":
                self.send_error(403)
                return
            try:
                url = urlsplit(self.path)
                file = files.get(url.path) if not (url.netloc or url.scheme or url.query) else None
                inline = desktop_index if file == files["/"] else None
                if file is None and not (url.netloc or url.scheme or url.query) and RAW_GEOMETRY.fullmatch(url.path):
                    file = files.get(url.path + ".gz")
                    if file:
                        # Only release-owned, explicitly named geometry can take this path.
                        with gzip.open(file, "rb") as packed:
                            inline = packed.read(12_000_001)
                        if len(inline) > 12_000_000:
                            self.send_error(500)
                            return
                if file is None:
                    self.send_error(404)
                    return
                with file.open("rb") as stream:
                    self.send_response(200)
                    mime = "application/octet-stream" if RAW_GEOMETRY.fullmatch(url.path) else (
                        "application/gzip" if file.suffix == ".gz" else mimetypes.guess_type(file.name)[0])
                    self.send_header("Content-Type", mime or "application/octet-stream")
                    self.send_header("Content-Length", str(len(inline) if inline is not None else file.stat().st_size))
                    self.send_header("Content-Security-Policy", CSP)
                    self.send_header("X-Content-Type-Options", "nosniff")
                    self.send_header("Referrer-Policy", "no-referrer")
                    self.send_header("Cache-Control", "no-cache")
                    self.end_headers()
                    if body and inline is not None:
                        self.wfile.write(inline)
                    elif body:
                        while chunk := stream.read(128 * 1024):
                            self.wfile.write(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def log_message(self, *_args):
            pass

    return http.server.ThreadingHTTPServer((HOST, PORT), Assets)

def main():
    parser = argparse.ArgumentParser(description="Run the Linux Human Atlas desktop application.")
    parser.add_argument("--data-dir", type=Path, help="Use a separate browser data directory.")
    parser.add_argument("--verify", type=Path, help="Run the native rendering smoke check and save a screenshot.")
    args = parser.parse_args()
    here = Path(__file__).resolve().parent
    data = args.data_dir or Path(os.environ.get("XDG_DATA_HOME", Path.home() / ".local" / "share")) / "human-atlas"
    data.mkdir(mode=0o700, parents=True, exist_ok=True)
    server = asset_host(here / "web")
    threading.Thread(target=server.serve_forever,daemon=True).start()

    manager = WebKit2.WebsiteDataManager(base_data_directory=str(data / "web-data"),
                                         base_cache_directory=str(data / "web-cache"))
    context = WebKit2.WebContext.new_with_website_data_manager(manager)
    view = WebKit2.WebView.new_with_context(context)
    view.get_settings().set_enable_webgl(True)
    view.get_settings().set_enable_developer_extras(False)
    window = Gtk.Window(title="Human Atlas")
    window.set_default_size(1280,800)
    window.set_icon_from_file(str(here / "web" / "atlas-192.png"))
    window.add(view)
    window.connect("destroy",Gtk.main_quit)
    window.connect("key-press-event",window_key,view)
    view.connect("permission-request",lambda _view,request: (request.deny(),True)[1])
    view.connect("decide-policy",navigation)
    context.connect("download-started",lambda _context,item: item.connect("decide-destination",save_dialog,window))
    verified = {"result":False}
    if args.verify:
        verify_view(view,args.verify,verified)
    view.load_uri(ORIGIN + "/")
    window.show_all()
    try:
        Gtk.main()
    finally:
        server.shutdown()
        server.server_close()
    return 0 if not args.verify or verified["result"] else 1

def window_key(window, event, view):
    from gi.repository import Gdk
    if event.keyval == Gdk.KEY_F11:
        active = window.get_window().get_state() & Gdk.WindowState.FULLSCREEN
        window.unfullscreen() if active else window.fullscreen()
        return True
    if event.keyval == Gdk.KEY_Left and event.state & Gdk.ModifierType.MOD1_MASK and view.can_go_back():
        view.go_back()
        return True
    return False

def navigation(_view, decision, kind):
    if kind not in (WebKit2.PolicyDecisionType.NAVIGATION_ACTION,WebKit2.PolicyDecisionType.NEW_WINDOW_ACTION):
        return False
    action = decision.get_navigation_action()
    uri = action.get_request().get_uri()
    parsed = urlsplit(uri)
    if parsed.scheme == "http" and parsed.netloc == f"{HOST}:{PORT}":
        if kind == WebKit2.PolicyDecisionType.NAVIGATION_ACTION:
            return False
        decision.ignore()
        if action.is_user_gesture():
            _view.load_uri(uri)
        return True
    decision.ignore()
    if parsed.scheme == "https" and action.is_user_gesture():
        Gio.AppInfo.launch_default_for_uri(uri,None)
    return True

def save_dialog(item, suggested_name, parent):
    dialog = Gtk.FileChooserDialog(title="Save Human Atlas export",transient_for=parent,
                                   action=Gtk.FileChooserAction.SAVE)
    dialog.add_buttons("_Cancel",Gtk.ResponseType.CANCEL,"_Save",Gtk.ResponseType.ACCEPT)
    dialog.set_do_overwrite_confirmation(True)
    dialog.set_current_name(Path(suggested_name).name)
    try:
        if dialog.run() == Gtk.ResponseType.ACCEPT:
            item.set_destination(Path(dialog.get_filename()).absolute().as_uri())
            item.set_allow_overwrite(True)
        else:
            item.cancel()
    finally:
        dialog.destroy()
    return True

def verify_view(view, target, result):
    started = time.monotonic()
    script = """JSON.stringify((() => {
      const canvas = document.querySelector('canvas');
      if (!canvas || document.querySelector('.loading')) return null;
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      const geometry = performance.getEntriesByName('atlas-geometry-response', 'measure');
      return gl && geometry.length ? {title:document.title, renderer:gl.getParameter(gl.VERSION),
        bundledMode:document.querySelector('meta[name="human-atlas-desktop"]')?.content==='linux',
        geometryRequests:geometry.length, medicalButton:!!document.querySelector('[aria-label="Medical learning"]')} : null;
    })())"""
    def poll():
        if time.monotonic() - started > 50:
            print("Native rendering did not reach ready state within 50 seconds.",flush=True)
            Gtk.main_quit()
            return False
        view.evaluate_javascript(script,-1,None,None,None,checked)
        return False

    def checked(widget, reply, *_args):
        try:
            ready = json.loads(widget.evaluate_javascript_finish(reply).to_string())
        except (GLib.Error,ValueError):
            ready = None
        if not ready:
            GLib.timeout_add(350,poll)
            return
        if not ready["bundledMode"]:
            print("The bundled desktop environment marker was missing.",flush=True)
            Gtk.main_quit()
            return
        print(json.dumps({**ready,"readySeconds":round(time.monotonic()-started,3),
                          "webkit":f"{WebKit2.get_major_version()}.{WebKit2.get_minor_version()}"}),flush=True)
        view.get_snapshot(WebKit2.SnapshotRegion.VISIBLE,WebKit2.SnapshotOptions.NONE,None,snapshot)

    def snapshot(widget, reply, *_args):
        try:
            import cairo  # PyGObject needs the foreign Cairo converter for snapshot surfaces.
            gi.require_foreign("cairo")
            surface = widget.get_snapshot_finish(reply)
            surface.write_to_png(str(target))
            result["result"] = True
        except (GLib.Error,ImportError,TypeError) as error:
            print(f"Native screenshot failed: {error}",flush=True)
        Gtk.main_quit()

    GLib.timeout_add(350,poll)

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except OSError as error:
        raise SystemExit(f"Could not start Human Atlas. Close any existing atlas window and retry. {error}") from error
