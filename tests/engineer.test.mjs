import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,FLOOR,empty,STEP,TRANSFORM,KNOCK,SLOW,RUN_SPEED} from '../core/match.ts'
import {OnlineMatch} from '../network/online.ts'
import {Practice} from '../core/practice.ts'
import {Footwork} from '../client/footwork.ts'
import {engineerPose} from '../characters/engineer/animation.ts'
import {overheadAge} from '../characters/common/overhead.ts'

const idle=[empty(),empty()]
const lineup=['engineer','engineer']
const hit={dir:0,shot:'clear'}
function play(m,i,input){
  m.step(i?[empty(),input]:[input,empty()])
}
function receive(m,i,shot='clear',lift=50,ahead=18,height=53){
  const p=m.players[i]
  m.phase='play'
  m.last=1-i
  Object.assign(p,{height:lift,vy:0,swing:0,recovery:0})
  Object.assign(m.ball,{x:p.x+ahead*p.facing,y:FLOOR-lift-height,vx:0,vy:0,gravity:0,drag:1})
  play(m,i,{dir:0,shot})
  assert.equal(m.last,i)
}
test('three mechanical smashes only, even across rallies and mixed shots',()=>{
  const m=new Match(0,lineup)
  const p=m.players[0]
  p.rage=100
  play(m,0,{...hit,ultimate:true})
  for(let i=0;i<TRANSFORM;i++)m.step(idle)
  assert.equal(m.rally,1)
  assert.equal(m.ball.skill,null)
  play(m,0,hit)
  for(let i=0;i<34;i++)m.step(idle)
  for(const args of [['clear',0],['drop',42],['clear',45,-12]]){
    receive(m,0,...args)
    assert.equal(m.ball.skill,null)
    assert.equal(p.charges,3)
  }
  for(let n=0;n<4;n++){
    receive(m,0)
    assert.equal(m.ball.skill,n<3?'engineer':null)
    assert.equal(m.players[0].charges,Math.max(0,2-n))
    for(let i=0;i<400&&m.phase!=='ready';i++)m.step(idle)
    assert.equal(m.phase,'ready')
    assert.equal(m.players[0].charges,Math.max(0,2-n))
  }
})
test('both directions get a 20% speed boost with the same arc and landing depth',()=>{
  for(const side of [0,1])for(const lift of [50,36,12]){
    const a=new Match(0,lineup),b=new Match(0,lineup)
    b.players[side].charges=1
    for(const m of [a,b])receive(m,side,'clear',lift)
    assert.equal(b.ball.skill,'engineer')
    for(const key of ['vx','vy','drag','gravity','duration']){
      const factor=key==='gravity'?1.44:key==='duration'?1/1.2:1.2
      assert.ok(Math.abs(a.ball[key]*factor-b.ball[key])<1e-6)
    }
    for(const m of [a,b])while(m.phase==='play')m.step(idle)
    assert.equal(a.reason,b.reason)
    if(a.reason==='落地')assert.ok(Math.abs(a.ball.x-b.ball.x)<.1)
  }
})
test('knockback starts on a successful return, slows without locking, freezes in cut-ins and respects lines',()=>{
  for(const i of [0,1]){
    const m=new Match(0,lineup),p=m.players[i]
    m.players[1-i].charges=1
    receive(m,1-i)
    assert.equal(p.slow,0)
    for(let n=0;n<90&&m.last!==i;n++){
      play(m,i,Math.abs(p.x-m.ball.x)<28?hit:empty())
    }
    assert.equal(m.last,i)
    assert.deepEqual([p.knock,p.slow,m.ball.skill],[KNOCK,SLOW,null])
    const x=p.x
    p.rage=100
    play(m,i,{dir:0,ultimate:true})
    for(let n=1;n<TRANSFORM;n++)m.step(idle)
    assert.deepEqual([p.knock,p.slow,p.x],[KNOCK,SLOW,x])
    for(let n=0;n<KNOCK;n++)m.step(idle)
    assert.ok(Math.abs(x-p.x-48*p.facing)<1e-6)
    const y=p.x
    play(m,i,{dir:p.facing,jump:true})
    assert.ok(p.height>0)
    assert.ok(Math.abs((p.x-y)*p.facing-RUN_SPEED*.6*STEP)<1e-6)
    // Keep the rally alive. A clear now comes back before the slow expires.
    for(let n=KNOCK+1;n<SLOW;n++){
      const opponent=m.players[1-i]
      if(n>=90&&n<120)play(m,1-i,{dir:-opponent.facing})
      else if(m.last===i&&Math.abs(m.ball.x-opponent.x)<24&&m.ball.y>145){
        assert.ok(p.slow>0)
        play(m,1-i,hit)
      }else m.step(idle)
    }
    assert.equal(m.phase,'play')
    assert.equal(m.last,1-i)
    assert.equal(p.slow,0)
    p.knock=KNOCK
    p.x=i?455:25
    m.step(idle)
    assert.equal(p.x,i?456:24)
    p.slow=SLOW
    m.ball.y=FLOOR
    m.step(idle)
    assert.deepEqual([p.slow,p.knock],[0,0])
  }
})
test('a guest replays the mechanical smash and knockback without a second charge',()=>{
  let tick=0
  const packets=[],send=pkt=>packets.push({at:tick+4,pkt:structuredClone(pkt)})
  const host=new OnlineMatch(0,0,send,lineup),guest=new OnlineMatch(1,0,send,lineup)
  for(const peer of [host,guest])peer.state.players[1].charges=3
  const seen=new Set(),history=new Map()
  for(tick=0;tick<270;tick++){
    for(const {pkt} of packets.filter(p=>p.at===tick)){
      const peer=pkt.type==='state'?guest:host
      peer.receive(pkt)
      peer.receive(pkt)
    }
    guest.step(tick===75?{dir:0,jump:true}:tick===109?hit:empty())
    const m=host.state
    host.step(tick===0||m.last===1&&Math.abs(m.players[0].x-m.ball.x)<28?hit:empty())
    history.set(host.tick,structuredClone(host.state.players))
    for(const p of [host,guest])if(p.state.players[0].knock)seen.add(p.side)
  }
  assert.equal(seen.size,2)
  assert.equal(host.state.players[1].charges,2)
  // The guest renders several ticks behind the host at this latency.
  assert.ok(guest.state.players[0].slow>0)
  assert.deepEqual(history.get(guest.tick),guest.state.players)
  assert.equal(host.state.players[0].x,guest.state.players[0].x)
})
test('actual feed prepares the right elbow before input and stays in follow-through after a whiff',()=>{
  const m=new Practice(lineup,{feed:'clear',speed:'normal'}),foot=new Footwork()
  const poses=[]
  for(let tick=0;tick<390;tick++){
    if(tick===317)m.ball.x=212
    play(m,0,{dir:0,jump:tick===270,shot:tick===317?'clear':undefined})
    const p=m.players[0]
    const id=foot.pose(p,tick*STEP,undefined,m)
    const {name}=engineerPose({id,age:overheadAge(foot),feet:foot.feet,landing:foot.landing,progress:foot.progress,height:p.height,vy:p.vy})
    poses.push(name)
  }
  assert.ok(poses.indexOf('arch')>0)
  assert.ok(poses.indexOf('lead')>poses.indexOf('arch')&&poses.indexOf('lead')<315)
  assert.ok(!poses.slice(317).includes('arch'))
  assert.ok(poses.indexOf('cross')>317)
  assert.ok(!poses.slice(poses.indexOf('cross')).includes('arch'))
  assert.equal(m.result,'漏接')
})

