// app.js — الواجهة وربط الوحدات
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fmt=b=>b<1024?b+' B':b<1048576?(b/1024).toFixed(1)+' KB':b<1073741824?(b/1048576).toFixed(1)+' MB':(b/1073741824).toFixed(2)+' GB';
const fmtT=s=>!isFinite(s)?'—':s<60?Math.ceil(s)+'ث':Math.floor(s/60)+'د '+Math.ceil(s%60)+'ث';
const base=n=>n.split('/').pop(),open=p=>p.dc?.readyState==='open';
const ST={waiting:'في الانتظار',asking:'بانتظار الموافقة',sending:'جارٍ الإرسال',receiving:'جارٍ الاستقبال',verifying:'جارٍ التحقق',done:'✔ اكتمل — SHA-256 مطابق',hash:'✖ فشل التحقق SHA-256',failed:'✖ انقطع/فشل',rejected:'تم الرفض',cancelled:'أُلغي'};
const me={id:localStorage.sid||(localStorage.sid=rnd(8)),name:localStorage.dname||'جهاز-'+rnd(2)};
let mesh,raf=0,status='جاهز — بدون إنترنت',hist=JSON.parse(localStorage.hist||'[]'),aq=Promise.resolve();
const toast=(m,e)=>{const t=document.createElement('div');t.className='toast'+(e?' err':'');t.textContent=m;document.body.append(t);setTimeout(()=>t.remove(),5000)};
const go=v=>{$$('section').forEach(s=>s.classList.toggle('on',s.id===v));$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v))};
$$('[data-v]').forEach(b=>b.onclick=()=>go(b.dataset.v));

