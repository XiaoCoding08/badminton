// node bake.cjs (Node 24+, @napi-rs/canvas, ffmpeg). Preview only.
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeRig}=require('../rig.cjs'),{sample}=require('./motion.cjs')
const {checkPose,checkArc}=require('./validate.cjs')
const {groundSequence,groundLead,groundPose}=require('../../../characters/engineer/ground.ts')
const {groundEnd}=require('../../../characters/common/ground.ts')
process.chdir(__dirname)
const ctx=(w,h=w)=>createCanvas(w,h).getContext('2d')
const write=(c,file)=>fs.writeFileSync(file+'.png',c.canvas.toBuffer('image/png'))
const labels=['预备','后移','压低','侧身','架臂','蹬转','领肘','蓄势','高点击球','前送','穿过','过肩','随挥','下落','左收','入髋','定势','松肩','回转','松肘','回收','落跟','回正','预备']
function timing(){
 // Read the standard (unadjusted) route directly from the game clock.
 const cells=[]
 const start=Math.round(-groundLead*1000),end=Math.round(groundEnd*1000)
 for(let ms=start;ms<end;ms++){
  const name=groundPose(ms/1000)
  if(name!==cells.at(-1)?.name){
   const index=cells.length
   assert.equal(groundSequence[index],name)
   cells.push({frame:index+1,name,label:labels[index],ms})
  }
 }
 assert.equal(cells.length,24)
 assert.equal(cells[8].ms,0)
 return cells.map((c,i)=>({...c,duration:(cells[i+1]?.ms??end)-c.ms}))
}
async function main(){
 const paint=makeRig(await loadImage('../../../characters/engineer/design/v1/pixel/机械师-战斗三视图-握肩带.png'),sample)
 const render=require('../light.cjs')(768)
 const atlas=ctx(384*6,384*4),board=ctx(6*236,4*245),game=ctx(336*6,336*4)
 const frames=[],cells=timing(),tiles=[]
 let edge=384
 for(let i=0;i<24;i++){
  const {lit,rig}=render(paint,i)
  const x=i%6,y=Math.floor(i/6)
  atlas.drawImage(lit.canvas,x*384,y*384,384,384)
  const tile=Buffer.from(atlas.getImageData(x*384,y*384,384,384).data.buffer)
  edge=Math.min(edge,checkPose(i+1,rig,frames.at(-1),tile))
  assert.ok(tiles.every(t=>!t.equals(tile))||i===23,'Repeated pose '+(i+1))
  tiles.push(tile);frames.push(rig)
  // One uniform scale. In-game preview cell: 336 px, anchor (168,282).
  game.drawImage(lit.canvas,x*336+24,y*336+15,288,288)
  const palm=rig.rightArm[3]
  if(palm)cells[i].palm=[(palm[0]-720)/15,(palm[1]-1336)/15].map(x=>+x.toFixed(2))
  board.save();board.translate(x*236,y*245)
  board.fillStyle=i===8?'#264453':'#162c40';board.fillRect(0,0,235,244)
  board.fillStyle='#426379';board.fillRect(0,220,235,1)
  board.drawImage(lit.canvas,24,64,720,704,0,8,235,230)
  board.fillStyle=i===8?'#ffbc68':'#84e8d7';board.font='bold 13px Menlo'
  board.fillText('F'+String(i+1).padStart(2,'0'),8,18);board.restore()
 }
 checkArc(frames)
 assert.ok(tiles.at(-1).equals(tiles[0]))
 console.log('Checked 24 poses. Clearance',edge,'px. Contact and hold:',cells[8],cells[16])
 write(board,'动作分解');write(atlas,'透明图集');write(game,'平地正手-336')
 fs.writeFileSync('关节.json',JSON.stringify(frames))
 fs.writeFileSync('图集时间表.json',JSON.stringify({cell:336,columns:6,anchor:[168,282],cells},null,2))
 require('./export.cjs')(atlas,cells,frames)
}
main().catch(e=>{console.error(e);process.exitCode=1})
