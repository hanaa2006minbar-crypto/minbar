# النشر

الناتج هو `index.html` في الجذر (ملف واحد بصوره). لا يحتاج الخادم أي بناء.

1. `python build.py` ثم `python -m guard`
2. انشر `index.html`:
   - **GitHub Pages:** Settings → Pages → Deploy from a branch → `main` / root.
   - **Hostinger:** ارفع `index.html` إلى `public_html`، أو `hostinger up <مجلد> --domain <الدومين> --format json`.
   - **Netlify:** اربط المستودع، Build command فارغ، Publish directory `.`.
3. إذا فضّلت ملفات منفصلة (تحميل أسرع بفضل التخزين المؤقت): `python build.py --multi` ثم انشر `dist/`.

بعد ربط دومين:
- أضف `og:image` (صورة بعرض 1200 بكسل على الأقل، برابط كامل) في `src/index.html`.
- أضف `robots.txt` و`sitemap.xml`.

## النشر المباشر من لوحة الإدارة (GitHub Pages)
1. أنشئ مستودعًا على GitHub وارفع المشروع إليه (الفرع `main`).
2. Settings → Pages → Deploy from a branch → `main` / root.
3. Settings → Actions → General → Workflow permissions → Read and write.
4. أنشئ token: Settings → Developer settings → Fine-grained tokens، لهذا المستودع فقط، صلاحية Contents: Read and write.
5. في اللوحة: «إعدادات المنصة» → «النشر المباشر»: ضع `owner/repo` والفرع والـ token، ثم «نشر الآن».

يرفع الزر `data/events.json`، فيعيد `ci.yml` بناء `index.html` ويدفعه، وتنشره Pages خلال دقيقة تقريبًا. من لا يملك الـ token لا يستطيع النشر ولو فتح `admin.html`.

## ما ينقص قبل الإطلاق الفعلي
- استقبال طلبات الانضمام: ما زالت تُحفظ في جهاز الزائر فقط (`localStorage`).
- إرسال تنبيهات البريد: غير موجود.
- فعاليات حقيقية في `data/events.json`.
