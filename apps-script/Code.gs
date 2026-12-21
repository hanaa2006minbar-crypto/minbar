// سيرفر منبر المجاني: Google Apps Script + Google Sheets
var SITE = 'https://USERNAME.github.io/REPO/'; // بدّلها برابط موقعك (تنتهي بـ /)
var JOIN = ['j-name','j-email','j-phone','j-birth','j-addr','j-level','j-role','j-major','j-inst','j-why','rate','secs'];
var SUBS = ['email','name','secs','days','onOpen','status','token','sent'];
var IDS = ['dz','intl','sci','uni','pro','work'];

// شغّلها مرة واحدة من المحرر
function setup() {
  var ss = SpreadsheetApp.getActive();
  PropertiesService.getScriptProperties().setProperty('SHEET', ss.getId());
  [['join', ['at'].concat(JOIN)], ['subs', SUBS]].forEach(function (t) {
    if (!ss.getSheetByName(t[0])) ss.insertSheet(t[0]).appendRow(t[1]);
  });
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('remind').timeBased().everyDays(1).atHour(9).create();
}

function doPost(e) {
  var lock = LockService.getScriptLock(), p = e.parameter || {};
  try {
    lock.waitLock(20000);
    if (p.action) return act_(p.action, p.token);
    var d = JSON.parse(e.postData.contents);
    if (!allow_('requests', 200)) throw new Error('daily cap');
    if (d.type === 'join') join_(d);
    else if (d.type === 'subscribe') subscribe_(d);
    else throw new Error('unknown type');
    return json_({ ok: true });
  } catch (err) {
    console.error(err);
    return json_({ ok: false });
  } finally {
    lock.releaseLock();
  }
}

// رابط الإيميل يعرض زرًا فقط، حتى لا يؤكد فاحص البريد الاشتراك وحده
function doGet(e) {
  var a = e.parameter.action, t = String(e.parameter.token || '').replace(/[^\w-]/g, '');
  if (a !== 'confirm' && a !== 'unsub') return page_('<p>منبر</p>');
  return page_('<form method="post" target="_top" action="' + ScriptApp.getService().getUrl() + '">' +
    '<input type="hidden" name="action" value="' + a + '"><input type="hidden" name="token" value="' + t + '">' +
    '<button style="font-size:20px;padding:12px 24px">' + (a === 'confirm' ? 'تأكيد الاشتراك' : 'إلغاء الاشتراك') + '</button></form>');
}

function join_(d) {
  var email = email_(d['j-email']);
  if (!d.ok || !text_(d['j-name']) || !/^0[5-7]\d{8}$/.test(d['j-phone']) || text_(d['j-why']).length < 20) throw new Error('invalid');
  sheet_('join').appendRow([new Date()].concat(JOIN.map(function (k) {
    return cell_(k === 'j-email' ? email : k === 'secs' ? secs_(d.secs) : d[k]);
  })));
  // الطلب محفوظ حتى لو فشل الإيميل
  try {
    MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'منبر: طلب انضمام جديد',
      text_(d['j-name']) + '\n' + email + '\n\n' + SpreadsheetApp.openById(prop_('SHEET')).getUrl());
  } catch (err) { console.error(err); }
}

function subscribe_(d) {
  var email = email_(d.email), cache = CacheService.getScriptCache(), key = 'c:' + email;
  if (cache.get(key)) return; // رسالة تأكيد أُرسلت قبل قليل
  if (!allow_('confirmations', 40)) throw new Error('daily cap');
  var token = Utilities.getUuid();
  var link = ScriptApp.getService().getUrl() + '?action=confirm&token=' + token;
  MailApp.sendEmail(email, 'منبر: أكّد اشتراكك في التنبيهات',
    'لتفعيل تنبيهات الفعاليات افتح الرابط:\n' + link + '\n\nإذا لم تطلب هذا، تجاهل الرسالة.');
  sheet_('subs').appendRow([cell_(email), cell_(d.name), secs_(d.secs),
    [3, 7, 14].indexOf(+d.days) < 0 ? 7 : +d.days, !!d.onOpen, 'pending', token, '']);
  cache.put(key, '1', 21600);
}

