import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,empty,FLOOR,NET,CUT_IN_TICKS,STEP,REAL_STEP} from '../core/match.ts'
import {canLaugh,laughAttack,SMASH_NOTE,CLEAR_NOTE,DUET,WAVE_TICKS,LAUGH_STOP} from '../characters/naiwa/skill.ts'
import {HitStop} from '../client/impact.ts'
import {naiwaPose} from '../characters/naiwa/animation.ts'
import {Practice} from '../core/practice.ts'
import {Partner} from '../core/partner.ts'
import {OnlineMatch} from '../network/online.ts'
import {meterState} from '../client/meters.ts'

const frogs=['naiwa','naiwa'],cast={dir:0,ultimate:true}
function incoming(m,side,depth=80,y=70){
  m.phase='play'
  m.last=1-side
  m.rally=2
  const p=m.players[side]
  m.startCharged(p)
  Object.assign(m.ball,{x:NET-depth*p.facing,y,vx:-150*p.facing,vy:1,drag:1,gravity:0,path:null,smash:false,skill:null})
  return p
}
function press(m,side,action=cast){
  m.step(side?[empty(),action]:[action,empty()])
}
test('duet persists between points and triggers only on the next release after collecting both colours',()=>{
  for(const side of [0,1]){
    const m=new Match(0,frogs)
    let duration
    for(const [y,count,show] of [
      [70,SMASH_NOTE,false],[70,SMASH_NOTE,false],[160,DUET,false],[70,0,true],
      [160,CLEAR_NOTE,false],[160,CLEAR_NOTE,false],[70,DUET,false],[160,0,true]
    ]){
      const p=incoming(m,side,85,y),x=m.ball.x
      press(m,side,{...cast,shot:'drop'})
      assert.equal(m.last,side)
      assert.deepEqual([m.ball.x,m.ball.y,m.ball.skill,m.rally],[x,y,'naiwa',3])
      assert.deepEqual([p.buffer,p.swing,p.rage,p.duetNotes,p.wave],[0,0,0,count,WAVE_TICKS])
      assert.equal(p.cutIn,show?CUT_IN_TICKS:0)
      assert.equal(m.events.includes('awaken'),show)
      assert.equal(m.ball.smash,y===70)
      if(y===70)assert.equal(m.ball.duration,duration??=m.ball.duration)
      assert.equal(meterState(p,null,true).duetNotes,count)
      press(m,side)
      assert.equal(m.events.includes('awaken'),false)
      for(let t=0;t<450&&m.phase!=='ready';t++)m.step([empty(),empty()])
      assert.equal(m.phase,'ready')
      assert.equal(m.players[side].duetNotes,count)
      assert.equal(m.players[1-side].duetNotes,0)
    }
    assert.equal(new Match(0,frogs).players[side].duetNotes,0)
  }
})

test('opening and subsequent serves require a racket even with full charge and both notes',()=>{
  for(const side of [0,1]){
    const m=new Match(1-side,frogs)
    m.startCharged(m.players[side])
    for(const duet of [false,true]){
      const p=m.players[side]
      assert.equal(m.phase,'ready')
      assert.equal(p.rage,100)
      assert.equal(m.isReceivingServe(p),true)
      assert.equal(m.isReceivingServe(m.players[m.server]),false)
      assert.equal(m.castLaugh(p),false)
      press(m,1-side,{dir:0,shot:'clear'})
      assert.equal(m.rally,1)
      for(let i=1;i<127;i++)press(m,side,empty())
      assert.ok((NET-m.ball.x)*p.facing>0)
      assert.equal(canLaugh(m,p),false)
      press(m,side)
      assert.deepEqual([m.rally,p.rage,p.duetNotes,p.wave],[1,100,duet?DUET:0,0])
      press(m,side,{...cast,shot:'clear'})
      assert.deepEqual([m.last,m.rally,m.ball.skill,p.rage,p.duetNotes],[side,2,null,100,duet?DUET:0])
      assert.equal(m.isReceivingServe(p),false)
      const server=m.players[1-side]
      m.startCharged(server)
      for(let i=0;i<200&&!canLaugh(m,server);i++)press(m,side,empty())
      press(m,1-side)
      assert.equal(m.ball.skill,'naiwa')
      for(let i=0;i<200&&!canLaugh(m,p);i++)press(m,side,empty())
      press(m,side)
      assert.deepEqual([m.last,m.rally,m.ball.skill,p.rage],[side,4,'naiwa',0])
      assert.equal(m.events.includes('awaken'),duet)
      if(!duet){
        p.duetNotes=DUET
        p.rage=85
        m.point(1-side,'落地')
        for(let i=0;i<250&&m.phase==='point';i++)press(m,side,empty())
      }
    }
  }
})

