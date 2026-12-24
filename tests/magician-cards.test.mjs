import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,SLOW,empty,NET,FLOOR,CUT_IN_TICKS} from '../core/match.ts'
import {Practice} from '../core/practice.ts'
import {Partner} from '../core/partner.ts'
import {deal,spend,DRAW_COST,RELAY_TICKS,RELAY_Y,WARP_TICK,WARP_REACH} from '../characters/magician/cards.ts'
import {magicianPose} from '../characters/magician/animation.ts'

const pair=['magician','magician']
const idle=[empty(),empty()]
const hit={dir:0,shot:'clear'}

test('each actual draw advances pity and every third joker is black gold',()=>{
  const m=new Match(0,pair,2),p=m.players[0]
  let sequence=''
  for(let i=0;i<500;i++){
    p.rage=DRAW_COST
    deal(p,m.stormSeed)
    assert.deepEqual([p.hand.length,p.draws,p.rage],[1,i+1,0])
    p.rage=i%DRAW_COST
    sequence+=spend(p)
    assert.deepEqual([p.hand,p.rage],['',i%DRAW_COST])
  }
  assert.ok(sequence.includes('NNNNJ')&&!sequence.includes('NNNNN'))
  for(const [i,card] of [...sequence.replaceAll('N','')].entries())assert.equal(card,i%3===2?'B':'J')
})

test('a full meter never replaces a held card and refills only once on contact',()=>{
  for(const card of ['N','J','B']){
    const m=new Match(1,pair,0),p=m.players[0]
    Object.assign(p,{hand:card,rage:DRAW_COST,misses:4,jokers:card==='B'?0:2,draws:10})
    for(let i=0;i<5;i++)deal(p,m.stormSeed)
    assert.deepEqual([p.hand,p.rage,p.draws,p.misses],[card,DRAW_COST,10,4])
    m.phase='play'
    m.rally=3
    Object.assign(m.ball,{x:p.x+10,y:FLOOR-32,drag:1,duration:1})
    m.step([hit,empty()])
    assert.equal(m.ball.skill,card==='N'?'magician':null)
    assert.equal(m.ball.relay,card!=='N')
    assert.equal(m.ball.blackGold,card==='B')
    assert.equal(m.events.includes('awaken'),card==='B')
    const expected=[card==='B'?'J':'B',0,11,0,card==='B'?1:0]
    const deck=()=>[p.hand,p.rage,p.draws,p.misses,p.jokers]
    assert.deepEqual(deck(),expected)
    if(m.ball.relay){
      for(let i=0;i<RELAY_TICKS;i++)m.step(idle)
      assert.ok(m.ball.smash)
      assert.deepEqual(deck(),expected)
    }
  }
})

test('a ground return adds to retained progress and cannot play its own draw',()=>{
  for(const hand of ['','N'])for(const rage of [12,DRAW_COST-5]){
    const m=new Match(1,pair,0),p=m.players[0]
    Object.assign(p,{hand,rage,misses:4})
    m.phase='play'
    m.rally=3
    Object.assign(m.ball,{x:p.x+10,y:FLOOR-32,drag:1,duration:1})
    m.step([hit,empty()])
    assert.equal(m.ball.skill,hand?'magician':null)
    assert.equal(m.ball.relay,false)
    assert.deepEqual([p.hand,p.rage,p.draws],rage===12?['',17,0]:['J',0,1])
  }
})

test('airborne contact keeps a joker through the next point',()=>{
  const m=new Match(0,pair,0),p=m.players[1]
  m.startCharged(p)
  for(let i=0;i<=109;i++)m.step([i===0?hit:empty(),i===109?hit:{dir:0,jump:i===75}])
  assert.equal(m.ball.smash,true)
  assert.equal(m.ball.relay,false)
  assert.deepEqual([p.hand,p.cutIn],['J',0])
  for(let i=0;i<300&&m.phase!=='ready';i++)m.step(idle)
  assert.equal(m.phase,'ready')
  const q=m.players[1]
  assert.deepEqual([q.hand,q.draws,q.misses,q.jokers],['J',1,0,1])
})

