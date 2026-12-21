import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, empty, NET, WARNING, STUN, RADIUS, CUT_IN_TICKS, SMASH_WARNING, REAL_STEP } from '../core/match.ts'
import { OnlineMatch } from '../network/online.ts'
import { Partner } from '../core/partner.ts'

import {choices,isChoice} from '../characters/registry.ts'

test('draft has one entry per hero and needs no costume selection',()=>{
  assert.deepEqual(choices,[{hero:'storm'},{hero:'magician'},{hero:'engineer'}])
  for(const pick of choices)assert.ok(isChoice(pick))
  for(const pick of [null,{},'storm',{hero:'unknown'},{hero:'toString'}])assert.equal(isChoice(pick),false)
})

const lineup=['storm','storm']
const hit={dir:0,shot:'clear'}
const activate={dir:0,ultimate:true}
const idle=[empty(),empty()]
function reply(side,kind,charged=true,seed=0){
  const m=new Match(1-side,lineup,seed)
  const p=m.players[side]
  if(charged)p.rage=100
  const at=kind==='smash'?109:128
  for(let tick=0;tick<=at;tick++){
    const inputs=[empty(),empty()]
    if(tick===0)inputs[1-side]=hit
    if(kind==='smash'&&tick===75)inputs[side].jump=true
    if(tick===at)inputs[side]={dir:0,ultimate:true,shot:kind==='drop'?'drop':'clear'}
    m.step(inputs)
  }
  assert.equal(m.rally,2)
  return m
}

test('unpowered play keeps normal flight and awards rage only on contact',()=>{
  for(const kind of ['clear','smash','drop']){
    const m=reply(1,kind,false)
    const storm=reply(1,kind)
    assert.deepEqual(m.players.map(p=>p.rage),[0,kind==='smash'?10:6])
    assert.equal(m.zones.length,0)
    assert.equal(m.ball.skill,null)
    for(const field of ['vx','vy','drag','gravity'])assert.equal(m.ball[field],storm.ball[field])
  }
})

test('all strokes use the same random opponent court distribution, with a fixed telegraph',()=>{
  const depths=new Set()
  for(const seed of [0,325,913,1335,1700,2121]){
    let first
    for(const side of [0,1])for(const kind of ['clear','drop','smash']){
      const m=reply(side,kind,true,seed)
      const p=m.players[side],foe=m.players[1-side],zone=m.zones[0]
      assert.equal(p.charges,2)
      const depth=(zone.x-NET)*p.facing
      assert.ok(depth>=RADIUS && depth<=NET-21-RADIUS)
      first??=depth
      assert.equal(depth,first)
      depths.add(depth)
      assert.equal(zone.target,1-side)
      const delay=kind==='smash'?SMASH_WARNING:WARNING
      assert.equal(zone.left,delay)
      const x=zone.x
      foe.x+=10
      m.step(idle)
      assert.equal(zone.x,x)
      assert.equal(zone.left,delay-1)
    }
  }
  assert.ok(depths.size>=5)
})

test('full meter is held until activation, serve and misses are free, only three returns summon lightning',()=>{
  const m=new Match(0,lineup),p=m.players[0]
  p.rage=99
  m.step([activate,empty()])
  assert.equal(p.charges,0)
  p.rage=100
  m.step(idle)
  assert.equal(p.rage,100)
  m.step([{...activate,...hit},empty()])
  assert.equal(p.rage,0)
  assert.equal(p.charges,3)
  assert.equal(m.zones.length,0)
  assert.equal(m.rally,1)
  m.step([hit,empty()])
  assert.equal(p.charges,3)
  for(let n=0;n<4;n++){
    m.last=1
    p.swing=0
    Object.assign(m.ball,{x:p.x+15,y:165,vx:0,vy:0,gravity:0,drag:1})
    m.step([hit,empty()])
    assert.equal(p.charges,Math.max(2-n,0))
    assert.equal(m.ball.skill,n<3?'storm':null)
  }
  assert.equal(m.zones.length,3)
})

test('telegraph ends on the indicated tick, lock prevents running and jumping for 0.45s, then releases',()=>{
  for(const dodge of [false,true]){
    const m=reply(1,'clear'),p=m.players[0]
    const x=m.zones[0].x+RADIUS+Number(dodge)
    p.x=x
    for(let n=1;n<WARNING;n++)m.step(idle)
    assert.equal(p.stun,0)
    m.step(idle)
    assert.ok(m.events.includes(dodge?'strike':'shock'))
    assert.equal(p.stun,dodge?0:STUN)
    if(dodge)continue
    const move=[{dir:1,jump:true},empty()]
    for(let n=1;n<STUN;n++)m.step(move)
    assert.equal(p.x,x)
    assert.equal(p.height,0)
    m.step(move)
    assert.ok(p.height>0 && p.x>x)
  }
})

