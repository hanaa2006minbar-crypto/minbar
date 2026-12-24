(function(){
  var $=function(s,r){return (r||document).querySelector(s)};
  var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var store={
    get:function(k,f){try{var v=localStorage.getItem(k);return v?JSON.parse(v):f}catch(e){return f}},
    set:function(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
  };
  var MONTHS=['جانفي','فيفري','مارس','أفريل','ماي','جوان','جويلية','أوت','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var DAY=86400000;
  var today=new Date();today.setHours(0,0,0,0);
  function diff(a){return Math.round((a-today)/DAY)}
  function fmt(d,y){return d.getDate()+' '+MONTHS[d.getMonth()]+(y?' '+d.getFullYear():'')}
  function ic(n){return '<svg class="i"><use href="#i-'+n+'"/></svg>'}

  /* رابط سيرفر Apps Script (ينتهي بـ /exec). فارغ = الحفظ على الجهاز فقط. */
  var API_URL='https://script.google.com/macros/s/AKfycbxGg26QZu8SK0NtrmnVoBrjP81uyL-eWWu6ohNqa9Repiac6MfFTJFO-4Z8N-HQaISH9w/exec';
  /* Supabase: المفتاح العام فقط (sb_publishable)، والحماية في قواعد RLS داخل القاعدة. لوحة الإدارة تقرأ هذا الإعداد. */
  var SB={url:'https://hgeiicvjonwcdbrweock.supabase.co',key:'sb_publishable_DT72ryq5GXpeRNgFyOebMQ_FvvHe5Js'};
  window.MINBAR_SB=SB;
  function sbOk(r){if(!r.ok)throw new Error('supabase '+r.status);return r}
  function sbEvents(){
    return fetch(SB.url+'/rest/v1/events?select=id,data&order=id',{headers:{apikey:SB.key},cache:'no-store'}).then(sbOk)
      .then(function(r){return r.json()}).then(function(rows){return rows.map(function(x){return Object.assign({},x.data,{id:x.id})})});
  }
  function sbJoin(d){
    return fetch(SB.url+'/rest/v1/join_requests',{method:'POST',headers:{apikey:SB.key,'Content-Type':'application/json',Prefer:'return=minimal'},
      body:JSON.stringify({name:d['j-name'],email:d['j-email'],phone:d['j-phone'],message:d['j-why'],consent:!!d.ok,
        details:{birth:d['j-birth'],addr:d['j-addr'],level:d['j-level'],role:d['j-role'],major:d['j-major'],inst:d['j-inst'],rate:d.rate,secs:d.secs||[]}})}).then(sbOk);
  }
  /* ينجح إذا وصل الطلب إلى أي من الوجهتين: القاعدة (لوحة الإدارة) أو Apps Script (الإيميل والجدول) */
  function either(a,b){return new Promise(function(ok,no){var n=0,fail=function(){if(++n===2)no()};a.then(ok,fail);b.then(ok,fail)})}
  /* text/plain يتفادى طلب CORS المسبق الذي لا يقبله Apps Script */
  function send(data){
    return fetch(API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(data)})
      .then(function(r){return r.json()}).then(function(j){if(!j.ok)throw new Error('rejected')});
  }
  function result(head,title,text){
    setModal(head+'<div class="ok"><div class="big">'+ic(title==='تعذّر الإرسال'?'x':'check')+'</div><b>'+title+'</b><p>'+text+'</p></div>'+
      '<div class="df"><button class="btn" data-close="1">إغلاق</button></div>');
  }
  var SECTIONS=[
    {id:'dz',name:'ملتقيات ومؤتمرات في الجزائر',short:'الجزائر',icon:'pin',test:function(e){return e.scope==='dz'}},
    {id:'intl',name:'المؤتمرات الدولية',short:'دولي',icon:'globe',test:function(e){return e.scope==='intl'}},
    {id:'sci',name:'الملتقيات العلمية والطبية',short:'علمي وطبي',icon:'flask',test:function(e){return e.cat==='sci'}},
    {id:'uni',name:'الملتقيات الجامعية والأكاديمية',short:'جامعي وأكاديمي',icon:'cap',test:function(e){return e.cat==='uni'}},
    {id:'pro',name:'المؤتمرات المهنية وريادة الأعمال',short:'مهني وريادة أعمال',icon:'case',test:function(e){return e.cat==='pro'}},
    {id:'work',name:'ورشات العمل والتدريب',short:'ورشات وتدريب',icon:'users',test:function(e){return e.cat==='work'}}
  ];
  var CATS={sci:'علمي وطبي',uni:'جامعي وأكاديمي',pro:'مهني وريادة أعمال',work:'ورشة وتدريب'};
  var CAT_ICON={sci:'flask',uni:'cap',pro:'case',work:'users'};


  /* الفعاليات تأتي من قاعدة Supabase. data/events.json (المحقون وقت البناء) احتياط إذا كانت القاعدة فارغة أو غير متاحة. */
  var BUILT=Array.isArray(window.MINBAR_EVENTS)?window.MINBAR_EVENTS:[];
  /* تاريخ مطلق بصيغة YYYY-MM-DD (يُقرأ بالتوقيت المحلي). */
  function pd(v){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v||''));return m?new Date(+m[1],+m[2]-1,+m[3]):null}
  var TEXT_KEYS=['t','org','city','country','mode','lang','d'];
  function prep(r){
    var e=Object.assign({},r);
    e.id=+r.id;
    TEXT_KEYS.forEach(function(k){e[k]=esc(e[k])});
    if(!r.country)e.country='';
    /* تواريخ مطلقة: opens / deadline / start / end */
    e.opens=pd(r.opens)||pd(r.deadline);e.deadline=pd(r.deadline);e.start=pd(r.start);e.end=pd(r.end)||e.start;
    e.n=Math.round((e.end-e.start)/DAY)+1;
    e.st=e.end<today?'past':(e.opens>today?'soon':(diff(e.deadline)<0?'closed':(diff(e.deadline)<=7?'closing':'open')));
    return e;
  }
  var EVENTS=[],UP=[],PAST=[],loading=true;
  function setEvents(raw){
    EVENTS=raw.filter(function(r){return r&&pd(r.deadline)&&pd(r.start)&&CATS.hasOwnProperty(r.cat)}).map(prep);
    UP=EVENTS.filter(function(e){return e.st!=='past'});
    PAST=EVENTS.filter(function(e){return e.st==='past'}).sort(function(a,b){return b.start-a.start});
  }
  var cached=store.get('minbar.cache',null);
  setEvents(Array.isArray(cached)&&cached.length?cached:BUILT);
  var ST_LABEL={open:'التسجيل مفتوح',closing:'آخر أجل قريب',soon:'يفتح قريبًا',closed:'انتهى التسجيل',past:'انتهت الفعالية'};
  function byId(id){return EVENTS.filter(function(e){return e.id===id})[0]}

  function daysShort(n){if(n<=0)return 'اليوم';if(n===1)return 'غدًا';if(n===2)return 'يومان';if(n<=10)return n+' أيام';return n+' يومًا'}
  function leftText(n){if(n<0)return 'انتهى';if(n===0)return 'ينتهي اليوم';if(n===1)return 'ينتهي غدًا';if(n===2)return 'باقي يومان';if(n<=10)return 'باقي '+n+' أيام';return 'باقي '+n+' يومًا'}
  function range(e,y){
    if(e.n===1)return fmt(e.start,y);
    if(e.start.getMonth()===e.end.getMonth())return e.start.getDate()+'–'+e.end.getDate()+' '+MONTHS[e.end.getMonth()]+(y?' '+e.end.getFullYear():'');
    return fmt(e.start)+' – '+fmt(e.end,y);
  }
  function place(e){return e.country?e.city+'، '+e.country:e.city}
  function regLine(e){
    if(e.st==='past')return 'انتهت الفعالية';
    if(e.st==='soon')return 'يفتح التسجيل في '+fmt(e.opens);
    if(e.st==='closed')return 'انتهى التسجيل';
    return 'آخر أجل '+fmt(e.deadline)+' · '+leftText(diff(e.deadline));
  }

  var state={q:'',st:'all',sec:null,sort:'deadline'};
  var saved=store.get('minbar.alerts',[]);if(!Array.isArray(saved))saved=[];
  var prefs=Object.assign({name:'',email:'',role:'',secs:SECTIONS.map(function(s){return s.id}),days:'7',onOpen:true},store.get('minbar.prefs',{})||{});if(!Array.isArray(prefs.secs))prefs.secs=SECTIONS.map(function(s){return s.id});

  var DECO='<svg class="deco" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1"><circle cx="230" cy="40" r="120"/><ellipse cx="230" cy="40" rx="120" ry="45"/><ellipse cx="230" cy="40" rx="45" ry="120"/><circle cx="230" cy="40" r="70"/><path d="M-10 170C80 120 160 150 320 90" stroke="#F3DD9A" stroke-opacity=".7" stroke-width="2"/></svg>';

  function card(e,past){
    var on=saved.indexOf(e.id)!==-1;
    var stc=e.st;
    var im=(/^events-img\/[\w.-]+\.(?:jpe?g|png|webp)$/.test(e.img||'')||/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(e.img||''))?e.img:'';
    return '<article class="glass card'+(past?' past':'')+'" id="ev-'+e.id+'">'+
      '<div class="poster p-'+e.cat+(im?' hasimg':'')+'">'+(im?'<img class="pimg" src="'+im+'" alt="" loading="lazy">':'')+DECO+
        '<div class="ptop"><span class="st '+stc+'">'+ST_LABEL[stc]+'</span>'+(e.scope==='intl'?'<span class="itag">'+ic('globe')+'دولي</span>':'')+'</div>'+
        '<div class="pbig">'+ic(CAT_ICON[e.cat])+'</div>'+
        '<div class="pl">'+place(e)+'<small>'+CATS[e.cat]+' · '+e.mode+'</small></div>'+
      '</div>'+
      '<div class="cb">'+
        '<div class="crow"><span class="cdate">'+ic('cal')+'<b>'+range(e,true)+'</b></span>'+
        (past?'':'<button class="mini" data-bell="'+e.id+'" aria-pressed="'+on+'" aria-label="تفعيل التنبيه لهذه الفعالية">'+ic('bell')+'</button>')+'</div>'+
        '<h3>'+e.t+'</h3><p class="cdesc">'+e.d+'</p>'+
        '<div class="dline '+stc+'">'+ic('clock')+'<span>'+regLine(e)+'</span></div>'+
        '<div class="cfoot"><button data-more="'+e.id+'">تفاصيل الفعالية ←</button><span>بإشراف: '+e.org+'</span></div>'+
      '</div></article>';
  }

  function norm(x){return String(x||'').toLowerCase().replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')}
  function match(e){
    var s=state.sec&&SECTIONS.filter(function(x){return x.id===state.sec})[0];
    if(s&&!s.test(e))return false;
    if(state.st==='open'&&(e.st==='soon'||e.st==='closed'))return false;
    if(state.st==='closing'&&e.st!=='closing')return false;
    if(state.st==='soon'&&e.st!=='soon')return false;
    if(state.q){
      var h=norm([e.t,e.org,e.city,e.country,e.mode,CATS[e.cat],e.scope==='intl'?'دولي':'الجزائر'].join(' '));
      if(h.indexOf(norm(state.q))===-1)return false;
    }
    return true;
  }
  /* القائمة الجانبية: الأقسام وعدّاداتها */
  function renderSide(){
    var box=$('#sdSecs');if(!box)return;
    if(!box.firstChild)box.innerHTML=SECTIONS.map(function(s){
      return '<button type="button" class="sd-sec" data-sec="'+s.id+'" data-jump="1"><i></i><span>'+s.short+'</span><em></em></button>';
    }).join('');
    SECTIONS.forEach(function(s){
      var b=box.querySelector('[data-sec="'+s.id+'"]');
      b.setAttribute('aria-pressed',String(state.sec===s.id));
      b.querySelector('em').textContent=UP.filter(s.test).length;
    });
    var n=$('#sdUp');n.textContent=UP.length;n.hidden=!UP.length;
  }
  function renderTabs(){
    var all='<button class="tab" data-sec="" aria-pressed="'+(!state.sec)+'">'+ic('spark')+'الكل<em>'+UP.length+'</em></button>';
    $('#tabs').innerHTML=all+SECTIONS.map(function(s){
      return '<button class="tab" data-sec="'+s.id+'" aria-pressed="'+(state.sec===s.id)+'">'+ic(s.icon)+s.short+'<em>'+UP.filter(s.test).length+'</em></button>';
    }).join('');
  }
  function renderStrip(){
    var list=UP.filter(function(e){return e.st==='open'||e.st==='closing'}).sort(function(a,b){return a.deadline-b.deadline}).slice(0,3);
    $('#strip').innerHTML=list.length?'<span>أقرب آجال التسجيل:</span>'+list.map(function(e){
      return '<button class="dlp" data-focus="'+e.id+'"><span class="t">'+e.t+'</span><span class="n">'+daysShort(diff(e.deadline))+'</span></button>';
    }).join(''):'';
  }
  var NONE_UP='<div class="glass empty empty-none"><span class="e-ic">'+ic('cal')+'</span><h3>لم يتم نشر أي فعالية حتى الآن</h3><p>نعمل على إضافة الملتقيات والمؤتمرات وورشات العمل. فعّل التنبيهات لنعلمك فور نشر أول فعالية.</p><button class="btn sm" data-prefs="1">'+ic('bell')+'<span>فعّل التنبيهات</span></button></div>';
  var LOADING='<div class="glass empty"><p>جارٍ تحميل الفعاليات...</p></div>';
  function showBars(on){['#tabs','#upcoming .bar','#strip','#upcoming .meta'].forEach(function(q){var n=$(q);if(n)n.hidden=!on})}
  function renderUp(){
    renderSide();
    if(!EVENTS.length){
      showBars(false);
      $('#upGrid').innerHTML=loading?LOADING:NONE_UP;syncAlerts();return;
    }
    showBars(true);
    var list=UP.filter(match).sort(function(a,b){return state.sort==='start'?a.start-b.start:a.deadline-b.deadline});
    $('#evCount').textContent=list.length?list.length+' فعالية':'لا توجد نتائج';
    $('#upGrid').innerHTML=list.length?list.map(function(e){return card(e,false)}).join(''):
      '<div class="glass empty"><p>لا توجد فعاليات مطابقة. جرّب كلمات أقل أو أزل بعض التصفيات.</p><button class="btn sm" data-reset="1">إعادة ضبط التصفية</button></div>';
    $('#resetBtn').hidden=!(state.q||state.sec||state.st!=='all');
    $$('#statusChips .chip').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.st===state.st))});
    renderTabs();syncAlerts();
  }
  function renderArchive(){$('#arGrid').innerHTML=PAST.length?PAST.map(function(e){return card(e,true)}).join(''):'<div class="glass empty empty-none"><span class="e-ic">'+ic('cal')+'</span><h3>لم تحضر أي فعالية بعد</h3><p>ستظهر هنا الفعاليات التي تحضرها بعد نشرها على المنصة.</p></div>'}
  function renderFoot(){
    $('#footLinks').insertAdjacentHTML('beforeend',SECTIONS.map(function(s){return '<button data-sec="'+s.id+'" data-jump="1">'+s.name+'</button>'}).join(''));
  }

  function syncAlerts(){
    $$('[data-bell]').forEach(function(b){b.setAttribute('aria-pressed',String(saved.indexOf(+b.dataset.bell)!==-1))});
    var n=saved.filter(byId).length;
    ['#bellCount','#sdBellCount'].forEach(function(q){var c=$(q);if(c){c.textContent=n;c.hidden=!n}});
  }
  function toggleBell(id,quiet){
    var i=saved.indexOf(id);
    if(i===-1){saved.push(id);if(!quiet)toast('أضفنا الفعالية إلى تنبيهاتك على هذا الجهاز')}
    else{saved.splice(i,1);if(!quiet)toast('أزلنا التنبيه')}
    store.set('minbar.alerts',saved);syncAlerts();
  }
  var tt;
  function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('on')},2400)}
  function go(id){var el=document.getElementById(id);if(el)el.scrollIntoView({block:'start'})}

  // modal
  var lastFocus=null;
  function openModal(html){
    lastFocus=document.activeElement;
    $('#dlg').innerHTML=html;$('#modal').hidden=false;document.documentElement.style.overflow='hidden';
    var f=$('#dlg input,#dlg select,#dlg button.btn');if(f)f.focus();
  }
  function setModal(html){$('#dlg').innerHTML=html;var f=$('#dlg input,#dlg select,#dlg button.btn');if(f)f.focus()}
  function closeModal(){$('#modal').hidden=true;document.documentElement.style.overflow='';$('#dlg').innerHTML='';if(lastFocus&&lastFocus.focus)lastFocus.focus()}
  $('#modal').addEventListener('click',function(e){if(e.target===$('#modal'))closeModal()});
  document.addEventListener('keydown',function(e){
    if($('#modal').hidden)return;
    if(e.key==='Escape'){closeModal();return}
    if(e.key==='Tab'){
      var f=$$('#dlg button,#dlg input,#dlg select').filter(function(x){return !x.disabled&&x.offsetParent!==null});
      if(!f.length)return;var a=f[0],z=f[f.length-1];
      if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}
      else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}
    }
  });

  // details modal
  function detailsModal(id){
    var e=byId(id),on=saved.indexOf(id)!==-1;
    openModal('<div class="dh p-'+e.cat+'">'+
      '<button class="x" data-close="1" aria-label="إغلاق">'+ic('x')+'</button>'+
      '<span class="pill">'+(e.scope==='intl'?'مؤتمر دولي':'فعالية في الجزائر')+' · '+CATS[e.cat]+'</span>'+
      '<h2 id="dlgT">'+e.t+'</h2></div>'+
      '<div class="db"><p style="color:var(--muted);margin-bottom:18px">'+e.d+'</p><div class="det">'+
      '<div><span>تاريخ الانعقاد</span><b>'+range(e,true)+'</b></div>'+
      '<div><span>المكان</span><b>'+place(e)+'</b></div>'+
      '<div><span>نمط الحضور</span><b>'+e.mode+'</b></div>'+
      '<div><span>لغة الفعالية</span><b>'+e.lang+'</b></div>'+
      '<div><span>فتح التسجيل</span><b>'+fmt(e.opens,true)+'</b></div>'+
      '<div><span>آخر أجل للتسجيل</span><b>'+fmt(e.deadline,true)+'</b></div>'+
      '<div class="full" style="grid-column:1/-1"><span>الجهة المنظمة</span><b>'+e.org+'</b></div></div>'+
      (/^https?:\/\//i.test(e.link||'')?'<p class="note"><a class="btn sm" href="'+esc(e.link)+'" target="_blank" rel="noopener noreferrer">رابط التسجيل الرسمي ←</a></p>':'<p class="note">سيظهر هنا رابط التسجيل الرسمي والمحاور وشروط المشاركة كما يرسلها المنظّم.</p>')+'</div>'+
      '<div class="df"><button class="lnk" data-close="1">إغلاق</button>'+
      (e.st==='past'?'':'<button class="btn" data-bell-m="'+e.id+'">'+ic('bell')+'<span>'+(on?'التنبيه مفعّل':'فعّل التنبيه')+'</span></button>')+'</div>');
  }

  // alerts list modal
  function mineModal(){
    var items=saved.map(byId).filter(Boolean).sort(function(a,b){return a.deadline-b.deadline});
    openModal('<div class="dh"><button class="x" data-close="1" aria-label="إغلاق">'+ic('x')+'</button><span class="pill">'+ic('bell')+'تنبيهاتي</span><h2 id="dlgT">الفعاليات التي تتابعها</h2></div>'+
      '<div class="db"><div class="my">'+(items.length?items.map(function(e){
        return '<div class="my-i"><div><b>'+e.t+'</b><span>'+regLine(e)+'</span></div><button data-unbell="'+e.id+'" aria-label="إزالة التنبيه">'+ic('x')+'</button></div>';
      }).join(''):'<p style="text-align:center;color:var(--muted);padding:18px 0">لم تفعّل أي تنبيه بعد. اضغط على الجرس في أي فعالية لتظهر هنا.</p>')+'</div></div>'+
      '<div class="df"><button class="lnk" data-close="1">إغلاق</button><button class="btn" data-prefs="1">تفضيلات التذكير</button></div>');
  }

  // preferences modal (3 steps)
  var step=1;
  function stepper(){
    var n=['البيانات','الاهتمامات','التذكير'];
    return '<div class="steps">'+n.map(function(t,i){var k=i+1;return '<div class="stp '+(step===k?'on':'')+(step>k?' done':'')+'"><i>'+(step>k?'✓':k)+'</i><span>'+t+'</span></div>'}).join('')+'</div>';
  }
  function prefsHead(){return '<div class="dh"><button class="x" data-close="1" aria-label="إغلاق">'+ic('x')+'</button><span class="pill">'+ic('bell')+'تفعيل تنبيهات الفعاليات</span><h2 id="dlgT">اختر ما يهمّك ونذكّرك قبل آخر أجل</h2></div>'}
  function prefsStep(){
    var body='';
    if(step===1){
      body='<div class="fg">'+
        '<div class="f"><label for="pf-name">'+ic('user')+'الاسم</label><input id="pf-name" type="text" placeholder="مثال: أمين بن علي" value="'+esc(prefs.name)+'" autocomplete="name"></div>'+
        '<div class="f"><label for="pf-role">'+ic('book')+'الصفة</label><select id="pf-role">'+['','طالب','باحث','أستاذ جامعي','مهندس','طبيب أو صيدلي','أخرى'].map(function(r){return '<option value="'+esc(r)+'"'+(prefs.role===r?' selected':'')+'>'+(r||'اختر صفتك')+'</option>'}).join('')+'</select></div>'+
        '<div class="f full"><label for="pf-email">'+ic('mail')+'البريد الإلكتروني <i>*</i></label><input id="pf-email" type="email" required placeholder="name@example.com" value="'+esc(prefs.email)+'" autocomplete="email"></div></div>';
    }else if(step===2){
      body='<div class="f"><span class="lb">الأقسام التي أتابعها</span></div><div class="opts">'+SECTIONS.map(function(s){
        return '<label class="opt"><input type="checkbox" name="sec" value="'+s.id+'"'+(prefs.secs.indexOf(s.id)!==-1?' checked':'')+'>'+ic(s.icon)+s.name+'</label>';
      }).join('')+'</div>';
    }else{
      body='<div class="f"><span class="lb">أذكّرني قبل آخر أجل بـ</span></div><div class="opts">'+['14','7','3'].map(function(d){
        return '<label class="opt"><input type="radio" name="days" value="'+d+'"'+(String(prefs.days)===d?' checked':'')+'>'+(d==='3'?'3 أيام':d==='7'?'7 أيام':'14 يومًا')+'</label>';
      }).join('')+'</div><div class="opts" style="margin-top:12px"><label class="opt"><input type="checkbox" id="pf-open"'+(prefs.onOpen?' checked':'')+'>أخبرني أيضًا عند فتح التسجيل</label></div>';
    }
    setModal(prefsHead()+stepper()+'<div class="db">'+body+'</div><div class="df">'+
      (step>1?'<button class="lnk" data-prev="1">السابق</button>':'<button class="lnk" data-close="1">إلغاء</button>')+
      '<button class="btn" data-next="1">'+(step===3?'حفظ التفضيلات':'التالي ←')+'</button></div>');
  }
  function readStep(){
    if(step===1){
      var em=$('#pf-email');
      if(!em.checkValidity()||!em.value.trim()){em.reportValidity();return false}
      prefs.name=$('#pf-name').value.trim();prefs.role=$('#pf-role').value;prefs.email=em.value.trim();
    }else if(step===2){
      prefs.secs=$$('#dlg input[name=sec]:checked').map(function(c){return c.value});
    }else{
      var r=$('#dlg input[name=days]:checked');prefs.days=r?r.value:'7';prefs.onOpen=$('#pf-open').checked;
    }
    return true;
  }
  function openPrefs(){step=1;openModal('');prefsStep()}
  function prefsDone(){
    store.set('minbar.prefs',prefs);
    if(API_URL){
      var h='<div class="dh"><button class="x" data-close="1" aria-label="إغلاق">'+ic('x')+'</button><h2 id="dlgT">تفعيل تنبيهات الفعاليات</h2></div>';
      setModal(h+'<div class="ok"><p>جارٍ الإرسال...</p></div>');
      send(Object.assign({type:'subscribe'},prefs)).then(
        function(){result(h,'تحقق من بريدك','أرسلنا رابط تأكيد. افتحه لتفعيل التنبيهات، وتفقّد البريد المزعج.')},
        function(){result(h,'تعذّر الإرسال','تحقق من الاتصال وأعد المحاولة لاحقًا.')});
      return;
    }
    setModal('<div class="dh"><button class="x" data-close="1" aria-label="إغلاق">'+ic('x')+'</button><span class="pill">'+ic('bell')+'تفعيل تنبيهات الفعاليات</span><h2 id="dlgT">تم حفظ تفضيلاتك</h2></div>'+
      '<div class="ok"><div class="big">'+ic('check')+'</div><b>شكرًا'+(prefs.name?' '+esc(prefs.name):'')+'</b><p>حفظنا اهتماماتك ومدة التذكير على هذا الجهاز. إرسال التذكيرات إلى البريد غير مفعّل بعد.</p></div>'+
      '<div class="df"><button class="btn" data-close="1">إغلاق</button></div>');
  }

  // join communities modal (3 steps)
  var JSTEPS=['المعلومات الشخصية','الدراسة والتخصص','الدافع والتقييم'];
  var jstep=1;
  var jd=store.get('minbar.joinDraft',{})||{};
  function esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
  function jhead(t){return '<div class="dh jh"><button class="x" data-close="1" aria-label="إغلاق">'+ic('x')+'</button><span class="pill">'+ic('users')+'استمارة طلب الانضمام إلى المجتمعات</span><h2 id="dlgT">'+t+'</h2></div>'}
  function jsteps(){
    return '<div class="steps">'+JSTEPS.map(function(t,i){var k=i+1;return '<div class="stp '+(jstep===k?'on':'')+(jstep>k?' done':'')+'"><i>'+(jstep>k?'✓':k)+'</i><span>'+t+'</span></div>'}).join('')+'</div>';
  }
  function jf(id,icon,label,type,ph,full,req,extra){
    return '<div class="f'+(full?' full':'')+'"><label for="'+id+'">'+ic(icon)+label+(req?' <i>*</i>':'')+'</label>'+
      '<input id="'+id+'" data-k="'+id+'" type="'+type+'" maxlength="'+(id==='j-name'?120:id==='j-email'?160:200)+'"'+(req?' required':'')+' placeholder="'+ph+'" value="'+esc(jd[id])+'"'+(extra||'')+'></div>';
  }
  function jopts(id,list,ph){
    return '<select id="'+id+'" data-k="'+id+'" required>'+['' ].concat(list).map(function(r){return '<option value="'+esc(r)+'"'+(jd[id]===r?' selected':'')+'>'+(r||ph)+'</option>'}).join('')+'</select>';
  }
  function joinStep(){
    var body='';
    if(jstep===1){
      body='<div class="fg">'+
        jf('j-name','user','الاسم واللقب بالكامل','text','مثال: محمد بن عمر',false,true,' autocomplete="name"')+
        jf('j-email','mail','البريد الإلكتروني','email','example@gmail.com',false,true,' autocomplete="email"')+
        jf('j-phone','phone','رقم الهاتف (الجزائر)','tel','0XXXXXXXXX',false,true,' inputmode="tel" pattern="0[5-7][0-9]{8}" title="رقم جزائري من 10 أرقام يبدأ بـ 05 أو 06 أو 07" autocomplete="tel"')+
        jf('j-birth','cal','تاريخ ومكان الميلاد','text','مثال: 15 جوان 2002 بالجزائر العاصمة',false,true)+
        jf('j-addr','pin','عنوان الإقامة الكامل','text','البلدية، الولاية',true,true,' autocomplete="street-address"')+
      '</div>';
    }else if(jstep===2){
      body='<div class="fg">'+
        '<div class="f"><label for="j-level">'+ic('cap')+'المستوى الدراسي <i>*</i></label>'+jopts('j-level',['ثانوي','ليسانس','ماستر','مهندس دولة','ماجستير','دكتوراه','ما بعد الدكتوراه'],'اختر مستواك')+'</div>'+
        '<div class="f"><label for="j-role">'+ic('case')+'الصفة الحالية <i>*</i></label>'+jopts('j-role',['طالب','باحث','أستاذ جامعي','مهندس','طبيب أو صيدلي','موظف','أخرى'],'اختر صفتك')+'</div>'+
        jf('j-major','book','التخصص','text','مثال: علوم الإعلام الآلي',false,true)+
        jf('j-inst','cap','الجامعة أو المؤسسة','text','مثال: جامعة قسنطينة 2',false,true)+
      '</div>';
    }else{
      var chosen=jd.secs||[];
      body='<div class="f"><span class="lb">المجتمعات التي تهمّك</span></div><div class="opts">'+SECTIONS.map(function(s){
        return '<label class="opt"><input type="checkbox" name="jsec" value="'+s.id+'"'+(chosen.indexOf(s.id)!==-1?' checked':'')+'>'+ic(s.icon)+s.name+'</label>';
      }).join('')+'</div>'+
      '<div class="f" style="margin-top:16px"><label for="j-why">'+ic('spark')+'لماذا تريد الانضمام؟ <i>*</i></label><textarea id="j-why" data-k="j-why" required minlength="20" maxlength="1000" placeholder="اكتب بإيجاز دافعك وما تأمل أن تضيفه أو تستفيده من المجتمع">'+esc(jd['j-why'])+'</textarea></div>'+
      '<div class="f" style="margin-top:16px"><span class="lb">قيّم خبرتك في المجال</span></div><div class="rate">'+['مبتدئ','متوسط','متقدم'].map(function(r){
        return '<label class="opt"><input type="radio" name="jrate" value="'+r+'"'+((jd.rate||'متوسط')===r?' checked':'')+'>'+r+'</label>';
      }).join('')+'</div>'+
      '<div class="opts agree"><label class="opt"><input type="checkbox" id="j-ok" required'+(jd.ok?' checked':'')+'>أوافق على التواصل معي بخصوص طلب العضوية</label></div>';
    }
    setModal(jhead('طلب الانضمام إلى مجتمعات منبر')+jsteps()+'<div class="db">'+body+'</div><div class="df">'+
      (jstep>1?'<button class="lnk" data-jp="1">السابق</button>':'<button class="lnk" data-close="1">إلغاء</button>')+
      '<button class="btn" data-jn="1">'+(jstep===3?'إرسال الطلب':'التالي ←')+'</button></div>');
  }
  function joinRead(){
    $$('#dlg [data-k]').forEach(function(el){jd[el.dataset.k]=el.value.trim()});
    if(jstep===3){
      jd.secs=$$('#dlg input[name=jsec]:checked').map(function(c){return c.value});
      var r=$('#dlg input[name=jrate]:checked');jd.rate=r?r.value:'متوسط';
      jd.ok=$('#j-ok').checked;
    }
  }
  function joinValid(){
    var bad=null;
    $$('#dlg [required]').forEach(function(el){
      if(bad)return;
      var blank=(el.type==='checkbox')?false:!el.value.trim();
      if(blank){el.setCustomValidity('هذا الحقل مطلوب');bad=el}
      else if(el.minLength>0&&el.value.trim().length<el.minLength){el.setCustomValidity('اكتب '+el.minLength+' حرفًا على الأقل');bad=el}
      else if(!el.checkValidity())bad=el;
    });
    if(bad){bad.reportValidity();return false}
    return true;
  }
  function openJoin(){jstep=1;openModal('');joinStep()}
  function joinDone(){
    var h=jhead('طلب الانضمام إلى مجتمعات منبر');
    store.set('minbar.joinDraft',jd);
    setModal(h+'<div class="ok"><p>جارٍ الإرسال...</p></div>');
    var data=Object.assign({type:'join'},jd);
    either(sbJoin(data),send(data)).then(
      function(){jd={};store.set('minbar.joinDraft',{});result(h,'وصلنا طلبك','سنتواصل معك عبر بريدك أو هاتفك.')},
      function(){result(h,'تعذّر الإرسال','طلبك محفوظ كمسودة. أعد المحاولة لاحقًا.')});
  }
  document.addEventListener('input',function(e){if(e.target.setCustomValidity)e.target.setCustomValidity('')});
  document.addEventListener('click',function(ev){
    var t=ev.target.closest('#joinCommunities,[data-jn],[data-jp]');
    if(!t)return;
    if(t.id==='joinCommunities'){openJoin();return}
    if(t.hasAttribute('data-jn')){
      if(!joinValid())return;
      joinRead();
      if(jstep===3)joinDone();else{store.set('minbar.joinDraft',jd);jstep++;joinStep()}
      return;
    }
    if(t.hasAttribute('data-jp')){joinRead();jstep--;joinStep()}
  });

  // clicks
  document.addEventListener('click',function(ev){
    var t=ev.target.closest('[data-go],[data-prefs],[data-bell],[data-bell-m],[data-more],[data-unbell],[data-sec],[data-focus],[data-reset],[data-st],[data-close],[data-next],[data-prev]');
    if(!t)return;
    if(t.hasAttribute('data-close')){closeModal();return}
    if(t.dataset.next){if(readStep()){if(step===3)prefsDone();else{step++;prefsStep()}}return}
    if(t.dataset.prev){readStepSafe();step--;prefsStep();return}
    if(t.dataset.prefs){if(!$('#modal').hidden)closeModal();openPrefs();return}
    if(t.dataset.go){go(t.dataset.go);return}
    if(t.dataset.bell){toggleBell(+t.dataset.bell);return}
    if(t.dataset.bellM){
      var id=+t.dataset.bellM;toggleBell(id,true);
      t.querySelector('span').textContent=saved.indexOf(id)!==-1?'التنبيه مفعّل':'فعّل التنبيه';return;
    }
    if(t.dataset.unbell){toggleBell(+t.dataset.unbell,true);mineModal();return}
    if(t.dataset.more){detailsModal(+t.dataset.more);return}
    if(t.hasAttribute('data-sec')){state.sec=t.dataset.sec||null;renderUp();if(t.dataset.jump)go('upcoming');return}
    if(t.dataset.st){state.st=t.dataset.st;renderUp();return}
    if(t.hasAttribute('data-reset')){state={q:'',st:'all',sec:null,sort:state.sort};$('#q').value='';$('#hq').value='';renderUp();return}
    if(t.dataset.focus){
      state.q='';state.st='all';state.sec=null;$('#q').value='';$('#hq').value='';renderUp();
      var el=document.getElementById('ev-'+t.dataset.focus);
      if(el){el.scrollIntoView({block:'center'});el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')}
    }
  });
  function readStepSafe(){
    try{
      if(step===2)prefs.secs=$$('#dlg input[name=sec]:checked').map(function(c){return c.value});
      if(step===3){var r=$('#dlg input[name=days]:checked');if(r)prefs.days=r.value;prefs.onOpen=$('#pf-open').checked}
    }catch(e){}
  }
  $('#q').addEventListener('input',function(e){state.q=e.target.value.trim();$('#hq').value=e.target.value;renderUp()});
  $('#hq').addEventListener('input',function(e){state.q=e.target.value.trim();$('#q').value=e.target.value;renderUp()});
  /* مدخل خفي: كتابة العبارة السرية في البحث تفتح لوحة الإدارة. المخزَّن بصمة SHA-256 فقط. لتغييرها: python tools/admin_code.py */
  var ADMIN_HASH='f096a38e7cc02b03e23be01fa7883b30fb486ae8093148a2330167c44f6dbaba';
  function openAdmin(){if(document.getElementById('adminFrame')||!window.MINBAR_ADMIN)return;var f=document.createElement('iframe');f.id='adminFrame';f.title='لوحة الإدارة';f.setAttribute('style','position:fixed;inset:0;width:100%;height:100%;border:0;z-index:100000;background:#F1F5F3');f.srcdoc=window.MINBAR_ADMIN;document.body.appendChild(f);document.documentElement.style.overflow='hidden'}
  addEventListener('message',function(e){var f=document.getElementById('adminFrame');if(f&&e.source===f.contentWindow&&e.data==='minbar-close'){location.hash='#upcoming';location.reload()}});
  function adminGate(el){var v=el.value.trim().toLowerCase();if(!v||v.length>80||!(window.crypto&&crypto.subtle))return;crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)).then(function(b){var h=Array.prototype.map.call(new Uint8Array(b),function(x){return('0'+x.toString(16)).slice(-2)}).join('');if(h===ADMIN_HASH){el.value='';state.q='';renderUp();openAdmin()}})}
  ['#q','#hq'].forEach(function(k){$(k).addEventListener('input',function(e){adminGate(e.target)})});
  $('#hq').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();var u=document.getElementById('upcoming');if(u)u.scrollIntoView({behavior:'smooth',block:'start'});e.target.blur()}});
  $('#sort').addEventListener('change',function(e){state.sort=e.target.value;renderUp()});
  $('#resetBtn').addEventListener('click',function(){state={q:'',st:'all',sec:null,sort:state.sort};$('#q').value='';$('#hq').value='';renderUp()});
  $('#bellBtn').addEventListener('click',mineModal);

  // theme
  function effective(){var a=document.documentElement.getAttribute('data-theme');if(a)return a;return window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}
  $('#themeBtn').addEventListener('click',function(){
    var n=effective()==='dark'?'light':'dark';
    var root=document.documentElement;
    var apply=function(){root.setAttribute('data-theme',n);store.set('minbar.theme',n)};
    var calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(calm){apply();return}
    var r=this.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    var R=Math.hypot(Math.max(cx,innerWidth-cx),Math.max(cy,innerHeight-cy));
    root.style.setProperty('--tx',cx+'px');root.style.setProperty('--ty',cy+'px');
    root.classList.add('tswitching');
    var done=function(){root.classList.remove('tswitching')};
    if(document.startViewTransition){
      var t=document.startViewTransition(apply);
      t.ready.then(function(){
        root.animate({clipPath:['circle(0px at '+cx+'px '+cy+'px)','circle('+R+'px at '+cx+'px '+cy+'px)']},
          {duration:1000,fill:'forwards',easing:'cubic-bezier(.65,0,.35,1)',pseudoElement:'::view-transition-new(root)'});
      }).catch(done);
      t.finished.then(done,done);
    }else{
      var o=document.createElement('div');o.className='tsweep';
      o.style.setProperty('--sc',n==='dark'?'#F6F0E1':'#0A1812');
      document.body.appendChild(o);apply();
      setTimeout(function(){o.remove();done()},700);
    }
  });
  var th=store.get('minbar.theme',null);if(th)document.documentElement.setAttribute('data-theme',th);
  (function(){var b=document.getElementById('themeBtn');if(!b)return;
    function u(){b.setAttribute('aria-checked',effective()==='dark'?'true':'false')}
    u();new MutationObserver(u).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    if(window.matchMedia)matchMedia('(prefers-color-scheme: dark)').addEventListener&&matchMedia('(prefers-color-scheme: dark)').addEventListener('change',u)})();


  function renderAll(){renderStrip();renderArchive();renderUp()}
  renderFoot();renderAll();
  sbEvents().then(function(list){
    try{localStorage.setItem('minbar.cache',JSON.stringify(list))}catch(e){try{localStorage.removeItem('minbar.cache')}catch(_){}}
    loading=false;setEvents(list.length?list:BUILT);renderAll();
  },function(){loading=false;renderAll()});
})();


