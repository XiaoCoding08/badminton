import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, FLOOR, NET, TAPE, STEP, empty } from '../core/match.ts'
import {smashPath,smashSample} from '../core/smash.ts'
import { OnlineMatch } from '../network/online.ts'

function attack(shot, side=1, jumpAt=75) {
  const m=new Match(1-side)
  for(let tick=0;tick<=109;tick++){
    const inputs=[empty(),empty()]
    if(tick===0)inputs[1-side].shot='clear'
    if(tick===jumpAt)inputs[side].jump=true
    if(tick===109)inputs[side].shot=shot
    m.step(inputs)
  }
  return m
}

function land(m) {
  let ticks=0
  while(m.phase==='play' && ticks<200){
    m.step([empty(),empty()])
    ticks++
  }
  assert.equal(m.reason,'落地')
  assert.equal(m.players[m.last].points,1)
  return ticks
}

test('the same jump and racket posture allow a deep smash or a short slice on either side',()=>{
  for(const side of [0,1]){
    const hard=attack('clear',side,84), soft=attack('drop',side,84)
    assert.deepEqual(hard.events,['smash'])
    assert.deepEqual(soft.events,['drop'])
    const p=hard.players[side], q=soft.players[side]
    assert.ok(p.height>40)
    assert.deepEqual([p.height,p.angle,p.swing],[q.height,q.angle,q.swing])
    assert.equal(hard.ball.x,soft.ball.x)
    assert.equal(hard.ball.y,soft.ball.y)
    assert.ok(Math.abs(hard.ball.vx)>1.4*Math.abs(soft.ball.vx))
    assert.ok(land(hard)<land(soft))
    assert.ok(Math.abs((hard.ball.x-NET)*p.facing-159)<1)
    assert.ok(Math.abs((soft.ball.x-NET)*q.facing-26)<1)
  }
})

test('smashes shed speed early and slow down more gently towards the original landing lane',()=>{
  for(const side of [0,1])for(const jumpAt of [75,84]){
    const m=attack('clear',side,jumpAt),b=m.ball
    const speed=()=>Math.hypot(b.vx,b.vy)
    const start=speed(),dir=m.players[side].facing
    let crossing,firstQuarter,thirdQuarter
    for(let i=1;i<=100&&m.phase==='play';i++){
      m.step([empty(),empty()])
      if((b.x-NET)*dir>=0)crossing??=speed()
      if(i===Math.round(b.duration*30))firstQuarter=speed()
      if(i===Math.round(b.duration*90))thirdQuarter=speed()
    }
    assert.equal(m.reason,'落地')
    assert.ok(crossing<.76*start)
    assert.ok(start-firstQuarter>2*(thirdQuarter-speed()))
    assert.ok(speed()<.47*start)
    assert.ok(Math.abs((b.x-NET)*dir-(jumpAt===75?142:159))<.1)
  }
})

test('a defender must move up to cover the slice, with normal early swing assistance',()=>{
  for(const move of [false,true]){
    const m=attack('drop')
    for(let n=1;n<=120 && m.last===1 && m.phase==='play';n++){
      m.step([{dir:move&&n>48&&n<=88?1:0,shot:n===90?'clear':undefined},empty()])
    }
    if(move){
      assert.equal(m.rally,3)
      assert.equal(m.last,0)
    } else assert.equal(m.players[1].points,1)
  }
})

test('both peers observe a guest slice and agree on the winner',()=>{
  const host=new OnlineMatch(0,0,packet=>guest.receive(structuredClone(packet)))
  const guest=new OnlineMatch(1,0,packet=>host.receive(structuredClone(packet)))
  const hits=[[],[]]
  for(let tick=0;tick<240;tick++){
    const g=guest.step({dir:0,jump:tick===75,shot:tick===109?'drop':undefined})
    const h=host.step(tick===0?{dir:0,shot:'clear'}:empty())
    if(h.rally===2&&h.events.includes('drop'))hits[0].push(tick)
    if(g.rally===2&&g.events.includes('drop'))hits[1].push(tick)
  }
  for(const list of hits)assert.equal(list.length,1)
  for(const {state} of [host,guest]){
    assert.equal(state.players[1].points,1)
    assert.equal(state.ball.quality,'placed')
    assert.ok(Math.abs(state.ball.x-214)<1)
  }
})

