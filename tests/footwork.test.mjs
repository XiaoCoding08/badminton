import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,RUN_SPEED} from '../core/match.ts'
import {views} from '../client/perspective.ts'
import {Footwork} from '../client/footwork.ts'
import {strideOffset,runningGrip} from '../characters/storm/rig.ts'

test('both perspectives animate the same stride, then plant at a wall',()=>{
  const p=new Match().players[1]
  const steps=views.map(()=>new Footwork())
  p.run=-1
  for(let i=0;i<9;i++){
    p.x=365-i*12
    for(const view of views){
      const pose=steps[view.left].pose(view.player(p),i*.06)
      assert.equal(pose,i===0?8:i%8)
    }
  }
  assert.equal(steps[0].pose(p,.56),8)
  p.run=1
  p.x+=12
  assert.equal(steps[0].pose(p,.62),7)
  p.stun=10
  assert.equal(steps[0].pose(p,.63),15)
})

test('a buffered drop and smash share the same preparation and diverge only at impact',()=>{
  const p=new Match().players[0]
  const step=new Footwork()
  p.height=14
  p.vy=210
  assert.equal(step.pose(p,0),10)
  p.height=50
  p.vy=0
  p.swing=.25
  p.buffer=.1
  for(const shot of ['clear','drop']){
    p.shot=shot
    assert.equal(step.pose(p,.2),11)
  }
  const contact={ahead:22,height:49,age:0,color:'white'}
  for(const kind of ['slice','drop'])assert.equal(step.pose(p,.25,{...contact,kind}),13)
  const smash={...contact,kind:'perfect'}
  assert.equal(step.pose(p,.25,smash),12)
  assert.equal(step.pose(p,.34,{...smash,age:.09}),13)
  assert.equal(step.pose(p,.42,{...smash,age:.17}),14)
  p.height=p.swing=p.buffer=0
  assert.equal(step.pose(p,.61),15)
  assert.equal(step.dust.t,.61)
  assert.equal(step.pose(p,.72),9)
  assert.equal(step.pose(p,.78),8)
})

test('stun interrupts even a visible return without mutating simulation state',()=>{
  const p=new Match().players[0]
  p.stun=10
  const copy=structuredClone(p)
  const contact={kind:'block',ahead:15,height:24,age:0,color:'white'}
  const step=new Footwork()
  assert.equal(step.pose(p,.1,contact),15)
  assert.equal(step.pose(p,.11,{...contact,height:7}),15)
  assert.deepEqual(p,copy)
})

test('running overheads follow the ground stride without re-aiming or lifting the feet',()=>{
  const p=new Match().players[0]
  p.run=1
  const steps=views.map(()=>new Footwork())
  const hit={kind:'drive',height:47,ahead:23,color:'white'}
  for(let i=0;i<6;i++){
    const t=i*.04
    p.x=115+RUN_SPEED*t
    for(const view of views){
      const step=steps[view.left]
      const pose=step.pose(view.player(p),t,{...hit,age:t})
      assert.equal(pose,t<.082?12:13)
      assert.equal(step.feet,i===0?8:Math.floor(RUN_SPEED*t/12))
    }
  }
  p.run=0
  assert.equal(steps[0].pose(p,.25),8)
  assert.equal(steps[0].feet,undefined)
})

test('a jump drop follows through without winding up again before landing',()=>{
  const p=new Match().players[1]
  const step=new Footwork()
  p.height=44
  assert.equal(step.pose(p,1,{kind:'slice',ahead:22,height:54,age:0,color:'white'}),13)
  p.height=47
  assert.equal(step.pose(p,1.22),14)
  p.height=0
  assert.equal(step.pose(p,1.52),15)
  p.height=41
  assert.equal(step.pose(p,1.79),11)
})

test('the on-screen player lands when scoring freezes a jump, without changing the match',()=>{
  const p=new Match().players[0]
  Object.assign(p,{height:43,vy:93,run:1,swing:.1})
  const original=structuredClone(p)
  const step=new Footwork()
  assert.equal(step.afterPoint(p,2,true).height,43)
  assert.ok(step.afterPoint(p,2.1,true).height>43)
  const landed=step.afterPoint(p,2.8,true)
  assert.equal(landed.height,0)
  assert.equal(landed.run,0)
  assert.equal(landed.swing,0)
  assert.deepEqual(p,original)
  assert.equal(step.afterPoint(p,3,false),p)
  assert.equal(step.afterPoint(p,4,true).height,43)
})

test('a trailing shuttle uses the rear hand on both courts, including mid-stride',()=>{
  const p=new Match().players[1]
  const hit={kind:'weak',ahead:-19,height:41,age:.04,color:'white'}
  for(const view of views){
    const step=new Footwork()
    const player=view.player({...p,run:-1})
    step.pose(player,0)
    player.x+=player.facing*13
    assert.equal(step.pose(player,.06,hit),10)
    assert.equal(step.feet,1)
    assert.equal(step.pose({...player,height:16},.11,hit),10)
    assert.equal(step.feet,undefined)
  }
})

