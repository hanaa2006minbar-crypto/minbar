import json
import tempfile
import unittest
from pathlib import Path

import build as builder
from guard.site import check_site

ROOT = Path(builder.__file__).resolve().parent
DATA = ROOT / "data" / "events.json"

try:
    from playwright.sync_api import sync_playwright
except Exception:  # playwright اختياري
    sync_playwright = None


class Site(unittest.TestCase):
    def test_site_rules(self):
        self.assertEqual(check_site(ROOT), [])

    def test_committed_index_is_in_sync(self):
        with tempfile.TemporaryDirectory() as d:
            out = builder.build(out=Path(d) / "index.html")
            self.assertEqual(out.read_text("utf-8"), (ROOT / "index.html").read_text("utf-8"),
                             "index.html is stale: run `python build.py` and commit it")

    def test_multi_build(self):
        with tempfile.TemporaryDirectory() as d:
            out = builder.build(multi=True, out=Path(d) / "dist")
            html = (out / "index.html").read_text("utf-8")
            self.assertIn("window.MINBAR_EVENTS=[", html)
            self.assertNotIn("<!--EVENTS-->", html)
            for f in ("styles.css", "app.js", "i18n.js", "assets/logo-minbar.png", "assets/founder.jpg"):
                self.assertTrue((out / f).exists(), f)

    def test_single_build_is_self_contained(self):
        with tempfile.TemporaryDirectory() as d:
            html = builder.build(out=Path(d) / "x.html").read_text("utf-8")
            self.assertNotIn("assets/", html)
            self.assertNotIn('src="app.js"', html)
            self.assertNotIn('href="styles.css"', html)
            self.assertIn("data:image/png;base64", html)

    def test_build_rejects_bad_data(self):
        keep = DATA.read_text("utf-8")
        try:
            DATA.write_text(json.dumps([{"id": 1, "t": "x"}]), "utf-8")
            with self.assertRaises(ValueError):
                builder.build(out=Path(tempfile.mkdtemp()) / "x.html")
        finally:
            DATA.write_text(keep, "utf-8")

    @unittest.skipIf(sync_playwright is None, "playwright not installed (pip install playwright)")
    def test_event_text_is_escaped_and_rendered(self):
        keep = DATA.read_text("utf-8")
        ev = {"id": 1, "t": '<img src=x onerror="window.__xss=1"> ملتقى', "org": "جهة", "city": "وهران", "scope": "dz",
              "cat": "uni", "mode": "حضوري", "lang": "العربية", "d": "وصف", "opens": "2020-01-01",
              "deadline": "2099-01-01", "start": "2099-02-01", "end": "2099-02-01", "link": "https://example.org"}
        try:
            DATA.write_text(json.dumps([ev]), "utf-8")
            out = builder.build(out=Path(tempfile.mkdtemp()) / "x.html")
        finally:
            DATA.write_text(keep, "utf-8")
        with sync_playwright() as p:
            b = p.chromium.launch()
            page = b.new_page()
            page.goto(out.as_uri())
            page.wait_for_timeout(300)
            self.assertIsNone(page.evaluate("window.__xss"))
            self.assertEqual(page.locator("#upGrid .card").count(), 1)
            page.click("[data-more]")
            self.assertEqual(page.locator("#dlg a.btn").get_attribute("href"), "https://example.org")
            b.close()


if __name__ == "__main__":
    unittest.main()
