// webrtc.js — اتصال WebRTC مباشر (DTLS) بإشارة يدوية عبر QR: لا خادم ولا إنترنت. iceServers فارغ = الشبكة المحلية فقط.
const gz=async(u,C)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new C('deflate-raw'))).arrayBuffer());
async function pack(o){let u=new TextEncoder().encode(JSON.stringify(o));const z=!!window.CompressionStream;if(z)u=await gz(u,CompressionStream);return(z?'Z':'R')+btoa(String.fromCharCode(...u))}
async function unpack(s){s=s.trim();if(!/^[ZR][A-Za-z0-9+/=]+$/.test(s))throw Error('ليس رمز SHARE HUB');
 let u=Uint8Array.from(atob(s.slice(1)),c=>c.charCodeAt(0));if(s[0]==='Z')u=await gz(u,DecompressionStream);
 const o=JSON.parse(new TextDecoder().decode(u));if(typeof o.s!=='string'||!o.s.startsWith('v=0'))throw Error('ليس رمز SHARE HUB');return o}
// نُبقي مرشّحي IPv4/UDP فقط لتصغير الرمز
const strip=sdp=>sdp.split(/\r?\n/).filter(l=>{if(!l.startsWith('a=candidate'))return l;const f=l.split(' ');return f[2].toLowerCase()==='udp'&&!f[4].includes(':')}).join('\r\n')+'\r\n';
const gathered=pc=>new Promise(r=>{const f=()=>{if(pc.iceGatheringState==='complete'){pc.removeEventListener('icegatheringstatechange',f);r()}};pc.addEventListener('icegatheringstatechange',f);f();setTimeout(r,3000)});
class Mesh{
 constructor(o){Object.assign(this,o);this.peers=new Map()}
 mk(name){
  const id=rnd(6),pc=new RTCPeerConnection({iceServers:[]}),p={id,name,pc,dc:null,state:'connecting'};this.peers.set(id,p);
  pc.onconnectionstatechange=()=>{p.state=pc.connectionState;
   if(p.state==='failed'){this.on('error','فشل الاتصال المباشر بـ '+p.name+' — تأكد أن الجهازين على نفس الشبكة/الهوتسبوت وأن «عزل العملاء» معطّل');this.drop(id)}
   else if(p.state==='closed')this.drop(id);this.on('peers')};
  return p}
 bind(p,dc){dc.binaryType='arraybuffer';dc.bufferedAmountLowThreshold=1<<20;p.dc=dc;dc.onopen=dc.onclose=()=>this.on('peers');dc.onmessage=e=>this.on('msg',p,e.data)}
 drop(id){const p=this.peers.get(id);if(!p)return;this.peers.delete(id);try{p.dc?.close();p.pc.close()}catch{}this.on('peers')}
 async offer(){const p=this.mk('جهاز');this.bind(p,p.pc.createDataChannel('f'));
  await p.pc.setLocalDescription(await p.pc.createOffer());await gathered(p.pc);
  return{peer:p,code:await pack({s:strip(p.pc.localDescription.sdp),n:this.name})}}
 async answer(code){const o=await unpack(code),p=this.mk(String(o.n).slice(0,30));p.pc.ondatachannel=e=>this.bind(p,e.channel);
  try{await p.pc.setRemoteDescription({type:'offer',sdp:o.s});await p.pc.setLocalDescription(await p.pc.createAnswer());await gathered(p.pc)}catch(e){this.drop(p.id);throw e}
  return{peer:p,code:await pack({s:strip(p.pc.localDescription.sdp),n:this.name})}}
 async finish(p,code){const a=await unpack(code);p.name=String(a.n).slice(0,30);await p.pc.setRemoteDescription({type:'answer',sdp:a.s});this.on('peers')}
}