test('smash eligibility follows the tape, handles very high shots and rejects invalid input',()=>{
  const m=new Match(0,frogs),p=incoming(m,0)
  for(const [x,y,want] of [[193,70,false],[192,70,true],[192,120,false],[192,44,true]]){
    Object.assign(m.ball,{x,y})
    assert.equal(laughAttack(m.ball,1),want)
  }
  const invalid=()=>assert.equal(m.castLaugh(p),false)
  p.duetNotes=DUET
  p.rage=99;invalid()
  p.rage=100;m.last=p.side;invalid()
  m.last=1-p.side
  m.rally=2;m.ball.relay=true;invalid()
  m.ball.relay=false;p.stun=2;invalid()
  p.stun=0;m.pending={winner:1,reason:'落地',left:3};invalid()
  m.pending=null;m.ball.y=FLOOR-3;invalid()
  m.ball.y=44;m.ball.x=NET;invalid()
  assert.equal(p.rage,100)
  assert.equal(p.duetNotes,DUET)
  assert.equal(p.cutIn,0)
  m.ball.x=NET-48
  press(m,0)
  assert.ok(m.ball.smash&&Number.isFinite(m.ball.vy))
  assert.equal(m.ball.vy>0,true)
})

test('an ordinary smash does not count, a saved cannon still gives recoil and pursuit',()=>{
  const m=new Match(0,['naiwa','engineer']),p=incoming(m,0,108,100)
  p.height=52;p.duetNotes=CLEAR_NOTE
  press(m,0,{dir:0,shot:'clear'})
  assert.equal(m.ball.smash,true)
  assert.equal(p.duetNotes,CLEAR_NOTE)
  assert.equal(p.rage,100)
  incoming(m,0,95,168)
  Object.assign(m.ball,{skill:'engineer',smash:true})
  press(m,0)
  assert.ok(p.knock&&p.slow&&m.players[1].pursuit)
  assert.equal(p.duetNotes,CLEAR_NOTE)
  assert.equal(m.ball.smash,false)
})

test('double frog: a return can start another wave without cancelling the first',()=>{
  const m=new Match(0,frogs)
  incoming(m,0,70,176)
  m.startCharged(m.players[1])
  press(m,0)
  for(let t=0;t<100&&m.ball.x<NET+48;t++)press(m,1,empty())
  assert.ok(canLaugh(m,m.players[1]))
  press(m,1)
  assert.ok(m.players.every(p=>p.wave>0&&p.rage===0))
  assert.equal(m.rally,4)
})

test('feeders allow first-shot laughs, and CPU uses the same key on high balls',()=>{
  const m=new Practice(frogs,{feed:'clear',speed:'normal'})
  for(let k=0;k<3;k++){
    m.startCharged(m.players[0],true)
    for(let i=0;i<500;i++){
      if(canLaugh(m,m.players[0])&&laughAttack(m.ball,1)===(k!==1))break
      press(m,0,empty())
    }
    press(m,0)
    assert.equal(m.players[0].cutIn,k===2?CUT_IN_TICKS:0)
    assert.equal(m.ball.skill,'naiwa')
    for(let i=0;i<200&&m.total<=k;i++)press(m,0,empty())
    assert.equal(m.good,k+1)
  }
  const p=m.players[0]
  assert.ok(p.encore)
  for(let i=0;i<500&&!canLaugh(m,p);i++)press(m,0,empty())
  press(m,0)
  assert.deepEqual([p.freeWave,p.encore,p.rage,p.duetNotes],[true,false,0,0])
  const cpu=new Partner('hard',()=>.5),game=new Match(0,frogs)
  incoming(game,1)
  for(let t=0;t<60;t++)if(cpu.input(game).ultimate)return
  assert.fail('missed a high return')
})

