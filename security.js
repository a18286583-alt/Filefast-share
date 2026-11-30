// security.js — SHA-256 متدفق (يعمل حتى بدون HTTPS) + أدوات الهوية والـ PIN
const P=[];for(let n=2;P.length<64;n++)if(P.every(p=>n%p))P.push(n);
const K=P.map(p=>Math.floor((Math.cbrt(p)%1)*2**32)),H0=P.slice(0,8).map(p=>Math.floor((Math.sqrt(p)%1)*2**32));
const ror=(x,n)=>x>>>n|x<<32-n;
class Sha256{
 constructor(){this.h=Int32Array.from(H0);this.b=new Uint8Array(64);this.n=0;this.len=0;this.w=new Int32Array(64)}
 blk(d,o){const w=this.w,h=this.h;
  for(let t=0;t<16;t++,o+=4)w[t]=d[o]<<24|d[o+1]<<16|d[o+2]<<8|d[o+3];
  for(let t=16;t<64;t++){const a=w[t-15],b=w[t-2];w[t]=w[t-16]+(ror(a,7)^ror(a,18)^a>>>3)+w[t-7]+(ror(b,17)^ror(b,19)^b>>>10)|0}
  let[a,b,c,d2,e,f,g,hh]=h;
  for(let t=0;t<64;t++){const t1=hh+(ror(e,6)^ror(e,11)^ror(e,25))+(e&f^~e&g)+K[t]+w[t]|0,t2=(ror(a,2)^ror(a,13)^ror(a,22))+(a&b^a&c^b&c)|0;hh=g;g=f;f=e;e=d2+t1|0;d2=c;c=b;b=a;a=t1+t2|0}
  h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=d2;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=hh}
 update(d){this.len+=d.length;let i=0;
  if(this.n){while(i<d.length&&this.n<64)this.b[this.n++]=d[i++];if(this.n<64)return;this.blk(this.b,0);this.n=0}
  for(;i+64<=d.length;i+=64)this.blk(d,i);
  while(i<d.length)this.b[this.n++]=d[i++]}
 digest(){const l=this.len,p=new Uint8Array((l%64<56?64:128)-l%64),v=new DataView(p.buffer);p[0]=0x80;
  v.setUint32(p.length-8,Math.floor(l/0x20000000));v.setUint32(p.length-4,l<<3>>>0);this.update(p);
  return[...this.h].map(x=>(x>>>0).toString(16).padStart(8,'0')).join('')}
}
const rnd=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>b.toString(16).padStart(2,'0')).join('');
const newPin=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%1e6).padStart(6,'0');
const isApk=n=>/\.(apk|xapk|apks)$/i.test(n);
