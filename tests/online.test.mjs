import test from 'node:test'
import assert from 'node:assert/strict'
import { OnlineMatch } from '../network/online.ts'
import { Match, empty, REAL_STEP } from '../core/match.ts'
import { strikeFor } from '../client/impact.ts'
import { flightTrail, renderBall, RemoteMotion } from '../client/flight.ts'
import { views } from '../client/perspective.ts'

const hit = {dir:0,shot:'clear'}
function command(tick,seq,input) {
  return {type:'input',tick,seq,game:1,round:0,input}
}
test('a guest save arriving about 50ms late reverses a pending landing without a false score',()=>{
  // Mirror the scenario in NETWORK.md so 2P is receiving the smash.
  function replay(lag) {
    const host=new OnlineMatch(0,1,()=>{})
    // NETWORK.md counts moving steps. This rally also has one frozen
    // step on serve and four on the normal smash.
    const serve=1,smash=4
    const events=[]
    for(let i=0;i<=235;i++){
      if(i===0)host.receive(command(0,1,hit))
      if(i===1)host.receive(command(1,2,{dir:1}))
      if(i===22+serve)host.receive(command(22+serve,3,empty()))
      if(i===187+serve+smash+lag)host.receive(command(187+serve+smash,4,hit))
      const m=host.step({dir:0,jump:i===84+serve,shot:i===109+serve?'clear':undefined})
      if(lag>=6&&i===192+serve+smash)assert.ok(m.pending)
      events.push(...m.events)
    }
    return {events,state:host.state}
  }
  const onTime=replay(0)
  const late=replay(Math.round(.05/REAL_STEP))
  assert.deepEqual(late,onTime)
  assert.deepEqual(late.events,['serve','jump','smash','clear'])
  assert.equal(late.state.rally,3)
  const tooLate=replay(20)
  assert.equal(tooLate.state.players[0].points,1)
  assert.equal(tooLate.events.filter(e=>e==='point').length,1)
})

test('guest prediction, duplicate inputs, snapshot loss and reordered delivery converge',()=>{
  const queue=[]
  let step=0
  const send=(pkt,reliable)=>{
    if(!reliable && pkt.tick%12===0)return
    const lag=(!reliable && pkt.tick%20===0)?13:6
    queue.push({when:step+lag,pkt:structuredClone(pkt)})
    if(pkt.type==='input')queue.push({when:step+lag+1,pkt:structuredClone(pkt)})
  }
  const host=new OnlineMatch(0,0,send), guest=new OnlineMatch(1,0,send)
  guest.rtt=100
  let predicted=false
  for(step=0;step<550;step++){
    for(const item of queue.filter(q=>q.when===step)){
      const receiver=item.pkt.type==='input'?host:guest
      receiver.receive(item.pkt)
    }
    host.step(step===0?hit:empty())
    guest.step(step===142?hit:empty())
    if(step===142)predicted=guest.state.players[1].swing>0 && !host.state.players[1].swing
  }
  assert.ok(predicted)
  for(const {state} of [host,guest]){
    assert.equal(state.best,2)
    assert.equal(state.phase,'ready')
    assert.equal(state.server,1)
    assert.deepEqual(state.players.map(p=>p.points),[0,1])
  }
})

test('both peers finish on the next point at 10-all',()=>{
  const guest=new OnlineMatch(1,0,()=>{})
  const host=new OnlineMatch(0,0,pkt=>guest.receive(pkt))
  for(const p of host.state.players)p.points=10
  host.step(hit)
  guest.step(empty())
  assert.deepEqual(guest.state.players.map(p=>p.points),[10,10])
  for(let i=0;i<400 && host.state.phase!=='over';i++){
    host.step(empty())
    guest.step(empty())
  }
  for(const {state} of [host,guest]){
    assert.equal(state.phase,'over')
    assert.deepEqual(state.players.map(p=>p.points),[11,10])
  }
})

