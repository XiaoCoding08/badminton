import {gallery} from '../characters/magician/drafts.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {magicianPose} from '../characters/magician/animation.ts'
import {overheadAge} from '../characters/common/overhead.ts'
import {Footwork} from '../client/footwork.ts'
import {FLOOR,Match,STEP} from '../core/match.ts'
import {Practice} from '../core/practice.ts'
import {existsSync} from 'node:fs'

const sample=(m={})=>magicianPose({id:8,height:0,vy:0,progress:0,...m})
const stroke=(age,ahead=17,height=62,air=52)=>sample({
  id:12,height:air,age,hit:{kind:air?'perfect':'drive',age,ahead,height}
})
const tip=({bat})=>[bat.x+bat.reach*Math.cos(bat.angle),-bat.y-bat.reach*Math.sin(bat.angle)]

test('the magician uses self-contained frames with the painted strings inside the crop',()=>{
  assert.equal(Object.keys(gallery).length,99)
  for(const f of Object.values(gallery)){
    assert.ok(existsSync(new URL('../characters/magician/assets/drafts/magician-'+f.sheet+'.webp',import.meta.url)))
    assert.ok(f.left<f.root&&f.root<f.right&&f.top<f.floor)
    if(!f.tip)continue
    const x=f.root+f.unit*f.tip.x,y=f.floor+f.unit*f.tip.y
    assert.ok(f.left<x&&x<f.right&&f.top<y&&y<f.bottom)
  }
})
test('sixteen individual poses are selected by footwork, including backpedalling',()=>{
  const frames=Array.from({length:16},(_,i)=>sample({feet:i>>1,progress:i%2/2}).name)
  assert.equal(new Set(frames).size,16)
  assert.deepEqual(frames.map(name=>name.slice(-1)),[...Array(8).fill('R'),...Array(8).fill('L')])
  for(let i=15;i>=0;i--)assert.equal(sample({feet:i>>1,progress:i%2/2+.499}).name,frames[i])
})
test('complete airborne poses turn away after the forward swing and recover on the floor',()=>{
  const frames=[.001,.03,.055,.07,.09,.115,.135,.155,.18,.2].map(t=>stroke(t).name)
  assert.deepEqual(frames,['strikeHigh','switchKnees','driveKnee','kneeLead','relaxAnkle','sweep','fold','cross','tuck','trail'])
  assert.equal(stroke(.15).bat,undefined)
  const landing=[0,.04,.08,.12,.16,.21,.26].map(t=>sample({landing:t,age:.36+t}).name)
  assert.deepEqual(landing,['turn','land','absorb','unwind','level','reset','idle'])
})
test('the painted racket centres meet the serve, apex smash and short aerial block',()=>{
  for(const [x,y,h] of [[48,45,0],[17,62,52],[8,48,42],[28,46,38],[35,6,0],[-16,45,0]]){
    const [u,v]=tip(stroke(0,x,y,h))
    assert.ok(Math.hypot(u-x,v-y)<3)
  }
})
test('emergency returns choose forehand and backhand drawings and retain their baseline',()=>{
  for(const [x,y,name] of [[-25,5,'dig'],[-24,29,'behind'],[2,11,'drop'],[41,8,'lunge'],[38,17,'low'],[21,4,'scoop']]){
    const p=stroke(0,x,y,0)
    assert.equal(p.name,name)
    assert.equal(p.y,0)
  }
})
test('all playable contacts stay within the stance and preserve a real contact cue',()=>{
  for(const air of [0,3,52])for(let x=-27;x<=49;x++)for(let h=1;h<=66;h++){
    const p=stroke(0,x,h,air)
    assert.ok(Math.abs(p.x)<=8&&Math.abs(p.y)<=6&&p.y<=air)
    assert.ok(tip(p).every(Number.isFinite))
  }
})

test('the jump winds up through the elbow lead and vertical racket before contact',()=>{
  const poses=[-.305,-.23,-.145,-.122,-.105,-.089,-.07,-.052,-.04,-.02,-.01].map(age=>{
    const u=(age+.345)/.71
    return sample({id:11,age,height:208*u*(1-u),vy:208*(1-2*u)/.71}).name
  })
  assert.deepEqual(poses,['rise','float','arch','lead','draw','pass','cock','whip','vertical','tipForward','reachHigh'])
})

test('the racket stays high behind the head through takeoff and the apex',()=>{
  const tips=['rise','coil','arch','lead'].map(name=>gallery[name].tip)
  for(const {x,y,angle} of tips){
    assert.ok(x<0&&y< -50)
    assert.ok(angle< -Math.PI/2&&angle> -Math.PI)
  }
  const heights=tips.map(t=>t.y)
  assert.ok(Math.max(...heights)-Math.min(...heights)<2)
})

