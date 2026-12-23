const assert=require('node:assert/strict'),S=336
const W=448,H=440,ground=401
function canvas(w,h){return Buffer.alloc(w*h*4)}
function rect(b,w,x,y,a,h,color){
 for(let j=Math.max(0,y);j<Math.min(b.length/(4*w),y+h);j++)for(let i=Math.max(0,x);i<Math.min(w,x+a);i++)b.writeUInt32BE(color*256+255,(j*w+i)*4)
}
function blit(out,w,img,x,y,alpha=1,mask=null){
 for(let n=0;n<S*S;n++){
   if(!img[n*4+3]||mask&&mask[n]!==7)continue
   const tx=x+n%S,ty=y+Math.floor(n/S),d=(ty*w+tx)*4
   assert(tx>=0&&tx<w&&d>=0&&d<out.length)
   if(alpha===1)out.writeUInt32BE(img.readUInt32BE(n*4),d)
   else for(let k=0;k<3;k++)out[d+k]=Math.round(out[d+k]*(1-alpha)+img[n*4+k]*alpha)
 }
}
const bg=canvas(W,H)
const bar=(...args)=>rect(bg,W,...args)
bar(0,0,W,H,0x0c1b34)
for(let y=0;y<16;y++)bar(0,16*y,W,16,0x0e1c35+0x010203*y)
for(let y=0;y<5;y++){
 for(let x=-10;x<W;x+=18){
   const xx=x+(y%2)*9
   bar(xx,221+y*16,15,10,0x192946)
   bar(xx,221+y*16,15,2,0x2c4160)
   bar(xx+2,219+y*16,11,2,0x2c4160)
 }
}
bar(0,279,W,68,0x152542)
bar(0,283,W,2,0x547393)
bar(0,290,W,45,0x1a3556)
for(const x of [20,40,60,358,378,398])for(let i=0;i<17;i++)bar(x+17-i,304+i,10,1,0x254b69)
bar(0,341,W,3,0x49749a)
for(let y=0;y<12;y++)bar(0,347+y*8,W,8,0x137d78+y*0x010302)
bar(0,349,W,2,0xa1ddc7)
bar(0,416,W,4,0xc6f2dc)
for(let i=0;i<90;i++){
  bar(114-i,351+i,4,1,0xa1ddc7)
  bar(334+i,351+i,4,1,0xa1ddc7)
}
module.exports={W,H,ground,canvas,rect,blit,bg}