/* إضاءة تتبع المؤشر بنعومة */
(function(){
  var sp=document.getElementById('spot');
  if(!sp||!window.matchMedia||!matchMedia('(hover:hover) and (pointer:fine)').matches||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  var tx=0,ty=0,x=0,y=0,raf=0,first=true;
  function loop(){
    x+=(tx-x)*.16;y+=(ty-y)*.16;
    sp.style.setProperty('--mx',x.toFixed(1)+'px');sp.style.setProperty('--my',y.toFixed(1)+'px');
    raf=(Math.abs(tx-x)>.3||Math.abs(ty-y)>.3)?requestAnimationFrame(loop):0;
  }
  document.addEventListener('pointermove',function(e){
    if(e.pointerType==='touch')return;
    tx=e.clientX;ty=e.clientY;
    if(first){x=tx;y=ty;first=false}
    sp.classList.add('on');if(!raf)raf=requestAnimationFrame(loop);
  },{passive:true});
  function out(){sp.classList.remove('on');first=true}
  document.documentElement.addEventListener('mouseleave',out);
  document.addEventListener('mouseout',function(e){if(!e.relatedTarget)out()});
  window.addEventListener('blur',out);
  document.addEventListener('visibilitychange',function(){if(document.hidden)out()});
})();

/* الإضاءة تتكيّف: أيقونات وأزرار تتوهج قرب المؤشر، الخلفية تتحرك معه، والضوء يغيّر نمطه فوق الأسطح الداكنة */
(function(){
  if(!window.matchMedia||!matchMedia('(hover:hover) and (pointer:fine)').matches||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  var SEL='.ibtn,.pill,.tab,.chip,.mini,.hsearch,.badge-p,.sq,.feat .sm,.fi,.logo-c,.btn,.search,.opt',R=150,mx=-9999,my=-9999,raf=0,sp=document.getElementById('spot'),root=document.documentElement,lit=new Set();
  function smooth(t){return t*t*(3-2*t)}
  function tick(){
    raf=0;
    var inside=mx>-999;
    root.style.setProperty('--px',inside?Math.max(-1,Math.min(1,(mx/innerWidth-.5)*2)).toFixed(3):'0');
    root.style.setProperty('--py',inside?Math.max(-1,Math.min(1,(my/innerHeight-.5)*2)).toFixed(3):'0');
    var now=new Set();
    document.querySelectorAll(SEL).forEach(function(el){
      var r=el.getBoundingClientRect();
      if(r.width===0||r.bottom<0||r.top>innerHeight)return;
      var dx=Math.max(r.left-mx,0,mx-r.right),dy=Math.max(r.top-my,0,my-r.bottom),d=Math.hypot(dx,dy);
      if(d>=R)return;
      var p=smooth(1-d/R);
      el.style.setProperty('--p',p.toFixed(3));
      el.style.setProperty('--lx',(mx-r.left).toFixed(1)+'px');
      el.style.setProperty('--ly',(my-r.top).toFixed(1)+'px');
      now.add(el);
    });
    lit.forEach(function(el){if(!now.has(el))el.style.setProperty('--p','0')});
    lit=now;
    if(sp&&inside){var t=document.elementFromPoint(mx,my);sp.classList.toggle('on-dark',!!(t&&t.closest('.vis,.dh,.toast')))}
  }
  function kick(){if(!raf)raf=requestAnimationFrame(tick)}
  document.addEventListener('pointermove',function(e){if(e.pointerType==='touch')return;mx=e.clientX;my=e.clientY;kick()},{passive:true});
  function out(){mx=my=-9999;kick()}
  document.documentElement.addEventListener('mouseleave',out);
  document.addEventListener('mouseout',function(e){if(!e.relatedTarget)out()});
  window.addEventListener('blur',out);
  document.addEventListener('visibilitychange',function(){if(document.hidden)out()});
  window.addEventListener('scroll',kick,{passive:true});
})();

/* حماية الصور فقط من السحب وقائمة الكليك اليمين، والنصوص قابلة للتحديد والنسخ */
(function(){
  function img(t){return t&&t.closest&&t.closest('img,.logo-c,.frame.photo')}
  ['dragstart'].forEach(function(ev){document.addEventListener(ev,function(e){if(img(e.target))e.preventDefault()})});
  document.addEventListener('contextmenu',function(e){if(img(e.target))e.preventDefault()});
})();

/* تبديل الشعار بين منبر و DZ Young Leaders */
(function(){
  var el=document.getElementById('logoSwitch');if(!el)return;
  function toggle(){var on=el.classList.toggle('sw');el.setAttribute('aria-pressed',on?'true':'false')}
  el.addEventListener('click',toggle);
  /* الشعار يتبع الوضع: فاتح = منبر، داكن = DZ Young Leaders (والضغط على الدائرة يبدّل يدوياً) */
  var root=document.documentElement,mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
  function isDark(){var a=root.getAttribute('data-theme');return a?a==='dark':!!(mq&&mq.matches)}
  function sync(){var on=isDark();el.classList.toggle('sw',on);el.setAttribute('aria-pressed',on?'true':'false')}
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
  if(mq){if(mq.addEventListener)mq.addEventListener('change',sync);else if(mq.addListener)mq.addListener(sync)}
  sync();
  el.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}});
})();

