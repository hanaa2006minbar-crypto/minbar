import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which("node")

AR = """تنظم كلية العلوم الاقتصادية بجامعة قسنطينة 2 الملتقى الوطني حول الذكاء الاصطناعي في التعليم العالي يومي 10 و11 مارس 2027.
📍 المكان: قاعة المحاضرات، قسنطينة
📅 آخر أجل للتسجيل: 20/02/2027
🗣️ لغة الملتقى: العربية والفرنسية
يهدف هذا الملتقى إلى مناقشة تطبيقات الذكاء الاصطناعي في الجامعة الجزائرية وتبادل الخبرات بين الباحثين والطلبة.
رابط التسجيل: https://example.org/register"""
FR = """Colloque International sur les Energies Renouvelables
Organisé par le Laboratoire d'Energétique de l'Université de Tlemcen
Date: du 14 au 16 avril 2027
Lieu: Tlemcen, Algérie
Date limite d'inscription: 15 mars 2027
Ce colloque réunit chercheurs et industriels autour de la transition énergétique."""
EN = """International Conference on Smart Cities
Organized by Urban Tech Society
Date: June 20-22, 2027
Venue: Madrid, Spain (hybrid)
Registration opens: January 10, 2027
Registration deadline: May 15, 2027"""
ONLINE = """ورشة تحليل البيانات باستخدام Python للباحثين
ينظمها نادي علوم البيانات عن بعد عبر زوم
من 5 إلى 7 جانفي
آخر أجل للتسجيل 2 جانفي"""
JUNK = "مرحبا كيف حالكم اليوم؟ لا يوجد هنا أي إعلان"


@unittest.skipIf(NODE is None, "node not installed")
class AutoFill(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        src = (ROOT / "src" / "admin.html").read_text("utf-8")
        a, b = src.index("/*AUTOFILL-START*/"), src.index("/*AUTOFILL-END*/")
        cases = {"ar": AR, "fr": FR, "en": EN, "online": ONLINE, "junk": JUNK}
        js = (src[a:b] + "\nconst now=new Date('2026-12-21T10:00:00');const C=" + json.dumps(cases, ensure_ascii=False)
              + ";const o={};for(const k in C)o[k]=autoParse(C[k],now);console.log(JSON.stringify(o));")
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "t.js"
            f.write_text(js, "utf-8")
            out = subprocess.run([NODE, str(f)], capture_output=True, text=True, encoding="utf-8", timeout=30)
        assert out.returncode == 0, out.stderr
        cls.r = json.loads(out.stdout)

    def test_arabic_announcement(self):
        f = self.r["ar"]["f"]
        self.assertEqual(f["t"], "الملتقى الوطني حول الذكاء الاصطناعي في التعليم العالي")
        self.assertEqual(f["org"], "كلية العلوم الاقتصادية بجامعة قسنطينة 2")
        self.assertEqual((f["city"], f["scope"], f["mode"], f["cat"]), ("قسنطينة", "dz", "حضوري", "uni"))
        self.assertEqual((f["start"], f["end"], f["deadline"]), ("2027-03-10", "2027-03-11", "2027-02-20"))
        self.assertEqual(f["lang"], "العربية والفرنسية")
        self.assertEqual(f["link"], "https://example.org/register")
        self.assertEqual(self.r["ar"]["missing"], [])

    def test_french_announcement(self):
        f = self.r["fr"]["f"]
        self.assertEqual((f["start"], f["end"], f["deadline"]), ("2027-04-14", "2027-04-16", "2027-03-15"))
        self.assertEqual((f["city"], f["scope"], f["lang"]), ("تلمسان", "dz", "الفرنسية"))

    def test_english_hybrid_international(self):
        f = self.r["en"]["f"]
        self.assertEqual((f["start"], f["end"], f["opens"], f["deadline"]), ("2027-06-20", "2027-06-22", "2027-01-10", "2027-05-15"))
        self.assertEqual((f["city"], f["country"], f["scope"], f["mode"]), ("مدريد", "إسبانيا", "intl", "مختلط"))
        self.assertEqual(f["t"], "International Conference on Smart Cities")

    def test_online_without_year(self):
        r = self.r["online"]
        self.assertEqual((r["f"]["city"], r["f"]["mode"], r["f"]["cat"]), ("عبر الإنترنت", "عن بعد", "work"))
        self.assertEqual((r["f"]["start"], r["f"]["end"], r["f"]["deadline"]), ("2027-01-05", "2027-01-07", "2027-01-02"))
        self.assertTrue(r["assumed"])

    def test_junk_text_fills_nothing(self):
        self.assertEqual(self.r["junk"]["f"], {})


if __name__ == "__main__":
    unittest.main()
