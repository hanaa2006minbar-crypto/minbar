#!/usr/bin/env python3
"""بناء منبر. لا يحتاج أي مكتبة خارجية (Python 3.9+).

    python build.py                # يكتب index.html (ملف واحد، الصور مدمجة) في الجذر، جاهز لـ GitHub Pages
    python build.py --multi        # dist/: index.html + styles.css + app.js + i18n.js + assets/
    python build.py --out PATH     # مسار إخراج آخر
"""
import argparse
import base64
import json
import mimetypes
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
sys.path.insert(0, str(ROOT))
from guard.events import validate_events  # noqa: E402

MIME = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp"}
ASSET_RE = re.compile(r"assets/[\w.-]+\.(?:png|jpe?g|svg|webp)")


def _read(p):
    return Path(p).read_text(encoding="utf-8")


def _events_script(events):
    js = json.dumps(events, ensure_ascii=False).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    return f"<script>window.MINBAR_EVENTS={js};</script>"


def _admin_script():
    js = json.dumps(_read(SRC / "admin.html"), ensure_ascii=False).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    return f"<script>window.MINBAR_ADMIN={js};</script>"


def _data_uri(rel):
    p = SRC / rel
    return f"data:{MIME[p.suffix.lower()]};base64," + base64.b64encode(p.read_bytes()).decode("ascii")


def _inline_assets(text):
    return ASSET_RE.sub(lambda m: _data_uri(m.group(0)), text)


def build(multi=False, out=None):
    data_file = ROOT / "data" / "events.json"
    events = json.loads(_read(data_file))
    errors = validate_events(events)
    if errors:
        raise ValueError("data errors:\n - " + "\n - ".join(errors))

    html = _read(SRC / "index.html").replace("<!--EVENTS-->", _events_script(events) + _admin_script())

    if multi:
        out = Path(out) if out else ROOT / "dist"
        shutil.rmtree(out, ignore_errors=True)
        out.mkdir(parents=True)
        shutil.copytree(SRC / "assets", out / "assets")
        if (ROOT / "events-img").is_dir():
            shutil.copytree(ROOT / "events-img", out / "events-img")
        for f in ("styles.css", "app.js", "i18n.js"):
            shutil.copy(SRC / f, out / f)
        (out / "index.html").write_text(html, encoding="utf-8", newline="\n")
        return out

    safe_js = lambda t: re.sub(r"</script", r"<\\/script", t, flags=re.I)
    html = (html
            .replace('<link rel="stylesheet" href="styles.css">', "<style>" + _inline_assets(_read(SRC / "styles.css")) + "</style>", 1)
            .replace('<script src="app.js"></script>', "<script>" + safe_js(_read(SRC / "app.js")) + "</script>", 1)
            .replace('<script src="i18n.js"></script>', "<script>" + safe_js(_read(SRC / "i18n.js")) + "</script>", 1))
    html = _inline_assets(html)
    out = Path(out) if out else ROOT / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8", newline="\n")
    return out


def main():
    ap = argparse.ArgumentParser(description="Build MINBAR")
    ap.add_argument("--multi", action="store_true")
    ap.add_argument("--out")
    a = ap.parse_args()
    try:
        out = build(multi=a.multi, out=a.out)
    except ValueError as e:
        print(e, file=sys.stderr)
        return 1
    print("built ->", out.relative_to(ROOT) if out.is_relative_to(ROOT) else out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
