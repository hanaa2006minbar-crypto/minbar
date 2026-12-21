"""حارس الموقع: قواعد على الكود نفسه حتى لا تعود مشاكل سبق إصلاحها."""
import re
from pathlib import Path


def check_site(root):
    src = Path(root) / "src"
    rd = lambda f: (src / f).read_text(encoding="utf-8")
    html, app, i18n, css = rd("index.html"), rd("app.js"), rd("i18n.js"), rd("styles.css")
    problems = []
    need = lambda ok, msg: ok or problems.append(msg)

    need(re.search(r'<html[^>]*lang="ar"', html), 'index.html: <html lang="ar"> is required')
    need(re.search(r'class="page"[^>]*dir="rtl"', html), 'index.html: .page must be dir="rtl"')
    need(re.search(r"<title>[^<]{10,}</title>", html), "index.html: descriptive <title> required")
    need(re.search(r'<meta name="description" content="[^"]{40,}"', html), "index.html: meta description required")
    need('<meta property="og:title"' in html, "index.html: og:title required")
    need('<link rel="icon"' in html, "index.html: favicon required")
    need("<!--EVENTS-->" in html, "index.html: <!--EVENTS--> placeholder required (build injects events here)")

    # لا منع للنسخ على النصوص
    for name, code in (("app.js", app), ("i18n.js", i18n)):
        need(not re.search(r"""['"](copy|cut|selectstart)['"]""", code),
             f"{name}: do not block copy/cut/selectstart (hurts users, protects nothing)")
    # لا موارد خارجية غير الخطوط
    for name, code in (("index.html", html), ("styles.css", css), ("app.js", app)):
        hosts = [a or b for a, b in re.findall(r"""(?:src|href)=["']https?://([^/"']+)|url\(["']?https?://([^/"')]+)""", code)]
        for h in hosts:
            need(re.fullmatch(r"fonts\.(googleapis|gstatic)\.com", h), f"{name}: unexpected external host {h}")
    # لا صور مدمجة في المصدر (مكانها src/assets)
    for name, code in (("index.html", html), ("styles.css", css), ("app.js", app)):
        need(not re.search(r"data:image/(png|jpeg);base64", code), f"{name}: embedded raster image found, move it to src/assets/")
    # الفعاليات في ملف البيانات لا داخل الكود
    need("var SAMPLE=" not in app, "app.js: events must live in data/events.json")
    return problems
