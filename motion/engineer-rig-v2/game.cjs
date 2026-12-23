// Rebuild the source sheets and registered palms for npm run sprites.
// Run from the project with Node 24+ and @napi-rs/canvas.
const {createCanvas,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs'),assert=require('node:assert/strict')
const {actions}=require('../../characters/engineer/animation.ts')
const {smashTicks,contactPalms,trailPoses}=require('../../characters/engineer/smash.ts')
const {CELL,COLUMNS,ORIGIN,BASE}=require('../../characters/common/sheet.ts')
const {makeRig}=require('./rig.cjs')
const {planted,floor}=require('./foot.cjs')
const stance=require('./ready.cjs')
const jump=require('./motion.cjs'),ground=require('./ground/motion.cjs'),run=require('./run/motion.cjs'),lift=require('./lift/motion.cjs')
const liftKeys=require('./lift/图集时间表.json').cells
process.chdir(__dirname)
const dir='../../characters/engineer/'
const unit=15
const width=1440*3/unit

const idle=i=>{
 const p=ground.sample(0)
 if(!i)return p
 const k=[0,.36,.72,1][i]
 p.body[1]-=7*k
 p.body[2]-=1.6*k
 p.body[4]-=2*k
 p.body[5]+=3*k
 p.right=[...p.right];p.right[1]-=3*k
 p.left=[...p.left];p.left[1]-=2*k
 return p
}
// Keep the short guards, services and exceptional reaches on the same rig.
// Rear toe stays on the court through the long intercept.
function extra(name){
 const p=lift.sample(-5)
 if(name==='sink')return p
 if(name==='behind')return lift.sample(-6)
 const arms={
  check:[35,-60,-62,143,129,.53,.59],
  block:[16,2,-12,183,165,.85,.55],
  waist:[55,-15,-15,165,140,.63,.61],
  liftOut:[22,-38,-52,167,155,.79,.53],
  drive:[8,-18,-21,173,170,.93,.48]
 }
 if(arms[name]){
  p.body=[711,935,14,.11,1,15,0]
  p.legs=[...planted(675,11),...planted(871,0),-18]
  p.right=arms[name]
  p.left=[102,66,66,118,107,.23,.73]
  delete p.mount
  return p
 }
 const low=name==='lunge'
 p.body=[low?864:898,low?1035:995,low?34:31,.33,low?20:7,23,0]
 p.legs=[...planted(675,33),...planted(1175,0),-38]
 p.left=[141,104,101,130,121,.31,.67]
 p.right={
  stepHigh:[-22,-29,-32,210,190,1,.51],
  stepFlat:[-1,-2,-4,221,200,1,.61],
  stepLow:[18,16,12,216,194,1,.56],
  stepFold:[46,54,61,164,128,.63,.61],
  lunge:[56,56,18,194,181,.97,.26,true]
 }[name]
 delete p.mount
 return p
}
const sample={
 idle,run:run.sample,lift:i=>lift.sample(liftKeys[i].tick),
 ground:i=>{
  const p=ground.sample(i)
  // Place the high palm nearer the centre of the standing hit window.
  if(i===8)p.right=[294,-77,-90,180,161,1,.56]
  return p
 },
 smash:i=>{
  const t=smashTicks[i]
  if(t===0||t===52)return idle(0)
  const p=jump.sample(t)
  // Let the elbow come forward while the hand still trails. Then drive
  // the open palm down through contact before flexing across the torso.
  const swing={
   27.5:[248,-98,-118,151,137,.29,.52],
   29:[301,-59,-48,171,151,1,.62],
   29.5:[332,-31,-19,209,194,1,.72],
   30:[362,4,15,204,185,1,.74],
   31:[400,51,65,184,161,.92,.56]
  }
  if(swing[t])p.right=swing[t]
  // Let the ram lead the chest. The pack and head keep pitching forward
  // after the palm has passed horizontal, then settle before the landing.
  const pitch={25:-4,26:-6,27:-6,27.5:-5,28:-4,29:-4,29.5:-2,30:3,31:9,32:11,33:10,35:7,36:4,37:2}[t]??0
  p.body[2]+=pitch
  p.body[4]+=pitch*.55
  p.body[5]+=pitch*.8
  // Perspective on the near gauntlet only. Neither pivot nor shoulder
  // separation depends on the width of the armour.
  p.gauntlet=1+Math.min(1,Math.max(0,(t-17)/10),Math.max(0,(39-t)/8))*.32
  return p
 },
 reach:i=>extra(actions.reach[i]),defence:i=>extra(actions.defence[i])
}
// Remove the jump already drawn into the reference. The pressure phase
// and landing keep their toe anchors. The simulation moves the sprite.
const rise=[0,0,0,0,0,0,0,0,28,57,84,109,150,180,218,224,228,230,230,228,225,
  213,208,202,190,174,156,105,77,48,20,0,0,0,0,0]
const palms=new Set([...contactPalms,'meet','reachUp','accelerate','diagonal','level','sweepDown','dipPalm',
 'liftSwing','floorSave','knee','liftSend','liftExtend',...actions.reach,...actions.defence])
async function main(){
 const src=await loadImage(dir+'design/v1/pixel/机械师-战斗三视图-握肩带.png')
 // Keep the fingertips on the source canvas at maximum extension.
 const pad=64,margin=pad*width/768
 const render=require('./light.cjs')(768,pad),entries={},images={},trail={}
 assert.equal(smashTicks.length,rise.length)
 assert.ok(smashTicks.every((t,i)=>i===0||t>smashTicks[i-1]))
 assert.deepEqual(liftKeys.map(k=>k.name),actions.lift)
 assert.equal(smashTicks.length,actions.smash.length)
 let ready
 for(const [sheet,names] of Object.entries(actions)){
  const c=createCanvas(CELL*Math.min(names.length,COLUMNS),CELL*Math.ceil(names.length/COLUMNS)).getContext('2d')
  const paint=makeRig(src,sample[sheet])
  const areas=[],buffer=createCanvas(CELL,CELL).getContext('2d')
  for(const [i,name] of names.entries()){
   const {lit,rig,handInFront}=render(paint,i)
   const x=i%COLUMNS*CELL,y=Math.floor(i/COLUMNS)*CELL
   const height=sheet==='smash'?rise[i]:0
   const offset=BASE-Math.round((floor-height)*3/unit)
   buffer.clearRect(0,0,CELL,CELL)
   buffer.drawImage(lit.canvas,ORIGIN-width/2-margin,offset-margin,width+2*margin,width+2*margin)
   c.drawImage(buffer.canvas,x,y)
   const tile=Buffer.from(c.getImageData(x,y,CELL,CELL).data.buffer)
   let area=0
   for(let n=3;n<tile.length;n+=4)if(tile[n]){
    const col=(n>>2)%CELL,row=Math.floor((n>>2)/CELL)
    assert.ok(col>0&&col<CELL-1&&row>0&&row<CELL-1,'clipping '+name)
    area++
   }
   areas.push(area)
   if(name==='idle')ready=tile
   if(['guard','square','liftReady','liftReset','load','reset'].includes(name))assert.ok(tile.equals(ready),name)
   const slot=[sheet,i]
   const local=([u,v])=>[+((u-720)/unit).toFixed(2),+((v-floor+height)/unit).toFixed(2)]
   if(trailPoses.includes(name)){
    trail[name]=[local(rig.rightArm[1]),local(rig.rightArm[3])]
   }
   if(palms.has(name)){
    assert.ok(handInFront,name)
    slot.push(...local(rig.rightArm[3]))
   }
   entries[name]=slot
  }
  console.log(sheet,areas.join(' '))
  images[sheet]=c.canvas.toBuffer('image/png')
 }
 for(const [sheet,png] of Object.entries(images))fs.writeFileSync(dir+'assets/drafts/engineer-rig-'+sheet+'.png',png)
 fs.writeFileSync(dir+'rig.ts','// Generated by motion/engineer-rig-v2/game.cjs. Sheet, cell, optional palm in court units.\nexport const rig={\n'+
  Object.entries(entries).map(([k,v])=>'  '+k+':'+JSON.stringify(v)).join(',\n')+'\n} as const\n'+
  '// Right elbow and palm in court units.\nexport const trailJoints={\n'+
  trailPoses.map(k=>'  '+k+':'+JSON.stringify(trail[k])).join(',\n')+'\n} as const\n')
}
main().catch(e=>{console.error(e);process.exitCode=1})