for(const shot of ['clear','drop'])test('ground '+shot+' triggers one automatic joker smash on either side',()=>{
  for(const black of [false,true])for(const side of [0,1])for(const interfere of [false,true])for(const x of [24,115,219]){
    const m=new Match(1-side,pair,0),p=m.players[side]
    p.x=side?480-x:x
    p.jokers=black?2:0
    m.startCharged(p)
    m.phase='play'
    m.rally=3
    Object.assign(m.ball,{x:p.x+p.facing*10,y:FLOOR-32,drag:1,duration:1})
    const input=[empty(),empty()]
    input[side]={dir:0,shot}
    m.step(input)
    assert.equal(m.ball.relay,true)
    assert.equal(m.ball.blackGold,black)
    assert.equal(p.cutIn,black?CUT_IN_TICKS:0)
    assert.equal(p.hand.length,0)
    assert.equal(p.rage,5)
    assert.equal(m.rally,4)
    assert.equal(m.ball.smash,false)
    const start=p.x
    const dir=x>115?-p.facing:p.facing
    for(let tick=1;tick<=RELAY_TICKS;tick++){
      input[side]=interfere?{dir,jump:true,shot:'drop'}:empty()
      m.step(input)
      assert.ok((NET-m.ball.x)*p.facing>0)
      assert.equal(p.buffer,0)
      if(tick<WARP_TICK)assert.deepEqual([p.x,p.height],[start,0])
      else assert.ok(p.height>0&&p.vy>=0)
      if(tick<RELAY_TICKS)assert.ok(m.ball.vy<0&&!m.ball.smash)
    }
    assert.equal(m.ball.skill,null)
    assert.equal(p.vy,0)
    assert.ok((NET-p.x)*p.facing>=21)
    assert.ok(Math.abs((m.ball.x-p.x)*p.facing-WARP_REACH.ahead)<1e-6)
    assert.ok(Math.abs(FLOOR-m.ball.y-p.height-WARP_REACH.height)<1e-6)
    const pose=magicianPose({height:p.height,vy:p.vy,id:12,progress:0,hit:{age:0,kind:'smash',...WARP_REACH}})
    assert.equal(pose.name,'strikeHigh')
    assert.ok(Math.hypot(pose.x,pose.y)<1)
    assert.equal(p.recovery,0)
    assert.equal(m.rally,4)
    assert.equal(p.rage,5)
    assert.equal(m.ball.quality,'normal')
    assert.equal(m.ball.smash,true)
    assert.ok(Math.abs(m.ball.y-RELAY_Y)<1e-6)
    assert.deepEqual(m.events,['smash'])

    // Compare a clean (non-perfect) jump smash at the same contact and pace.
    const plain=new Match(1-side,pair,0)
    plain.phase='play'
    plain.rally=m.rally-1
    Object.assign(plain.players[side],{x:m.ball.x-p.facing,height:65})
    Object.assign(plain.ball,{x:m.ball.x,y:m.ball.y,drag:1,duration:1})
    plain.step(side?[empty(),hit]:[hit,empty()])
    assert.deepEqual([plain.ball.smash,plain.ball.quality,plain.ball.relay],[true,'normal',false])
    const ratio=black?1.30:1.10
    assert.ok(Math.abs(plain.ball.duration/m.ball.duration-ratio)<1e-8)
    for(const axis of ['vx','vy'])assert.ok(Math.abs(m.ball[axis]-ratio*plain.ball[axis])<1e-6)
    const strikeX=p.x
    input[side]={dir}
    m.step(input)
    assert.ok((p.x-strikeX)*dir>0&&p.vy<0)
    const landingX=p.x
    for(let i=0;i<160&&m.phase==='play';i++)m.step(idle)
    assert.deepEqual([p.x,p.height,p.buffer],[landingX,0,0])
    assert.equal(m.reason,'落地')
    assert.equal(p.points,1)
  }
})

test('the last joker survives cannon recoil without erasing slow or spending twice',()=>{
  const m=new Match(1,['magician','engineer'],0),p=m.players[0]
  m.phase='play'
  m.rally=3
  Object.assign(p,{hand:'J',rage:0})
  Object.assign(m.ball,{x:p.x+14,y:FLOOR-38,drag:1,duration:1,skill:'engineer',smash:true})
  m.step([hit,empty()])
  assert.ok(p.knock>0)
  const origin=p.x
  for(let i=1;i<=RELAY_TICKS;i++){
    m.step(idle)
    if(i===WARP_TICK-1)assert.ok(p.x<origin)
  }
  assert.deepEqual([p.hand,p.rage,p.knock,p.slow,m.rally],['',5,0,SLOW-RELAY_TICKS,4])
  assert.ok(Math.abs(m.ball.x-p.x-WARP_REACH.ahead)<1e-6)
  assert.deepEqual(m.events,['smash'])
})

for(const black of [false,true])test('a timed block ends the '+(black?'black-gold':'gold')+' warp smash',()=>{
  const m=new Match(0,pair,0)
  m.players[1].jokers=black?2:0
  m.startCharged(m.players[1])
  for(let i=0;i<=128;i++)m.step([i===0?hit:empty(),i===128?hit:empty()])
  const cpu=new Partner('hard',()=>.5)
  for(let i=0;i<RELAY_TICKS;i++)m.step(idle)
  assert.equal(m.ball.smash,true)
  assert.equal(m.ball.blackGold,black)
  for(let i=0;i<100&&m.rally===2;i++)m.step([i===(black?42:48)?{dir:0,shot:'drop'}:empty(),empty()])
  assert.equal(m.rally,3)
  assert.equal(m.ball.relay,false)
  assert.equal(m.ball.blackGold,false)
  assert.equal(m.ball.defence,'drop')
  assert.ok(Number.isFinite(cpu.input(m).dir))
})