/* الهاتف: فتح وإغلاق نبذة صاحبة المنصة */
(function(){
  var b=document.querySelector('.more');if(!b)return;
  b.addEventListener('click',function(){
    var open=document.querySelector('.founder .bio').classList.toggle('open');
    b.setAttribute('aria-expanded',String(open));
    b.textContent=open?'عرض أقل':'اقرأ المزيد';
  });
})();

/* القائمة الجانبية: فتح وطيّ، وتمييز القسم الظاهر */
(function(){
  var side=document.getElementById('side');if(!side)return;
  var root=document.documentElement,$=function(id){return document.getElementById(id)};
  var openBtn=$('sdOpen'),veil=$('sdVeil'),toggle=$('sdToggle'),where=$('sdWhere');
  var wide=window.matchMedia('(min-width:1200px)');
  var items=[].slice.call(side.querySelectorAll('[data-spy]'));

  function setMini(on){
    root.classList.toggle('sd-mini',on);
    var label=on?'توسيع القائمة':'طي القائمة';
    toggle.setAttribute('aria-label',label);toggle.title=label;toggle.setAttribute('aria-expanded',String(!on));
    try{localStorage.setItem('minbar.side',on?'mini':'full')}catch(e){}
    /* الأيقونات وحدها تحتاج تلميحاً باسمها */
    items.concat([$('sdSearch'),$('sdJoin')]).forEach(function(b){
      var s=b.querySelector('span'),name=b.id==='sdJoin'?'انضمام إلى المجتمعات':b.id==='sdSearch'?'بحث في الفعاليات':s.textContent;
      if(on){b.title=name;b.setAttribute('aria-label',name)}else{b.removeAttribute('title');b.removeAttribute('aria-label')}
    });
  }
  function setOpen(on){
    root.classList.toggle('sd-on',on);veil.hidden=!on;
    openBtn.setAttribute('aria-expanded',String(on));
    if(on)setTimeout(function(){$('sdClose').focus()},60);
  }
  function close(){if(root.classList.contains('sd-on')){setOpen(false);openBtn.focus()}}
  function search(){
    close();
    var q=$('hq');if(!q.offsetParent)q=$('q');
    if(!q.offsetParent){var u=$('upcoming');u.scrollIntoView({behavior:'smooth'});return}
    q.focus();
  }

  openBtn.addEventListener('click',function(){setOpen(true)});
  veil.addEventListener('click',close);
  $('sdClose').addEventListener('click',close);
  toggle.addEventListener('click',function(){setMini(!root.classList.contains('sd-mini'))});
  $('sdSearch').addEventListener('click',search);
  $('sdBell').addEventListener('click',function(){close();$('bellBtn').click()});
  $('sdTheme').addEventListener('click',function(){$('themeBtn').click()});
  $('sdJoin').addEventListener('click',function(){close();$('joinCommunities').click()});
  side.addEventListener('click',function(e){if(e.target.closest('[data-go],[data-sec]'))close()});
  document.addEventListener('keydown',function(e){
    if(!$('modal').hidden)return;
    if((e.ctrlKey||e.metaKey)&&e.code==='KeyK'){e.preventDefault();search();return}
    if(!root.classList.contains('sd-on'))return;
    if(e.key==='Escape')close();
    else if(e.key==='Tab'){
      var f=[].filter.call(side.querySelectorAll('button'),function(b){return b.offsetParent!==null});
      var a=f[0],z=f[f.length-1];
      if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}
      else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}
    }
  });
  wide.addEventListener&&wide.addEventListener('change',function(){setOpen(false)});

  var cur='';
  var ind=$('sdInd'),lock=0;
  function place(){
    var b=side.querySelector('[data-spy][aria-current]');if(!b)return;
    ind.style.height=b.offsetHeight+'px';ind.style.transform='translateY('+b.offsetTop+'px)';
  }
  function mark(best){
    cur=best.dataset.spy;
    items.forEach(function(b){if(b===best)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});
    where.textContent=best.querySelector('span').textContent;place();
  }
  /* عند الضغط ينزلق المؤشر مباشرة للهدف دون المرور على ما بينهما */
  function release(){clearTimeout(lock);lock=0;spy()}
  items.forEach(function(b){b.addEventListener('click',function(){mark(b);clearTimeout(lock);lock=setTimeout(release,1200)})});
  ['wheel','touchstart'].forEach(function(ev){window.addEventListener(ev,function(){if(lock)release()},{passive:true})});
  window.ResizeObserver&&new ResizeObserver(place).observe(side);

  function spy(){
    if(lock)return;
    var best=items[0],top=-Infinity,end=innerHeight+scrollY>=root.scrollHeight-4;
    items.forEach(function(b){
      var el=$(b.dataset.spy);if(!el||b.dataset.spy==='top')return;
      var t=el.getBoundingClientRect().top;
      if(t<=innerHeight*(end?.9:.4)&&t>top){top=t;best=b}
    });
    if(best.dataset.spy===cur)return;
    mark(best);
  }
  /* عند تغيير اللغة يبقى النص مترجماً لأن i18n يراقب التغييرات */
  window.addEventListener('scroll',spy,{passive:true});
  window.addEventListener('resize',spy);
  var saved=null;try{saved=localStorage.getItem('minbar.side')}catch(e){}
  if(saved==='mini')setMini(true);
  spy();
})();

