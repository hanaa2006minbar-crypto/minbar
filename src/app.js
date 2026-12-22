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
    var c=$('#bellCount'),n=saved.filter(byId).length;c.textContent=n;c.hidden=!n;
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
