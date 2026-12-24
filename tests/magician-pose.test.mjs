import {gallery} from '../characters/magician/drafts.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {actions,magicianPose} from '../characters/magician/animation.ts'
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
  assert.deepEqual(Object.keys(gallery),Object.values(actions).flat())
  for(const f of Object.values(gallery)){
    assert.ok(existsSync(new URL('../characters/magician/assets/drafts/magician-'+f.sheet+'.png',import.meta.url)))
    assert.ok(f.sheet.startsWith('rig-')&&f.unit===3)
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
  assert.deepEqual(frames,['strikeHigh','switchKnees','driveKnee','kneeLead','relaxAnkle','cross','cross','tuck','tuck','tuck'])
  assert.equal(stroke(.15).bat,undefined)
  const landing=[0,.04,.09,.14,.21,.26].map(t=>sample({landing:t,age:.36+t}).name)
  assert.deepEqual(landing,['turn','land','absorb','unwind','level','reset'])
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
  assert.deepEqual(poses,['brake','raise','arch','arch','lead','draw','pass','cock','whip','vertical','vertical'])
})

test('the racket stays high behind the head through takeoff and the apex',()=>{
  const tips=['aim','stretchUp','float','arch'].map(name=>gallery[name].tip)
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
    assert.ok(['arch','lead','draw','pass','cock'].includes(frame.name))
  }
  assert.ok(held>=12)
})

test('an unplayed jump lowers the racket without a sudden back-facing finish',()=>{
  const air=sample({id:10,height:12,vy:-193,age:-.29})
  const floor=sample({id:15})
  assert.equal(air.name,'coil')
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
    const expected=['lead','draw','pass','cock','whip','vertical',
      'strikeHigh','switchKnees','driveKnee','kneeLead','relaxAnkle','cross','tuck',
      'descend','toe','turn','land','absorb','unwind','level','reset','idle']
    const start=frames.findIndex(name=>expected.includes(name))
    const stroke=frames.slice(start)
    assert.ok(start>=0)
    // A low frame rate can skip short poses, but never reverse or repeat them.
    assert.deepEqual(stroke,expected.filter(name=>stroke.includes(name)))
    if(step===1)assert.deepEqual(stroke.slice(0,13),expected.slice(0,13))
    assert.ok(stroke.includes('kneeLead')||stroke.includes('relaxAnkle'))
    assert.ok(stroke.includes('cross')||stroke.includes('tuck'))
    if(at<=55)assert.deepEqual(stroke.slice(-7),expected.slice(-7))
  }
})

test('landing preserves an unplayed jump and yields to a new ground stroke',()=>{
  assert.deepEqual(jumpFrames(-1),[...actions.smash.slice(1,15),...actions.smash.slice(1,14).reverse(),'guard','load','idle'])
  const frames=jumpFrames(28,'clear',1,98)
  assert.deepEqual(frames.slice(-9),[...actions.ground.slice(16),'idle'])
})

test('the compact overhead poses stay registered to the same airborne baseline',()=>{
  for(const name of ['raise','coil','arch','lead','whip','vertical','strikeHigh','swing','snap','turn']){
    const f=gallery[name]
    const gap=(f.floor-f.bottom)/f.unit
    assert.ok(gap>=-2&&gap<=4,name)
  }
  const {x,y}=stroke(0)
  assert.ok(Math.abs(x)<1&&Math.abs(y)<1)
})

test('the full jump uses 36 distinct drawings and never repeats a phase out of order',()=>{
  const frames=jumpFrames(28)
  assert.equal(frames.at(-1),'idle')
  const sequence=['load',...frames.slice(0,-1)]
  assert.equal(sequence.length,36)
  assert.equal(new Set(sequence).size,36)
  assert.deepEqual(sequence,actions.smash)
  for(const name of sequence.slice(-7)){
    const f=gallery[name]
    assert.ok(Math.abs(f.floor-f.bottom)/f.unit<=2,name)
  }
})

const standing=['readyStep','raiseHead','openChest','pointUp','loadArm','elbowUp','unfold',
  'top','snapForward','meet','press','flatArc','swingDown','downArc','hipArc','turnWrist',
  'finishTurn','releaseElbow','returnLow','guideGrip','returnFlat','liftGrip','returnUp','square']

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
  const close=standing.with(7,'closeTop')
  assert.deepEqual(standingClear(130),{poses:['idle',...close,'idle'],contactTick:147})
  for(const tick of [147,151]){
    const {poses,contactTick}=standingClear(tick)
    assert.equal(contactTick,tick)
    const contact=tick===147?'closeTop':'reach'
    assert.deepEqual(poses.slice(poses.indexOf(contact)),[contact,...standing.slice(8),'idle'])
  }
  // At 60 Hz the arc may skip short cels, but never revisit one.
  const sampled=standingClear(130,2).poses.slice(1,-1)
  assert.ok(sampled.includes('closeTop')&&sampled.length>=20)
  assert.deepEqual(sampled,close.filter(name=>sampled.includes(name)))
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
  assert.deepEqual(sequence(29,4,'clear'),['skim',...actions.lift.slice(7)])
  assert.deepEqual(sequence(31,42,'drive'),['drive','swingDown','downArc',...standing.slice(19)])
  assert.deepEqual(sequence(7,38,'block'),['block','returnFlat','returnUp','square'])
  assert.deepEqual(sequence(-23,8,'weak'),['dig','loosen','liftLower','liftRelax','liftReset'])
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
    if(k>=-20&&k<44)exchange.add(name)
    if(k>=0&&name!==sequence.at(-1))sequence.push(name)
  }
  assert.ok(exchange.size>=13)
  for(const name of ['arch','lead','draw','pass','cock'])assert.ok(exchange.has(name),name)
  assert.deepEqual(sequence,['switchKnees','driveKnee','kneeLead','relaxAnkle','cross','tuck',
    'descend','toe','turn','land','absorb','unwind','level','reset','idle'])
})

