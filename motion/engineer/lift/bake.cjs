// Preview only. Run with Node 24+, @napi-rs/canvas and ffmpeg.
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeRig}=require('../rig.cjs')
const {sample,first,last}=require('./motion.cjs')
const {checkPose,checkArc}=require('./validate.cjs')
const {liftSequence,liftPose,liftLead}=require('../../../characters/engineer/ground.ts')
const {groundEnd}=require('../../../characters/common/ground.ts')
const {CELL,COLUMNS,ORIGIN,BASE}=require('../../../characters/common/sheet.ts')
process.chdir(__dirname)
const ctx=(w,h)=>createCanvas(w,h).getContext('2d')
const png=(c,file)=>fs.writeFileSync(file+'.png',c.canvas.toBuffer('image/png'))
const labels=['预备','后移','侧身引臂','下沉','向前摆','低点前送','挑起','送掌','伸展','屈肘','向左收','随挥定势','松肩','落臂','回正','预备']
function timing(){
 const cells=[]
 assert.equal(first,-liftLead*60)
 for(let tick=first;tick<=last;tick++){
  // Sample just inside the interval to avoid floating point boundary drift.
  const name=liftPose((tick+1e-7)/60,{height:18})
  if(name!==cells.at(-1)?.name)cells.push({frame:cells.length+1,name,label:labels[cells.length],tick})
 }
 assert.deepEqual(cells.map(c=>c.name),liftSequence)
 assert.equal(cells[6].tick,0)
 assert.equal(cells.at(-1).tick,last)
 return cells.map((c,i)=>({...c,durationTicks:(cells[i+1]?.tick??Math.ceil(groundEnd*60))-c.tick}))
}
async function main(){
 const paint=makeRig(await loadImage('../../../characters/engineer/design/v1/pixel/机械师-战斗三视图-握肩带.png'),sample)
 const render=require('../light.cjs')(768)
 const cells=timing(),frames=[],smooth=ctx(384*9,384*6)
 const atlas=ctx(384*4,384*4),game=ctx(CELL*COLUMNS,CELL*Math.ceil(cells.length/COLUMNS))
 const board=ctx(4*300,4*302)
 let edge=384,ready
 for(let t=first;t<=last;t++){
  const {lit,rig,handInFront}=render(paint,t)
  const n=t-first,x=n%9*384,y=Math.floor(n/9)*384
  smooth.drawImage(lit.canvas,x,y,384,384)
  const tile=Buffer.from(smooth.getImageData(x,y,384,384).data.buffer)
  edge=Math.min(edge,checkPose(t,rig,frames.at(-1),tile))
  if(t===first)ready=tile
  if(t===last)assert.ok(ready.equals(tile),'回稳与预备不一致')
  if(t>=-3&&t<=4)assert.ok(handInFront,'触球时手被遮挡')
  frames.push(rig)
  const i=cells.findIndex(c=>c.tick===t)
  if(i<0)continue
  const px=i%4,py=Math.floor(i/4)
  atlas.drawImage(lit.canvas,px*384,py*384,384,384)
  const size=1440*3/15
  game.drawImage(lit.canvas,i%COLUMNS*CELL+ORIGIN-size/2,Math.floor(i/COLUMNS)*CELL+BASE-Math.round(1336*3/15),size,size)
  const [u,v]=rig.rightArm[3]
  cells[i].palm=[(u-720)/15,(v-1336)/15].map(k=>+k.toFixed(2))
  board.save();board.translate(px*300,py*302)
  board.fillStyle=t===0?'#264453':'#162c40';board.fillRect(0,0,299,301)
  board.fillStyle='#466578';board.fillRect(0,287,299,1)
  board.drawImage(lit.canvas,51,75,666,666,0,0,300,300)
  board.fillStyle=t===0?'#ffbf79':'#87ebda';board.font='bold 14px "Hiragino Sans GB"'
  board.fillText('F'+String(i+1).padStart(2,'0')+'   '+cells[i].label,11,23)
  board.restore()
 }
 checkArc(frames)
 const data={cell:CELL,columns:COLUMNS,anchor:[ORIGIN,BASE],fps:60,cells}
 png(atlas,'透明图集');png(game,'挑球-336');png(board,'动作分解')
 fs.writeFileSync('关节.json',JSON.stringify(frames))
 fs.writeFileSync('图集时间表.json',JSON.stringify(data,null,2))
 console.log('Checked',frames.length,'ticks. Clearance',edge,'px. Contact',cells[6])
 require('./export.cjs')(smooth,frames,data)
}
main().catch(e=>{console.error(e);process.exitCode=1})