test('the same late contact can drop safely but forcing a smash hits the net',()=>{
  for(const shot of ['clear','drop']){
    const m=new Match()
    for(let tick=0;tick<=123;tick++){
      m.step([{dir:0,shot:tick===0?'clear':undefined},
        {dir:0,jump:tick===75,shot:tick===123?shot:undefined}])
    }
    if(shot==='drop'){
      assert.equal(m.ball.drop,true)
      assert.equal(m.players[1].recovery,0)
      land(m)
    }else{
      assert.equal(m.ball.smash,true)
      for(let i=0;i<80&&m.phase==='play';i++)m.step([empty(),empty()])
      assert.equal(m.reason,'下网')
      assert.equal(m.players[0].points,1)
    }
  }
})

test('a high shuttle behind the attacker produces a midcourt sitter',()=>{
  const m=new Match()
  for(let tick=0;tick<=109;tick++){
    m.step([{dir:0,shot:tick===0?'clear':undefined},
      {dir:tick>50&&tick<=68?-1:0,jump:tick===75,shot:tick===109?'clear':undefined}])
  }
  assert.equal(m.ball.smash,false)
  assert.ok(m.players[1].recovery>0)
  land(m)
  assert.ok(Math.abs(m.ball.x-(NET-96))<1)
})

test('a short block punishes a stationary attacker, but forward recovery saves it',()=>{
  for(const move of [false,true]){
    const m=attack('clear')
    for(let tick=1;tick<=180 && m.phase==='play' && m.rally<4;tick++){
      m.step([{dir:0,shot:tick===55?'drop':undefined},
        {dir:move&&tick>106&&tick<=146?-1:0,shot:tick===148?'drop':undefined}])
      if(tick===55){
        assert.equal(m.ball.drop,true)
        assert.equal(m.ball.quality,'perfect')
      }
      if(tick===65){
        assert.equal(m.players[1].height,0)
        assert.ok(m.players[1].recovery>0)
      }
    }
    assert.equal(m.players[1].recovery,0)
    if(move)assert.equal(m.rally,4)
    else {
      assert.equal(m.players[0].points,1)
      assert.ok(Math.abs(m.ball.x-NET-38)<1)
    }
  }
})

function defend(m,shot,at){
  const input=[empty(),empty()]
  for(let tick=1;tick<=90 && m.phase==='play' && m.rally===2;tick++){
    input[1-m.last].shot=tick===at?shot:undefined
    m.step(input)
  }
  return m
}

test('the same smash rewards a timed block and gives a safer deep option on both sides',()=>{
  for(const side of [0,1]){
    for(const [shot,press,quality,depth] of [
      ['drop',25,'weak',96],['drop',38,'normal',74],['drop',50,'perfect',38],
      ['drop',60,'weak',96],['clear',25,'normal',182],['clear',50,'placed',208],
      ['clear',60,'normal',182],['clear',67,'weak',96]
    ]){
      const m=attack('clear',side)
      const p=m.players[1-side]
      p.hero='magician'
      defend(m,shot,press)
      assert.equal(m.rally,3)
      assert.equal(m.ball.defence,shot)
      assert.equal(m.ball.quality,quality)
      assert.equal(m.ball.drop,shot==='drop' && quality!=='weak')
      assert.equal(p.rage,quality==='perfect'?12:6)
      land(m)
      assert.ok(Math.abs((m.ball.x-NET)*p.facing-depth)<1)
    }
  }
})

test('a premature block sits up for a real second smash, a precise block stays below it',()=>{
  for(const press of [25,50]){
    const m=defend(attack('clear'),'drop',press)
    for(let n=1;n<=85;n++){
      m.step([empty(),{dir:m.players[1].x>315?-1:0,jump:n===55,shot:n===85?'clear':undefined}])
    }
    if(press===25){
      assert.equal(m.rally,4)
      assert.equal(m.ball.defence,null)
      assert.ok(m.ball.smash)
      assert.equal(m.ball.quality,'perfect')
    }else assert.ok(!m.ball.smash)
  }
})