function act_(action, token) {
  var sh = sheet_('subs'), rows = sh.getDataRange().getValues(), email = null, i;
  for (i = 1; i < rows.length; i++) if (rows[i][6] === token) email = rows[i][0];
  if (!email || (action !== 'confirm' && action !== 'unsub')) return page_('<p>الرابط غير صالح.</p>');
  // التأكيد يلغي التفضيلات القديمة، والإلغاء يمسح كل شيء
  for (i = rows.length - 1; i >= 1; i--) {
    if (rows[i][0] !== email) continue;
    if (action === 'confirm' && rows[i][6] === token) sh.getRange(i + 1, 6).setValue('on');
    else sh.deleteRow(i + 1);
  }
  return page_('<p>' + (action === 'confirm' ? 'تم تأكيد اشتراكك.' : 'تم إلغاء اشتراكك.') + '</p>');
}

function remind() {
  var events = JSON.parse(UrlFetchApp.fetch(SITE + 'data/events.json').getContentText());
  var today = today_(), sh = sheet_('subs'), rows = sh.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (MailApp.getRemainingDailyQuota() <= 20) break; // نترك رصيدًا للطلبات والتأكيدات
    var r = rows[i];
    if (r[5] !== 'on') continue;
    var secs = String(r[2]).split(','), sent = String(r[7]).split(',').filter(String), lines = [];
    events.forEach(function (ev) {
      if (secs.indexOf(ev.scope) < 0 && secs.indexOf(ev.cat) < 0) return;
      var left = days_(today, ev.deadline), key = 'd' + ev.id + '@' + ev.deadline, msg = '';
      if (left >= 0 && left <= r[3]) msg = 'آخر أجل ' + ev.deadline;
      else if (r[4] === true && ev.opens && left >= 0 && days_(ev.opens, today) >= 0 && days_(ev.opens, today) <= 3) {
        key = 'o' + ev.id + '@' + ev.opens;
        msg = 'فُتح التسجيل';
      }
      if (!msg || sent.indexOf(key) >= 0) return;
      sent.push(key);
      lines.push('• ' + ev.t + ' — ' + msg + (ev.link ? '\n  ' + ev.link : ''));
    });
    if (!lines.length) continue;
    MailApp.sendEmail(r[0], 'منبر: تذكير بالفعاليات', lines.join('\n\n') + '\n\n' + SITE +
      '\n\nلإلغاء الاشتراك:\n' + ScriptApp.getService().getUrl() + '?action=unsub&token=' + r[6]);
    sh.getRange(i + 1, 8).setValue(sent.join(','));
  }
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function sheet_(n) { return SpreadsheetApp.openById(prop_('SHEET')).getSheetByName(n); }
function today_() { return Utilities.formatDate(new Date(), 'Africa/Algiers', 'yyyy-MM-dd'); }
function days_(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); }
function text_(v) { return String(v || '').trim().slice(0, 1000); }
// الفاصلة العليا تمنع حقن المعادلات وتحفظ الصفر في رقم الهاتف
function cell_(v) { return "'" + text_(v); }
function secs_(v) { return (Array.isArray(v) ? v : []).filter(function (s) { return IDS.indexOf(s) >= 0; }).join(','); }
function email_(v) {
  var s = text_(v).toLowerCase();
  if (!/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(s)) throw new Error('bad email');
  return s;
}
function allow_(name, max) {
  var day = today_(), v = String(prop_(name) || '').split(':'), n = v[0] === day ? +v[1] : 0;
  if (n >= max) return false;
  PropertiesService.getScriptProperties().setProperty(name, day + ':' + (n + 1));
  return true;
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function page_(body) {
  return HtmlService.createHtmlOutput('<div dir="rtl" style="font-family:sans-serif;text-align:center;padding:40px">' + body + '</div>')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
