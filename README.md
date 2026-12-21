# منبر · MINBAR

منصة رقمية تجمع المؤتمرات والملتقيات والندوات والأيام الدراسية وورشات العمل في الجزائر والعالم.

الموقع ولوحة الإدارة كلاهما في `index.html` بالجذر (الأدمين يُفتح بالعبارة السرية من خانة البحث): ملف واحد جاهز للنشر (GitHub Pages، Hostinger، Netlify) بلا خطوة بناء على الخادم.

## تشغيل سريع

يلزم Python 3.9 أو أحدث فقط. لا شيء للتثبيت.

```bash
python tools/serve.py            # http://localhost:8080 (يقرأ data/events.json، ويعيد البناء مع كل تحديث للصفحة)
python build.py                  # يعيد كتابة index.html من src/ و data/
python -m guard                  # فحص البيانات والكود
python -m unittest discover -s tests -t .   # الاختبارات
```

## الملفات والمجلدات

| المسار | الدور |
|---|---|
| `index.html` | **ناتج البناء**، لا يُعدَّل يدوياً. يُنشر كما هو |
| `build.py` | يبني `index.html` من `src/` + `data/events.json`. خيارات: `--multi` (مجلد `dist/`)، `--out` |
| `src/` | المصدر: `index.html` (القالب)، `styles.css`، `app.js` (المنطق)، `i18n.js` (الإنجليزية)، `assets/` (الصور) |
| `data/` | `events.json` (الفعاليات الحقيقية، فارغة الآن) |
| `guard/` | الحارس: يرفض بيانات ناقصة أو روابط غير آمنة، ويمنع رجوع مشاكل سبق إصلاحها |
| `tests/` | اختبارات `unittest` (واحد منها في المتصفح إذا كان `playwright` مثبتاً) |
| `tools/` | `serve.py` خادم محلي، و`admin_code.py` يغيّر عبارة الدخول للوحة الإدارة |
| `docs/` | `ADDING-EVENTS.md`, `DEPLOY.md`, `STRUCTURE.md` |
| `licenses/` | تراخيص الخطوط والأصول |
| `.github/` | `workflows/ci.yml`: يشغّل الحارس والاختبارات ويتأكد أن `index.html` مطابق لبناء جديد |
| `.gitattributes` / `.gitignore` | نهايات أسطر موحّدة، وما يُستثنى من git |

## سير العمل

1. عدّل `src/` أو `data/events.json`.
2. `python build.py` ثم `python -m guard`.
3. أرسل التغيير مع `index.html` الجديد. الـ CI يفشل إذا نسيت إعادة البناء.

إضافة فعالية: `docs/ADDING-EVENTS.md`.
