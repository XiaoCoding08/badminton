import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, empty, WARNING, RADIUS, CUT_IN_TICKS, REAL_STEP, RUN_SPEED, STEP } from '../core/match.ts'
import { FIELD, SHOCK_TICKS, JUDGMENT_RADIUS } from '../characters/storm/skill.ts'
import {smashSample} from '../core/smash.ts'
import { OnlineMatch } from '../network/online.ts'
import { Partner } from '../core/partner.ts'

import {choices,isChoice} from '../characters/registry.ts'

test('draft has one entry per hero and needs no costume selection',()=>{
  assert.deepEqual(choices,[{hero:'storm'},{hero:'magician'},{hero:'engineer'},{hero:'naiwa'}])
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
    assert.equal(m.ball.judgment,false)
    if(kind!=='smash'){
      assert.equal(storm.ball.judgment,false)
      for(const field of ['vx','vy','drag','gravity'])assert.equal(m.ball[field],storm.ball[field])
    }
  }
})

test('judgment compresses the same smash flight by a factor of 1.2 on both sides',()=>{
  for(const side of [0,1]){
    const a=reply(side,'smash',false).ball,b=reply(side,'smash').ball
    const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8)
    assert.equal(b.judgment,true)
    close(a.duration,b.duration*1.2)
    const sample=(ball,u)=>{
      const time=u*ball.duration
      return {
        x:ball.x-ball.vx*Math.expm1(-ball.drag*time)/ball.drag,
        vx:ball.vx*Math.exp(-ball.drag*time),
        ...smashSample(ball.path,ball.drag,ball.duration,ball.gravity,time)
      }
    }
    for(let i=0;i<=40;i++){
      const plain=sample(a,i/40),boost=sample(b,i/40)
      for(const key of ['x','y','receiveY'])close(plain[key],boost[key])
      for(const key of ['vx','vy'])close(plain[key]*1.2,boost[key])
    }
  }
})

test('field locks both courts at contact, respects telegraph length and never tracks',()=>{
  assert.ok(Math.abs(WARNING*REAL_STEP-.55)<REAL_STEP/2)
  for(const side of [0,1])for(const kind of ['clear','drop','smash']){
    const m=reply(side,kind),p=m.players[side],foe=m.players[1-side],zone=m.zones[0]
    assert.equal(p.field,FIELD)
    assert.equal(p.hand.length,0)
    assert.equal(zone.target,1-side)
    assert.equal(zone.radius,kind==='smash'?JUDGMENT_RADIUS:RADIUS)
    assert.equal(zone.left,WARNING)
    const x=foe.x
    foe.x+=10
    m.step(idle)
    assert.equal(zone.x,x)
    assert.equal(zone.left,WARNING-1)
  }
})

function returnAt(m,shot='clear',air=false,block=false){
  const p=m.players[0]
  m.phase='play'
  m.last=1
  Object.assign(p,{swing:0,height:air?50:0,vy:0})
  Object.assign(m.ball,{x:p.x+15,y:air?104:block?175:165,vx:0,vy:0,gravity:0,drag:1,path:null,smash:block})
  m.step([{dir:0,shot},empty()])
  assert.equal(m.last,0)
}

test('thunder rewards placement on consecutive own contacts, not a block bonus or the score',()=>{
  const m=new Match(0,lineup),p=m.players[0]
  for(const [shot,expected] of [['drop',6],['clear',18],['clear',24],['lob',30],['drop',36]]){
    returnAt(m,shot)
    assert.equal(p.rage,expected)
  }
  returnAt(m,'drop',false,true)
  assert.equal(m.ball.quality,'perfect')
  assert.equal(p.rage,42)
  p.rage=98
  returnAt(m)
  assert.equal(p.rage,100)
  assert.ok(m.events.includes('charged'))
  for(let n=0;n<400&&m.phase!=='ready';n++)m.step(idle)
  assert.equal(m.phase,'ready')
  assert.deepEqual(m.players.map(q=>[q.rage,q.lastLane]),[[100,0],[0,0]])
})

