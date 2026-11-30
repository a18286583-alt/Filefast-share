// transfer.js — إرسال/استقبال على أجزاء مع تحكم بالضغط، SHA-256، إيقاف/إلغاء
const CH=65536,HIGH=4<<20,sleep=ms=>new Promise(r=>setTimeout(r,ms)),tx=(p,m)=>p.dc.send(JSON.stringify(m));
class Transfer{
 constructor(ui){this.ui=ui;this.all=[];this.rx=new Map();this.w=new Map();this.totals={in:0,out:0}}
 wait(p,id){return new Promise(r=>this.w.set(p.id+':'+id,r))}
 resolve(p,id,v){const k=p.id+':'+id,r=this.w.get(k);if(r){this.w.delete(k);r(v)}}
 mk(o){const j={done:0,speed:0,lt:performance.now(),lb:0,...o};this.all.push(j);this.ui.job(j);return j}
 prog(j,n,d){this.totals[d]+=n;const t=performance.now();if(t-j.lt>500){j.speed=(j.done-j.lb)/((t-j.lt)/1000);j.lt=t;j.lb=j.done}this.ui.job(j)}
 fin(j){if(j.fin)return;j.fin=1;this.ui.job(j);this.ui.end(j)}
 sendFiles(p,files){
  const jobs=[...files].map(f=>this.mk({id:rnd(6),name:f.webkitRelativePath||f.name,size:f.size,dir:'out',peer:p,state:'waiting',f}));
  p.q2=(p.q2||Promise.resolve()).then(async()=>{for(const j of jobs){try{await this.one(p,j)}catch(e){j.state='failed';try{tx(p,{t:'cancel',id:j.id})}catch{}}this.fin(j)}});
 }
 async one(p,j){
  if(j.cancel){j.state='cancelled';return}
  if(p.dc?.readyState!=='open'){j.state='failed';return}
  const dc=p.dc,h=new Sha256(),why=d=>j.cancel?'cancelled':j.dead?'failed':d;
  j.state='asking';tx(p,{t:'offer',id:j.id,name:j.name,size:j.size,mime:j.f.type});
  if(!await this.wait(p,j.id)){j.state=why('rejected');return}
  j.state='sending';let off=0;
  while(off<j.size){
   if(j.cancel){tx(p,{t:'cancel',id:j.id});j.state='cancelled';return}
   while(j.paused&&!j.cancel)await sleep(150);
   if(dc.readyState!=='open'){j.state='failed';return}
   if(dc.bufferedAmount>HIGH)await Promise.race([new Promise(r=>dc.onbufferedamountlow=r),sleep(100)]);
   const b=await j.f.slice(off,off+CH).arrayBuffer();
   h.update(new Uint8Array(b));dc.send(b);off+=b.byteLength;j.done=off;this.prog(j,b.byteLength,'out');
  }
  j.state='verifying';tx(p,{t:'end',id:j.id,sha:h.digest()});
  const ack=await this.wait(p,j.id);j.state=why(ack?'done':'hash');
 }
 cancel(j){
  if(j.dir==='out'){j.cancel=true;this.resolve(j.peer,j.id,false)}
  else if(this.rx.get(j.peer.id)===j){tx(j.peer,{t:'cancel',id:j.id});this.drop(j,'cancelled')}
 }
 drop(j,s){j.state=s;j.parts=[];j.w?.abort?.().catch(()=>{});this.rx.delete(j.peer.id);this.fin(j)}
 sweep(){
  for(const j of this.all)if(!j.fin&&j.peer.dc?.readyState!=='open'&&['asking','sending','verifying','receiving'].includes(j.state)){
   j.dead=true;this.resolve(j.peer,j.id,false);if(j.dir==='in')this.drop(j,'failed')}
 }
 async onMsg(p,d){
  if(typeof d!=='string'){
   const j=this.rx.get(p.id);if(!j||j.state!=='receiving')return;
   j.h.update(new Uint8Array(d));j.done+=d.byteLength;
   if(j.w)j.chain=j.chain.then(()=>j.w.write(d)).catch(()=>{j.err=1});else j.parts.push(d);
   return this.prog(j,d.byteLength,'in');
  }
  const m=JSON.parse(d);
  if(m.t==='offer'){
   const j=this.mk({id:m.id,name:String(m.name).slice(0,300),size:+m.size||0,mime:m.mime,dir:'in',peer:p,state:'asking',parts:[],h:new Sha256()});
   this.rx.set(p.id,j);
   const r=await this.ui.ask(p,j);
   if(j.fin)return;
   if(!r){tx(p,{t:'no',id:m.id});return this.drop(j,'rejected')}
   j.w=r.w;j.chain=Promise.resolve();j.state='receiving';tx(p,{t:'ok',id:m.id});
  }else if(m.t==='ok'||m.t==='no')this.resolve(p,m.id,m.t==='ok');
  else if(m.t==='ack')this.resolve(p,m.id,m.ok);
  else if(m.t==='end'){
   const j=this.rx.get(p.id);if(!j||j.id!==m.id)return;
   let ok=j.h.digest()===m.sha&&j.done===j.size&&!j.err;j.state='verifying';
   try{if(j.w){await j.chain;await j.w.close()}else j.blob=new Blob(j.parts,{type:j.mime||'application/octet-stream'})}catch{ok=false}
   j.parts=[];if(!ok)j.blob=null;tx(p,{t:'ack',id:m.id,ok});this.rx.delete(p.id);j.state=ok?'done':'hash';this.fin(j);
  }else if(m.t==='cancel'){
   const o=this.all.find(x=>x.dir==='out'&&x.id===m.id&&x.peer===p);
   if(o){o.cancel=true;this.resolve(p,m.id,false)}
   const j=this.rx.get(p.id);if(j&&j.id===m.id)this.drop(j,'cancelled');
  }
 }
}
