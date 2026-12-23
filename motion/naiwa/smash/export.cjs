const preview=require('../../preview.cjs')('naiwa','smash')
// Run with Node and ffmpeg. The sheet excludes the jump offset, shadows and racket trails.
const {execFileSync}=require('node:child_process')
const {writeFileSync}=require('node:fs')
const assert=require('node:assert/strict')
const {render}=require('./model.cjs')
process.chdir(__dirname)
const S=336,cols=6,size=cols*S
const ticks=[0,3,5,7,9,11,13,14,16,18,20,22,24,26,27,28,29,30,31,32,33,34,35,36,37,38,39,41,44,47,51,54,56,59,64,70]
const roles=['预备','压低','压低','制动','蓄力','蹬地','蹬地','离地','抬臂','抬臂','抬臂','架拍','架拍','架拍','瞄球','瞄球','蓄满','转髋','领肘','引拍','加速','触球','压拍','穿过','随挥','内收','内收','卸力','定势','下落','准备落地','左脚着地','右脚落稳','缓冲','回弹','回稳']
const sheet=Buffer.alloc(size*size*4)
const images=ticks.map((_,i)=>render(i+1))
const fmt=a=>a.slice(0,2).map(v=>+v.toFixed(2))
const meta=ticks.map((tick,i)=>{
 const {rgba,tip,grip,feet}=images[i]
 const u=Math.max(0,Math.min(1,(tick-14)/40))
 const height=Math.round(116*4*u*(1-u))
 let n=0
 for(let y=0;y<S;y++){
   for(let x=0;x<S;x++)if(rgba[4*(y*S+x)+3]){
     n++
     assert(x>0&&y>0&&x<S-1&&y<S-1,'frame touches border '+(i+1))
   }
   rgba.copy(sheet,4*((S*Math.floor(i/cols)+y)*size+i%cols*S),y*S*4,(y+1)*S*4)
 }
 assert(n>8000)
 assert(!i||!rgba.equals(images[i-1].rgba))
 return {frame:i+1,phase:roles[i],tick,duration:(ticks[i+1]??80)-tick,height,
  head:fmt(tip),grip:fmt(grip),ankles:feet.map(f=>fmt(f.ankle))}
})
function bend({hip,knee,ankle}){
 const [x,y]=[hip,ankle].map(p=>Math.atan2(p[1]-knee[1],p[0]-knee[0]))
 return Math.abs(180-Math.abs(x-y)*180/Math.PI)
}
assert(images[21].feet.every(f=>bend(f)<7))
assert(meta[21].ankles[1][0]>meta[21].ankles[0][0])
assert(meta[31].ankles[1][1]<meta[31].ankles[0][1])
assert(meta[20].head[1]<meta[21].head[1]&&meta[21].head[1]<meta[22].head[1])
assert.equal(new Set(images.map(x=>x.rgba.toString('base64'))).size,36)
function ffmpeg(data,w,h,args){
 execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-s',w+'x'+h,'-pix_fmt','rgba','-framerate','60','-i','-',...args],{input:data})
}
const png=(data,w,h,name)=>{
 const result=execFileSync('ffmpeg',['-v','error','-f','rawvideo','-s',w+'x'+h,'-pix_fmt','rgba','-i','pipe:0','-f','image2pipe','-c:v','png','pipe:1'],{input:data,maxBuffer:8*1024*1024})
 writeFileSync(name,result)
}
png(sheet,size,size,'naiwa-smash.png')
writeFileSync('frames.json',JSON.stringify({cell:S,cols,origin:[168,282],rate:60,contact:22,freeze:3,frames:meta},null,2)+'\n')
// Separate stage preview. Keep the player's contact patch stationary on the court.
const {W,H,ground,canvas,rect,blit,bg}=require('./court.cjs')
function stage(i,trail){
 const {height,frame}=meta[i],dx=44,dy=ground-282-height
 const out=Buffer.from(bg)
 for(let y=-5;y<=5;y++){
   const r=Math.round((49-height*.14)*Math.sqrt(1-y*y/29))
   rect(out,W,212-r,ground+y,2*r,1,height>60?0x116e6b:0x0b585b)
 }
 if(trail&&frame>=21&&frame<=26){
   for(let j=8;j>=1;j--){
     const ghost=render(frame-j/10)
     blit(out,W,ghost.rgba,dx,dy,(9-j)*.035,ghost.parts)
   }
 }
 blit(out,W,images[i].rgba,dx,dy)
 return out
}
const scenes=meta.map((_,i)=>stage(i,true))
const samples=[]
for(let i=0;i<meta.length;i++){
 const count=meta[i].duration+(i===21?3:0)+(i===0?10:0)+(i===35?10:0)
 for(let n=0;n<count;n++)samples.push(scenes[i])
}
ffmpeg(Buffer.concat(samples),W,H,['-vf','scale=iw*2:ih*2:flags=neighbor,format=yuv420p','-c:v','libx264','-crf','15','-movflags','+faststart',preview('奶蛙-跳杀.mp4')])
ffmpeg(Buffer.concat(samples),W,H,['-filter_complex','setpts=2*PTS,fps=30,split[x][y];[x]palettegen=max_colors=256:stats_mode=full[p];[y][p]paletteuse=dither=none','-loop','0',preview('半速.gif')])
const grid=canvas(6*336,6*300)
for(let i=0;i<36;i++){
 const x=i%6*S,y=Math.floor(i/6)*300
 rect(grid,2016,x,y,336,300,i===21?0x1f4b57:0x132940)
 rect(grid,2016,x,y+292,336,1,0x395267)
 blit(grid,2016,images[i].rgba,x,y+7)
}
png(grid,2016,1800,'逐帧.png')
const previous=require('../reference/frames.json').frames
for(const [i,f] of meta.entries()){
 const old=previous[i]
 for(const k of ['frame','phase','tick','duration','height'])assert.equal(f[k],old[k])
 if(f.frame===22)assert(Math.hypot(f.head[0]-old.head[0],f.head[1]-old.head[1])<6)
 const [left,right]=f.ankles
 assert(Math.hypot(left[0]-right[0],left[1]-right[1])>=23,'ankles overlap in frame '+f.frame)
 for(const {knee,ankle} of images[i].feet)assert(knee[1]<ankle[1])
 if(f.frame<=6 || f.frame>=33)assert(f.ankles.every(a=>a[1]===274))
 if(f.frame===1 || f.frame===36)assert.equal(images[i].pitch,0)
}
console.log('36 distinct poses, contact',meta[21],'knee flexion',images[21].feet.map(bend))
const {readFileSync}=require('node:fs')
const court=execFileSync('ffmpeg',['-v','error','-f','rawvideo','-s',W+'x'+H,'-pix_fmt','rgba','-i','-','-frames:v','1','-f','image2pipe','-c:v','png','-'],{input:bg})
const view=readFileSync('viewer.template.html','utf8')
 .replace('/*ATLAS*/',readFileSync('naiwa-smash.png').toString('base64'))
 .replace('/*STANDARD*/',readFileSync('../../../characters/naiwa/design/v1/pixel/侧视母稿/奶蛙-侧视朝右-336.png').toString('base64'))
 .replace('/*PREVIOUS*/',readFileSync('../reference/naiwa-smash.png').toString('base64'))
 .replace('/*BG*/',court.toString('base64'))
 .replace('/*DATA*/',JSON.stringify(JSON.parse(readFileSync('frames.json'))))
writeFileSync('逐帧对照.html',view)
