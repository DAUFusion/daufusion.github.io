#!/usr/bin/env python3
"""Serve the site and list every session note in sessions/*.md."""

import json
import mimetypes
import socket
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

mimetypes.add_type("image/svg+xml", ".svg")

ROOT = Path(__file__).resolve().parent
SESSIONS = ROOT / "sessions"
SKIP = {"template.md"}
PORT = 8765


def session_files():
    return sorted(
        path.name
        for path in SESSIONS.glob("*.md")
        if path.name not in SKIP and not path.name.startswith(".")
    )


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        path = self.path.split("?", 1)[0].rstrip("/")
        if path == "/sessions/list.json":
            body = json.dumps(session_files()).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()


class Server(ThreadingHTTPServer):
    address_family = socket.AF_INET6

    def server_bind(self):
        self.socket.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 0)
        super().server_bind()


if __name__ == "__main__":
    server = Server(("::", PORT), Handler)
    print(f"Serving http://127.0.0.1:{PORT}/ and http://[::1]:{PORT}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print()