test('empty swings play through the buffer expiry without a crouch or a hit',()=>{
  for(const shot of ['clear','drop']){
    const m=new Match(),step=new Footwork()
    const poses=[]
    for(let tick=0;tick<36;tick++){
      m.step([{dir:0},{dir:0,shot:tick===0?shot:undefined}])
      const id=step.pose(m.players[1],tick/120)
      if(id!==poses.at(-1))poses.push(id)
      if(id!==8)assert.equal(step.feet,8)
      assert.equal(m.rally,0)
    }
    assert.deepEqual(poses,[11,12,13,8])
  }
})

test('running swings keep the stride and a real contact immediately takes priority',()=>{
  const p=new Match().players[0],step=new Footwork()
  step.pose(p,0)
  Object.assign(p,{run:1,x:p.x+13,buffer:.19,swing:.24})
  assert.equal(step.pose(p,.03),11)
  assert.equal(step.feet,1)
  p.x+=12
  p.buffer=0
  p.swing=.21
  assert.equal(step.pose(p,.09,{kind:'block',ahead:20,height:25,age:0,color:'white'}),9)
  assert.equal(step.feet,2)
  assert.equal(step.freeSwing,undefined)
})

test('a jump whiff follows through instead of winding up again',()=>{
  const p=new Match().players[1],step=new Footwork()
  Object.assign(p,{height:43,buffer:.10,swing:.27})
  assert.equal(step.pose(p,0),11)
  p.buffer=0
  p.swing=.16
  assert.equal(step.pose(p,.11),12)
  assert.equal(step.feet,undefined)
  p.swing=.08
  assert.equal(step.pose(p,.19),13)
  p.swing=0
  assert.equal(step.pose(p,.28),14)
})

test('an early ground swing can still meet the incoming serve late in its buffer',()=>{
  const m=new Match(),step=new Footwork()
  const swing={dir:0,shot:'clear'},idle={dir:0}
  let waiting=false
  for(let tick=0;tick<150;tick++){
    m.step([tick===0?swing:idle,tick===106?swing:idle])
    const p=m.players[1]
    const hit=m.rally===2?{kind:'drive',age:0,ahead:p.x-m.ball.x,height:206-m.ball.y,color:'white'}:undefined
    const pose=step.pose(p,tick/120,hit)
    if(hit){
      assert.ok(waiting)
      assert.equal(step.freeSwing,undefined)
      assert.equal(pose,12)
      return
    }
    if(p.buffer>0){
      waiting=true
      assert.ok([11,12,13].includes(pose))
    }
  }
  assert.fail('the buffered return never connected')
})

test('jumping without a shot lowers the racket without playing a forehand',()=>{
  const m=new Match(),step=new Footwork()
  const poses=[]
  for(let tick=0;tick<120;tick++){
    m.step([{dir:0,jump:tick===0},{dir:0}])
    const id=step.pose(m.players[0],tick/120)
    if(id!==poses.at(-1))poses.push(id)
  }
  assert.deepEqual(poses,[10,11,10,15,9,8])
})

test('the supporting boot stays planted on both steps, forwards and backwards',()=>{
  // Horizontal sole centers measured from the belt in the eight source frames.
  const sole=[-18,NaN,0,-7,-19,NaN,-5,-8]
  for(const direction of [1,-1]){
    const step=new Footwork(),p=new Match().players[0]
    p.run=direction
    step.pose(p,0)
    let planted
    for(let i=1;i<=192;i++){
      p.x+=direction
      const id=step.pose(p,i/RUN_SPEED)
      if(!Number.isFinite(sole[id])){planted=undefined;continue}
      const x=p.x+sole[id]+strideOffset(id,step.progress)
      planted??=x
      assert.ok(Math.abs(x-planted)<.01)
    }
  }
})

test('the racket stays in front through the entire running cycle',()=>{
  let previous
  for(let i=0;i<=96;i++){
    const {x,y,dx,dy}=runningGrip(Math.floor(i/12)%8,(i%12)/12)
    const head={x:x+dx,y:y+dy}
    assert.ok(head.x>10 && head.y< -28)
    if(previous)assert.ok(Math.hypot(head.x-previous.x,head.y-previous.y)<4)
    previous=head
  }
})

for(const hero of ['engineer','magician']){
  test(hero+' holds the standing finish past contact without locking inputs',()=>{
    const hit={kind:'clear',age:0,ahead:3,height:66,color:'white'}
    for(const action of ['rest','run','jump','buffer','stun','hit']){
      const m=new Match(0,[hero,'storm']),p=m.players[0],step=new Footwork()
      step.pose(p,0,hit)
      assert.equal(step.pose(p,.25),13)
      assert.equal(step.followThrough.age,.25)
      assert.equal(p.swing,0)
      assert.equal(p.recovery,0)
      if(action==='rest'){
        assert.equal(step.pose(p,.55),13)
        assert.equal(step.followThrough.age,.55)
        assert.equal(step.pose(p,.66),8)
      }else if(action==='hit'){
        assert.equal(step.pose(p,.3,{...hit,kind:'block',height:25}),9)
        assert.equal(step.followThrough.kind,'block')
        assert.equal(step.followThrough.age,0)
        continue
      }else{
        if(action==='run')Object.assign(p,{run:1,x:p.x+6})
        if(action==='jump')Object.assign(p,{height:10,vy:120})
        if(action==='buffer')Object.assign(p,{buffer:.19,swing:.27})
        if(action==='stun')p.stun=.2
        assert.notEqual(step.pose(p,.3),13)
      }
      assert.equal(step.followThrough,undefined)
    }
  })
}
