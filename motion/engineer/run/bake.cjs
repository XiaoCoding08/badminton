// node bake.cjs — render the preview and the game-sized sheet locally.
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs'),assert=require('node:assert/strict')
const {makeRig}=require('../rig.cjs')
const {sample,count,step,contact}=require('./motion.cjs')
const {checkLoop}=require('./validate.cjs')
const {actions,engineerPose}=require('../../../characters/engineer/animation.ts')
const {CELL,COLUMNS,ORIGIN,BASE}=require('../../../characters/common/sheet.ts')
const {RUN_SPEED,GAME_SPEED}=require('../../../core/match.ts')
process.chdir(__dirname)
const ctx=(w,h)=>createCanvas(w,h).getContext('2d')
const png=(c,file)=>fs.writeFileSync(file+'.png',c.canvas.toBuffer('image/png'))
const phases=['前伸','准备着地','着地','承重','支撑','蹬伸','推地','离地']
async function main(){
 const paint=makeRig(await loadImage('../../../characters/engineer/design/v1/pixel/机械师-战斗三视图-握肩带.png'),sample)
 const render=require('../light.cjs')(768)
 const atlas=ctx(384*4,384*4),game=ctx(CELL*COLUMNS,CELL*Math.ceil(count/COLUMNS))
 const board=ctx(4*272,4*306),frames=[],tiles=[],cells=[]
 const fps=+(RUN_SPEED*GAME_SPEED/step).toFixed(4)
 assert.equal(actions.run.length,count)
 for(let i=0;i<count;i++){
  const {lit,rig,handInFront}=render(paint,i)
  assert.ok(handInFront,'右机械手未绘制')
  const px=i%4,py=Math.floor(i/4)
  atlas.drawImage(lit.canvas,384*px,384*py,384,384)
  tiles.push(Buffer.from(atlas.getImageData(384*px,384*py,384,384).data.buffer))
  frames.push(rig)
  const width=1440*3/15
  game.drawImage(lit.canvas,i%COLUMNS*CELL+ORIGIN-width/2,Math.floor(i/COLUMNS)*CELL+BASE-Math.round(1336*3/15),width,width)
  const distance=i*step,side=i<8?'右':'左'
  const pose=engineerPose({id:0,feet:Math.floor(distance/12),progress:distance%12/12,height:0,vy:0})
  assert.equal(pose.name,actions.run[i])
  const label=side+'脚'+phases[i%8]
  cells.push({frame:i+1,name:pose.name,label,distance,support:contact(i%8)?side:null})
  board.save();board.translate(px*272,py*306)
  board.fillStyle='#162c40';board.fillRect(0,0,271,305)
  board.fillStyle='#466578';board.fillRect(0,287,271,1)
  board.drawImage(lit.canvas,113,137,542,596,0,0,271,298)
  board.fillStyle=contact(i%8)?'#ffbf79':'#87ebda';board.font='bold 14px "Hiragino Sans GB"'
  board.fillText('F'+String(i+1).padStart(2,'0')+'   '+label,11,23)
  board.restore()
 }
 const clearance=checkLoop(frames,tiles)
 const timing={cell:CELL,columns:COLUMNS,anchor:[ORIGIN,BASE],fps,step,cells}
 png(atlas,'透明图集');png(game,'跑步-336');png(board,'动作分解')
 fs.writeFileSync('关节.json',JSON.stringify(frames))
 fs.writeFileSync('图集时间表.json',JSON.stringify(timing,null,2))
 require('./export.cjs')(atlas,frames,timing)
 console.log('Checked',count,'poses,',fps,'fps, clearance',clearance,'px')
}
main().catch(e=>{console.error(e);process.exitCode=1})
