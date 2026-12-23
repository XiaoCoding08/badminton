// Pack the authored sprite into a game cell, with the same foot line as other actions.
const fs=require('node:fs'),{PNG}=require('pngjs')
const assert=require('node:assert/strict')
process.chdir(__dirname)
const src=PNG.sync.read(fs.readFileSync('奶蛙-侧视原稿.png'))
const cell=336,base=282,h=180,w=82,middle=168
const source=[124,89,703,1506]
const figure=new PNG({width:w,height:h})
const read=(im,x,y)=>4*(im.width*y+x)
function save(name,p){fs.writeFileSync(name+'.png',PNG.sync.write(p))}
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const x1=source[0]+x*source[2]/w, x2=source[0]+(x+1)*source[2]/w
 const y1=source[1]+y*source[3]/h, y2=source[1]+(y+1)*source[3]/h
 let sum=0,c=[0,0,0]
 for(let v=Math.floor(y1);v<y2;v++)for(let u=Math.floor(x1);u<x2;u++){
   const j=read(src,u,v),a=(Math.min(u+1,x2)-Math.max(u,x1))*(Math.min(v+1,y2)-Math.max(v,y1))*src.data[j+3]/255
   sum+=a
   for(let k=0;k<3;k++)c[k]+=a*src.data[j+k]
 }
 const i=read(figure,x,y)
 if(sum>.5*(x2-x1)*(y2-y1)){
   for(let k=0;k<3;k++)figure.data[i+k]=Math.round(c[k]/sum)
   figure.data[i+3]=255
 }
}
const positions=[]
for(const [suffix,right] of [['左',false],['右',true]]){
 const out=new PNG({width:cell,height:cell})
 const top=base-h,left=middle-w/2
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const j=read(figure,right?w-1-x:x,y)
   out.data.writeUInt32BE(figure.data.readUInt32BE(j),read(out,left+x,top+y))
 }
 const visible=Array.from({length:cell},(_,y)=>out.data.subarray(y*4*cell,(y+1)*4*cell).some((b,i)=>i%4===3&&b))
 assert.equal(visible.indexOf(true),top);assert.equal(visible.lastIndexOf(true),base-1)
 save('奶蛙-侧视朝'+suffix+'-336',out)
 positions.push(out)
}
const preview=new PNG({width:112*4,height:200*4})
for(let y=0;y<preview.height;y++)for(let x=0;x<preview.width;x++){
 const j=read(positions[0],112+(x>>2),92+(y>>2))
 preview.data.writeUInt32BE(positions[0].data.readUInt32BE(j),read(preview,x,y))
}
const review=require('../../../../../../motion/preview.cjs')('naiwa','standard')
save(review('奶蛙-侧视放大预览'),preview)