/* شريط التمرير الزجاجي بجانب القائمة */
(function(){
  var bar=document.getElementById('sdSb'),th=document.getElementById('sdThumb'),root=document.documentElement;
  if(!bar)return;
  var drag=null;
  function size(){
    var max=root.scrollHeight-innerHeight,track=bar.clientHeight;
    var h=Math.max(48,track*innerHeight/root.scrollHeight);
    return {max:max,room:track-h,h:h};
  }
  function draw(){
    var s=size();bar.hidden=s.max<=0;
    if(s.max<=0)return;
    th.style.height=s.h+'px';th.style.transform='translateY('+(s.room*Math.min(1,scrollY/s.max))+'px)';
  }
  function to(y){root.style.scrollBehavior='auto';scrollTo(0,y)}
  bar.addEventListener('pointerdown',function(e){
    e.preventDefault();
    var s=size();if(s.room<=0)return;
    if(e.target!==th)to((e.clientY-bar.getBoundingClientRect().top-s.h/2)/s.room*s.max);
    drag={y:e.clientY,top:scrollY};bar.setPointerCapture(e.pointerId);bar.classList.add('drag');
  });
  bar.addEventListener('pointermove',function(e){
    if(!drag)return;var s=size();to(drag.top+(e.clientY-drag.y)/s.room*s.max);
  });
  function end(){drag=null;bar.classList.remove('drag');root.style.scrollBehavior=''}
  bar.addEventListener('pointerup',end);bar.addEventListener('pointercancel',end);
  addEventListener('scroll',draw,{passive:true});addEventListener('resize',draw);
  window.ResizeObserver&&new ResizeObserver(draw).observe(document.body);
  draw();
})();

