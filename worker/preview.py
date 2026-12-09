"""Expose only the site and its guestbook API to devices on the local network."""

import argparse
from contextlib import closing
from functools import partial
from http.client import HTTPConnection
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import IPv4Address
import os
from pathlib import Path
import signal
import socket
import subprocess
from tempfile import TemporaryDirectory
import time
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent.parent
NOTES_PATH = "/api/notes"
PUBLIC_FILES = {
    "/index.html", "/projects.html", "/project.html", "/guestbook.html",
    "/robots.txt", "/sitemap.xml", "/llms.txt",
    "/content.js", "/site.js", "/guestbook.js", "/styles.css", "/sections.css",
    "/desk-sprites.css", "/art.css", "/paper-ui.css", "/lettering.js",
}
PUBLIC_DIR_TYPES = {
    ROOT / "assets": {".jpg", ".png", ".webp"},
    ROOT / "assets" / "paper-ui": {".svg"},
    ROOT / "assets" / "lettering": {".png"},
    ROOT / "assets" / "images" / "posts": {".jpg", ".jpeg", ".png", ".webp", ".gif"},
    ROOT / "posts": {".html", ".css", ".js"},
    ROOT / "en": {".html"},
    ROOT / "en" / "posts": {".html"},
}
EXCLUDED_FILES = {"/posts/_template.html"}


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, worker_port, **kwargs):
        self.worker_port = worker_port
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_head(self):
        path = urlsplit(self.path).path
        if path == "/":
            path = "/index.html"
        elif path == "/en":
            self.send_response(308)
            self.send_header("Location", "/en/")
            self.end_headers()
            return None
        elif path == "/en/":
            path = "/en/index.html"
        elif path == "/posts":
            self.send_response(308)
            self.send_header("Location", "/posts/")
            self.end_headers()
            return None
        elif path == "/posts/":
            path = "/posts/index.html"
        elif path == "/en/posts":
            query = urlsplit(self.path).query
            self.send_response(308)
            self.send_header("Location", "/en/posts/" + (f"?{query}" if query else ""))
            self.end_headers()
            return None
        elif path == "/en/posts/":
            path = "/en/posts/index.html"
        file = ROOT / path.lstrip("/")
        allowed_dir_file = file.suffix.lower() in PUBLIC_DIR_TYPES.get(file.parent, ())
        if (
            path in EXCLUDED_FILES
            or not (path in PUBLIC_FILES or allowed_dir_file)
            or not file.is_file()
            or file.resolve() != file
        ):
            self.send_error(404)
            return None
        self.path = path
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        if urlsplit(self.path).path == NOTES_PATH:
            self.forward_note_api()
        else:
            super().do_GET()

    def do_POST(self):
        if urlsplit(self.path).path != NOTES_PATH:
            self.send_error(404)
            return
        self.forward_note_api()

    def forward_note_api(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_error(400)
            return
        if length < 0 or length > 4096:
            self.send_error(413)
            return

        headers = {key: self.headers[key] for key in ("Content-Type", "Origin") if key in self.headers}
        body = self.rfile.read(length) if length and self.command == "POST" else None
        try:
            with closing(HTTPConnection("127.0.0.1", self.worker_port, timeout=5)) as worker:
                worker.request(self.command, self.path, body, headers)
                response = worker.getresponse()
                data = response.read()
                status = response.status
                content_type = response.getheader("Content-Type", "application/json")
        except OSError:
            self.send_error(503)
            return
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def stop_preview(_signum, _frame):
    raise KeyboardInterrupt


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ip", type=IPv4Address, default=IPv4Address("127.0.0.1"))
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if args.ip.is_unspecified or not args.ip.is_private:
        parser.error("Choose a specific local IP address")
    signal.signal(signal.SIGTERM, stop_preview)
    with closing(socket.socket()) as port_probe:
        port_probe.bind(("127.0.0.1", 0))
        worker_port = port_probe.getsockname()[1]

    with TemporaryDirectory(prefix="xutadi-guestbook-api-") as empty_assets, ThreadingHTTPServer(
        (str(args.ip), args.port), partial(PreviewHandler, worker_port=worker_port)
    ) as preview:
        public_port = preview.server_address[1]
        address = f"http://{args.ip}:{public_port}"
        allowed_origins = f"{address},http://localhost:{public_port}" if args.ip == IPv4Address("127.0.0.1") else address
        worker = subprocess.Popen([
            "node", "node_modules/wrangler/bin/wrangler.js", "dev",
            "--ip", "127.0.0.1", "--port", str(worker_port), "--no-bundle", "--show-interactive-dev-session=false",
            "--assets", empty_assets,
            "--var", f"GUESTBOOK_ORIGINS:{allowed_origins}",
        ], cwd=ROOT, stdin=subprocess.DEVNULL, env={**os.environ, "WRANGLER_SEND_METRICS": "false"})
        try:
            for _ in range(60):
                if worker.poll() is not None:
                    raise RuntimeError("留言服务未能启动")
                try:
                    with closing(HTTPConnection("127.0.0.1", worker_port, timeout=1)) as upstream:
                        upstream.request("GET", NOTES_PATH)
                        if upstream.getresponse().status == 200:
                            break
                except OSError:
                    pass
                time.sleep(.2)
            else:
                raise RuntimeError("留言数据库未就绪，请先运行 npm run guestbook:migrate")
            print(f"网站预览：{address}/", flush=True)
            preview.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            if worker.poll() is None:
                worker.terminate()
                worker.wait()


if __name__ == "__main__":
    main()
