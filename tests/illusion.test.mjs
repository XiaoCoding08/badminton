import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,empty,STEP,FLOOR,NET,TAPE} from '../core/match.ts'
import {illusionOpacity,illusions} from '../characters/magician/skill.ts'
import {OnlineMatch} from '../network/online.ts'
import {Partner} from '../core/partner.ts'

const lineup=['magician','magician']
const idle=[empty(),empty()]
const clear={dir:0,shot:'clear'}
function reply(side,kind,active=true){
  const m=new Match(1-side,lineup,1)
  if(active)m.startCharged(m.players[side])
  const jump=kind==='smash'||kind==='jumpDrop'
  const at=jump?109:128
  for(let tick=0;tick<=at;tick++){
    const input=[empty(),empty()]
    if(!tick)input[1-side]=clear
    if(jump&&tick===75)input[side].jump=true
    if(tick===at)input[side]={dir:0,shot:kind==='drop'||kind==='jumpDrop'?'drop':'clear'}
    m.step(input)
  }
  assert.equal(m.rally,2)
  return m
}

for(const kind of ['clear','drop','jumpDrop'])test(kind+' decoys share contact, clear the net and mirror without changing the real shot',()=>{
  const left=reply(0,kind),right=reply(1,kind),plain=reply(0,kind,false)
  assert.equal(left.players[0].hand.length,0)
  assert.equal(left.ball.skill,'magician')
  assert.equal(left.zones.length,0)
  assert.deepEqual(illusions(plain.ball),[])
  const start=illusions(left.ball)
  assert.equal(start.length,1)
  for(const g of start){
    assert.equal(g.x,left.ball.x)
    assert.equal(g.y,left.ball.y)
    assert.ok(g.landing>NET&&g.landing<459)
  }
  while(left.phase==='play'){
    const a=illusions(left.ball),b=illusions(right.ball)
    for(let i=0;i<a.length;i++){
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
test('ground and jumping drops reveal the real shuttle earlier than clears',()=>{
  for(const kind of ['clear','drop','jumpDrop']){
    const m=reply(0,kind),b=m.ball
    const [start,end]=kind==='clear'?[.24,.46]:[.15,.32]
    let previous=1,fading=false
    while(m.phase==='play'){
      const progress=b.ticks*STEP/b.duration,alpha=illusionOpacity(b)
      assert.ok(alpha>=0&&alpha<=previous)
      if(progress<=start)assert.equal(alpha,1)
      else if(progress>=end)assert.equal(alpha,0)
      else assert.ok(Math.abs(alpha-(1-(progress-start)/(end-start)))<1e-9)
      if(alpha>0&&alpha<1)fading=true
      previous=alpha
      m.step(idle)
    }
    assert.ok(fading)
    assert.equal(previous,0)
  }
})
test('defensive blocks keep the original fade even though they share the drop flag',()=>{
  const b={...reply(0,'drop').ball,defence:'drop',duration:100*STEP}
  assert.equal(illusionOpacity({...b,ticks:23}),1)
  assert.ok(Math.abs(illusionOpacity({...b,ticks:35})-.5)<1e-9)
  assert.equal(illusionOpacity({...b,ticks:47}),0)
})
test('serve keeps a card, the next ground return spends it and an ordinary counter clears the illusion',()=>{
  const m=new Match(0,lineup,1)
  m.startCharged(m.players[0])
  m.step([clear,empty()])
  assert.equal(m.players[0].hand.length,1)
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
      assert.equal(illusions(m.ball).length,side===0&&i===0?1:0)
    }
    assert.equal(m.players[0].hand.length,0)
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
test('late guest return replays the same decoys on both peers',()=>{
  let tick=0
  const queue=[]
  const send=pkt=>queue.push({at:tick+4,pkt:structuredClone(pkt)})
  const host=new OnlineMatch(0,0,send,lineup,1),guest=new OnlineMatch(1,0,send,lineup,1)
  guest.rtt=61
  for(const peer of [host,guest])peer.state.startCharged(peer.state.players[1])
  const seen=new Map()
  let matches=0
  for(;tick<210;tick++){
    for(const {pkt} of queue.filter(e=>e.at===tick))(pkt.type==='state'?guest:host).receive(pkt)
    guest.step(tick===128?clear:empty())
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
  for(const peer of [host,guest])assert.equal(peer.state.players[1].hand.length,0)
})

test('charged and uncharged jump smashes follow the same single-shuttle flight',()=>{
  for(const side of [0,1]){
    const active=reply(side,'smash'),plain=reply(side,'smash',false)
    assert.ok(active.ball.smash)
    assert.equal(active.players[side].hand.length,1)
    while(plain.phase==='play'){
      assert.deepEqual(active.ball,plain.ball)
      assert.deepEqual(illusions(active.ball),[])
      active.step(idle)
      plain.step(idle)
    }
  }
})
test('edge hits, normal and perfect smashes keep the held card and have no decoy on either side',()=>{
  for(const side of [0,1])for(const ahead of [-2,1,15]){
    const m=new Match(1-side,lineup,1),p=m.players[side]
    Object.assign(p,{hand:'N',rage:10,height:60})
    m.phase='play'
    m.rally=1
    Object.assign(m.ball,{x:p.x+ahead*p.facing,y:FLOOR-110,drag:1,duration:1})
    m.step(side?[empty(),clear]:[clear,empty()])
    assert.equal(m.ball.smash,ahead>=0)
    assert.equal(m.ball.quality,ahead<0?'weak':ahead===1?'normal':'perfect')
    assert.equal(m.ball.skill,null)
    assert.equal(p.hand,'N')
    assert.equal(p.rage,ahead===15?19:15)
    assert.deepEqual(illusions(m.ball),[])
    assert.equal(illusionOpacity(m.ball),0)
  }
})