/* ثلج الشتاء: يتساقط، ويتراكم فوق الأيقونات والأزرار، وينفضه المؤشر
   المؤشر: ريح ودوامة حوله، أثر بلورات خلفه، والضغطة تعمل انفجار ثلج */
(function(){
  var cv=document.getElementById('snow'),btn=document.getElementById('sdSnow');
  if(!cv||!cv.getContext)return;
  var ctx=cv.getContext('2d'),root=document.documentElement;
  var SEL='.ibtn,.tsw,.logo-c,.badge-p,.btn,.tab,.chip,.sq,.sd-mark,.sd-item,.sd-act,.sd-join,.sd-av,.arch';
  /* عناصر إضافية يتجمع عليها الثلج: الرأس، العنصر النشط في القائمة، وبطاقة صاحبة المنصة */
  var BASE='.head .ibtn,.head .tsw,.head .logo-c,.head .badge-p,.head .hsearch,.sd-item[aria-current],.founder .pill,.founder .vtop>span,.founder .frame.photo,.founder .fvis';
  var TXT='.hero h1 span,.shead h2,.info h3,.founder h3,.empty h3,.feat b,.wm,.sd-brand b,.ft h4';
  var STEP=3,W=0,H=0,flakes=[],bits=[],piles=new Map(),targets=[],raf=0,last=0,scanned=0,on=false;
  var m={x:-999,y:-999,vx:0,vy:0},rings=[],trail=0,hold=0,puff=0,boomed=0;
  var REACH=140; /* نصف قطر تأثير المؤشر */
  function rnd(a,b){return a+Math.random()*(b-a)}
  function flake(top){
    /* ثلاث طبقات للعمق: بعيدة صغيرة وباهتة، وسطى، وبلورات قريبة */
    var q=Math.random(),kind=q<.5?0:q<.9?1:2;
    var r=kind===0?rnd(.9,1.7):kind===1?rnd(1.7,2.8):kind===2?rnd(3.5,5):rnd(9,15);
    return {x:rnd(0,W),y:top?rnd(-H,0):rnd(-30,-8),r:r,kind:kind,shape:Math.floor(rnd(0,3)),
      z:kind===0?.45:kind===1?.8:kind===2?1:1.5,o:kind===0?rnd(.3,.5):rnd(.55,.75),
      vy:kind===0?rnd(17,25):kind===1?rnd(31,45):rnd(40,54),sw:rnd(5,12),ph:rnd(0,6.3),a:rnd(0,6.3),va:rnd(-.7,.7),dx:0,dy:0};
  }
  var sprites={},halos={};
  function halo(dark){
    var key=dark?1:0;if(halos[key])return halos[key];
    var c=document.createElement('canvas');c.width=c.height=64;var g=c.getContext('2d');
    var col=dark?'170,215,255':'120,200,215',rg=g.createRadialGradient(32,32,0,32,32,32);
    rg.addColorStop(0,'rgba(255,255,255,'+(dark?.55:.85)+')');rg.addColorStop(.3,'rgba('+col+','+(dark?.3:.4)+')');rg.addColorStop(1,'rgba('+col+',0)');
    g.fillStyle=rg;g.fillRect(0,0,64,64);
    return halos[key]=c;
  }
  /* shape: ‏-1 نقطة ناعمة، و0..2 ثلاثة أشكال بلورات */
  function sprite(shape,dark){
    var key=shape+':'+(dark?1:0);if(sprites[key])return sprites[key];
    var c=document.createElement('canvas');c.width=c.height=64;var g=c.getContext('2d');g.translate(32,32);
    var tint=dark?'205,232,255':'92,138,166',glow=g.createRadialGradient(0,0,0,0,0,31);
    if(shape<0){
      glow.addColorStop(0,'#fff');glow.addColorStop(.35,'rgba(255,255,255,.95)');
      glow.addColorStop(.6,'rgba('+tint+','+(dark?.4:.62)+')');glow.addColorStop(1,'rgba('+tint+',0)');
      g.fillStyle=glow;g.beginPath();g.arc(0,0,31,0,6.283);g.fill();
      return sprites[key]=c;
    }
    glow.addColorStop(0,'rgba('+tint+',.32)');glow.addColorStop(1,'rgba('+tint+',0)');
    g.fillStyle=glow;g.fillRect(-32,-32,64,64);
    function arms(w,col){
      g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();
      for(var i=0;i<6;i++){
        g.moveTo(0,0);g.lineTo(0,-26);
        if(shape===0){g.moveTo(-7,-23);g.lineTo(0,-16);g.lineTo(7,-23);g.moveTo(-5,-14);g.lineTo(0,-9);g.lineTo(5,-14)}
        else if(shape===1){g.moveTo(-6,-20);g.lineTo(0,-15);g.lineTo(6,-20);g.moveTo(0,-9);g.lineTo(7.8,-13.5)}
        else{g.moveTo(0,-26);g.lineTo(-4,-21);g.lineTo(0,-16);g.lineTo(4,-21);g.closePath();g.moveTo(0,-9);g.lineTo(7.8,-13.5)}
        g.rotate(Math.PI/3);
      }
      g.stroke();
    }
    arms(dark?5:6.5,dark?'rgba(170,215,255,.35)':'rgba(78,128,158,.82)');
    arms(2.6,'#fff');
    return sprites[key]=c;
  }
  function resize(){
    /* مقاس اللوحة الحقيقي (بلا شريط التمرير)، وإلا ينزاح الثلج على العناصر */
    var d=Math.min(2,window.devicePixelRatio||1);W=cv.clientWidth;H=cv.clientHeight;
    var o=cv.getBoundingClientRect();
    cv.width=Math.round(W*d);cv.height=Math.round(H*d);ctx.setTransform(d,0,0,d,-o.left*d,-o.top*d);
    var n=Math.min(95,Math.round(W/14));
    while(flakes.length<n)flakes.push(flake(true));
    flakes.length=n;scanned=0;
  }
  /* العناصر الظاهرة فعلاً (غير المغطاة) */
  function scan(){
    targets=[];
    document.querySelectorAll(SEL+','+BASE).forEach(function(el){
      if(el.closest('.head'))return;
      var r=el.getBoundingClientRect();
      if(r.width<20||r.top<4||r.top>H||r.right<0||r.left>W)return;
      var hit=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(6,r.height/2));
      if(!hit||!(el===hit||el.contains(hit)))return;
      var cs=getComputedStyle(el);
      /* كل طرف وحده: الخانة المفتوحة مدوّرة من جهة وملتصقة من الجهة الأخرى */
      function rad(v){var n=parseFloat(v)||0;if(v.indexOf('%')>0)n=r.width*n/100;return Math.min(n,r.width/2,r.height/2)}
      var rl=rad(cs.borderTopLeftRadius),rr=rad(cs.borderTopRightRadius);
      var curl=el.matches('.sd-item[aria-current]')?(rl===0?-1:1):0;
      var cols=Math.ceil((el.offsetWidth||r.width)/STEP),p=piles.get(el);
      if(!p||p.length!==cols){p=new Float32Array(cols);piles.set(el,p)}
      targets.push({el:el,p:p,rl:rl,rr:rr,curl:curl});
    });
  }
  /* سطح الكتابة: أعلى نقطة حبر في كل عمود من الحروف */
  var inkCache={},probe=document.createElement('canvas'),pg=probe.getContext('2d',{willReadFrequently:true});
  function ink(text,cs,w,h){
    var key=text+'|'+cs.fontWeight+cs.fontSize+cs.fontFamily+'|'+w+'x'+h;
    if(inkCache[key])return inkCache[key];
    probe.width=w;probe.height=h;
    pg.font=cs.fontStyle+' '+cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
    pg.direction=cs.direction;pg.textAlign='center';pg.textBaseline='alphabetic';
    var m=pg.measureText(text),a=m.fontBoundingBoxAscent||h*.78,d=m.fontBoundingBoxDescent||h*.22;
    pg.fillText(text,w/2,(h-a-d)/2+a);
    var data=pg.getImageData(0,0,w,h).data,out=new Float32Array(Math.ceil(w/STEP)).fill(-1);
    for(var c=0;c<out.length;c++){
      var x=Math.min(w-1,c*STEP+1);
      for(var y=0;y<h;y++)if(data[(y*w+x)*4+3]>110){out[c]=y;break}
    }
    return inkCache[key]=out;
  }
  function scanText(){
    var range=document.createRange();
    document.querySelectorAll(TXT).forEach(function(el){
      var r=el.getBoundingClientRect();
      if(!r.width||r.bottom<0||r.top>H)return;
      var w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),n;
      while((n=w.nextNode())){
        var text=n.nodeValue.trim();if(!text)continue;
        range.selectNodeContents(n);
        var rs=range.getClientRects();if(rs.length!==1)continue;
        var q=rs[0],tw=Math.round(q.width),th=Math.round(q.height);
        if(tw<20||th<8||q.top<4||q.top>H)continue;
        var hit=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);
        if(!hit||!(el===hit||el.contains(hit)))continue;
        var par=n.parentNode,surf=ink(text,getComputedStyle(par),tw,th),p=piles.get(n);
        if(!p||p.length!==surf.length){p=new Float32Array(surf.length);piles.set(n,p)}
        targets.push({node:n,p:p,surf:surf,rl:0,rr:0,curl:0,cap:el.matches('.founder h3')?1.8:Math.max(1.6,Math.min(5,th*.055))});
      }
    });
  }
  function box(t){
    if(t.el)return t.el.getBoundingClientRect();
    var range=document.createRange();range.selectNodeContents(t.node);return range.getBoundingClientRect();
  }
  /* سطح العنصر يتبع استدارة حوافه، وسطح الكتابة يتبع شكل الحروف */
  function edge(t,x,w){
    if(t.surf){var v=t.surf[Math.max(0,Math.min(t.surf.length-1,Math.floor(x/STEP)))];return v<0?null:v}
    /* الطرف الملتصق فيه انحناءة 18px تطلع للفوق، والثلج يطلع معاها */
    if(t.curl){var f=t.curl<0?x:w-x;if(f<18)return Math.sqrt(324-(18-f)*(18-f))-18}
    var d=Math.min(x,w-x),R=x<w/2?t.rl:t.rr;
    return d<R?R-Math.sqrt(Math.max(0,R*R-(R-d)*(R-d))):0;
  }
  /* أقصى سمك في كل عمود: رقيق عند الأطراف، وبتموجات خفيفة حتى يبان طبيعياً */
  function limit(t,i){
    if(t.surf)return t.cap;
    var n=t.p.length,edgeDist=Math.min(i,n-1-i);
    var wave=1+.18*Math.sin(i*.37+n)+.1*Math.sin(i*.91);
    var icon=n*STEP<=64; /* الأيقونات الصغيرة */
    return Math.min((icon?6:5)*wave,(icon?2:1.5)+Math.sqrt(Math.max(0,edgeDist))*(icon?1.8:1.3));
  }
  function land(t,x,w,amt){
    var c=Math.floor(x/STEP),p=t.p;
    for(var k=-6;k<=6;k++){
      var i=c+k;if(i<0||i>=p.length)continue;
      if(t.surf&&t.surf[i]<0)continue;
      p[i]=Math.min(limit(t,i),p[i]+amt*.3*(1+Math.cos(k/7*Math.PI))/2);
    }
  }
  /* هطول هادئ فوق العناصر + تنعيم، فتتكون طبقة متصلة بدل البقع */
  var settled=0;
  function settle(now){
    if(now-settled<600)return;settled=now;
    targets.forEach(function(t){
      var p=t.p,n=p.length,i,prev,cur;
      
      for(prev=p[0],i=1;i<n-1;i++){
        cur=p[i];
        if(!t.surf||t.surf[i]>=0)p[i]=cur+((prev+p[i+1])/2-cur)*.3;
        prev=cur;
      }
    });
  }
  function frame(now){
    if(!on)return;
    raf=requestAnimationFrame(frame);
    var dt=Math.min(.05,(now-last)/1000||.016);last=now;
    if(cv.clientWidth!==W||cv.clientHeight!==H)resize();
    if(now-scanned>350){scanned=now;scan()}
    targets.forEach(function(t){t.r=box(t)});
    settle(now);
    var o=cv.getBoundingClientRect();ctx.clearRect(o.left,o.top,W,H);
    var dark=(root.getAttribute('data-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))==='dark';

    ctx.fillStyle='#fff';ctx.strokeStyle=dark?'rgba(255,255,255,.25)':'rgba(86,130,160,.55)';ctx.lineWidth=.8;
    var damp=Math.pow(.93,dt*60),speed=Math.min(600,Math.hypot(m.vx,m.vy)),dir=m.vx<0?-1:1;
    flakes.forEach(function(f,i){
      var ox=f.x,oy=f.y,ddx=f.x-m.x,ddy=f.y-m.y,d=Math.hypot(ddx,ddy),near=0;
      if(d<REACH&&d>0){
        near=1-d/REACH;
        var nx=ddx/d,ny=ddy/d,push=near*near*550*dt*f.z,spin=near*speed*.8*dt*f.z*dir;
        /* دفع للخارج + دوران حول المؤشر + سحب مع اتجاه حركته */
        f.dx+=nx*push-ny*spin+m.vx*near*dt*.45*f.z;
        f.dy+=ny*push+nx*spin+m.vy*near*dt*.3*f.z;
        f.a+=near*speed*.02*dt;
      }
      f.dx*=damp;f.dy*=damp;f.ph+=dt*1.3;
      f.x+=(Math.sin(f.ph)*f.sw+f.dx*6)*dt;f.y+=(f.vy+f.dy*6)*dt;
      /* الطبقة البعيدة تمر خلف العناصر ولا تتراكم */
      for(var j=0;(f.kind===1||f.kind===2)&&j<targets.length;j++){
        var t=targets[j],r=t.r,x=f.x-r.left;
        if(x<0||x>=r.width)continue;
        var top=edge(t,x,r.width);if(top===null)continue;
        var s=r.top+top-t.p[Math.floor(x/STEP)];
        if(oy<=s&&f.y>=s){land(t,x,r.width,Math.min(3.4,f.r));flakes[i]=flake(false);return}
      }
      if(f.y>H+10){flakes[i]=flake(false);return}
      if(f.y<-H)f.y=-10;
      if(f.x<-10)f.x=W+9;else if(f.x>W+10)f.x=-9;
      /* البلورات القريبة من المؤشر تكبر وتلمع */
      var size=f.r*(f.kind===2?3:3.2)*(1+near*.45);
      ctx.globalAlpha=Math.min(1,f.o+near*.4);
      /* منظور 3D: البعيد والقريب جداً يتحركان عكس المؤشر */
      var par=f.kind===0?.005:f.kind===3?-.018:0,px=m.x>-999?(m.x-W/2)*par:0,py=m.y>-999?(m.y-H/2)*par:0;
      /* توهج ينبض بهدوء حول الحبة */
      if(f.kind!==3){
        var gs=size*1.6,ga=ctx.globalAlpha;
        ctx.globalAlpha=ga*.45;
        ctx.drawImage(halo(dark),f.x+px-gs/2,f.y+py-gs/2,gs,gs);
        ctx.globalAlpha=ga;
      }
      if(f.kind===2){
        f.a+=f.va*dt;ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.a);
        ctx.scale(.72+.28*Math.abs(Math.cos(f.ph*.6)),1); /* تقلّب خفيف في الهواء */
        ctx.drawImage(sprite(f.shape,dark),-size/2,-size/2,size,size);ctx.restore();
      }else ctx.drawImage(sprite(-1,dark),f.x+px-size/2,f.y+py-size/2,size,size);
      ctx.globalAlpha=1;
    });

    targets.forEach(function(t){
      var r=t.r,p=t.p,w=r.width,i,any=false;
      /* المؤشر ينفض الثلج */
      if(Math.abs(m.y-r.top)<28&&m.x>r.left-24&&m.x<r.right+24){
        for(i=0;i<p.length;i++){
          var px=r.left+i*STEP;
          if(p[i]>.5&&Math.abs(px-m.x)<24){
            var ey=edge(t,i*STEP,w);
            if(ey!==null&&bits.length<260)bits.push({x:px,y:r.top+ey-p[i],vx:(px-m.x)*4+m.vx*.25+rnd(-30,30),vy:rnd(-90,-20)+m.vy*.15,r:Math.min(3,p[i]*.45),a:1});
            p[i]=0;
          }
        }
      }
      for(i=0;i<p.length;i++)if(p[i]>.4){any=true;break}
      if(!any)return;
      /* كل مقطع متصل من الثلج يرسم ككومة ملساء */
      var run=[];
      function flush(){
        if(run.length>1){
          var j,lo=1e9,hi=-1e9;
          run.forEach(function(q){lo=Math.min(lo,q.y-q.h);hi=Math.max(hi,q.y)});
          var g=ctx.createLinearGradient(0,lo,0,hi+2);
          g.addColorStop(0,'#fff');g.addColorStop(.55,dark?'#EDF6FF':'#F4FAFF');g.addColorStop(1,dark?'#B9D4EA':'#BBD6EC');
          ctx.beginPath();ctx.moveTo(run[0].x,run[0].y+1);
          for(j=0;j<run.length-1;j++){
            var c=run[j],n=run[j+1];
            ctx.quadraticCurveTo(c.x,c.y-c.h,(c.x+n.x)/2,(c.y-c.h+n.y-n.h)/2);
          }
          ctx.lineTo(run[run.length-1].x,run[run.length-1].y+1);
          for(j=run.length-1;j>=0;j--)ctx.lineTo(run[j].x,run[j].y+(t.surf?.5:1.6));
          ctx.closePath();
          ctx.shadowColor=dark?'rgba(175,220,255,.95)':'rgba(105,190,210,.85)';ctx.shadowBlur=6;ctx.shadowOffsetY=0;
          ctx.fillStyle=g;ctx.fill();
          ctx.shadowColor=dark?'rgba(190,225,255,.55)':'rgba(40,90,130,.3)';ctx.shadowBlur=5;ctx.shadowOffsetY=1;
          ctx.fillStyle=g;ctx.fill();
          ctx.shadowColor='transparent';ctx.shadowBlur=0;ctx.shadowOffsetY=0;
          /* لمعات تتلألأ */
          for(j=2;j<run.length-1;j+=9){
            var s=Math.max(0,Math.sin(now/420+run[j].x*.37));
            if(run[j].h>2.5&&s>.8){ctx.fillStyle='rgba(150,205,255,'+((s-.8)*5)+')';ctx.beginPath();ctx.arc(run[j].x,run[j].y-run[j].h*.55,1.3,0,6.283);ctx.fill()}
          }
        }
        run=[];
      }
      for(i=0;i<p.length;i++){
        var x=Math.min(w,i*STEP+STEP/2),y=edge(t,x,w),h=((p[i-1]||0)+p[i]*2+(p[i+1]||0))/4;
        if(y===null||h<.35){flush();continue}
        if(run.length&&Math.abs(r.top+y-run[run.length-1].y)>7)flush();
        run.push({x:r.left+x,y:r.top+y,h:h});
      }
      flush();
    });

    bits=bits.filter(function(b){
      b.vy+=(b.g===undefined?420:b.g)*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.a-=dt*(b.fade||.8);
      if(b.a<=0||b.y>H)return false;
      ctx.globalAlpha=Math.min(1,b.a);
      var size=b.r*(b.star?3:3.4);
      ctx.drawImage(halo(dark),b.x-size,b.y-size,size*2,size*2);
      if(b.star){b.rot+=b.va*dt;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.rot);ctx.drawImage(sprite(b.shape,dark),-size/2,-size/2,size,size);ctx.restore()}
      else ctx.drawImage(sprite(-1,dark),b.x-size/2,b.y-size/2,size,size);
      ctx.globalAlpha=1;
      return true;
    });
    /* حلقة الانفجار */
    rings=rings.filter(function(g){
      g.t+=dt*2.6;if(g.t>=1)return false;
      ctx.beginPath();ctx.arc(g.x,g.y,8+g.t*(2-g.t)*70,0,6.283);
      ctx.lineWidth=2.5*(1-g.t);
      ctx.strokeStyle=dark?'rgba(210,235,255,'+(1-g.t)*.7+')':'rgba(78,128,158,'+(1-g.t)*.6+')';ctx.stroke();
      return true;
    });
    var hd=document.querySelector('.head');
    if(hd){var hb=hd.getBoundingClientRect().bottom;if(hb>o.top)ctx.clearRect(o.left,o.top,W,hb-o.top+2)}
    var fall=Math.pow(.85,dt*60);m.vx*=fall;m.vy*=fall;
  }
  function crystal(x,y,vx,vy,r,a,g,fade){
    if(bits.length<320)bits.push({x:x,y:y,vx:vx,vy:vy,r:r,a:a,g:g,fade:fade,star:r>2.4,shape:Math.floor(rnd(0,3)),rot:rnd(0,6.3),va:rnd(-4,4)});
  }
  function burst(x,y){
    boomed=performance.now();
    rings.push({x:x,y:y,t:0});
    for(var i=0;i<22;i++){
      var an=i/22*6.283+rnd(-.2,.2),v=rnd(70,240);
      crystal(x,y,Math.cos(an)*v,Math.sin(an)*v-60,i%3?rnd(1.2,2.4):rnd(3,5.5),1.1,260,1);
    }
    flakes.forEach(function(f){
      var dx=f.x-x,dy=f.y-y,d=Math.hypot(dx,dy);
      if(d<220&&d>0){var k=(1-d/220)*55*f.z;f.dx+=dx/d*k;f.dy+=dy/d*k}
    });
    /* الضغطة تنفض الثلج المتراكم القريب */
    targets.forEach(function(t){
      var r=box(t),i;
      for(i=0;i<t.p.length;i++){
        var px=r.left+i*STEP;
        if(t.p[i]>.5&&Math.hypot(px-x,r.top-y)<80){
          var ey=edge(t,i*STEP,r.width);
          if(ey!==null)crystal(px,r.top+ey-t.p[i],(px-x)*3+rnd(-30,30),rnd(-160,-40),Math.min(2.4,t.p[i]*.45),1,420,.8);
          t.p[i]=0;
        }
      }
    });
  }
  function set(v,save){
    on=v;cv.hidden=!v;cancelAnimationFrame(raf);
    if(btn)btn.setAttribute('aria-pressed',String(v));
    if(v){resize();last=performance.now();raf=requestAnimationFrame(frame)}
    else{piles=new Map();bits=[];rings=[];targets=[]}
    if(save)try{localStorage.setItem('minbar.snow',v?'on':'off')}catch(e){}
  }
  var pt=0;
  function move(e){
    if(e.pointerType==='touch')return; /* اللمس له معالجة خاصة تحت */
    var n=performance.now(),dt=Math.max(16,n-pt)/1000;pt=n;
    if(m.x>-999){m.vx=Math.max(-600,Math.min(600,(e.clientX-m.x)/dt));m.vy=Math.max(-600,Math.min(600,(e.clientY-m.y)/dt))}
    m.x=e.clientX;m.y=e.clientY;
  }
  function leave(){m.x=m.y=-999;m.vx=m.vy=0}
  addEventListener('pointermove',move,{passive:true});
  addEventListener('pointerdown',move,{passive:true});
  addEventListener('pointercancel',function(e){if(e.pointerType!=='touch')leave()});
  /* الهاتف: نستعمل أحداث اللمس لأنها تستمر حتى أثناء التمرير */
  function touch(e){
    if(!on)return;
    var p=e.touches[0];if(!p)return;
    move({type:'pointermove',clientX:p.clientX,clientY:p.clientY});
  }
  addEventListener('touchstart',function(e){leave();hold=performance.now();touch(e)},{passive:true});
  addEventListener('touchmove',touch,{passive:true});
  function lift(e){
    if(e.touches.length)return;
    hold=0;leave();
  }
  addEventListener('touchend',lift,{passive:true});
  addEventListener('touchcancel',lift,{passive:true});
  root.addEventListener('mouseleave',leave);
  addEventListener('resize',function(){if(on)resize()});
  if(btn)btn.addEventListener('click',function(){set(!on,true)});
  var saved=null;try{saved=localStorage.getItem('minbar.snow')}catch(e){}
  var calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  set(saved?saved==='on':!calm);
})();

