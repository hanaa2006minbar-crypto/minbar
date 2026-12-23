(function () {
  "use strict";

  // ضع هنا بريدك وروابط حساباتك الحقيقية
  var CONFIG = {
    email: "",
    facebook: "",
    instagram: "",
    linkedin: "",
    youtube: ""
  };
  var NAMES = { facebook: "Facebook", instagram: "Instagram", linkedin: "LinkedIn", youtube: "YouTube" };

  var dlg = document.createElement("dialog");
  dlg.className = "mf-dlg";
  dlg.dir = "rtl";
  dlg.lang = "ar";
  document.body.appendChild(dlg);

  function open(title, body) {
    dlg.innerHTML = '<button type="button" class="mf-x" aria-label="إغلاق">×</button><h3>' + title + "</h3>" + body;
    if (!dlg.open) dlg.showModal();
  }

  function form(title) {
    open(title,
      '<form data-subject="' + title + '">' +
      '<input name="name" required placeholder="الاسم" aria-label="الاسم">' +
      '<textarea name="msg" rows="4" required placeholder="رسالتك" aria-label="رسالتك"></textarea>' +
      '<button class="mf-btn">إرسال</button><p role="status"></p></form>');
  }

  var VIEWS = {
    follow: function () {
      var list = Object.keys(NAMES).map(function (k) {
        return CONFIG[k]
          ? '<a class="mf-btn" target="_blank" rel="noopener" href="' + CONFIG[k] + '">' + NAMES[k] + "</a>"
          : "<p>" + NAMES[k] + ": قريبًا</p>";
      }).join("");
      open("تابعنا", list);
    },
    how: function () {
      open("كيف تعمل منبر؟",
        "<p>١. تصفّح الفعاليات القادمة.</p><p>٢. ابحث بالعنوان أو المدينة أو الجهة المنظمة، وصفِّ حسب القسم وحالة التسجيل.</p><p>٣. تابع آجال التسجيل عبر التنبيهات.</p>");
    },
    faq: function () {
      open("الأسئلة الشائعة",
        "<details><summary>ما هي منصة منبر؟</summary><p>منصة رقمية تجمع المؤتمرات والملتقيات والندوات والأيام الدراسية وورشات العمل.</p></details>" +
        "<details><summary>لمن المنصة؟</summary><p>للباحثين والطلبة والمهندسين.</p></details>" +
        "<details><summary>هل تشمل فعاليات خارج الجزائر؟</summary><p>نعم، في الجزائر والعالم.</p></details>");
    },
    contact: function () { form("اتصل بنا"); },
    feedback: function () { form("اقتراحات وشكاوى"); },
    support: function () { form("دعم المستخدمين"); },
    email: function () {
      open("البريد الإلكتروني", CONFIG.email
        ? '<a class="mf-btn" href="mailto:' + CONFIG.email + '">' + CONFIG.email + "</a>"
        : "<p>سيتوفر البريد قريبًا.</p>");
    }
  };

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-mf]");
    if (t) {
      e.preventDefault();
      VIEWS[t.getAttribute("data-mf")]();
      return;
    }
    var s = e.target.closest("[data-social]");
    if (s) {
      e.preventDefault();
      var url = CONFIG[s.getAttribute("data-social")];
      if (url) window.open(url, "_blank", "noopener");
      else VIEWS.follow();
      return;
    }
    if (e.target === dlg || e.target.closest(".mf-x")) dlg.close();
  });

  dlg.addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target;
    if (!CONFIG.email) {
      f.querySelector("[role=status]").textContent = "لم تُرسل الرسالة: بريد المنصة غير مضبوط بعد.";
      return;
    }
    location.href = "mailto:" + CONFIG.email +
      "?subject=" + encodeURIComponent(f.dataset.subject) +
      "&body=" + encodeURIComponent(f.elements.msg.value + "\n\n" + f.elements.name.value);
  });

  // زر "اقرأ المزيد": يعمل فقط إذا لم يتكفّل به app.js
  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".more");
    if (!btn) return;
    var before = btn.getAttribute("aria-expanded");
    setTimeout(function () {
      if (btn.getAttribute("aria-expanded") !== before) return;
      var open = before !== "true";
      var bio = btn.parentElement.querySelector(".bio");
      if (!bio) return;
      bio.style.display = open ? "block" : "none";
      bio.style.maxHeight = open ? "none" : "";
      bio.style.overflow = open ? "visible" : "";
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "إخفاء" : "اقرأ المزيد";
    }, 0);
  });
})();