test('a high feed alone never starts the overhead swing while the magician is aiming',()=>{
  const match=new Practice(['magician','storm'],{feed:'clear',speed:'normal'})
  const p=match.players[0],motion=new Footwork()
  let held=0
  for(let i=0;i<350;i++){
    match.step([{dir:0,jump:match.phase==='play'&&match.ball.ticks===85}])
    const id=motion.pose(p,i*STEP,undefined,match)
    if(p.height<41)continue
    const frame=sample({id,height:p.height,vy:p.vy,age:overheadAge(motion)})
    if(frame.name==='arch')held++
    assert.ok(['arch','lead'].includes(frame.name))
  }
  assert.ok(held>=12)
})

test('an unplayed jump lowers the racket without a sudden back-facing finish',()=>{
  const air=sample({id:10,height:12,vy:-193,age:-.29})
  const floor=sample({id:15})
  assert.equal(air.name,'rise')
  assert.equal(floor.name,'guard')
  assert.ok(air.bat&&floor.bat)
  assert.equal(sample({id:14,height:12,vy:-193,age:.24}).name,'toe')
})

// The opponent holds the serve, so every stroke here is a genuine miss.
function jumpFrames(at,shot='clear',step=1,second=-1){
  const match=new Match(1,['magician','storm']),p=match.players[0],motion=new Footwork()
  const frames=[]
  for(let i=0;i<(second===-1?150:200);i++){
    match.step([{dir:0,jump:i===0,shot:i===at||i===second?shot:undefined},{dir:0}])
    if(i%step)continue
    const id=motion.pose(p,i*STEP,undefined,match)
    assert.equal(motion.followThrough,undefined)
    const {name}=sample({id,height:p.height,vy:p.vy,age:overheadAge(motion),
      feet:motion.feet,landing:motion.landing})
    if(name!==frames.at(-1))frames.push(name)
  }
  return frames
}

test('a missed jump stroke never winds up again when its timer expires',()=>{
  for(const shot of ['clear','drop'])for(const step of [1,2,4])for(const at of [0,15,28,39,55,68,78,88]){
    const frames=jumpFrames(at,shot,step)
    const expected=['lead','draw','pass','cock','whip','vertical','tipForward','reachHigh',
      'strikeHigh','switchKnees','driveKnee','kneeLead','relaxAnkle','sweep','fold','cross','tuck',
      'trail','lower','descend','toe','turn','land','absorb','unwind','level','reset','idle']
    const start=frames.findIndex(name=>expected.includes(name))
    const stroke=frames.slice(start)
    assert.ok(start>=0)
    // A low frame rate can skip short poses, but never reverse or repeat them.
    assert.deepEqual(stroke,expected.filter(name=>stroke.includes(name)))
    if(step===1)assert.deepEqual(stroke.slice(0,17),expected.slice(0,17))
    assert.ok(stroke.includes('kneeLead')||stroke.includes('relaxAnkle'))
    assert.ok(stroke.includes('cross')||stroke.includes('tuck'))
    if(at<=55)assert.deepEqual(stroke.slice(-7),expected.slice(-7))
  }
})

test('landing preserves an unplayed jump and yields to a new ground stroke',()=>{
  assert.deepEqual(jumpFrames(-1),['pushOff','spring','rise','lift','float','coil','arch','coil','float','lift','rise','guard','load','idle'])
  const frames=jumpFrames(28,'clear',1,98)
  assert.deepEqual(frames.slice(-8),['finishTurn','releaseElbow','returnLow','guideGrip','returnFlat','liftGrip','returnUp','idle'])
})

test('the compact overhead poses stay registered to the same airborne baseline',()=>{
  for(const name of ['rise','coil','arch','lead','whip','vertical','smash','swing','snap','turn']){
    const f=gallery[name]
    const gap=(f.floor-f.bottom)/f.unit
    assert.ok(gap>=-2&&gap<=4,name)
  }
  const {x,y}=stroke(0)
  assert.ok(Math.abs(x)<1&&Math.abs(y)<1)
})

test('the full jump uses 36 distinct drawings and never repeats a phase out of order',()=>{
  const sequence=['load',...jumpFrames(28)]
  assert.equal(sequence.length,36)
  assert.equal(new Set(sequence).size,36)
  assert.deepEqual(sequence.slice(0,9),['load','pushOff','spring','rise','lift','float','coil','arch','lead'])
  for(const name of sequence.slice(-7)){
    const f=gallery[name]
    assert.ok(Math.abs(f.floor-f.bottom)/f.unit<=2,name)
  }
})

const standing=['readyStep','raiseHead','openChest','pointUp','loadArm','elbowUp','unfold',
  'top','snapForward','meet','press','flatArc','swingDown','downArc','hipArc','turnWrist',
  'across','finishTurn','releaseElbow','returnLow','guideGrip','returnFlat','liftGrip','returnUp']