test('field requires a live rally and a full meter, rewards only the first perfect smash',()=>{
  const m=new Match(0,lineup),p=m.players[0]
  p.rage=100
  m.step([{...activate,...hit},empty()])
  assert.equal(p.rage,100)
  assert.equal(p.field,0)
  p.rage=99
  m.step([activate,empty()])
  assert.equal(p.field,0)
  p.rage=100
  m.step([activate,empty()])
  assert.deepEqual(m.events,['field'])
  assert.equal(p.cutIn,0)
  m.step([activate,empty()])
  assert.equal(p.field,FIELD-1)
  returnAt(m,'drop',false,true)
  assert.equal(p.judgmentReady,true)
  assert.equal(m.ball.judgment,false)
  assert.equal(p.cutIn,0)
  returnAt(m,'clear',true)
  assert.equal(p.cutIn,CUT_IN_TICKS)
  assert.equal(p.judgmentReady,false)
  assert.ok(m.events.includes('awaken'))
  const first=m.ball.duration
  assert.equal(m.ball.judgment,true)
  returnAt(m,'clear',true)
  assert.equal(m.ball.judgment,false)
  assert.ok(Math.abs(m.ball.duration-first*1.2)<1e-8)
  assert.ok(!m.events.includes('awaken'))
  assert.deepEqual(m.zones.map(z=>z.radius),[32,44,32])
  assert.equal(p.rage,0)
  p.field=1
  returnAt(m)
  assert.equal(p.field,0)
  assert.equal(m.zones.length,3)
  assert.equal(p.rage,6)
  assert.equal(m.ball.skill,null)
})

test('both radii include the edge, fixed warnings survive natural expiry, even airborne',()=>{
  for(const radius of [RADIUS,JUDGMENT_RADIUS])for(const offset of [-45,-44,-38,-32,32,38,44,45]){
    const m=reply(1,'clear'),p=m.players[0]
    m.players[1].field=1
    m.zones[0].radius=radius
    p.x=m.zones[0].x+offset
    for(let n=1;n<WARNING;n++)m.step(idle)
    assert.equal(p.shockTicks,0)
    m.step([{dir:0,jump:true},empty()])
    const inside=Math.abs(offset)<=radius
    assert.ok(m.events.includes(inside?'shock':'strike'))
    assert.equal(p.shockTicks,inside?SHOCK_TICKS:0)
    assert.ok(p.height>0)
    assert.equal(p.stun,0)
  }
})

test('a lightning hit still permits a buffered precise block',()=>{
  const m=new Match(0,lineup),p=m.players[0]
  m.phase='play'
  m.last=1
  Object.assign(p,{buffer:.2,swing:.25,shot:'drop'})
  Object.assign(m.ball,{smash:true,quality:'perfect',x:p.x+14,y:175,drag:1})
  m.zones.push({id:m.rally,target:0,x:p.x,left:1,radius:RADIUS})
  m.step(idle)
  assert.equal(m.last,0)
  assert.equal(m.ball.quality,'perfect')
  assert.equal(p.shockStacks,1)
})

test('lightning slows movement immediately in either direction, caps at 45% and refreshes for three seconds',()=>{
  assert.equal(SHOCK_TICKS,Math.round(3/REAL_STEP))
  for(const hero of ['storm','engineer','magician']){
    const m=new Match(0,[hero,'storm']),p=m.players[0]
    m.phase='play'
    Object.assign(m.ball,{x:320,y:140,drag:1})
    function move(dir,factor,jump=false){
      const x=p.x
      m.step([{dir,jump},empty()])
      assert.ok(Math.abs(p.x-x-dir*RUN_SPEED*STEP*factor)<1e-8)
    }
    for(const [id,stacks] of [1,2,3,3].entries()){
      m.zones.push({id,target:0,x:p.x,left:1,radius:id%2?JUDGMENT_RADIUS:RADIUS})
      const factor=[1,.85,.70,.55][stacks]
      move(1,factor,id===0)
      assert.ok(p.height>0)
      assert.deepEqual([p.shockStacks,p.shockTicks],[stacks,SHOCK_TICKS])
      move(1,factor)
      move(-1,factor)
      move(0,factor)
    }
    m.zones.push({id:4,target:0,x:p.x+RADIUS+1,left:1,radius:RADIUS})
    move(-1,.55)
    assert.equal(p.shockTicks,SHOCK_TICKS-4)
    for(let i=5;i<SHOCK_TICKS-1;i++)m.step(idle)
    move(1,.55)
    assert.equal(p.shockTicks,1)
    move(-1,1)
    assert.deepEqual([p.shockStacks,p.shockTicks],[0,0])
  }
})

test('point clears active fields, remaining threats and spent meter',()=>{
  const m=reply(1,'drop')
  for(let n=0;n<400&&m.phase!=='ready';n++)m.step(idle)
  assert.equal(m.phase,'ready')
  for(const p of m.players)assert.deepEqual([p.rage,p.field,p.judgmentReady,p.shockTicks,p.shockStacks],[0,0,false,0,0])
  assert.deepEqual(m.zones,[])
  assert.equal(m.ball.skill,null)
  assert.deepEqual(m.players.map(p=>p.hero),lineup)
})

test('the practice partner opens a field and strikes on its first return',()=>{
  const m=new Match(0,lineup)
  const ai=new Partner('easy',()=>.5)
  m.players[1].rage=100
  for(let t=0;t<170&&m.rally<2;t++)m.step([t?empty():hit,ai.input(m)])
  assert.ok(m.players[1].field>0)
  assert.equal(m.zones.length,1)
})