test('stale games, invalid movement, and invalid snapshots have no effect',()=>{
  const host=new OnlineMatch(0,1,()=>{})
  host.receive({...command(0,1,hit),game:0})
  host.receive(command(0,2,{dir:500}))
  const guest=new OnlineMatch(1,1,()=>{})
  guest.receive({type:'state',game:1,tick:99,ack:0,state:{}})
  for(const session of [host,guest]){
    session.step(empty())
    assert.equal(session.state.phase,'ready')
    assert.equal(session.state.players[1].x,365)
  }
})


test('a guest accepts a full reserve but rejects stale queues and impossible draw progress',()=>{
  const lineup=['magician','engineer']
  let packet
  const host=new OnlineMatch(0,1,p=>{packet=structuredClone(p)},lineup,1)
  Object.assign(host.state.players[0],{hand:'N',rage:34,draws:1,misses:1})
  for(let i=0;i<8&&!packet;i++)host.step(empty())
  assert.equal(packet.type,'state')
  for(const [hand,rage,valid] of [['N',34,true],['NJ',34,false],['',34,false],['N',35,false],['?',1,false]]){
    const guest=new OnlineMatch(1,1,()=>{},lineup,1)
    const next=structuredClone(packet)
    Object.assign(next.state.players[0],{hand,rage})
    guest.receive(next)
    guest.step(empty())
    const p=guest.state.players[0]
    assert.deepEqual([p.hand,p.rage],valid?[hand,rage]:['',0])
  }
})

// Exercise prediction and rewind over an ordered, delayed link.
function delayedSmash({attacker=1,hero='storm',jump=75,powered=false,jitter=false,seed=79}={}){
  const queue=[],frames=[],events=[],last=[0,0],pictures=[[],[]]
  let now=0
  const send=p=>{
    const to=p.type==='state'?1:0
    const lag=6+(jitter?(seed=seed*16807%2147483647)%5-2:0)
    const at=last[to]=Math.max(now+lag,last[to])
    queue.push({at,to,packet:JSON.parse(JSON.stringify(p))})
  }
  const peers=[0,1].map(side=>new OnlineMatch(side,1-attacker,send,[hero,hero],0))
  peers[1].rtt=90
  if(powered)for(const peer of peers){
    const p=peer.state.players[attacker]
    if(hero==='storm')Object.assign(p,{field:600,judgmentReady:true})
    else if(hero==='engineer')p.rage=100
    else Object.assign(p,{hand:'N',rage:34})
  }
  for(now=0;now<250;now++){
    for(const {at,to,packet} of queue)if(at===now)peers[to].receive(packet)
    for(const peer of peers){
      const side=peer.side
      const m=peer.step({dir:0,jump:attacker===side&&now===jump,
        shot:(attacker===side?now===109:now===0)?'clear':undefined})
      for(const event of m.events){
        const kind=strikeFor(event,m)
        if(kind&&side===1)events.push(kind)
      }
      if(m.phase==='play'&&!m.pending&&m.rally===2){
        pictures[side].push({shown:{...renderBall(m,1)},players:structuredClone(m.players),
          left:m.freeze?.left,tick:peer.tick})
      }
      if(side===1&&m.phase==='play'&&!m.pending&&(frames.length||m.rally===2))
        frames.push({now,rally:m.rally,...m.ball})
    }
  }
  assert.deepEqual(peers[0].state.players.map(p=>p.points),peers[1].state.players.map(p=>p.points))
  assert.equal(peers[0].state.players[attacker].points,1)
  assert.ok(frames.length>35)
  return {frames,events,pictures}
}

