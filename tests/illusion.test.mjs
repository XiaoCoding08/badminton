import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,empty,STEP,TRANSFORM,FLOOR,NET,TAPE} from '../core/match.ts'
import {illusionOpacity,illusions} from '../characters/magician/skill.ts'
import {OnlineMatch} from '../network/online.ts'
import {Partner} from '../core/partner.ts'

const lineup=['magician','magician']
const idle=[empty(),empty()]
const clear={dir:0,shot:'clear'}
function reply(side,kind,active=true){
  const m=new Match(1-side,lineup,0)
  if(active)m.players[side].rage=100
  const at=kind==='smash'?109:128
  for(let tick=0;tick<=at;tick++){
    const input=[empty(),empty()]
    if(!tick)input[1-side]=clear
    if(kind==='smash'&&tick===75)input[side].jump=true
    if(tick===at)input[side]={dir:0,ultimate:active,shot:kind==='drop'?'drop':'clear'}
    m.step(input)
  }
  for(let i=0;i<TRANSFORM&&m.timeStop;i++)m.step(idle)
  assert.equal(m.rally,2)
  return m
}

for(const kind of ['clear','drop','smash'])test(kind+' decoys share contact, clear the net and mirror without changing the real shot',()=>{
  const left=reply(0,kind),right=reply(1,kind),plain=reply(0,kind,false)
  assert.equal(left.players[0].charges,2)
  assert.equal(left.ball.skill,'magician')
  assert.equal(left.zones.length,0)
  assert.deepEqual(illusions(plain.ball),[])
  const start=illusions(left.ball)
  assert.equal(start.length,2)
  for(const g of start){
    assert.equal(g.x,left.ball.x)
    assert.equal(g.y,left.ball.y)
    assert.ok(g.landing>NET&&g.landing<459)
  }
  assert.ok(Math.abs(start[0].landing-start[1].landing)>60)
  while(left.phase==='play'){
    const a=illusions(left.ball),b=illusions(right.ball)
    for(let i=0;i<2;i++){
      assert.ok(Math.abs(a[i].x+b[i].x-2*NET)<1e-6)
      assert.ok(Math.abs(a[i].y-b[i].y)<1e-6)
      assert.ok(a[i].y>=44.99&&a[i].y<=FLOOR)
      if(Math.abs(a[i].x-NET)<2)assert.ok(a[i].y<TAPE)
    }
    left.step(idle)
    right.step(idle)
    plain.step(idle)
    assert.deepEqual({...left.ball,skill:null},plain.ball)
    assert.equal(left.phase,plain.phase)
  }
  assert.equal(left.server,plain.server)
  for(const g of start)assert.ok(Math.abs(g.landing-left.ball.x)>30)
})
test('decoys fade early and leave the real shuttle alone before half-flight',()=>{
  for(const kind of ['clear','drop','smash']){
    const m=reply(0,kind),b=m.ball
    const [start,end]=kind==='smash'?[.10,.32]:[.24,.46]
    let previous=1,fading=false
    while(m.phase==='play'){
      const progress=b.ticks*STEP/b.duration,alpha=illusionOpacity(b)
      assert.ok(alpha>=0&&alpha<=previous)
      if(progress<start)assert.equal(alpha,1)
      if(progress>(start+end)/2)assert.ok(alpha<=.5)
      if(progress>=end)assert.equal(alpha,0)
      if(alpha>0&&alpha<1)fading=true
      previous=alpha
      m.step(idle)
    }
    assert.ok(fading)
    assert.equal(previous,0)
  }
})
test('serve keeps all charges, each return spends one and an ordinary counter clears the illusion',()=>{
  const m=new Match(0,lineup)
  m.players[0].rage=100
  m.step([{...clear,ultimate:true},empty()])
  for(let i=0;i<TRANSFORM;i++)m.step(idle)
  assert.equal(m.players[0].charges,3)
  assert.equal(m.ball.skill,null)
  for(let i=0;i<4;i++){
    for(const side of [1,0]){
      const before=m.rally
      for(let tick=0;tick<220&&m.rally===before;tick++){
        const input=[empty(),empty()]
        if(m.ball.y>FLOOR-61&&m.ball.vy>0){
          m.players[side].x=m.ball.x-m.players[side].facing*10
          input[side]=clear
        }
        m.step(input)
      }
      assert.equal(m.rally,before+1)
      assert.equal(illusions(m.ball).length,side===0&&i<3?2:0)
    }
    assert.equal(m.players[0].charges,Math.max(0,2-i))
  }
})
test('practice partner can commit to the short decoy and correct before landing',()=>{
  const m=reply(0,'clear'),cpu=new Partner('easy',()=>0)
  let early=false,late=false
  while(m.phase==='play'){
    const input=cpu.input(m)
    if(illusionOpacity(m.ball)>0&&input.dir<0)early=true
    if(!illusionOpacity(m.ball)&&m.ball.ticks*STEP<m.ball.duration*.5&&input.dir>0)late=true
    m.step(idle)
  }
  assert.ok(early&&late)
})
test('late guest activation replays the same decoys on both peers',()=>{
  let tick=0
  const queue=[]
  const send=pkt=>queue.push({at:tick+4,pkt:structuredClone(pkt)})
  const host=new OnlineMatch(0,0,send,lineup),guest=new OnlineMatch(1,0,send,lineup)
  guest.rtt=61
  for(const peer of [host,guest])peer.state.players[1].rage=100
  const seen=new Map()
  let matches=0
  for(;tick<TRANSFORM+210;tick++){
    for(const {pkt} of queue.filter(e=>e.at===tick))(pkt.type==='state'?guest:host).receive(pkt)
    guest.step(tick===128?{...clear,ultimate:true}:empty())
    host.step(tick===0?clear:empty())
    for(const {state:{ball}} of [host,guest]){
      if(ball.skill!=='magician')continue
      if(seen.has(ball.ticks)){
        assert.deepEqual(illusions(ball),seen.get(ball.ticks))
        matches++
      }else seen.set(ball.ticks,illusions(ball))
    }
  }
  assert.ok(matches>40)
  for(const peer of [host,guest])assert.equal(peer.state.players[1].charges,2)
})
