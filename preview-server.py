"""Small static preview server with Apache-style extensionless HTML routes."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
import os

ROOT = Path(__file__).resolve().parent

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        if urlsplit(self.path).path in ("/demos", "/demos/"):
            query = urlsplit(self.path).query
            self.send_response(301)
            self.send_header("Location", "/samples" + ("?" + query if query else ""))
            self.end_headers()
            return
        return super().do_GET()

    def do_HEAD(self):
        if urlsplit(self.path).path in ("/demos", "/demos/"):
            query = urlsplit(self.path).query
            self.send_response(301)
            self.send_header("Location", "/samples" + ("?" + query if query else ""))
            self.end_headers()
            return
        return super().do_HEAD()

    def translate_path(self, path):
        route = urlsplit(path).path
        if route in ("/samples", "/samples/"):
            return str(ROOT / "samples.html")
        raw = unquote(route).lstrip("/")
        candidate = (ROOT / raw).resolve()
        if not candidate.is_relative_to(ROOT):
            return str(ROOT / "404.html")
        if candidate.is_dir() and (candidate / "index.html").is_file():
            return str(candidate / "index.html")
        if not candidate.exists() and not Path(raw).suffix:
            html = candidate.with_suffix(".html")
            if html.is_file():
                return str(html)
        return str(candidate)

if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "4173"))), Handler).serve_forever()
