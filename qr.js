// qr.js — مولّد QR صغير (Byte mode + تصحيح L) بدون مكتبات
const QR=(()=>{
const ECC=[0,7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30];
const BLK=[0,1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25];
const raw=v=>{let r=(16*v+128)*v+64;if(v>=2){const a=Math.floor(v/7)+2;r-=(25*a-10)*a-55;if(v>=7)r-=36}return r};
const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=z<<1^(z>>>7)*0x11d;z^=(y>>>i&1)*x}return z};
const rs=(d,n)=>{const g=Array(n).fill(0);g[n-1]=1;let r=1;
 for(let i=0;i<n;i++){for(let j=0;j<n;j++){g[j]=mul(g[j],r);if(j+1<n)g[j]^=g[j+1]}r=mul(r,2)}
 const o=Array(n).fill(0);for(const b of d){const f=b^o.shift();o.push(0);g.forEach((c,i)=>o[i]^=mul(c,f))}return o};
function make(text){
 const t=new TextEncoder().encode(text);let v=1;
 for(;;v++){if(v>40)throw Error('الرمز كبير جداً');if(4+(v<10?8:16)+8*t.length<=((raw(v)>>3)-ECC[v]*BLK[v])*8)break}
 const cap=(raw(v)>>3)-ECC[v]*BLK[v],bits=[],put=(x,n)=>{for(let i=n-1;i>=0;i--)bits.push(x>>>i&1)};
 put(4,4);put(t.length,v<10?8:16);t.forEach(b=>put(b,8));put(0,Math.min(4,cap*8-bits.length));while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));
 for(let p=0xec;data.length<cap;p^=0xec^0x11)data.push(p);
 const nb=BLK[v],el=ECC[v],rc=raw(v)>>3,ns=nb-rc%nb,sl=Math.floor(rc/nb),blocks=[];
 for(let i=0,k=0;i<nb;i++){const dl=sl-el+(i<ns?0:1),d=data.slice(k,k+dl);k+=dl;const e=rs(d,el);if(i<ns)d.push(0);blocks.push(d.concat(e))}
 const out=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!==sl-el||j>=ns)out.push(b[i])});
 const n=v*4+17,m=[...Array(n)].map(()=>Array(n).fill(false)),f=[...Array(n)].map(()=>Array(n).fill(false));
 const set=(x,y,d)=>{m[y][x]=d;f[y][x]=true};
 for(let i=0;i<n;i++){set(6,i,i%2==0);set(i,6,i%2==0)}
 const fin=(cx,cy)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy)),x=cx+dx,y=cy+dy;if(x>=0&&x<n&&y>=0&&y<n)set(x,y,d!=2&&d!=4)}};
 fin(3,3);fin(n-4,3);fin(3,n-4);
 if(v>1){const na=Math.floor(v/7)+2,st=v==32?26:Math.ceil((v*4+4)/(na*2-2))*2,pos=[6];for(let p=n-7;pos.length<na;p-=st)pos.splice(1,0,p);
  pos.forEach((cy,i)=>pos.forEach((cx,j)=>{if(!(i==0&&j==0||i==0&&j==na-1||i==na-1&&j==0))for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(cx+dx,cy+dy,Math.max(Math.abs(dx),Math.abs(dy))!=1)}))}
 const fmt=mk=>{const d=8|mk;let r=d;for(let i=0;i<10;i++)r=r<<1^(r>>>9)*0x537;const b=(d<<10|r)^0x5412,g=i=>(b>>>i&1)!=0;
  for(let i=0;i<=5;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));
  for(let i=0;i<8;i++)set(n-1-i,8,g(i));for(let i=8;i<15;i++)set(8,n-15+i,g(i));set(8,n-8,true)};
 fmt(0);
 if(v>=7){let r=v;for(let i=0;i<12;i++)r=r<<1^(r>>>11)*0x1f25;const b=v<<12|r;for(let i=0;i<18;i++){const d=(b>>>i&1)!=0,a=n-11+i%3,c=Math.floor(i/3);set(a,c,d);set(c,a,d)}}
 let k=0;const tot=out.length*8;
 for(let r=n-1;r>=1;r-=2){if(r==6)r=5;for(let vt=0;vt<n;vt++)for(let j=0;j<2;j++){const x=r-j,up=((r+1)&2)==0,y=up?n-1-vt:vt;if(!f[y][x]&&k<tot){m[y][x]=(out[k>>3]>>>(7-(k&7))&1)!=0;k++}}}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(!f[y][x]&&(x+y)%2==0)m[y][x]=!m[y][x];
 return m}
return{make}})();
function drawQR(cv,text){const m=QR.make(text),n=m.length,s=Math.max(2,Math.floor(Math.min(340,innerWidth-48)/(n+8)));
 cv.width=cv.height=(n+8)*s;const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.width);g.fillStyle='#000';
 m.forEach((r,y)=>r.forEach((d,x)=>d&&g.fillRect((x+4)*s,(y+4)*s,s,s)))}
