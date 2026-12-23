const {createCanvas,loadImage}=require('@napi-rs/canvas')
const fs=require('fs')
const preview=require('../preview.cjs')('engineer','smash')
const {makeRig}=require('./rig.cjs')
const {checkFrame}=require('./validate.cjs')
process.chdir(__dirname)
const ref=require('./reference/quick/选帧.json').frames
const game=[0,2,4,6,8,9,10,11,12,13,14,15,17,19,21,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,41,44,47,52]
const surface=(w,h=w)=>createCanvas(w,h).getContext('2d')
function stage(c,img,x,y,w,label){
 c.fillStyle='#162c40';c.fillRect(x,y,w,w)
 c.fillStyle='#1c384c';c.fillRect(x,y+w*356/384,w,w*28/384)
 c.fillStyle='#416179';c.fillRect(x,y+w*356/384,w,1)
 c.drawImage(img,x,y,w,w)
 if(label){
  c.font='bold 13px Menlo';c.fillStyle='#86e7dc'
  c.fillText(label,x+9,y+19)
 }
}
function write(c,path){fs.writeFileSync(path+'.png',c.canvas.toBuffer('image/png'))}
async function main(){
 const paint=makeRig(await loadImage('../../characters/engineer/design/v1/pixel/机械师-战斗三视图-握肩带.png'))
 const all=surface(8*384,7*384),sheet=surface(2304),detail=surface(1440,1440),board=surface(1440)
 const frames=[],flatSheet=surface(8*384,7*384)
 const render=require("./light.cjs")(768)
 const focus=[0,6,11,18,22,26,27,28,29,30,31,32,35,39,44,52]
 for(let i=0;i<=52;i++){
  const {lit:c,flat,rig,handInFront}=render(paint,i)
  flatSheet.drawImage(flat.canvas,384*(i%8),384*Math.floor(i/8),384,384)
  const key=i===52?35:ref.findIndex(f=>f.start+f.ticks>i)
  const phase=i===52?'复位':i===29?'高点击球':ref[key].phase
  frames.push({tick:i,key,phase,rig,handInFront})
  all.drawImage(c.canvas,384*(i%8),384*Math.floor(i/8),384,384)
  const tile=all.getImageData(384*(i%8),384*Math.floor(i/8),384,384)
  checkFrame(frames[i],frames[i-1],tile.data)
  const n=game.indexOf(i)
  if(n!==-1){
   sheet.drawImage(c.canvas,384*(n%6),384*Math.floor(n/6),384,384)
   stage(board,c.canvas,240*(n%6),240*Math.floor(n/6),238,String(n+1).padStart(2,'0'))
  }
  const k=focus.indexOf(i)
  if(k>=0)stage(detail,c.canvas,360*(k%4),360*Math.floor(k/4),358,'T'+i)
 }
 write(flatSheet,"原色逐帧");write(sheet,'透明图集');write(board,'动作分解');write(all,'关节逐帧')
 write(detail,preview('特写'))
 fs.writeFileSync('关节.json',JSON.stringify({rate:60,world:1440,ground:1336,cell:384,game,frames},null,2))
}
main().catch(e=>{console.error(e);process.exitCode=1})