const ask=(p,j)=>aq=aq.then(()=>new Promise(res=>{
 if(p.auto&&!isApk(j.name))return res({});
 const d=$('#dlg');$('#dmsg').innerHTML=`<b>${esc(p.name)}</b> يريد إرسال:<br>${esc(j.name)} (${fmt(j.size)})`;
 $('#dapk').hidden=!isApk(j.name);$('#auto').checked=false;let ok=0;d.showModal();
 $('#yes').onclick=async()=>{ok=1;let w=null;
  if(j.size>1e8&&window.showSaveFilePicker)try{w=await(await showSaveFilePicker({suggestedName:base(j.name)})).createWritable()}catch{}
  if($('#auto').checked)p.auto=true;d.close();res({w})};
 $('#no').onclick=()=>d.close();d.onclose=()=>ok||res(false);
}));
const dl=j=>{const a=document.createElement('a');a.href=URL.createObjectURL(j.blob);a.download=base(j.name);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
const end=j=>{
 if(j.dir==='in'&&j.blob&&j.state==='done')dl(j);
 hist.unshift({name:j.name,size:j.size,dir:j.dir,peer:j.peer.name,state:j.state,t:Date.now(),j});
 localStorage.hist=JSON.stringify(hist.slice(0,50).map(({j,...h})=>h));drawHist();
 if(j.state==='done')toast('✔ '+base(j.name)+' — تم التحقق من السلامة');
 else if(j.state==='hash'||j.state==='failed')toast('✖ '+base(j.name)+': '+ST[j.state],1);
};
const tr=new Transfer({job:()=>sched(),end,ask});

const row=([j,i])=>`<div class="job glass"><div class="top"><b>${esc(j.name)}</b><span>${esc(j.peer.name)}</span></div><div class="bar"><i style="width:${j.size?j.done/j.size*100:100}%"></i></div><div class="meta"><span>${fmt(j.done)} / ${fmt(j.size)}</span><span>${j.speed&&!j.fin?(j.speed/1048576).toFixed(2)+' MB/s':''}</span><span>${j.speed&&!j.fin&&!j.paused?'متبقٍ '+fmtT((j.size-j.done)/j.speed):''}</span><span>${ST[j.state]}</span></div>${j.fin?'':`<div class="acts">${j.dir==='out'&&j.state==='sending'?`<button data-a="p" data-i="${i}">${j.paused?'استكمال':'إيقاف مؤقت'}</button>`:''}<button data-a="c" data-i="${i}">إلغاء</button></div>`}</div>`;
const sched=()=>raf||(raf=requestAnimationFrame(()=>{raf=0;const A=tr.all.map((j,i)=>[j,i]);
 $('#jo').innerHTML=A.filter(([j])=>j.dir==='out').map(row).join('')||'<p class="mute">لا عمليات إرسال</p>';
 $('#ji').innerHTML=A.filter(([j])=>j.dir==='in').map(row).join('')||'<p class="mute">بانتظار ملفات واردة… سيظهر طلب موافقة عند الإرسال إليك.</p>'}));
const drawHist=()=>$('#hl').innerHTML=hist.map((h,i)=>`<li class="glass"><span>${h.dir==='in'?'⬇':'⬆'} ${esc(base(h.name))} <small>${fmt(h.size)} · ${esc(h.peer)} · ${new Date(h.t).toLocaleString('ar')}</small></span><em class="${h.state==='done'?'ok':''}">${ST[h.state]||h.state}</em>${h.j?.blob?`<button data-a="s" data-i="${i}">حفظ</button>`:''}</li>`).join('')||'<p class="mute">السجل فارغ</p>';
const drawDevs=()=>{const L=mesh?[...mesh.peers.values()]:[],o=L.filter(open),v=$('#target').value;
 $('#devs').innerHTML=L.map(p=>`<li class="glass"><span>📱 ${esc(p.name)}</span><em class="${open(p)?'ok':''}">${open(p)?'متصل مباشرة (DTLS)':({connecting:'جارٍ الاتصال…',failed:'فشل الاتصال',disconnected:'انقطع',closed:'مغلق'}[p.state]||p.state)}</em></li>`).join('')||'<p class="mute">لا أجهزة بعد. اضغط «إنشاء رمز اتصال» على جهاز و«مسح رمز جهاز» على الآخر.</p>';
 $('#target').innerHTML=(o.length?'<option value="*">كل الأجهزة المتصلة</option>':'')+o.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');$('#target').value=v;
 $('#ndev').textContent=o.length;$('#net').textContent=status+(o.length?` · ${o.length} جهاز متصل مباشرة`:'');$('#net').className='pill'+(o.length?' ok':'')};
const onMesh=(ev,a,b)=>{if(ev==='status'){status=a;drawDevs()}else if(ev==='error')toast(a,1);else if(ev==='peers'){tr.sweep();drawDevs();if(linkPeer&&open(linkPeer)){const n=linkPeer.name;linkPeer=null;closeLink();toast('✔ تم الاتصال بـ '+n)}}else if(ev==='msg')tr.onMsg(a,b)};
mesh=new Mesh({name:me.name,on:onMesh});
const lk=$('#lk'),vid=$('#vid'),cv=$('#qrc'),paste=$('#paste');let stream=null,scanT=0,onCode=null,onNext=null,linkPeer=null;
const stopCam=()=>{clearInterval(scanT);stream?.getTracks().forEach(t=>t.stop());stream=null;vid.srcObject=null};
const closeLink=()=>{stopCam();lk.open&&lk.close()};
lk.onclose=()=>{stopCam();if(linkPeer&&!open(linkPeer))mesh.drop(linkPeer.id);linkPeer=null};
$('#cls').onclick=closeLink;
const step=(t,m,code='')=>{$('#step').textContent=t;vid.hidden=m!=='scan';cv.hidden=m!=='qr';paste.value=code;$('#nxt').hidden=!(m==='qr'&&onNext);if(m==='qr')drawQR(cv,code)};
// نفتح الكاميرا قبل إنشاء الاتصال: يحتاجها المسح، ويكشف Chrome عندها عنوان IP الحقيقي بدل اسم mDNS
const cam=async()=>{if(stream)return true;try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});vid.srcObject=stream;await vid.play();return true}catch{return false}};
const scan=async(cb,t)=>{onNext=null;onCode=async c=>{try{await cb(c);return true}catch(e){toast('رمز غير صالح: '+e.message,1);return false}};step(t,'scan');
 if('BarcodeDetector' in window&&await cam()){const d=new BarcodeDetector({formats:['qr_code']});let busy=0;
  scanT=setInterval(async()=>{if(busy)return;busy=1;try{const r=await d.detect(vid);if(r[0]){if(await onCode(r[0].rawValue))clearInterval(scanT);else await sleep(1500)}}catch{}busy=0},250)}
 else toast('مسح الكاميرا غير متاح في هذا المتصفح — الصق نص الرمز بدلاً منه',1)};