test('precision narrows with power and even a timed block pops up against the cannon',()=>{
  const counts=[]
  for(const kind of ['normal','perfect','judgment','engineer']){
    const seed=new Match(0,['magician',kind==='engineer'?'engineer':'storm'],0)
    if(kind==='engineer')seed.players[1].rage=100
    if(kind==='judgment')Object.assign(seed.players[1],{field:600,judgmentReady:true})
    for(let i=0;i<=109;i++){
      seed.step([{dir:0,shot:i===0?'clear':undefined},
        {dir:0,jump:i===(kind==='normal'?84:75),shot:i===109?'clear':undefined}])
    }
    assert.equal(seed.ball.judgment,kind==='judgment')
    assert.equal(seed.ball.skill==='engineer',kind==='engineer')
    let count=0
    for(let at=1;at<=85;at++){
      const replay=shot=>defend(Object.assign(new Match(),structuredClone(seed)),shot,at)
      const k=replay('drop'),j=replay('clear')
      assert.equal(k.rally,j.rally)
      if(kind==='engineer' && k.rally===3){
        assert.equal(k.ball.quality,'weak')
        assert.equal(k.ball.drop,false)
        assert.equal(k.players[0].rage,6)
        if(at===42)assert.equal(j.ball.quality,'placed')
      }
      if(k.rally===3 && k.ball.quality==='perfect')count++
    }
    counts.push(count)
  }
  assert.ok(counts.slice(1).every((n,i)=>n<counts[i]),counts.join(','))
  assert.equal(counts[3],0)
})

test('a cannon block floats to midcourt long enough to land, jump again and earn a free smash',()=>{
  for(const side of [0,1])for(const jump of [75,84])for(const press of [22,42,52]){
    const m=new Match(1-side,['engineer','engineer'],0)
    m.players[side].rage=100
    for(let i=0;i<=109;i++){
      const inputs=[empty(),empty()]
      if(i===0)inputs[1-side].shot='clear'
      inputs[side]={dir:0,jump:i===jump,shot:i===109?'clear':undefined}
      m.step(inputs)
    }
    assert.equal(m.ball.skill,'engineer')
    defend(m,'drop',press)
    assert.equal(m.ball.defence,'drop')
    assert.equal(m.ball.quality,'weak')
    assert.equal(m.players[side].pursuit,true)
    const path=Object.assign(new Match(),structuredClone(m))
    let peak=FLOOR
    for(let i=0;i<200 && path.phase==='play';i++){
      path.step([empty(),empty()])
      peak=Math.min(peak,path.ball.y)
    }
    assert.equal(path.reason,'落地')
    assert.ok(Math.abs(peak-70)<.1)
    assert.ok(Math.abs((NET-path.ball.x)*m.players[side].facing-96)<1)
    for(let i=1;i<=105;i++){
      const inputs=[empty(),empty()],p=m.players[side]
      inputs[side]={dir:Math.abs(p.x-NET)>75?p.facing:0,jump:i===67,shot:i===105?'clear':undefined}
      m.step(inputs)
    }
    assert.equal(m.ball.followUp,true)
    assert.equal(m.ball.quality,'perfect')
    assert.ok(m.events.includes('awaken'))
  }
})

test('a perfectly timed jump drives the same high shuttle faster and steeper on both sides',()=>{
  for(const side of [0,1]){
    const normal=attack('clear',side,84), perfect=attack('clear',side)
    assert.equal(normal.ball.quality,'normal')
    assert.equal(perfect.ball.quality,'perfect')
    assert.ok(Math.abs(perfect.ball.vx)>Math.abs(normal.ball.vx))
    assert.ok(perfect.ball.vy/Math.abs(perfect.ball.vx)>normal.ball.vy/Math.abs(normal.ball.vx))
    assert.ok(land(perfect)<land(normal)*.9)
    assert.ok(Math.abs((perfect.ball.x-NET)*perfect.players[side].facing-142)<1)
  }
})

test('a last-second scoop forces a half-court lift and creates a real follow-up smash',()=>{
  for(const shot of ['clear','drop']){
    const m=attack('clear')
    for(let n=1;n<=67;n++)m.step([{dir:0,shot:n===67?shot:undefined},empty()])
    assert.deepEqual(m.events,['clear'])
    assert.equal(m.ball.quality,'weak')
    assert.equal(m.ball.drop,false)
    if(shot==='clear'){
      land(m)
      assert.ok(Math.abs(m.ball.x-NET-96)<1)
    }else{
      for(let n=1;n<=90;n++){
        m.step([empty(),{dir:m.players[1].x>315?-1:0,jump:n===53,shot:n===90?'clear':undefined}])
      }
      assert.deepEqual(m.events,['smash'])
      assert.equal(m.ball.quality,'perfect')
    }
  }
})

test('a full-stretch running save floats up while a balanced drop stays short',()=>{
  for(const run of [0,-1]){
    const m=new Match()
    m.step([{dir:0,shot:'clear'},empty()])
    Object.assign(m.ball,{x:316,y:165,vx:1,vy:1})
    m.step([empty(),{dir:run,shot:'drop'}])
    assert.equal(m.ball.quality,run?'weak':'normal')
    assert.equal(m.ball.drop,!run)
  }
})