test('delayed guest ultimate+drop replays once and converges, including lightning and its movement penalty',()=>{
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
      if(peer.state.players[0].shockTicks){
        assert.equal(peer.state.players[0].shockStacks,1)
        seen.add(peer.side)
      }
    }
  }
  assert.equal(seen.size,2)
  assert.equal(positions.size,1)
  assert.equal(guest.state.stormSeed,host.state.stormSeed)
  assert.deepEqual(guest.state.players,host.state.players)
  assert.equal(guest.state.players[1].field,0)
  assert.equal(host.state.players[1].rage,0)
})

test('a replayed full slow persists on the guest and invalid stack counts or timers are ignored',()=>{
  const src=new OnlineMatch(0,0,()=>{},lineup,1)
  const guest=new OnlineMatch(1,0,()=>{},lineup,1)
  src.state.phase='play'
  Object.assign(src.state.ball,{x:320,y:140,drag:1})
  const packet=(tick,shockStacks,shockTicks)=>{
    const state=structuredClone(src.state)
    Object.assign(state.players[1],{shockStacks,shockTicks})
    return {type:'state',game:0,tick,ack:0,state}
  }
  guest.receive(packet(1,3,SHOCK_TICKS))
  guest.step(empty())
  assert.equal(guest.state.players[1].shockStacks,3)
  let tick=2
  for(const [count,time] of [[4,1],[1,0],[0,5],[2,SHOCK_TICKS+1],[-1,5],[1.5,5]]){
    guest.receive(packet(tick++,count,time))
    guest.step(empty())
    assert.equal(guest.state.players[1].shockStacks,3)
  }
})

test('a field leaves flight, movement, cooldowns and lightning on their original timeline',()=>{
  const active=new Match(0,lineup,0),plain=new Match(0,lineup,0)
  for(const m of [active,plain]){
    m.step([hit,empty()])
    for(let i=0;i<32;i++)m.step(idle)
    m.step([{dir:1,jump:true,shot:'drop'},empty()])
    m.zones.push({target:1,x:365,left:18,id:8,radius:32})
    m.players[0].rage=100
  }
  const motion=m=>m.players.map(p=>[p.x,p.height,p.vy,p.swing,p.buffer,p.stun,p.recovery])
  for(let i=0;i<=CUT_IN_TICKS;i++){
    active.step([{dir:1,ultimate:i===0},{dir:-1}])
    plain.step([{dir:1},{dir:-1}])
    assert.equal(active.players[0].field,FIELD-i)
    assert.equal(active.events.includes('field'),i===0)
    assert.deepEqual(active.ball,plain.ball)
    assert.deepEqual(active.zones,plain.zones)
    assert.deepEqual(motion(active),motion(plain))
  }
})

test('legacy skill inputs, serve and jump leave both hands intact',()=>{
  const m=new Match(0,['magician','magician'],1)
  for(const p of m.players)m.startCharged(p)
  m.step([{...activate,...hit},{...activate,jump:true,dir:-1}])
  assert.equal(m.rally,1)
  assert.ok(m.players[1].height>0&&m.players[1].x<365)
  assert.deepEqual(m.players.map(p=>[p.hand.length,p.cutIn]),[[1,0],[1,0]])
  assert.deepEqual(m.events,['jump','serve'])
})

test('black joker contact starts a separate 0.72 second banner without restarting another one',()=>{
  const m=new Match(0,['magician','magician'],0)
  m.players[1].jokers=2
  m.startCharged(m.players[1])
  m.step([hit,empty()])
  for(let i=1;i<128;i++)m.step(idle)
  m.players[0].cutIn=CUT_IN_TICKS-23
  m.step([empty(),hit])
  assert.ok(Math.abs(CUT_IN_TICKS*REAL_STEP-.72)<REAL_STEP/2)
  assert.deepEqual(m.events,['awaken','clear'])
  assert.deepEqual(m.players.map(p=>p.cutIn),[CUT_IN_TICKS-24,CUT_IN_TICKS])
  for(let i=24;i<CUT_IN_TICKS;i++)m.step(idle)
  assert.deepEqual(m.players.map(p=>p.cutIn),[0,24])
})

test('same-tick ultimate activates storm without consuming magician cards on a smash',()=>{
  for(const hero of ['storm','engineer','magician']){
    const m=new Match(0,['storm',hero],1)
    m.startCharged(m.players[1])
    for(let tick=0;tick<=109;tick++){
      m.step([tick===0?hit:empty(),tick===75?{dir:0,jump:true}:tick===109?{...hit,...activate}:empty()])
    }
    assert.equal(m.rally,2)
    assert.equal(m.ball.smash,true)
    assert.equal(m.ball.skill,hero==='magician'?null:hero)
    assert.equal(m.players[1].hand.length,hero==='magician'?1:0)
    assert.equal(m.players[1].cutIn,hero==='storm'?CUT_IN_TICKS:0)
  }
})