test('frog timelines: 16-frame stride and anchored strike, hold, release, landing',()=>{
  const body={id:8,height:0,vy:0,progress:0}
  for(let i=0;i<96;i++)assert.deepEqual(naiwaPose({...body,id:i/12|0,progress:i%12/12}),{sheet:'run',index:i/6|0})
  const hit={kind:'clear',height:65,ahead:20,age:0}
  for(const [age,index] of [[0,8],[.18,16],[.359,16],[.62,23]])assert.deepEqual(naiwaPose({...body,hit:{...hit,age}}),{sheet:'ground',index})
  assert.deepEqual(naiwaPose({...body,hit:{...hit,height:14}}),{sheet:'lift',index:6})
  assert.deepEqual(naiwaPose({...body,height:52,hit}),{sheet:'smash',index:21})
  const frames=new Set()
  for(let ms=0;ms<990;ms++){
    const age=(ms-345)/1000,u=Math.min(1,ms/710)
    const pose=naiwaPose({...body,id:ms<345?10:12,age,height:208*u*(1-u),vy:208*(1-2*u)/.71,
      hit:ms>=345?{...hit,age}:undefined,landing:ms>=710?(ms-710)/1000:undefined})
    if(pose.sheet==='smash')frames.add(pose.index)
  }
  assert.deepEqual([...frames],Array.from({length:35},(_,i)=>i+1)) // frame 1 is the shared ready pose
  assert.deepEqual(naiwaPose({...body,landing:.27}),{sheet:'smash',index:35})
})

test('laugh holds a locked return for 250 ms while the cue advances and inputs queue',()=>{
  assert.ok(Math.abs(LAUGH_STOP*REAL_STEP-.25)<REAL_STEP/2)
  for(const [y,kind,mode] of [[70,'smash','normal'],[70,'smash','duet'],[170,'clear','duet'],[170,'clear','encore']]){
    const local=new HitStop()
    local.start(kind,0,{laugh:true})
    const host=new OnlineMatch(0,0,()=>{},frogs,1)
    const p=incoming(host.state,0,80,y)
    if(mode==='duet')p.duetNotes=DUET
    if(mode==='encore')Object.assign(p,{encore:true,rage:0})
    const m=host.step(cast),ball=structuredClone(m.ball)
    assert.equal(p.freeWave,mode==='encore')
    const positions=()=>m.players.map(q=>[q.x,q.height])
    const start=positions()
    assert.equal(m.freeze.left,LAUGH_STOP)
    assert.equal(ball.smash,kind==='smash')
    for(let i=1;i<=LAUGH_STOP;i++){
      assert.ok(local.advance(STEP)<STEP/2)
      host.step(i===1?{dir:1,jump:true,shot:'drop'}:{dir:-1})
      assert.deepEqual(m.ball,ball)
      assert.deepEqual(positions(),start)
      assert.equal(p.wave,WAVE_TICKS-i)
      assert.equal(p.cutIn,mode==='duet'?CUT_IN_TICKS-i:0)
      assert.deepEqual(m.events,[])
    }
    assert.ok(local.advance(STEP)>STEP/2)
    host.step({dir:-1})
    assert.equal(m.freeze,null)
    assert.equal(m.ball.ticks,1)
    assert.ok(p.height>0)
    assert.equal(p.shot,'drop')
    assert.equal(p.run,-1)
  }
})

for(const serve of [true,false])test('late guest L at the net '+(serve?'cannot return a serve':'returns a rally shot once'),()=>{
  let tick=0,pressed=false
  const queue=[],send=pkt=>queue.push({at:tick+6,pkt:structuredClone(pkt)})
  const peers=[0,1].map(side=>new OnlineMatch(side,0,send,frogs,1))
  for(const {state:m} of peers){
    m.startCharged(m.players[1])
    if(!serve){
      m.step([{dir:0,shot:'clear'},empty()])
      m.rally=3
    }
  }
  for(;tick<=90;tick++){
    for(const {pkt} of queue.filter(e=>e.at===tick)){
      const peer=peers[pkt.type==='input'?0:1]
      peer.receive(pkt)
      peer.receive(pkt)
    }
    peers[0].step(serve&&tick===0?{dir:0,shot:'clear'}:empty())
    const m=peers[1].state
    const use=!pressed&&m.phase==='play'&&m.ball.x>NET
    if(use)assert.equal(canLaugh(m,m.players[1]),!serve)
    peers[1].step(use?cast:empty())
    pressed ||= use
  }
  assert.ok(pressed&&peers[0].rewinds>0)
  for(const {state:m} of peers){
    assert.deepEqual([m.rally,m.last,m.ball.skill,m.players[1].rage,m.players[1].duetNotes],
      serve?[1,0,null,100,0]:[4,1,'naiwa',0,CLEAR_NOTE])
  }
})

