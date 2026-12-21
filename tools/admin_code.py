#!/usr/bin/env python3
"""يغيّر العبارة السرية التي تفتح لوحة الإدارة من خانة البحث.

    python tools/admin_code.py        # يطلب العبارة (لا تظهر على الشاشة) ثم يحدّث src/app.js
ثم: python build.py
"""
import getpass
import hashlib
import re
from pathlib import Path

APP = Path(__file__).resolve().parent.parent / "src" / "app.js"
phrase = getpass.getpass("العبارة السرية الجديدة: ").strip().lower()
if len(phrase) < 12:
    raise SystemExit("العبارة قصيرة: استعمل 12 حرفًا على الأقل.")
h = hashlib.sha256(phrase.encode("utf-8")).hexdigest()
src = APP.read_text(encoding="utf-8")
new, n = re.subn(r"var ADMIN_HASH='[0-9a-f]{64}'", f"var ADMIN_HASH='{h}'", src)
if n != 1:
    raise SystemExit("لم أجد ADMIN_HASH في src/app.js")
APP.write_text(new, encoding="utf-8", newline="\n")
print("تم. شغّل الآن: python build.py")