test('lightning cancels a buffered swing and blocks all actions, even a perfect block',()=>{
  for(const shot of ['clear','drop','lob']){
    const m=new Match(0,lineup)
    m.phase='play'
    m.last=1
    const p=m.players[0]
    Object.assign(p,{buffer:.2,swing:.25,shot:'drop'})
    Object.assign(m.ball,{smash:true,quality:'perfect',x:p.x+14,y:175,drag:1})
    m.zones.push({id:1,target:0,x:p.x,left:1})
    const x=p.x
    for(let t=0;t<STUN;t++){
      if(t===1)p.rage=100
      m.step([{dir:1,jump:true,shot,ultimate:true},empty()])
      assert.equal(p.stun,STUN-t)
      assert.deepEqual([p.x,p.height,p.buffer,p.swing,p.charges],[x,0,0,0,0])
      assert.equal(m.rally,0)
      assert.equal(m.last,1)
      assert.equal(p.cutIn,0)
    }
    m.step(idle)
    assert.equal(p.stun,0)
    assert.equal(m.last,1)
    m.step([hit,empty()])
    assert.equal(m.last,0)
  }
})

test('an airborne stun holds both coordinates and then continues the same jump',()=>{
  const m=new Match(1,lineup),p=m.players[0]
  Object.assign(p,{height:31,vy:130})
  m.zones.push({id:1,target:0,x:p.x,left:1})
  for(let n=0;n<STUN;n++)m.step([{dir:1,shot:'clear'},empty()])
  assert.deepEqual([p.x,p.height,p.vy,p.swing],[115,31,130,0])
  m.step(idle)
  assert.ok(p.height>31)
})

test('points retain rage and unused charges, never stun or old telegraphs',()=>{
  const m=reply(1,'drop')
  for(let n=0;n<400&&m.phase!=='ready';n++)m.step(idle)
  assert.equal(m.phase,'ready')
  assert.deepEqual(m.players.map(p=>[p.rage,p.charges,p.stun]),[[15,0,0],[14,2,0]])
  assert.deepEqual(m.zones,[])
  assert.equal(m.ball.skill,null)
  assert.deepEqual(m.players.map(p=>p.hero),lineup)
})

test('the practice partner activates its ultimate and spends a charge on its first return',()=>{
  const m=new Match(0,lineup)
  const ai=new Partner('easy',()=>.5)
  m.players[1].rage=100
  for(let t=0;t<170&&m.rally<2;t++)m.step([t?empty():hit,ai.input(m)])
  assert.equal(m.players[1].charges,2)
  assert.equal(m.zones.length,1)
})

test('delayed guest ultimate+drop replays once and converges, including lightning and stun',()=>{
  const queue=[]
  let tick=0
  const send=pkt=>queue.push({at:tick+5,pkt:structuredClone(pkt)})
  const host=new OnlineMatch(0,0,send,lineup)
  const guest=new OnlineMatch(1,0,send,lineup)
  guest.rtt=76
  host.state.stormSeed=0
  guest.state.stormSeed=913
  for(const peer of [host,guest]){
    peer.state.players[1].rage=100
    peer.state.players[0].x=166
  }
  const seen=new Set(),positions=new Set()
  for(tick=0;tick<480;tick++){
    for(const {pkt} of queue.filter(f=>f.at===tick)){
      const peer=pkt.type==='state'?guest:host
      peer.receive(pkt)
      peer.receive(pkt)
    }
    guest.step(tick===124?{dir:0,ultimate:true,shot:'drop'}:empty())
    host.step(tick===0?hit:empty())
    for(const peer of [host,guest]){
      assert.ok(peer.state.zones.length<=1)
      if(peer.state.zones.length)positions.add(peer.state.zones[0].x)
      if(peer.state.players[0].stun)seen.add(peer.side)
    }
  }
  assert.equal(seen.size,2)
  assert.equal(positions.size,1)
  assert.equal(guest.state.stormSeed,host.state.stormSeed)
  assert.deepEqual(guest.state.players,host.state.players)
  assert.equal(guest.state.players[1].charges,2)
  assert.equal(host.state.players[1].rage,14)
})