test('a net feed loads the complete lift, meets the shuttle once and settles without a step',()=>{
  const m=new Practice(['magician','storm'],{feed:'drop',speed:'normal'})
  const p=m.players[0],motion=new Footwork(),seen=[]
  while(m.phase==='ready')m.step([{dir:0}])
  p.x=190
  let strike
  for(let t=0;t<185;t++){
    m.step([{dir:0,shot:t===106?'clear':undefined}])
    if(t===106){
      assert.equal(m.last,0)
      strike={kind:'clear',ahead:m.ball.x-p.x,height:FLOOR-m.ball.y}
    }
    const age=(t-106)*STEP,contact=strike&&age<.21?{...strike,age}:undefined
    const id=motion.pose(p,t*STEP,contact,m)
    const hit=contact??motion.followThrough
    const pose=sample({id,hit,age:overheadAge({hit,turnTime:motion.turnTime,freeSwing:motion.freeSwing})})
    if(t===106){
      assert.equal(pose.name,'liftLow')
      const [x,y]=tip(pose)
      assert.ok(Math.hypot(x-hit.ahead,y-hit.height)<1)
    }
    assert.equal(pose.y,0)
    if(pose.name!==seen.at(-1))seen.push(pose.name)
  }
  assert.deepEqual(seen,['idle',...actions.lift])
})

test('both courts brake on the leading leg, then release the approach on landing',()=>{
  for(const side of [0,1])for(const offset of [0,48]){
    const m=new Match(1,['magician','magician']),p=m.players[side],step=new Footwork()
    step.pose(p,0)
    p.run=p.facing
    for(let i=1;i<=1+offset/6;i++){
      p.x+=6*p.facing
      step.pose(p,i*.03)
    }
    p.vy=260
    const frames=[2,5,8,11,13].map((height,i)=>{
      p.height=height
      const id=step.pose(p,(1+offset/6)*.03+(i+1)*STEP)
      return sample({id,approach:step.approach,height,vy:p.vy,age:step.turnTime}).name
    })
    assert.deepEqual(frames,[...(offset?actions.approach.slice(0,4):actions.approach.slice(4)),'coil'])
    p.height=p.vy=0
    step.pose(p,1)
    assert.equal(step.approach,undefined)
  }
})

test('standing serve, high forehand, lift and jump use their own rig contacts',()=>{
  for(const [kind,ahead,height,air,expected] of [
    ['serve',48,45,0,'serve'],['clear',16,65,0,'top'],['clear',20,17,0,'liftLow'],['perfect',17,62,52,'strikeHigh']
  ]){
    const pose=sample({id:12,height:air,hit:{kind,age:0,ahead,height}})
    assert.equal(pose.name,expected)
    assert.ok(Math.abs(pose.x)<1&&Math.abs(pose.y)<1)
    const [u,v]=tip(pose)
    assert.ok(Math.hypot(u-ahead,v-height)<1)
  }
})

test('running starts in short steps and settles over the leading foot on either court',()=>{
  for(const side of [0,1])for(const direction of [1,-1]){
    const p=new Match(1,['magician','magician']).players[side],step=new Footwork()
    const pose=(t,delta=0)=>{
      p.run=Math.sign(delta)*p.facing
      p.x+=delta*p.facing
      const id=step.pose(p,t)
      return sample({id,feet:id<8?id:undefined,progress:step.progress,runEdge:step.runEdge}).name
    }
    assert.equal(pose(0),'idle')
    const start=Array.from({length:6},(_,i)=>pose((i+1)*.02,direction*(i?4:2)))
    assert.deepEqual(start,direction>0?
      ['pressToe','bringKnee','catchStep','carryStep','trailStep','compressR']:
      ['shiftBack','rockBack','reachBack','pushL','pushL','passL'])
    if(direction>0)assert.equal(pose(.14,4),'passR')
    const stop=[.16,.20,.23,.27].map(t=>pose(t))
    assert.deepEqual(stop,direction>0?['catchLeft','plantLeft','balance','idle']:
      ['catchRight','gatherFeet','balance','idle'])
    assert.equal(pose(.3,2),'pressToe')
    assert.equal(pose(.32),'balance')
    assert.equal(pose(.37),'idle')
    assert.equal(pose(.38,-2),'shiftBack')
    p.stun=1
    pose(.39)
    assert.equal(step.runEdge,undefined)
  }
})

test('reversing through the initial position keeps the stride, with no delayed braking on contact',()=>{
  const p=new Match(1,['magician','storm']).players[0],step=new Footwork()
  step.pose(p,0)
  for(let i=1;i<=12;i++){
    p.run=i<=6?1:-1
    p.x+=p.run*6
    const id=step.pose(p,i*.03)
    if(i===12)assert.equal(sample({id,feet:id,progress:step.progress,runEdge:step.runEdge}).name,'extendR')
  }
  p.run=0
  step.pose(p,.38)
  const edge=step.runEdge
  assert.equal(sample({runEdge:edge,age:0,hit:{kind:'drive',age:0,height:62,ahead:17}}).name,'top')
  p.height=3
  p.vy=250
  step.pose(p,.4)
  assert.equal(step.runEdge,undefined)
  assert.equal(step.approach,undefined)
})
