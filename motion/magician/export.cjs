// Generate the independent review sheet, never overwrite live game cells.
const {createCanvas,loadImage,ImageData}=require('@napi-rs/canvas')
const {writeFileSync,readFileSync}=require('node:fs')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {createRig,unit,sheet}=require('./rig.cjs')
const {angle,distance}=require('./skeleton.cjs')
const {bg,W,H,ground}=require('../naiwa/smash/court.cjs')
const size=336
const point=([x,y])=>[168+x*unit,282+y*unit].map(v=>+v.toFixed(2))
const surface=(w,h)=>createCanvas(w,h).getContext('2d')
const png=c=>c.canvas.toBuffer('image/png')
const save=(name,c)=>writeFileSync(name,png(c))
function exportAction(opts){
 main(opts).catch(e=>{console.error(e);process.exitCode=1})
}
module.exports={exportAction}
async function main({id,title,skeleton,ticks,phases,contact=null,freeze=0,end,height=()=>0,validate,stride,speed}){
 const preview=require('../preview.cjs')('magician',id)
 const out=name=>join(__dirname,id,name)
 const count=ticks.length,cols=count===16?4:6,rows=count/cols
 const at=i=>[i%cols*size,Math.floor(i/cols)*size]
 const jumping=id==='smash',crop=jumping?0:140,running=!!stride
 const rig=await createRig(skeleton),images=ticks.map((_,i)=>rig(i+1))
 assert.equal(phases.length,count)
 const atlas=surface(size*cols,size*rows),court=surface(W,H)
 court.putImageData(new ImageData(new Uint8ClampedArray(bg),W,H),0,0)
 const gridLeft=24
 const grid=surface(cols*288,rows*252)
 const frames=images.map(({s,canvas},i)=>{
  const rgba=canvas.getContext('2d').getImageData(0,0,size,size).data
  let pixels=0,sole=0
  for(let p=3;p<rgba.length;p+=4){
   if(!rgba[p])continue
   const n=p>>2,x=n%size,y=Math.floor(n/size)
   assert(x>0&&y>0&&x<size-1&&y<size-1,'cropped frame '+s.f)
   assert(x>=gridLeft&&x<gridLeft+288&&y>=46&&y<298,'cropped grid '+s.f)
   if(rgba[p]>127){pixels++;sole=Math.max(sole,y)}
  }
  assert(pixels>3500,'empty frame '+s.f)
  if(running&&!s.support)assert(sole<281,'airborne boot '+s.f)
  else if(!s.height)assert(Math.abs(sole-281)<=2,'ground contact '+s.f+' '+sole)
  atlas.drawImage(canvas,...at(i))
  const x=i%cols*288,y=Math.floor(i/cols)*252
  grid.fillStyle=s.f===contact?'#284863':i%2?'#202e46':'#17273d';grid.fillRect(x,y,288,252)
  grid.fillStyle='#587492';grid.fillRect(x,y+237,288,1)
  grid.fillStyle='#ffe297';grid.font='bold 15px monospace';grid.fillText(String(s.f).padStart(2,'0'),x+12,y+24)
  grid.drawImage(canvas,gridLeft,46,288,252,x,y,288,252)
  const chains=[[s.left.ankle,s.left.knee,s.left.hip,s.hip,s.right.hip,s.right.knee,s.right.ankle],
   [s.hip,s.spine,s.neck],[s.spine,s.free,s.joint,s.hand],[s.spine,s.arm,s.elbow,s.grip,s.tip]]
  return {frame:s.f,phase:phases[i],tick:ticks[i],duration:(ticks[i+1]??end)-ticks[i],height:s.height,
   ...(running?{support:s.support,distance:i*stride/count}:{}),
   racket:s.hidden?null:point(s.tip),grip:point(s.grip),chains:chains.map(chain=>chain.map(point))}
 })
 assert.equal(new Set(images.map(img=>png(img.canvas.getContext('2d')).toString('base64'))).size,count)
 // Keep both legs the same length through the scissor and return to a soft stance.
 const segment=distance(images[0].s.left.hip,images[0].s.left.knee)
 for(const {s} of images)for(const leg of [s.left,s.right]){
  assert(Math.abs(distance(leg.hip,leg.knee)-segment)<.001,'thigh stretch '+s.f)
  assert(Math.abs(distance(leg.knee,leg.ankle)-segment)<.001,'shin stretch '+s.f)
  if(!running&&(s.f===1||s.f===count)){
   const bend=angle(leg.knee,leg.ankle)-angle(leg.hip,leg.knee)
   assert(bend>5&&bend<16,'guard knee '+s.f)
  }
 }
 validate(images,contact)
 const heights=Array.from({length:ticks.at(-1)+1},(_,t)=>height(t))
 const data={heights,cell:size,cols,origin:[168,282],rate:60,contact,freeze,frames}
 if(running){
  const landing=frames.find(f=>f.support)
  const {ankle}=images[landing.frame-1].s[landing.support]
  Object.assign(data,{stride,speed,unit,mark:landing.distance+ankle[0]+6.45})
 }
 save(out('magician-'+id+'.png'),atlas)
 save(out('逐帧.png'),grid)
 writeFileSync(out('frames.json'),JSON.stringify(data,null,2)+'\n')
 const ref=surface(size,size)
 ref.drawImage(await loadImage(sheet),680,0,400,887,168-(896-680)*unit/14,282-850*unit/14,400*unit/14,887*unit/14)
 let view=readFileSync(join(__dirname,'viewer.template.html'),'utf8')
  .replaceAll('{{title}}',title).replaceAll('{{count}}',count).replaceAll('{{cols}}',cols)
  .replace('{{jump}}',jumping||running?'':'hidden').replace('{{height}}',H-crop)
  .replace('{{toggle}}',running?'地面标线':'显示跳跃高度')
  .replace('{{focus}}',running?'看着地':'看触球')
  .replace('{{note}}',running?'左右脚各 8 帧 · 按场地位移循环':'预览含触球顿帧，未叠加残影')
  .replace('/*DATA*/',JSON.stringify(data))
 for(const [key,c] of Object.entries({ATLAS:atlas,BG:court,STANDARD:ref}))view=view.replace('/*'+key+'*/',png(c).toString('base64'))
 writeFileSync(out('逐帧对照.html'),view)
 const context=surface(W,H),samples=[]
 for(const [i,f] of frames.entries()){
  const duration=f.duration+(f.frame===contact?freeze:0)+(!running&&[1,count].includes(f.frame)?10:0)
  for(let t=0;t<duration;t++){
   const h=height(f.tick+Math.min(t,f.duration-1))
   context.drawImage(court.canvas,0,0)
   if(running){
    context.fillStyle='#79d7c3'
    const gap=stride*unit/2
    for(let x=212+(data.mark-f.distance)*unit-2*gap;x<W;x+=gap)context.fillRect(Math.round(x)-1,ground+8,3,7)
   }
   context.fillStyle='#095b5e';context.beginPath();context.ellipse(212,ground,49-h*.14,5,0,0,Math.PI*2);context.fill()
   context.drawImage(images[i].canvas,44,ground-282-h)
   samples.push(Buffer.from(context.getImageData(0,0,W,H).data))
  }
 }
 const filter='crop=iw:ih-'+crop+':0:'+crop+','
 const encode=args=>execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-s',W+'x'+H,'-pix_fmt','rgba','-framerate','60','-i','-',...args],{input:Buffer.concat(samples)})
 encode(['-vf',filter+'loop=loop='+(running?7:2)+':size='+samples.length+',scale=iw*2:ih*2:flags=neighbor,format=yuv420p','-c:v','libx264','-crf','15','-movflags','+faststart',preview('幻牌魔术师-'+(jumping?'跳杀':title)+'.mp4')])
 encode(['-filter_complex',filter+'setpts=2*PTS,fps=30,split[x][y];[x]palettegen[p];[y][p]paletteuse=dither=none','-loop','0',preview('半速.gif')])
 if(running)console.log(title,count,'poses, stride',stride,'units')
 else console.log(title,count,'poses. Contact in court units:',images[contact-1].s.tip,'sheet px:',frames[contact-1].racket)
}
