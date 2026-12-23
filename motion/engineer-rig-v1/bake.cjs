const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('node:fs'),{execFileSync}=require('node:child_process')
const {makeRig}=require('./rig.cjs')
const timeline=require('../wavespeed-engineer-steps-4s/跳杀36帧-快收/选帧.json')
const {body,legs,right,left}=require('./motion.cjs')
process.chdir(__dirname)
function surface(w,h=w){return createCanvas(w,h).getContext('2d')}
function write(c,name){fs.writeFileSync(name+'.png',c.canvas.toBuffer('image/png'))}
function rect(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function stage(c,x,y,w,img){
 rect(c,x,y,w,w,'#162c40')
 const ground=Math.round(w*1336/1440)
 rect(c,x,y+ground,w,w-ground,'#1c384c')
 rect(c,x,y+ground,w,1,'#43677b')
 c.drawImage(img,x,y,w,w)
}
async function main(){
 const source=await loadImage('../../characters/engineer/design/v1/pixel/机械师-战斗三视图-握肩带.png')
 const paint=makeRig(source)
 const atlas=surface(2304),board=surface(6*288,6*305),detail=surface(1536,1536)
 rect(board,0,0,1728,1830,'#0c1928')
 const indices=[0,4,7,10,11,12,13,14,18,21,25,35]
 const meta=[]
 if([body,legs,right,left].some(track=>track.length!==timeline.frames.length))throw Error('Track length')
 for(const [i,f] of timeline.frames.entries()){
  const c=surface(768)
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
  c.scale(768/1440,768/1440)
  const pivots=paint(c,i)
  meta.push({...f,rig:pivots})
  const x=i%6,y=Math.floor(i/6)
  atlas.drawImage(c.canvas,384*x,384*y,384,384)
  stage(board,288*x+2,305*y+2,284,c.canvas)
  board.font='bold 13px Menlo';board.fillStyle=i>=10&&i<=13?'#ffb54d':'#84e7dc'
  board.fillText(String(i+1).padStart(2,'0'),288*x+14,305*y+23)
  const j=indices.indexOf(i)
  if(j>=0)stage(detail,512*(j%3),512*Math.floor(j/3),512,c.canvas)
 }
 write(atlas,'透明图集');write(board,'动作分解');write(detail,'特写')
 fs.writeFileSync('关节.json',JSON.stringify({rate:60,world:1440,cell:384,ground:1336,frames:meta},null,2))
}
main().catch(e=>{console.error(e);process.exitCode=1})
