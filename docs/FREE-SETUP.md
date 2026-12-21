# التشغيل المجاني (GitHub Pages + Apps Script)

يلزمك كمبيوتر وحساب Gmail وحساب GitHub.

## 1. الموقع
1. في GitHub أنشئ مستودعًا **Public** وارفع محتوى مجلد `minbar` كله، بما فيه `.github`.
2. Settings → Actions → General → Workflow permissions → **Read and write**.
3. Settings → Pages → Deploy from a branch → `main` / root. انسخ رابط الموقع.

## 2. السيرفر
1. بحساب Gmail الخاص بمنبر أنشئ Google Sheet جديدًا.
2. Extensions → Apps Script. امسح ما في المحرر والصق `apps-script/Code.gs`.
3. في أول الملف ضع رابط موقعك في `SITE` ثم احفظ.
4. اختر الدالة `setup` واضغط Run، ووافق على الصلاحيات (إن ظهر تحذير: Advanced ثم المتابعة).
5. Deploy → New deployment → Web app. **Execute as: Me**، **Who has access: Anyone**.
6. انسخ الرابط المنتهي بـ `/exec`.

## 3. الربط
ضع الرابط في `var API_URL=''` داخل `src/app.js` وارفع التغيير؛ GitHub يعيد بناء `index.html` وحده.

## 4. التجربة
أرسل طلب انضمام، ثم فعّل التنبيهات بإيميلك وأكّدها. تأكد أن الصفين ظهرا في الجدول وأن الرسائل وصلت.

## ملاحظات
- بعد أي تعديل في السكريبت: Deploy → Manage deployments → Edit → New version (يبقى الرابط نفسه).
- لا تشارك الجدول: فيه معلومات شخصية.