/* Blur خفيف: الأقسام تتوضح وهي داخلة للشاشة */
(function(){
  if(!window.IntersectionObserver||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var io=new IntersectionObserver(function(list){
    list.forEach(function(e){
      if(!e.isIntersecting)return;
      var el=e.target;io.unobserve(el);el.classList.add('mb-in');
      /* ننظف بعد الحركة حتى لا يبقى filter على العنصر */
      setTimeout(function(){el.classList.remove('mb-blur','mb-in')},800);
    });
  },{rootMargin:'0px 0px -8% 0px'});
  [].forEach.call(document.querySelectorAll('.sect .shead,.sect .info,.sect .founder,.sect .empty,.ft'),function(el){
    if(el.getBoundingClientRect().top<innerHeight)return; /* الظاهر من البداية يبقى واضحاً */
    el.classList.add('mb-blur');io.observe(el);
  });
})();

/* الشريط العلوي على شكل غيمة */
(function(){
  var head=document.querySelector('.head');if(!head)return;
  var light='--cl1:#FFFCF4;--cl2:#F6EFDD;--clb1:#E4EFDD;--clb2:#BFD4B9';
  var dark='--cl1:#2A251A;--cl2:#1E1A12;--clb1:#24302A;--clb2:#18221D';
  var st=document.createElement('style');
  st.textContent='.head{'+light+';background:var(--bg,#fff);border-bottom-color:transparent;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;padding-top:24px;padding-bottom:18px}'
    +':root[data-theme="dark"] .head{'+dark+'}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .head{'+dark+'}}'
    +'.head>.cloudbg{position:absolute;left:0;top:0;width:100%;height:100%;z-index:-1;pointer-events:none;overflow:visible}';
  document.head.appendChild(st);
  var NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');
  svg.setAttribute('class','cloudbg');svg.setAttribute('aria-hidden','true');
  head.insertBefore(svg,head.firstChild);
  function draw(){
    var W=head.clientWidth,H=head.clientHeight;if(!W||!H)return;
    function c(x,y,r){return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+r.toFixed(1)+'"/>'}
    var top=Math.min(28,H*.32),bot=H-17,i,x,r,back='',front='';
    var unit=Math.max(150,Math.min(290,W/4)),n=Math.ceil(W/unit),u=W/n;
    for(i=0;i<n;i++){
      var o=i*u,big=Math.min(46,u*.22,(H-6)/2)*(i%2?.9:1);
      /* غيمة خلفية خضراء في الفراغ */
      back+=c(o+u*.68,top+10,Math.min(25,u*.13))+c(o+u*.84,top+8,Math.min(31,u*.16,top+6))+c(o+u*.98,top+14,Math.min(20,u*.1));
      /* انتفاخ كبير وحوله انتفاخات أصغر */
      front+=c(o+u*.28,Math.max(big+2,top+10),big)+c(o+u*.1,top+19,Math.min(27,u*.14))+c(o+u*.47,top+20,Math.min(29,u*.15))+c(o+u*.66,top+27,Math.min(22,u*.12))+c(o+u*.86,top+26,Math.min(25,u*.13));
    }
    for(x=36,i=0;x<W-30;i++){r=Math.min([26,20,30,22][i%4],(bot-top)/2);front+=c(x,bot-r*.65,r);x+=r*1.8}
    front+=c(W-28,(top+bot)/2+3,Math.min(26,(bot-top)/2))+c(28,(top+bot)/2+3,Math.min(26,(bot-top)/2));
    front+='<rect x="18" y="'+(top+8)+'" width="'+Math.max(0,W-36)+'" height="'+Math.max(0,bot-top-14)+'" rx="18"/>';
    function grad(id,a,b){return '<linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="'+H+'"><stop offset="0" style="stop-color:var('+a+')"/><stop offset="1" style="stop-color:var('+b+')"/></linearGradient>'}
    svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.innerHTML='<defs>'+grad('clf','--cl1','--cl2')+grad('clk','--clb1','--clb2')+'</defs>'
      +'<g fill="url(#clk)" style="filter:drop-shadow(0 1px 3px rgba(80,100,70,.18))">'+back+'</g>'
      +'<g fill="url(#clf)" style="filter:drop-shadow(0 4px 6px rgba(120,100,60,.2))">'+front+'</g>';
  }
  draw();
  if(window.ResizeObserver)new ResizeObserver(draw).observe(head);else addEventListener('resize',draw);
})();

/* ===== حركة زرّي الهيرو ===== */
(function(){
  var SEL='[data-go="upcoming"].btn,#joinCommunities';
  var calm=window.matchMedia('(prefers-reduced-motion:reduce)');
  function hit(e){return e.target.closest&&e.target.closest(SEL)}
  function release(){document.querySelectorAll('.is-press').forEach(function(b){b.classList.remove('is-press')})}
  document.addEventListener('pointerdown',function(e){
    var b=hit(e);if(!b||calm.matches)return;
    b.classList.add('is-press');
    var r=b.getBoundingClientRect(),d=Math.max(r.width,r.height)*2.2,s=document.createElement('span');
    s.className='rip';s.setAttribute('aria-hidden','true');
    s.style.cssText='width:'+d+'px;height:'+d+'px;left:'+(e.clientX-r.left-d/2)+'px;top:'+(e.clientY-r.top-d/2)+'px';
    b.appendChild(s);setTimeout(function(){s.remove()},700);
  });
  ['pointerup','pointercancel','dragend'].forEach(function(n){document.addEventListener(n,release)});
  var timer;
  document.addEventListener('click',function(e){
    var b=hit(e),m=document.getElementById('modal');
    if(m&&m.hidden)m.classList.remove('from-join');
    if(!b||calm.matches)return;
    if(b.id==='joinCommunities'){
      if(m)m.classList.add('from-join');
      return;
    }
    var u=document.getElementById('upcoming');if(!u)return;
    u.classList.remove('arrive');void u.offsetWidth;u.classList.add('arrive');
    clearTimeout(timer);timer=setTimeout(function(){u.classList.remove('arrive')},1200);
  },true);
})();