function standing(hit){
  return engineerPose({id:12,feet:8,hit,height:0,vy:0,progress:0})
}

test('planted forehand transfers weight through the backpack and never teleports the feet on contact',()=>{
  const poses=[]
  const m=new Practice(lineup,{feed:'clear',speed:'normal'}),foot=new Footwork()
  let contact
  for(let tick=0;tick<370;tick++){
    play(m,0,tick===320?hit:empty())
    const p=m.players[0],b=m.ball
    if(m.events.includes('clear'))contact={kind:'drive',height:FLOOR-b.y,ahead:b.x-p.x}
    const stroke=contact&&p.swing?{...contact,age:.21-p.swing}:undefined
    const id=foot.pose(p,tick*STEP,stroke,m)
    const pose=engineerPose({id,hit:stroke,age:overheadAge(foot),feet:foot.feet,height:0,vy:0,progress:0})
    assert.equal(pose.x,0)
    assert.equal(pose.y,0)
    if(pose.name==='meet'){
      assert.ok(stroke)
      assert.ok(Math.hypot(pose.palm.x-contact.ahead,pose.palm.y+contact.height)<4)
    }
    if(poses.at(-1)!==pose.name)poses.push(pose.name)
  }
  assert.deepEqual(poses,['idle','guard','rock','point','drawBack','driveHip','leadElbow','reachUp',
    'meet','accelerate','diagonal','level','sweepDown','drawIn','farHip','pivotBack','unwind','easeBack','square','idle'])
})