test('practice starts with a joker, including against a smash, and the machine resets it on reload',()=>{
  const m=new Practice(pair,{feed:'smash',speed:'normal'})
  const p=m.players[0]
  m.startCharged(p,true)
  assert.equal(p.hand,'J')
  for(let t=0;t<600&&!m.total;t++)m.step([m.last===1&&m.ball.ticks===60?hit:empty(),empty()])
  assert.deepEqual([m.good,m.total,p.hand.length],[1,1,0])
  for(let t=0;t<200&&m.phase==='ready';t++)m.step(idle)
  assert.equal(m.ball.relay,false)
  assert.equal(m.last,1)
})

test('three successive practice jokers count once each and play the highlight only on the last stroke',()=>{
  const m=new Practice(pair,{feed:'smash',speed:'normal'})
  m.stormSeed=19
  const p=m.players[0]
  m.startCharged(p,true)
  assert.deepEqual([p.hand,p.jokers,p.cutIn],['J',1,0])
  const cues=[]
  for(let i=0;i<1100&&m.total<3;i++){
    if(!p.hand&&m.phase==='ready')m.startCharged(p)
    m.step([m.last===1&&m.ball.ticks===57?hit:empty(),empty()])
    if(m.events.includes('smash'))assert.equal(m.ball.blackGold,m.total===2)
    cues.push(...m.events.filter(e=>['awaken','smash','clear'].includes(e)))
  }
  assert.equal(m.good,3)
  assert.deepEqual(cues,['clear','smash','clear','smash','awaken','clear','smash'])
  for(let i=0;i<150&&m.phase==='ready';i++)m.step(idle)
  assert.equal(m.ball.blackGold,false)
})

test('guaranteed draws count separately for each side and reset on rematch',()=>{
  const m=new Match(1,pair,0),[p,q]=m.players
  function guaranteed(player){
    Object.assign(player,{rage:DRAW_COST,misses:4})
    deal(player,m.stormSeed)
  }
  guaranteed(q)
  for(const card of 'JJBJ'){
    guaranteed(p)
    assert.equal(spend(p),card)
    assert.deepEqual([q.hand,q.jokers,q.draws],['J',1,1])
  }
  assert.equal(p.jokers,1)
  assert.equal(new Match(0,pair,0).players[0].jokers,0)
})

test('the caster follows the lift upward before disappearing',()=>{
  for(const height of [22,40,65]){
    const pose=magicianPose({id:12,height:0,vy:0,progress:0,hit:{age:.14,toss:true,ahead:18,height,kind:'clear'}})
    assert.ok(pose.bat.y+pose.bat.reach*Math.sin(pose.bat.angle)<-48)
  }
})

test('ground K plays the held card even when returning a smash',()=>{
  for(const side of [0,1])for(const card of ['J','B','N'])for(const smash of [false,true]){
    const m=new Match(1-side,pair,0),p=m.players[side]
    Object.assign(p,{rage:0,hand:card})
    m.phase='play'
    m.rally=3
    Object.assign(m.ball,{x:p.x+p.facing*10,y:FLOOR-32,drag:1,duration:1,smash})
    const input=[empty(),empty()]
    input[side]={dir:0,shot:'drop'}
    m.step(input)
    assert.equal(m.rally,4)
    assert.equal(m.ball.relay,card!=='N')
    assert.equal(m.ball.blackGold,card==='B')
    assert.equal(m.ball.skill,card==='N'?'magician':null)
    assert.equal(p.cutIn,card==='B'?CUT_IN_TICKS:0)
    assert.equal(p.hand,'')
    assert.equal(m.ball.defence,smash&&card==='N'?'drop':null)
    assert.equal(m.ball.drop,card==='N')
  }
})

test('the computer plays its joker on the ground without a skill key',()=>{
  for(const level of ['easy','normal','hard']){
    const m=new Match(0,pair,0),p=m.players[1],cpu=new Partner(level,()=>.5)
    m.startCharged(p)
    m.step([hit,empty()])
    for(let i=0;i<175&&m.rally===1;i++){
      const input=cpu.input(m)
      assert.ok(!input.ultimate&&!input.jump)
      m.step([empty(),input])
    }
    assert.equal(m.ball.relay,true)
    assert.equal(p.hand.length,0)
  }
})

test('a jump drop can use an ordinary card but cannot spend a gold or black joker',()=>{
  for(const card of ['N','J','B']){
    const m=new Match(0,pair,1),p=m.players[1]
    Object.assign(p,{rage:0,hand:card})
    for(let i=0;i<=109;i++)m.step([i===0?hit:empty(),{dir:0,jump:i===75,shot:i===109?'drop':undefined}])
    assert.ok(p.height>0&&m.ball.drop)
    assert.equal(m.ball.skill,card==='N'?'magician':null)
    assert.equal(p.hand,card==='N'?'':card)
    assert.equal(m.ball.relay,false)
  }
})

test('a missed swing never spends the held card or starts a highlight',()=>{
  for(const card of ['N','J','B']){
    const m=new Match(0,pair,1),p=m.players[1]
    Object.assign(p,{rage:34,hand:card})
    m.step([hit,empty()])
    m.step([empty(),hit])
    for(let t=0;t<48;t++)m.step(idle)
    assert.deepEqual([p.hand,p.rage,p.cutIn,p.buffer,m.rally],[card,34,0,0,1])
    assert.equal(m.ball.skill,null)
  }
})