function continuous({frames,events},attacker=1){
  const first=frames[0]
  assert.ok(first.smash)
  assert.equal(events.filter(e=>e==='smash'||e==='perfect').length,1)
  for(const [i,b] of frames.entries()){
    assert.equal(b.rally,2)
    assert.equal(b.quality,first.quality,'guest reclassified the smash at '+b.now)
    assert.equal(b.skill,first.skill)
    if(!i)continue
    const prev=frames[i-1]
    assert.equal(b.now-prev.now,1,'network clock stopped')
    if(!b.ticks){
      assert.equal(prev.ticks,0,'returned to contact after launch')
      assert.equal(b.x,prev.x)
      assert.equal(b.y,prev.y)
      continue
    }
    assert.equal(b.ticks-prev.ticks,1,'snapshot changed flight time at '+b.now)
    assert.ok((b.x-prev.x)*(attacker?-1:1)>0)
    assert.ok(b.y>prev.y)
  }
}

test('90 ms RTT: a snapshot preceding the guest shot acknowledgement cannot recast a perfect smash',()=>{
  continuous(delayedSmash())
})
test('90 ms RTT: one shared full-court pause, then one flight step per tick on both peers',()=>{
  for(const attacker of [0,1])for(const jump of [75,84])for(const hero of ['storm','engineer','magician'])for(const powered of [false,true]){
    const result=delayedSmash({attacker,jump,hero,powered})
    continuous(result,attacker)
    const own=result.pictures[attacker]
    const ticks=(own[0].shown.quality==='perfect'?6:4)+(hero==='engineer'?(powered?6:2):0)
    assert.equal(own[0].left,ticks)
    for(const frames of result.pictures){
      // Late packets may have already spent some of the shared pause.
      // Both timelines must resume at the original flight speed.
      const first=frames[0],remaining=first.left??0
      const elapsed=first.tick-own[0].tick
      assert.equal(remaining,Math.max(0,ticks-elapsed))
      assert.equal(first.shown.ticks,Math.max(0,elapsed-ticks))
      assert.equal(frames[remaining+1].tick,own[0].tick+ticks+first.shown.ticks+1)
      assert.ok(frames.length>remaining+30)
      for(let i=1;i<=remaining;i++){
        assert.equal(frames[i].left,remaining-i)
        assert.deepEqual(frames[i].players,first.players)
        assert.deepEqual(frames[i].shown,first.shown)
      }
      for(let i=remaining+1;i<frames.length;i++){
        assert.equal(frames[i].left,undefined)
        assert.equal(frames[i].shown.ticks,frames[i-1].shown.ticks+1)
      }
    }
    const byTick=new Map(own.map(({shown})=>[shown.ticks,shown]))
    for(const {shown} of result.pictures[1-attacker]){
      if(byTick.has(shown.ticks))assert.deepEqual(shown,byTick.get(shown.ticks))
    }
  }
})
test('90 ms RTT with packet jitter: the same smash advances once per guest step',()=>{
  for(const attacker of [0,1])for(const seed of [2,9,17,79]){
    continuous(delayedSmash({attacker,jitter:true,seed}),attacker)
  }
})

test('rendering interpolates within a stroke without touching the simulation or blending across the racket',()=>{
  const m=new Match(0,['storm','magician'])
  Object.assign(m.players[1],{hand:'N',rage:34})
  for(let t=0;t<=109;t++)m.step([t?empty():hit,{dir:0,jump:t===75,shot:t===109?'clear':undefined}])
  assert.ok(m.ball.path)
  assert.equal(renderBall(m,.3),m.ball)
  const origin={...m.ball}
  for(let i=0;i<12;i++){
    const previous={...m.ball}
    m.step([empty(),empty()])
    const expected=structuredClone(m.ball)
    const b=renderBall(m,.5)
    assert.ok(previous.x>b.x&&b.x>m.ball.x)
    assert.ok(previous.y<b.y&&b.y<m.ball.y)
    assert.ok(Math.abs(renderBall(m,0).x-previous.x)<1e-8)
    assert.ok(Math.abs(renderBall(m,0).y-previous.y)<1e-8)
    for(const view of views){
      const path=flightTrail(b,b,view)
      assert.ok(Math.abs(path[0].x-view.x(origin.x))<1e-8)
      assert.equal(path[0].y,origin.y)
      assert.equal(path.at(-1).x,view.x(b.x))
      assert.equal(path.at(-1).y,b.y)
    }
    assert.deepEqual(m.ball,expected)
  }
  m.pending={winner:1,reason:'落地',left:5}
  assert.equal(renderBall(m,.5),m.ball)
})