test('low lifts rise from the floor, drives start level and blocks stop short',()=>{
  function path(kind,ahead,height){
    const poses=[]
    for(let i=0;i<210;i++){
      const action=standing({kind,ahead,height,age:i/1000})
      if(poses.at(-1)!==action.name)poses.push(action.name)
      assert.equal(action.x,0)
    }
    return poses
  }
  assert.deepEqual(path('clear',17,6),['floorSave','knee','waist','liftOut','check','square'])
  assert.deepEqual(path('drive',22,41),['level','sweepDown','drawIn','unwind','easeBack','square'])
  assert.deepEqual(path('block',17,30),['waist','easeBack','square'])
  assert.equal(path('drop',4,65)[0],'meet')
  const far=standing({kind:'clear',ahead:48,height:37,age:0})
  assert.equal(far.name,'stepFlat')
  assert.ok(Math.hypot(far.palm.x-48,far.palm.y+37)<4)
})

test('a buffered smash defence stays low until contact on either side',()=>{
  for(const i of [0,1]){
    const m=new Match(0,lineup),p=m.players[i],foot=new Footwork()
    m.phase='play'
    m.last=1-i
    Object.assign(m.ball,{smash:true,x:p.x+p.facing*63,y:FLOOR-39,vx:-p.facing*300,vy:130,drag:1})
    for(let tick=0;tick<16;tick++){
      play(m,i,tick===0?hit:empty())
      if(m.last===i)break
      const id=foot.pose(p,tick*STEP,undefined,m)
      const pose=engineerPose({id,age:overheadAge(foot),height:0,vy:0,progress:0})
      assert.equal(pose.name,'check')
    }
    assert.equal(m.last,i)
  }
})

test('holding forward can soften the push without cancelling it, then recover before the slow ends',()=>{
  for(const side of [0,1]){
    const m=new Match(0,lineup),p=m.players[side]
    m.players[1-side].charges=1
    receive(m,1-side)
    receive(m,side,'clear',0,17,37)
    const x=p.x
    for(let t=0;t<KNOCK;t++)play(m,side,{dir:p.facing})
    const lost=(x-p.x)*p.facing
    const stride=RUN_SPEED*.6*STEP
    assert.ok(Math.abs(lost-(48-KNOCK*stride))<1e-6)
    const recoveryTicks=Math.ceil(48/stride)
    for(let t=KNOCK;t<recoveryTicks-1;t++)play(m,side,{dir:p.facing})
    assert.ok((p.x-x)*p.facing<0)
    play(m,side,{dir:p.facing})
    assert.ok((p.x-x)*p.facing>0)
    assert.ok(p.slow>0)
    assert.equal(p.stun,0)
  }
})
