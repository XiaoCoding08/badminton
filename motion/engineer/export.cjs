const preview=require('../preview.cjs')('engineer','smash')
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const fs=require('fs'),assert=require('node:assert/strict')
const {execFileSync}=require('child_process')
process.chdir(__dirname)
const {frames,game,rate}=require('./关节.json')
const raw=['-f','rawvideo','-pix_fmt','rgba','-s','384x384','-framerate','60','-i','-']
function ff(args,input){
 execFileSync('ffmpeg',['-loglevel','error','-y',...raw,...args],{input})
}
const source=['关节逐帧.png','原色逐帧.png','./reference/rig-v1.png','./reference/quick/透明图集.png']
const {checkFrame,ground:floor}=require("./validate.cjs")
function ground(c,f){
 const [a,b]=f.rig.ankles
 const h=Math.min(1,Math.max(0,(1228-Math.max(a[1],b[1]))/220))
 c.fillStyle='#162c40';c.fillRect(0,0,384,384)
 c.fillStyle='#203c4f';c.fillRect(0,floor,384,28)
 c.fillStyle='#43677b';c.fillRect(0,floor,384,1)
 c.fillStyle='rgba(4,14,27,'+(.45-.26*h)+')'
 c.beginPath();c.ellipse((a[0]+b[0])*384/2880+5,357,73-h*13,6-h,0,0,Math.PI*2);c.fill()
}
async function main(){
 const sprite=await loadImage(source[0])
 const series=[],poses=[]
 let edge=999
 const comp=createCanvas(1152,384).getContext('2d')
 const labels=['第一版','新版 · 原色','新版 · 光影']
 for(const [j,idx] of [2,1,0].entries()){
  const src=idx===0?sprite:await loadImage(source[idx])
  const id=idx===2?7:19,cols=idx===2?6:8
  comp.save();comp.translate(j*384,0)
  ground(comp,frames[19])
  comp.drawImage(src,id%cols*384,Math.floor(id/cols)*384,384,384,0,0,384,384)
  comp.fillStyle=idx===0?'#88e8d8':'#c5d7e8';comp.font='bold 16px sans-serif'
  comp.fillText(labels[j],18,29);comp.restore()
 }
 fs.writeFileSync(preview('架臂对照.png'),comp.canvas.toBuffer('image/png'))
 assert.equal(game.length,36)
 assert.equal(frames.length,53);assert.equal(rate,60)
 for(const f of frames){
  const {tick:t}=f
  assert.equal(t,series.length)
  const c=createCanvas(384,384).getContext('2d')
  c.drawImage(sprite,t%8*384,Math.floor(t/8)*384,384,384,0,0,384,384)
  const pixels=c.getImageData(0,0,384,384).data
  checkFrame(f,frames[t-1],pixels)
  for(let j=3;j<pixels.length;j+=4)if(pixels[j]>60){
   const x=(j>>2)%384,y=Math.floor((j>>2)/384)
   edge=Math.min(edge,x,383-x,y,383-y)
  }
  ground(c,f)
  c.drawImage(sprite,t%8*384,Math.floor(t/8)*384,384,384,0,0,384,384)
  const bytes=Buffer.from(c.getImageData(0,0,384,384).data.buffer)
  series.push(bytes)
  if(game.includes(t))poses.push(bytes)
 }
 assert.ok(edge>5)
 assert.equal(poses.length,36);assert.ok(poses[0].equals(poses.at(-1)))
 const clip=Buffer.concat([...series,...Array(20).fill(series[0])])
 ff(['-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','13','-movflags','+faststart',preview('机械师-骨骼跳杀V2.mp4')],clip)
 ff(['-filter_complex','setpts=2*PTS,fps=30,split[p][s];[p]palettegen[pal];[s][pal]paletteuse=dither=bayer:bayer_scale=4','-loop','0',preview('半速.gif')],clip)
 console.log('Checked',series.length,'samples,',poses.length,'sprites, edge clearance',edge)
 const html=fs.readFileSync('compare.template.html','utf8')
  .replace('/*META*/',JSON.stringify(frames))
  .replace('/*KEYS*/',JSON.stringify(require('./reference/quick/选帧.json').frames.map(f=>f.start+f.ticks)))
  .replace('/*SHEETS*/',JSON.stringify(source.map(f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64'))))
 fs.writeFileSync('逐帧对照.html',html)
 fs.writeFileSync('图集时间表.json',JSON.stringify({rate,cell:384,cols:6,ground:356,poses:game.map((t,i)=>({cell:i+1,tick:t,duration:i===35?1:game[i+1]-t,sourceKey:frames[t].key+1,phase:frames[t].phase}))},null,2))
}
main().catch(e=>{console.error(e);process.exitCode=1})