test('late and repeated guest L converges to one duet highlight on both peers',()=>{
  const delay=6,queue=[]
  let tick=0
  const send=pkt=>queue.push({at:tick+delay,pkt:structuredClone(pkt)})
  const host=new OnlineMatch(0,0,send,frogs,1),guest=new OnlineMatch(1,0,send,frogs,1)
  for(const peer of [host,guest])incoming(peer.state,1,80,165).duetNotes=DUET
  const events=[0,0]
  for(;tick<50;tick++){
    for(const {pkt} of queue.filter(e=>e.at===tick)){
      const peer=pkt.type==='input'?host:guest
      peer.receive(pkt)
      peer.receive(pkt)
    }
    host.step(empty());guest.step(tick===9?cast:empty())
    for(const [i,peer] of [host,guest].entries())if(peer.state.events.includes('awaken'))events[i]++
  }
  assert.deepEqual(events,[1,1])
  assert.ok(host.rewinds>0)
  for(const peer of [host,guest]){
    const p=peer.state.players[1]
    assert.deepEqual([p.rage,p.duetNotes,peer.state.rally,peer.state.ball.skill],[0,0,3,'naiwa'])
    assert.ok(p.wave&&p.cutIn&&p.encore)
    assert.equal(peer.state.ball.smash,false)
  }
})

test('encore waits for the next legal return, reevaluates height and cannot chain',()=>{
  for(const side of [0,1])for(const [depth,y,attack] of [[95,77,true],[8,66,false],[85,158,false]]){
    const m=new Match(0,frogs),p=incoming(m,side)
    p.duetNotes=DUET
    press(m,side)
    assert.ok(p.encore&&!p.freeWave)
    assert.equal(m.castLaugh(p),false)
    assert.equal(meterState(p,null,false).label,'再笑一次')
    const q=incoming(m,1-side,15,120)
    press(m,1-side)
    assert.equal(q.encore,false)
    assert.equal(m.castLaugh(p),false)
    assert.ok(p.encore)
    Object.assign(m.ball,{x:NET-p.facing*depth,y})
    assert.ok(canLaugh(m,p))
    assert.equal(meterState(p,['','','','','','L'],true).label,'L 再笑一次')
    press(m,side,{...cast,shot:'clear'})
    assert.deepEqual([p.freeWave,p.encore,p.duetNotes,p.rage],[true,false,0,0])
    assert.equal(m.ball.smash,attack)
    assert.ok(!m.events.includes('awaken'))
    assert.equal(m.rally,4)
    assert.equal(meterState(p,null,false).duetNotes,0)
    m.last=1-side
    assert.equal(m.castLaugh(p),false)
  }
})

test('normal contact or end of point forfeits encore, including a missed practice feed',()=>{
  for(const reply of ['clear','drop',null]){
    const m=new Match(0,frogs),p=incoming(m,0)
    p.duetNotes=DUET
    press(m,0)
    if(reply){
      m.last=1
      Object.assign(m.ball,{x:p.x+14,y:FLOOR-40,vx:-50,vy:0,gravity:0,path:null,skill:null,smash:false})
      press(m,0,{dir:0,shot:reply})
      assert.equal(m.last,0)
      assert.equal(p.rage,7)
    }else{
      for(let i=0;i<300&&m.phase==='play';i++)press(m,0,empty())
      assert.equal(m.phase,'point')
    }
    assert.equal(p.encore,false)
  }
  const drill=new Practice(frogs,{feed:'clear',speed:'normal'})
  drill.players[0].encore=true
  for(let i=0;i<500&&!drill.total;i++)press(drill,0,empty())
  assert.equal(drill.players[0].encore,false)
})

test('both seats can redeem a single encore after a remote return despite late duplicate packets',()=>{
  for(const caster of [0,1]){
    let tick=0
    const queue=[],shows=[0,0]
    const send=pkt=>queue.push({at:tick+6,pkt:structuredClone(pkt)})
    const peers=[0,1].map(side=>new OnlineMatch(side,0,send,frogs,1))
    for(const {state:m} of peers){
      incoming(m,caster,85,70).duetNotes=DUET
      m.startCharged(m.players[1-caster])
    }
    for(;tick<260;tick++){
      for(const {pkt} of queue.filter(e=>e.at===tick)){
        const target=peers[pkt.type==='input'?0:1]
        target.receive(pkt)
        target.receive(pkt)
      }
      for(const [side,peer] of peers.entries()){
        const m=peer.state,p=m.players[side]
        const use=canLaugh(m,p)&&(side!==caster||!p.encore||laughAttack(m.ball,p.facing))
        const next=peer.step(use?cast:empty())
        if(next.events.includes('awaken'))shows[side]++
      }
      if(peers.every(q=>q.state.players[caster].freeWave&&q.state.ball.ticks>5))break
    }
    assert.deepEqual(shows,[1,1])
    for(const {state:m} of peers){
      const p=m.players[caster]
      assert.deepEqual([m.last,m.rally,p.freeWave,p.encore,p.rage,p.duetNotes],[caster,5,true,false,0,0])
      assert.ok(m.ball.smash)
    }
  }
})