test('only the remote presentation absorbs a position correction and snaps to real contact',()=>{
  const p=new Match().players[1],motion=new RemoteMotion()
  const x=motion.sample(p,REAL_STEP,true).x
  p.x+=10
  p.height=12
  const display=motion.sample(p,REAL_STEP,false)
  assert.ok(display.x>x&&display.x<p.x)
  assert.ok(display.height>0&&display.height<p.height)
  assert.equal(p.x,x+10)
  assert.equal(motion.sample(p,REAL_STEP,true),p)
})

test('full-court stop freezes both players, flight and ability timers while both clocks exchange inputs',()=>{
  const lineup=['engineer','storm']
  const host=new OnlineMatch(0,0,p=>guest.receive(structuredClone(p)),lineup,0)
  const guest=new OnlineMatch(1,0,p=>host.receive(structuredClone(p)),lineup,0)
  const world=m=>structuredClone([m.players,m.zones,m.ball,m.rally,m.pending])
  for(const {state:m} of [host,guest]){
    m.players[1].rage=100
    m.zones.push({target:1,x:360,left:40,id:1,radius:32})
  }
  guest.step({dir:-1})
  const atContact=world(host.step(hit))
  for(let i=1;i<=2;i++){
    guest.step({dir:i===1?1:-1,ultimate:i===1,jump:i===1,shot:i===1?'drop':undefined})
    host.step({dir:1,jump:i===1})
    for(const peer of [host,guest]){
      assert.equal(peer.tick,i+1)
      assert.deepEqual(world(peer.state),atContact)
      assert.deepEqual(peer.state.events,peer===guest&&i===1?['serve']:[])
    }
  }
  guest.step({dir:-1})
  host.step({dir:1})
  for(const {state:m} of [host,guest]){
    assert.equal(m.ball.ticks,1)
    assert.ok(m.players.every(p=>p.height>0))
    assert.equal(m.players[1].run,-1)
    assert.ok(m.players[1].field>0)
    assert.equal(m.players[1].shot,'drop')
    assert.equal(m.zones[0].left,38)
    assert.equal(m.events.filter(e=>e==='field').length,1)
  }
})

test('every defence tick after release agrees with uninterrupted physics, including late guest blocks',()=>{
  const outcomes=new Set()
  for(const jump of [75,84])for(const shot of ['clear','drop'])for(let press=20;press<=84;press++){
    const ref=new Match(1)
    const host=new OnlineMatch(0,1,()=>{})
    // Serve and smash at the same physics steps as the uninterrupted rally.
    const freeze=jump===75?6:4
    for(let i=0;i<=109;i++){
      const input={dir:0,jump:i===jump,shot:i===109?'clear':undefined}
      ref.step([input,i?empty():hit])
      if(!i)host.receive(command(0,1,hit))
      host.step(input)
      if(!i)host.step(empty())
    }
    for(let i=0;i<freeze;i++)host.step(empty())
    assert.deepEqual(host.state.ball,ref.ball)
    const at=host.tick+press-1
    for(let i=1;i<=105;i++){
      if(ref.rally===2&&ref.phase==='play')ref.step([empty(),i===press?{dir:0,shot}:empty()])
      if(i===press+6)host.receive(command(at,2,{dir:0,shot}))
      host.step(empty())
    }
    const result=m=>m.rally===3?m.ball.quality:m.reason
    assert.equal(result(host.state),result(ref),'jump '+jump+' '+shot+' at '+press)
    assert.equal(host.state.ball.defence,ref.ball.defence)
    assert.equal(host.state.rally,ref.rally)
    outcomes.add(result(ref))
  }
  assert.ok(outcomes.has('落地')&&outcomes.has('perfect')&&outcomes.has('weak'))
})
