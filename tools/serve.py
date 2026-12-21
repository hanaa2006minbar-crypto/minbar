#!/usr/bin/env python3
"""خادم محلي للتجربة:  python tools/serve.py   ثم افتح http://localhost:8080
يعيد البناء مع كل طلب، فتعديل src/ أو data/ يظهر بتحديث الصفحة."""
import http.server
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from build import build  # noqa: E402

OUT = Path(tempfile.mkdtemp(prefix="minbar-"))


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(OUT), **k)

    def do_GET(self):
        try:
            build(multi=True, out=OUT)
        except ValueError as e:
            self.send_response(500)
            self.send_header("content-type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(str(e).encode("utf-8"))
            return
        super().do_GET()


if __name__ == "__main__":
    print("http://localhost:8080", "(data/events.json)")
    http.server.ThreadingHTTPServer(("", 8080), H).serve_forever()
