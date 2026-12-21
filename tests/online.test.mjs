import test from 'node:test'
import assert from 'node:assert/strict'
import { OnlineMatch } from '../shared/online.ts'
import { empty, REAL_STEP } from '../shared/match.ts'

const hit = {dir:0,shot:'clear'}
function command(tick,seq,input) {
  return {type:'input',tick,seq,game:1,round:0,input}
}

test('a guest save arriving about 50ms late reverses a pending landing without a false score',()=>{
  // Mirror the scenario in NETWORK.md so 2P is receiving the smash.
  function replay(lag) {
    const host=new OnlineMatch(0,1,()=>{})
    const events=[]
    for(let i=0;i<=235;i++){
      if(i===0)host.receive(command(0,1,hit))
      if(i===1)host.receive(command(1,2,{dir:1}))
      if(i===22)host.receive(command(22,3,empty()))
      if(i===187+lag)host.receive(command(187,4,hit))
      const m=host.step({dir:0,jump:i===84,shot:i===109?'clear':undefined})
      if(lag>=6&&i===192)assert.ok(m.pending)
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