test('smashes remove 60% or 80% of the bow at equal horizontal progress, on either side',()=>{
  for(const side of [0,1])for(const [jump,depth,lift,keep] of [[84,159,60,.4],[75,142,34,.2]]){
    const m=attack('clear',side,jump),b=m.ball
    const {x,y,duration}=b, distance=NET+m.players[side].facing*depth-x
    const drop=FLOOR-3-y
    const initialAngle=Math.atan2(b.vy,Math.abs(b.vx))*180/Math.PI
    assert.ok(Math.abs(initialAngle-(jump===84?13.57:18.15))<.01)
    while(m.phase==='play'&&b.ticks<100){
      const u=b.ticks*STEP/duration
      const line=y+drop*(b.x-x)/distance
      const old=y+drop*u-lift*u*(1-u)
      assert.ok(Math.abs((line-b.y)-keep*(line-old))<1e-8)
      m.step([empty(),empty()])
    }
    assert.equal(b.ticks,Math.ceil(duration/STEP))
    assert.ok(Math.abs(b.x-x-distance)<.01)
    assert.equal(m.reason,'落地')
  }
})

test('deep smashes retain the tape margin when the direct line would hit the net',()=>{
  for(const dir of [1,-1]){
    const start=NET-dir*180,distance=dir*(180+142),decay=1.48
    const path=smashPath(start,110,distance,decay,34,'perfect')
    const u=-Math.log1p(Math.expm1(-decay)*(NET-start)/distance)/decay
    assert.ok(path.reduction>0&&path.reduction<.8)
    assert.ok(Math.abs(smashSample(path,decay,1,68,u).y-(TAPE-10))<1e-8)
  }
})

test('defence windows and precise blocks agree with the previous flight, without snapping on return',()=>{
  for(const side of [0,1])for(const jump of [75,84]){
    const seed=attack('clear',side,jump)
    for(const position of [85,115,165])for(const shot of ['drop','clear']){
      for(let tick=1;tick<=82;tick++){
        const pair=[0,1].map(()=>Object.assign(new Match(),structuredClone(seed)))
        const old=pair[0].ball
        old.path=null
        old.vy=(FLOOR-3-old.y-old.gravity*old.duration**2/2)/old.duration
        const outcomes=pair.map((m,index)=>{
          m.players[1-side].x=side?position:2*NET-position
          for(let i=1;i<=90&&m.phase==='play'&&m.rally===2;i++){
            const input=[empty(),empty()]
            if(i===tick)input[1-side].shot=shot
            const b=m.ball
            const next=index?smashSample(b.path,b.drag,b.duration,b.gravity,i*STEP):null
            m.step(input)
            if(m.rally===3){
              if(next)assert.ok(Math.abs(m.ball.y-next.y)<1e-8)
              assert.equal(m.ball.path,null)
              return [i,m.ball.quality,m.ball.drop,m.players[1-side].rage]
            }
          }
          return m.reason
        })
        assert.deepEqual(outcomes[1],outcomes[0])
      }
    }
  }
})

test('guest replay matches each authoritative smash position after delayed, duplicated packets',()=>{
  for(const jump of [75,84]){
    let step=0,compared=0
    const queue=[],seen=new Map(),lineup=['storm','engineer']
    const send=packet=>queue.push({at:step+4,packet:JSON.parse(JSON.stringify(packet))})
    const host=new OnlineMatch(0,0,send,lineup,5),guest=new OnlineMatch(1,0,send,lineup,5)
    for(const peer of [host,guest])peer.state.players[1].rage=100
    for(;step<230;step++){
      for(const {at,packet} of queue)if(at===step){
        const peer=packet.type==='state'?guest:host
        peer.receive(packet)
        peer.receive(packet)
      }
      guest.step({dir:0,jump:step===jump,shot:step===109?'clear':undefined})
      host.step({dir:0,shot:step===0?'clear':undefined})
      const b=host.state.ball
      if(b.path)seen.set(b.ticks,structuredClone(b))
      const g=guest.state.ball
      if(g.path&&seen.has(g.ticks)&&!guest.state.pending&&guest.state.phase==='play'){
        assert.deepEqual(g,seen.get(g.ticks))
        compared++
      }
    }
    assert.ok(compared>35)
    assert.deepEqual(guest.state.players.map(p=>p.points),host.state.players.map(p=>p.points))
  }
})