$('#usepaste').onclick=()=>onCode?.(paste.value);$('#nxt').onclick=()=>onNext?.();
$('#mk').onclick=async()=>{lk.showModal();step('جارٍ تجهيز الرمز…','wait');await cam();
 try{const {peer,code}=await mesh.offer();linkPeer=peer;onCode=null;
  onNext=()=>scan(async c=>{await mesh.finish(peer,c);step('جارٍ الاتصال… ابقَ على نفس الشبكة','wait')},'الخطوة 2/2: امسح رمز الرد الظاهر على الجهاز الآخر');
  step('الخطوة 1/2: على الجهاز الآخر اضغط «مسح رمز جهاز» وامسح هذا الرمز','qr',code)}catch(e){toast('تعذّر إنشاء الرمز: '+e.message,1);closeLink()}};
$('#jn').onclick=()=>{lk.showModal();scan(async c=>{const {peer,code}=await mesh.answer(c);linkPeer=peer;onNext=null;step('الخطوة 2/2: اجعل الجهاز الأول يمسح هذا الرمز','qr',code)},'الخطوة 1/2: امسح الرمز الظاهر على الجهاز الأول')};
const pick=()=>{const f=[...$('#pick').files,...$('#pickdir').files];$('#sel').textContent=f.length?`${f.length} ملف · ${fmt(f.reduce((s,x)=>s+x.size,0))}`:''};
$('#pick').onchange=$('#pickdir').onchange=pick;
$('#go').onclick=()=>{const f=[...$('#pick').files,...$('#pickdir').files],t=$('#target').value;
 if(!mesh.peers.size)return toast('اربط جهازاً أولاً من صفحة الأجهزة',1);if(!f.length)return toast('اختر ملفات أولاً',1);
 const ps=[...mesh.peers.values()].filter(p=>open(p)&&(t==='*'||p.id===t));if(!ps.length)return toast('لا يوجد جهاز متصل مباشرة',1);
 ps.forEach(p=>tr.sendFiles(p,f));$('#pick').value=$('#pickdir').value='';pick();go('send')};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const i=+b.dataset.i;
 if(b.dataset.a==='p'){tr.all[i].paused=!tr.all[i].paused;sched()}else if(b.dataset.a==='c')tr.cancel(tr.all[i]);else if(b.dataset.a==='s')dl(hist[i].j)});
$('#dn').value=me.name;$('#sv').onclick=()=>{me.name=$('#dn').value.trim()||me.name;localStorage.dname=me.name;toast('تم الحفظ');mesh.name=me.name};
$('#clr').onclick=()=>{hist=[];localStorage.hist='[]';drawHist()};
let last=0,lt=performance.now();
setInterval(()=>{const t=tr.totals,n=performance.now(),c=t.in+t.out;$('#spd').textContent=((c-last)/1048576/((n-lt)/1000)).toFixed(2);last=c;lt=n;$('#sent').textContent=fmt(t.out);$('#recvd').textContent=fmt(t.in)},1000);
drawDevs();drawHist();sched();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
