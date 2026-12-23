const fs=require('node:fs'),{execFileSync}=require('node:child_process')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
process.chdir(__dirname)
const {frames,cell,rate}=require('./关节.json')
const original='../wavespeed-engineer-steps-4s/跳杀36帧-快收/透明图集.png'
const file='透明图集.png'
const ff=(args,input)=>execFileSync('ffmpeg',['-loglevel','error','-y',...args],{input,maxBuffer:128*1024*1024})
async function run(){
 const sprite=await loadImage(file)
 const timed=[],stills=[]
 const p=createCanvas(4*320,2*320).getContext('2d')
 let min=cell
 for(const [i,f] of frames.entries()){
  const c=createCanvas(cell,cell).getContext('2d')
  c.clearRect(0,0,cell,cell)
  c.drawImage(sprite,(i%6)*cell,Math.floor(i/6)*cell,cell,cell,0,0,cell,cell)
  const a=c.getImageData(0,0,cell,cell).data
  let x0=cell,x1=0,y0=cell,y1=0
  for(let j=3;j<a.length;j+=4)if(a[j]>=96){
   const x=(j>>2)%cell,y=Math.floor((j>>2)/cell)
   x0=Math.min(x,x0);y0=Math.min(y,y0);x1=Math.max(x,x1);y1=Math.max(y,y1)
  }
  min=Math.min(min,x0,y0,cell-1-x1,cell-1-y1)
  if(f.start!==timed.length||f.index!==i+1||f.rig.rightArm.length!==(i>=14&&i<=21?2:4))throw Error('Pose '+i)
  c.save()
  c.globalCompositeOperation='destination-over'
  c.fillStyle='#416179';c.fillRect(0,356,384,1)
  c.fillStyle='#1c384c';c.fillRect(0,357,384,27)
  c.fillStyle='#162c40';c.fillRect(0,0,384,384);c.restore()
  const buf=Buffer.from(c.getImageData(0,0,cell,cell).data.buffer)
  stills.push(buf)
  const j=[0,7,10,11,12,14,20,35].indexOf(i)
  if(j>=0)p.drawImage(c.canvas,(j%4)*320,Math.floor(j/4)*320,320,320)
  for(let n=0;n<f.ticks;n++)timed.push(buf)
 }
 console.log('Cells',stills.length,'ticks',timed.length,'clearance',min)
 if(min<5)throw Error('Clipped')
 fs.writeFileSync('关键帧.png',p.canvas.toBuffer('image/png'))
 const raw=fps=>['-f','rawvideo','-pix_fmt','rgba','-s','384x384','-framerate',String(fps),'-i','-']
 ff([...raw(rate),'-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','12','-movflags','+faststart','机械师-骨骼跳杀.mp4'],Buffer.concat(timed))
 function gif(tempo,label){
  let data=ff([...raw(25),'-filter_complex','split[s][p];[p]palettegen[pal];[s][pal]paletteuse=dither=bayer:bayer_scale=4','-loop','0','-f','gif','-'],Buffer.concat(stills))
  let off=0,t=0
  for(const f of frames){
   off=data.indexOf(Buffer.from([33,249,4]),off)
   if(off<0)throw Error('GIF frames')
   const delay=Math.max(2,Math.round((f.start+f.ticks)*100/tempo)-t)
   data.writeUInt16LE(delay+(f.index===36?42:0),off+4)
   off+=8;t+=delay
  }
  fs.writeFileSync(label+'.gif',data)
 }
 gif(rate,'循环');gif(rate/2,'半速')
 const html=fs.readFileSync('compare.template.html','utf8')
  .replace('/*META*/',JSON.stringify(frames.map(({start,ticks,phase,rig})=>({start,ticks,phase,rig}))))
  .replace('RIGIMAGE',fs.readFileSync(file).toString('base64')).replace('VIDEOIMAGE',fs.readFileSync(original).toString('base64'))
 fs.writeFileSync('逐帧对照.html',html)
}
run().catch(e=>{console.error(e);process.exitCode=1})