test('the defender can return a perfect smash before the wide lightning reaches them',()=>{
  const m=reply(1,'smash')
  for(let i=0;i<WARNING;i++)m.step([i===47?hit:empty(),empty()])
  assert.equal(m.rally,3)
  assert.equal(m.last,0)
  assert.equal(m.players[0].shockTicks,SHOCK_TICKS)
  assert.equal(m.ball.judgment,false)
  assert.equal(m.zones[0].hit,true)
})

test('simultaneous fields share one sound without a cut-in',()=>{
  const m=new Match(0,lineup)
  m.step([hit,empty()])
  for(const p of m.players)p.rage=100
  m.step([activate,activate])
  assert.deepEqual(m.events,['field'])
  for(const p of m.players)assert.deepEqual([p.rage,p.field,p.cutIn],[0,FIELD,0])
})

for(const shot of ['clear','drop'])test('late '+shot+' joker input and duplicate packets reproduce the warp and only highlight black jokers',()=>{
  for(const black of [false,true])for(const attacker of [0,1]){
    const packets=[]
    let tick=0
    const send=pkt=>packets.push({at:tick+6,pkt:structuredClone(pkt)})
    const peers=[0,1].map(side=>new OnlineMatch(side,1-attacker,send,['magician','magician'],0))
    const cues=[[],[]],paths=[new Map(),new Map()]
    peers[1].rtt=90
    for(const peer of peers){
      const p=peer.state.players[attacker]
      p.jokers=black?2:0
      peer.state.startCharged(p)
      p.rage=34 // A full reserve refills exactly once, even on replay.
    }
    for(tick=0;tick<315;tick++){
      for(const {pkt} of packets.filter(item=>item.at===tick)){
        const peer=peers[pkt.type==='state'?1:0]
        peer.receive(pkt)
        peer.receive(pkt)
      }
      for(const peer of peers){
        const side=peer.side
        const m=peer.step(side===attacker?(tick===128?{dir:0,shot}:empty()):tick===0?hit:empty())
        cues[side].push(...m.events.filter(e=>['clear','awaken','smash','jump'].includes(e)))
        const {x,height,vy}=m.players[attacker]
        if(m.ball.relay&&m.phase==='play'&&!m.pending)paths[side].set(m.ball.smash+'-'+m.ball.ticks,{...m.ball,body:{x,height,vy},jokers:m.players[attacker].jokers})
      }
    }
    const expected=black?['clear','awaken','smash']:['clear','smash']
    assert.deepEqual(cues,[expected,expected])
    const shared=[...paths[0].keys()].filter(k=>paths[1].has(k))
    assert.ok(shared.length>(black?100:115))
    assert.ok(shared.every(key=>paths[0].get(key).blackGold===black))
    for(const key of shared)assert.deepEqual(paths[0].get(key),paths[1].get(key))
    for(const {state} of peers){
      const p=state.players[attacker]
      assert.deepEqual([p.hand.length,p.draws],[1,2])
      assert.equal(p.hand,peers[0].state.players[attacker].hand)
      assert.equal(state.players[attacker].cutIn,0)
    }
  }
})

test('late guest perfect smash spends one highlight and presents one cut-in per peer',()=>{
  let tick=0
  const queue=[]
  const send=packet=>queue.push({packet:structuredClone(packet),at:tick+5})
  const peers=[0,1].map(side=>new OnlineMatch(side,0,send,lineup,0))
  peers[1].rtt=76
  const cues=[[],[]]
  for(const peer of peers)peer.state.players[1].rage=100
  for(;tick<260;tick++){
    for(const {packet,at} of queue)if(tick===at){
      const target=peers[packet.type==='state'?1:0]
      target.receive(packet)
      target.receive(packet)
    }
    peers[1].step(tick===75?{dir:0,jump:true}:tick===109?{...hit,...activate}:empty())
    peers[0].step(tick===0?hit:empty())
    for(const {state,side} of peers){
      for(const event of state.events)if(event==='field'||event==='awaken')cues[side].push(event)
      if(state.zones.length){
        assert.equal(state.zones.length,1)
        assert.equal(state.zones[0].radius,44)
        assert.equal(state.ball.judgment,true)
        assert.equal(state.players[1].judgmentReady,false)
      }
    }
  }
  assert.deepEqual(cues,[['field','awaken'],['field','awaken']])
  assert.deepEqual(peers[0].state.players,peers[1].state.players)
})
