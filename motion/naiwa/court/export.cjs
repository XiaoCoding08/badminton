const preview=require('../../preview.cjs')('naiwa','court')
// Run node export.cjs. Atlas cells never contain court, shadow, ball or trails.
const assert=require('node:assert/strict')
const {readFileSync,writeFileSync}=require('node:fs')
const {execFileSync}=require('node:child_process')
const {PNG}=require('pngjs')
const {ground,lift,run,frame,poseAt}=require('./motion.cjs')
const {render}=require('../smash/model.cjs')
const court=require('../smash/court.cjs')
process.chdir(__dirname)
const {W,canvas,rect,blit}=court
const S=336,cols=6,width=S*cols,H=340,Y=court.ground-(court.H-H)
const bg=court.bg.subarray(W*(court.H-H)*4)
const rest=render(1).rgba
const png=(data,width,height)=>PNG.sync.write({data,width,height})
const round=v=>+v.toFixed(3)
const point=p=>p.slice(0,2).map(round)
const tick=ms=>Math.round(ms*.06)
const meta={cell:S,cols,origin:[168,282]}
const assets={bg:png(bg,W,H).toString('base64')}
function runningCourt(i){
 // The court lines travel with the feet. The more distant stands drift slowly.
 const buf=Buffer.from(bg)
 const bar=(...args)=>rect(buf,W,...args)
 for(let y=119;y<179;y++)for(let x=0;x<W;x++){
   const u=18+(x+Math.round(i*36/16))%18
   buf.writeUInt32BE(bg.readUInt32BE(4*(y*W+u)),4*(y*W+x))
 }
 bar(0,204,W,18,0x1a3556)
 for(let x=-9*i;x<W;x+=144)for(let y=0;y<17;y++){
   for(const dx of [0,20,40])bar(x+dx+17-y,204+y,10,1,0x254b69)
 }
 for(let y=251;y<H;y++){
   const base=bg.readUInt32BE(4*y*W)>>>8
   bar(0,y,W,1,base)
   const slope=1+(y-Y)/290
   for(let x=80-i*run.distance*3;x<W+60;x+=run.stride*3){
     bar(Math.round(W/2+(x-W/2)*slope),y,4,1,0x87d9c9)
   }
 }
 return buf
}
function stage(action,f,image,shift){
 const buf=action===run?runningCourt(f-1):Buffer.from(bg)
 const cx=212+shift
 for(let y=-5;y<=5;y++){
   const r=Math.round(46*Math.sqrt(1-y*y/29))
   rect(buf,W,cx-r,Y+y,r*2,1,0x0b585b)
 }
 if(action===run)assets.track.push(png(buf,W,H).toString('base64'))
 else if(f>=action.contact&&f<=(action===ground?13:9)){
   for(let j=7;j>0;j--){
     const g=frame(action,f-j/9)
     blit(buf,W,g.rgba,44,Y-282,(8-j)*.03,g.parts)
   }
 }
 blit(buf,W,image.rgba,44,Y-282)
 return buf
}
function video(buffer,w,args,rate=60){
 execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-s',w+'x'+H,'-pix_fmt','rgba','-framerate',String(rate),'-i','-',...args],{input:buffer})
}
function checkRun(i,parts,bottom){
 const sole=parts.subarray(281*S,282*S),j=i%8
 const support=i<8?3:4
 assert(!sole.includes(7-support),'wrong supporting foot at F'+(i+1))
 if(j>=1&&j<=5){
   // Even with the heel raised, the tip of the toe must stay planted.
   assert.equal(sole.lastIndexOf(support)+(j-1)*run.distance*3,218)
   return support===3?'right':'left'
 }
 assert(bottom<281,'unexpected contact at F'+(i+1))
 return 'air'
}
function exportAction(key,action){
 const {labels,name,contact,hold,ms}=action,n=labels.length
 assert.equal(ms.length,n+1)
 const running=action===run
 if(running)assets.track=[]
 else assert.equal(ms[contact-1],0)
 const height=Math.ceil(n/cols)*S,sheet=canvas(width,height)
 const grid=canvas(width,height/S*300)
 const scenes=[],images=[]
 const frames=labels.map((phase,i)=>{
   const f=i+1,img=frame(action,f),{rgba,parts,grip,tip,feet}=img
   assert(ms[i+1]>ms[i])
   if(!running&&(i===0||f===n))assert(rgba.equals(rest))
   if(running||f<n)assert(!images.some(other=>other.equals(rgba)))
   images.push(rgba)
   let bottom=0
   for(let k=0;k<S*S;k++)if(rgba[k*4+3]){
     bottom=Math.floor(k/S)
     assert(k%S>0&&k%S<S-1&&bottom>0&&bottom<282,'bounds '+key+f)
     if(parts[k]===7)assert(bottom<281)
   }
   if(!running)assert.equal(bottom,281)
   const ankles=feet.map(leg=>point(leg.ankle))
   const shift=running?0:Math.round(poseAt(action,f).pose.x*.65)
   const travel=running?{distance:i*run.distance,support:checkRun(i,parts,bottom)}:{}
   if(action===ground){
     assert.deepEqual(ankles[0],[186,274])
     if(f>=16&&f<=19)assert(!parts.includes(7))
   }else if(action===lift){
     const [left,right]=ankles
     assert.deepEqual(left,[186,274],'left support foot moved at F'+f)
     const sole=parts.subarray(281*S,282*S)
     assert(sole.includes(4),'left foot lost ground contact at F'+f)
     const planted=f>=5&&f<=13
     assert.equal(sole.includes(3),planted||f===1||f===n,'right foot contact at F'+f)
     if(planted)assert.deepEqual(right,[231,274])
   }
   const x=i%cols*S,row=Math.floor(i/cols)
   for(let y=0;y<S;y++)rgba.copy(sheet,4*((row*S+y)*width+x),y*S*4,(y+1)*S*4)
   rect(grid,width,x,row*300,S,300,(running?i%8===1:f===contact)?0x1f4b57:0x132940)
   rect(grid,width,x,row*300+289,S,1,0x395267)
   blit(grid,width,rgba,x,row*300+7)
   scenes.push(stage(action,f,img,shift))
   return {frame:f,phase,ms:round(ms[i]),durationMs:round(ms[i+1]-ms[i]),head:point(tip),grip:point(grip),ankles,shift,...travel}
 })
 const y=frames.map(f=>f.head[1])
 if(action===ground)assert(y[7]>y[8]&&y[8]<y[9])
 else if(action===lift){
   for(let i=6;i<12;i++)assert(y[i]<y[i-1])
   const x=frames.map(f=>f.ankles[1][0])
   for(let i=1;i<5;i++)assert(x[i]>x[i-1],'right foot must move forward')
   for(let i=13;i<n;i++)assert(x[i]<x[i-1],'right foot must recover')
 }
 if(running){
   assert(frame(run,n+1).rgba.equals(images[0]))
   for(let i=0;i<8;i++)assert.deepEqual(frames[i].ankles,[...frames[i+8].ankles].reverse())
   meta[key]={name,loop:true,stride:run.stride,previewSpeed:run.previewSpeed,frames}
 }else meta[key]={name,contact,hold,frames}
 const atlas=png(sheet,width,height)
 assets[key]=atlas.toString('base64')
 writeFileSync('naiwa-'+key+'.png',atlas)
 writeFileSync(name+'逐帧.png',png(grid,width,height/S*300))
 if(running){
   const fps=run.previewSpeed/run.distance
   const cycle=Buffer.concat(scenes)
   video(Buffer.concat(Array(5).fill(cycle)),W,['-vf','fps=60,scale=iw*2:ih*2:flags=neighbor,format=yuv420p','-c:v','libx264','-crf','15','-movflags','+faststart',preview('奶蛙-'+name+'.mp4')],fps)
   video(cycle,W,['-filter_complex','split[x][y];[x]palettegen[p];[y][p]paletteuse=dither=none','-loop','0',preview('跑步半速.gif')],fps/2)
   console.log(name,n,'frames, stride',run.stride,'units')
   return
 }
 const starts=ms.map(tick)
 function scene(t){
   const i=starts.findIndex(start=>start>t)
   return scenes[i<0?n-1:Math.max(0,i-1)]
 }
 const samples=[]
 for(let t=starts[0]-15;t<starts[n]+15;t++)samples.push(scene(t))
 video(Buffer.concat(samples),W,['-vf','scale=iw*2:ih*2:flags=neighbor,format=yuv420p','-c:v','libx264','-crf','15','-movflags','+faststart',preview('奶蛙-'+name+'.mp4')])
 console.log(name,n,'frames, contact',frames[contact-1].head,'hold',frames[hold-1].durationMs)
 return scene
}
const a=exportAction('ground',ground),b=exportAction('lift',lift)
exportAction('run',run)
writeFileSync('frames.json',JSON.stringify(meta,null,2)+'\n')
const pair=[],liftPreview=[]
for(let t=-36;t<55;t++){
 const out=canvas(2*W,H),left=a(t),right=b(t)
 liftPreview.push(right)
 for(let y=0;y<H;y++){
   left.copy(out,8*W*y,4*W*y,4*W*(y+1))
   right.copy(out,8*W*y+4*W,4*W*y,4*W*(y+1))
 }
 rect(out,W*2,W-2,0,4,H,0x091322)
 pair.push(out)
}
const slow=['-filter_complex','setpts=2*PTS,fps=30,split[x][y];[x]palettegen[p];[y][p]paletteuse=dither=none','-loop','0']
video(Buffer.concat(pair),W*2,[...slow,preview('半速.gif')])
video(Buffer.concat(liftPreview),W,[...slow,preview('挑球半速.gif')])
writeFileSync('逐帧对照.html',readFileSync('viewer.template.html','utf8').replace('/*DATA*/',JSON.stringify({meta,assets})))