test('a cast leaves flight, movement, cooldowns, lightning and stun on their original timeline',()=>{
  const active=new Match(0,lineup,0),plain=new Match(0,lineup,0)
  for(const m of [active,plain]){
    m.step([hit,empty()])
    for(let i=0;i<32;i++)m.step(idle)
    m.step([{dir:1,jump:true,shot:'drop'},empty()])
    m.zones.push({target:1,x:365,left:18,id:8})
    m.players[1].stun=4
    m.players[0].rage=100
  }
  assert.ok(Math.abs(CUT_IN_TICKS*REAL_STEP-.6)<REAL_STEP/2)
  const motion=m=>m.players.map(p=>[p.x,p.height,p.vy,p.swing,p.buffer,p.stun,p.recovery])
  for(let i=0;i<=CUT_IN_TICKS;i++){
    active.step([{dir:1,ultimate:i===0},{dir:-1}])
    plain.step([{dir:1},{dir:-1}])
    assert.equal(active.players[0].cutIn,CUT_IN_TICKS-i)
    assert.equal(active.events.includes('awaken'),i===0)
    assert.deepEqual(active.ball,plain.ball)
    assert.deepEqual(active.zones,plain.zones)
    assert.deepEqual(motion(active),motion(plain))
  }
})

test('simultaneous casts allow an immediate serve and jump without spending a charge',()=>{
  const m=new Match(0,lineup)
  for(const p of m.players)p.rage=100
  m.step([{...activate,...hit},{...activate,jump:true,dir:-1}])
  assert.equal(m.rally,1)
  assert.ok(m.players[1].height>0&&m.players[1].x<365)
  assert.deepEqual(m.players.map(p=>[p.charges,p.cutIn]),[[3,CUT_IN_TICKS],[3,CUT_IN_TICKS]])
  assert.equal(m.events.filter(e=>e==='awaken').length,1)
})

test('staggered casts get independent 0.6 second banners and sound cues',()=>{
  const m=new Match(0,lineup)
  for(const p of m.players)p.rage=100
  m.step([activate,empty()])
  for(let i=1;i<24;i++)m.step(idle)
  m.step([empty(),activate])
  assert.deepEqual(m.events,['awaken'])
  assert.deepEqual(m.players.map(p=>p.cutIn),[CUT_IN_TICKS-24,CUT_IN_TICKS])
  for(let i=24;i<CUT_IN_TICKS;i++)m.step(idle)
  assert.deepEqual(m.players.map(p=>p.cutIn),[0,24])
})

test('same-tick ultimate powers a legal smash for every hero',()=>{
  for(const hero of ['storm','engineer','magician']){
    const m=new Match(0,['storm',hero],0)
    m.players[1].rage=100
    for(let tick=0;tick<=109;tick++){
      m.step([tick===0?hit:empty(),tick===75?{dir:0,jump:true}:tick===109?{...hit,...activate}:empty()])
    }
    assert.equal(m.rally,2)
    assert.equal(m.ball.smash,true)
    assert.equal(m.ball.skill,hero)
    assert.equal(m.players[1].charges,2)
    assert.equal(m.players[1].cutIn,CUT_IN_TICKS)
  }
})

test('a charged smash strikes before it lands, and even a well-positioned defender cannot return it',()=>{
  const m=reply(1,'smash',true,913)
  assert.ok(SMASH_WARNING<WARNING)
  for(let i=0;i<SMASH_WARNING;i++)m.step(idle)
  const p=m.players[0]
  assert.equal(m.phase,'play')
  assert.equal(p.stun,STUN)
  assert.equal(m.zones[0].hit,true)
  Object.assign(m.ball,{x:p.x+18,y:166,vx:0,vy:0})
  m.step([hit,empty()])
  assert.equal(m.last,1)
  assert.equal(m.rally,2)
  assert.equal(m.ball.smash,true)
})

test('a late host correction does not replay the guest cut-in or double-spend charges',()=>{
  const packets=[]
  let tick=0
  const send=pkt=>packets.push({at:tick+4,pkt:structuredClone(pkt)})
  const a=new OnlineMatch(0,0,send,lineup),b=new OnlineMatch(1,0,send,lineup)
  const counts=[0,0]
  b.rtt=61
  for(const peer of [a,b])peer.state.players[1].rage=100
  for(tick=0;tick<CUT_IN_TICKS+60;tick++){
    for(const {pkt} of packets.filter(item=>item.at===tick))(pkt.type==='state'?b:a).receive(pkt)
    b.step(tick===26?activate:empty())
    a.step(tick===0?hit:empty())
    for(const peer of [a,b])if(peer.state.events.includes('awaken'))counts[peer.side]++
    if(tick>35&&tick<CUT_IN_TICKS+20){
      assert.ok(a.state.players[1].cutIn&&b.state.players[1].cutIn)
      assert.ok(Math.abs(a.state.ball.ticks-b.state.ball.ticks)<=2)
      assert.ok(a.state.ball.ticks>=tick-1)
    }
  }
  assert.deepEqual(counts,[1,1])
  assert.equal(a.state.players[1].charges,3)
  assert.equal(a.state.players[1].cutIn,0)
  assert.equal(b.state.players[1].cutIn,0)
})