function standingClear(at,step=1){
  const match=new Practice(['magician','storm'],{feed:'clear',speed:'normal'})
  const p=match.players[0],motion=new Footwork(),poses=[]
  while(match.phase==='ready')match.step([{dir:0}])
  let contactTick,contact
  for(let t=0;t<240;t++){
    match.step([{dir:0,shot:t===at?'clear':undefined}])
    if(match.last===0&&!contact){
      contactTick=t
      contact={kind:'drive',height:FLOOR-match.ball.y,ahead:match.ball.x-p.x}
    }
    if(t%step)continue
    const age=(t-contactTick)*STEP
    const hit=contact&&age<.21?{...contact,age}:undefined
    const id=motion.pose(p,t*STEP,hit,match)
    const frame=sample({id,hit:hit??motion.followThrough,feet:motion.feet,
      age:overheadAge({hit,turnTime:motion.turnTime,freeSwing:motion.freeSwing})})
    assert.equal(frame.y,0)
    if(frame.name!==poses.at(-1))poses.push(frame.name)
  }
  return {poses,contactTick}
}

test('a planted buffered clear passes through the full arc without delaying contact',()=>{
  assert.deepEqual(standingClear(130),{poses:['idle',...standing,'idle'],contactTick:147})
  for(const tick of [147,151]){
    const {poses,contactTick}=standingClear(tick)
    assert.equal(contactTick,tick)
    assert.deepEqual(poses.slice(poses.indexOf('top')),[...standing.slice(7),'idle'])
  }
  // At 60 Hz the arc may skip short cels, but never revisit one.
  const sampled=standingClear(130,2).poses.slice(1,-1)
  assert.ok(sampled.includes('top')&&sampled.length>=20)
  assert.deepEqual(sampled,standing.filter(name=>sampled.includes(name)))
  for(const name of standing){
    const f=gallery[name]
    assert.ok(Math.abs(f.floor-f.bottom)/f.unit<2.5,name)
  }
})

test('a planted whiff follows through once, an unplayed high feed unwinds before contact',()=>{
  const waiting=standingClear(-1).poses
  assert.deepEqual(waiting,['idle',...standing.slice(0,5),...standing.slice(0,4).reverse(),'idle'])
  assert.deepEqual(standingClear(12).poses,['idle',...standing,...waiting])
})

test('a low lift rises and a drive continues forward without restarting an overhead',()=>{
  function sequence(ahead,height,kind){
    const result=[]
    for(let tick=0;tick*STEP<.66;tick+=2){
      const hit={ahead,height,kind,age:tick*STEP}
      const {name}=sample({id:12,hit,age:overheadAge({hit})})
      if(name!==result.at(-1))result.push(name)
    }
    return result
  }
  assert.deepEqual(sequence(29,4,'clear'),['skim','liftLow','liftFlat','liftUp','returnUp'])
  assert.deepEqual(sequence(31,42,'drive'),standing.slice(11))
  assert.deepEqual(sequence(7,38,'block'),['block','returnFlat','readyStep','returnUp'])
  assert.deepEqual(sequence(-23,8,'weak'),['dig','behind','backhand','openChest','readyStep','returnUp'])
})

test('a standard practice smash shows the knee exchange, trailing heel and landing at game speed',()=>{
  const match=new Practice(['magician','storm'],{feed:'clear',speed:'normal'})
  const p=match.players[0],motion=new Footwork(),sequence=[],exchange=new Set()
  while(match.phase==='ready')match.step([{dir:0}])
  let strike
  for(let t=0;t<=211;t++){
    match.step([{dir:0,jump:t===85,shot:t===127?'clear':undefined}])
    const k=t-127,age=k*STEP
    if(k===0){
      assert.equal(match.ball.quality,'perfect')
      strike={kind:'perfect',height:FLOOR-p.height-match.ball.y,ahead:match.ball.x-p.x}
    }
    if(k%2)continue
    const hit=strike&&age<.21?{...strike,age}:undefined
    const id=motion.pose(p,t*STEP,hit,match)
    const stage={hit:hit??motion.followThrough,turnTime:motion.turnTime,freeSwing:motion.freeSwing}
    const {name}=sample({id,height:p.height,vy:p.vy,age:overheadAge(stage),hit:stage.hit,landing:motion.landing})
    if(k>=-10&&k<38)exchange.add(name)
    if(k>=0&&name!==sequence.at(-1))sequence.push(name)
  }
  assert.ok(exchange.size>=13)
  assert.deepEqual(sequence,['switchKnees','driveKnee','kneeLead','relaxAnkle','sweep','fold','cross','tuck',
    'trail','lower','descend','toe','turn','land','absorb','unwind','level','reset','idle'])
})
