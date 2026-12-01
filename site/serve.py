"""Local preview of the landing page: python site/serve.py [port]  (default 5180)

Serves site/ like GitHub Pages does after .github/workflows/pages.yml assembles it: the app
screenshots under images/ come straight from docs/images (kept in one place, the README uses
them too). Responses are never cached, so an edit always shows on reload.
"""
import functools
import http.server
import sys
from pathlib import Path
from urllib.parse import unquote, urlparse

SITE = Path(__file__).resolve().parent
IMAGES = SITE.parent / "docs" / "images"


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        url_path = unquote(urlparse(path).path)
        if url_path.startswith("/images/"):
            target = (IMAGES / url_path[len("/images/"):]).resolve()
            if target.is_relative_to(IMAGES):
                return str(target)
        return super().translate_path(path)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5180
    server = http.server.ThreadingHTTPServer(("", port), functools.partial(Handler, directory=str(SITE)))
    print(f"Landing page on http://localhost:{port}/")
    server.serve_forever()
